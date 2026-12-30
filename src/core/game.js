const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const AdmZip = require('adm-zip');
const { json, download, pool, inside } = require('./net');
const forge = require('./forge');

const MOJANG = 'https://piston-meta.mojang.com';
const LOADERS = { fabric: 'https://meta.fabricmc.net/v2', quilt: 'https://meta.quiltmc.org/v3' };
const OS = { win32: 'windows', darwin: 'osx', linux: 'linux' }[process.platform];

const manifest = () => json(MOJANG + '/mc/game/version_manifest_v2.json');

function allowed(rules, features = {}) {
  if (!rules) return true;
  let ok = false;
  for (const r of rules) {
    const o = r.os || {};
    const match = (!o.name || o.name === OS) && (!o.arch || o.arch === (process.arch === 'ia32' ? 'x86' : process.arch)) &&
      Object.entries(r.features || {}).every(([k, v]) => !!features[k] === v);
    if (match) ok = r.action === 'allow';
  }
  return ok;
}

/** version.json do disco na hora; a cópia nova é buscada ao fundo e vale na próxima abertura. */
async function cached(file, get) {
  const update = async () => {
    const data = await get();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(data));
    fs.renameSync(file + '.tmp', file);
    return data;
  };
  let saved;
  try { saved = JSON.parse(fs.readFileSync(file)); } catch { return update(); }
  update().catch(() => {});
  return saved;
}

async function resolve(root, mc, loader, loaderVersion, javaPath, onProgress) {
  const base = await cached(path.join(root, 'versions', mc, mc + '.json'), async () => {
    const v = (await manifest()).versions.find(x => x.id === mc);
    if (!v) throw new Error('Versão desconhecida: ' + mc);
    return json(v.url);
  });
  if (loader === 'forge' || loader === 'neoforge') {
    const getJava = () => javaPath || java(root, base, (done, total) => onProgress({ label: 'Java', done, total }));
    const prof = await forge.profile(root, loader, mc, loaderVersion, getJava, onProgress);
    const args = k => [...(base.arguments?.[k] || []), ...(prof.arguments?.[k] || [])];
    // Os links antigos do Forge usam um endereço que não existe mais.
    const libs = prof.libraries.map(l => l.url ? { ...l, url: l.url.replace(/^https?:\/\/files\.minecraftforge\.net\/maven\//, 'https://maven.minecraftforge.net/') } : l);
    return { ...base, id: prof.id, mainClass: prof.mainClass, libraries: [...libs, ...base.libraries], ownJar: true,
      arguments: base.arguments && { game: args('game'), jvm: args('jvm') },
      minecraftArguments: prof.minecraftArguments || base.minecraftArguments };
  }
  if (!LOADERS[loader]) return base;
  const prof = await cached(path.join(root, 'versions', `${loader}-${mc}${loaderVersion ? '-' + loaderVersion : ''}`, 'profile.json'), async () => {
    const list = await json(`${LOADERS[loader]}/versions/loader/${encodeURIComponent(mc)}`);
    if (!list.length) throw new Error(`${loader} ainda não existe para ${mc}`);
    const l = loaderVersion || (list.find(x => x.loader.stable ?? !x.loader.version.includes('beta')) || list[0]).loader.version;
    return json(`${LOADERS[loader]}/versions/loader/${encodeURIComponent(mc)}/${l}/profile/json`);
  });
  const args = k => [...(base.arguments?.[k] || []), ...(prof.arguments?.[k] || [])];
  return { ...base, mainClass: prof.mainClass, libraries: [...prof.libraries, ...base.libraries],
    arguments: base.arguments && { game: args('game'), jvm: args('jvm') } };
}

function mavenPath(name) {
  const [g, a, v, c] = name.split(':');
  return `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}${c ? '-' + c : ''}.jar`;
}

async function libraries(root, ver, nativesDir, step) {
  const dir = path.join(root, 'libraries'), cp = new Map(), jobs = [], natives = [];
  for (const lib of ver.libraries) {
    if (!allowed(lib.rules)) continue;
    const [g, a, , c] = lib.name.split(':'), key = `${g}:${a}:${c || ''}`;
    let art = lib.downloads?.artifact;
    if (!lib.downloads && !lib.natives) {
      const p = mavenPath(lib.name);
      art = { path: p, url: (lib.url || 'https://libraries.minecraft.net/') + p, sha1: lib.sha1, size: lib.size };
    }
    if (art && !cp.has(key)) {
      const dest = inside(dir, art.path || mavenPath(lib.name));
      cp.set(key, dest);
      if (art.url) jobs.push([art.url, dest, art.sha1, art.size]);
    }
    const nat = lib.natives?.[OS]?.replace('${arch}', process.arch === 'ia32' ? '32' : '64');
    const n = nat && lib.downloads?.classifiers?.[nat];
    if (n) { const dest = inside(dir, n.path); jobs.push([n.url, dest, n.sha1, n.size]); natives.push(dest); }
  }
  await pool(jobs, j => download(...j), 12, step);
  fs.mkdirSync(nativesDir, { recursive: true });
  for (const f of natives)
    for (const e of new AdmZip(f).getEntries())
      if (!e.isDirectory && !e.entryName.startsWith('META-INF')) {
        const to = inside(nativesDir, e.entryName);
        if (fs.statSync(to, { throwIfNoEntry: false })?.size !== e.header.size) fs.writeFileSync(to, e.getData());
      }
  return [...cp.values()];
}

async function assets(root, ver, gameDir, step) {
  const dir = path.join(root, 'assets'), idx = ver.assetIndex;
  const file = await download(idx.url, path.join(dir, 'indexes', idx.id + '.json'), idx.sha1, idx.size);
  const data = JSON.parse(fs.readFileSync(file));
  const objs = Object.entries(data.objects);
  const at = h => path.join(dir, 'objects', h.slice(0, 2), h);
  await pool(objs, ([, o]) => download(`https://resources.download.minecraft.net/${o.hash.slice(0, 2)}/${o.hash}`, at(o.hash), o.hash, o.size), 24, step);
  let legacy = path.join(dir, 'virtual', idx.id);
  if (data.virtual || data.map_to_resources) {
    if (data.map_to_resources) legacy = path.join(gameDir, 'resources');
    for (const [name, o] of objs) {
      const to = inside(legacy, name);
      if (!fs.existsSync(to)) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(at(o.hash), to); }
    }
  }
  return legacy;
}

/** Java oficial da Mojang, na versão que cada Minecraft pede. */
async function java(root, ver, step) {
  const comp = ver.javaVersion?.component || 'jre-legacy';
  const arm = process.arch === 'arm64';
  const plat = OS === 'windows' ? (arm ? 'windows-arm64' : 'windows-x64') : OS === 'osx' ? (arm ? 'mac-os-arm64' : 'mac-os') : 'linux';
  const dir = path.join(root, 'runtime', comp);
  const bin = path.join(dir, OS === 'osx' ? 'jre.bundle/Contents/Home/bin/java' : OS === 'windows' ? 'bin/javaw.exe' : 'bin/java');
  if (fs.existsSync(path.join(dir, '.ok'))) return bin;
  const all = await json(MOJANG + '/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json');
  const entry = all[plat]?.[comp]?.[0] || (arm && OS === 'osx' && all['mac-os']?.[comp]?.[0]);
  if (!entry) throw new Error(`A Mojang não oferece ${comp} para este sistema. Escolha um Java nas Configurações.`);
  const files = Object.entries((await json(entry.manifest.url)).files);
  await pool(files.filter(([, f]) => f.type === 'file'), async ([name, f]) => {
    const dest = await download(f.downloads.raw.url, inside(dir, name), f.downloads.raw.sha1);
    if (f.executable) fs.chmodSync(dest, 0o755);
  }, 12, step);
  for (const [name, f] of files)
    if (f.type === 'link' && OS !== 'windows') {
      const at = inside(dir, name);
      fs.mkdirSync(path.dirname(at), { recursive: true });
      if (!fs.existsSync(at)) fs.symlinkSync(f.target, at);
    }
  fs.writeFileSync(path.join(dir, '.ok'), '');
  return bin;
}

/** Instala o que faltar e abre o jogo. Devolve o processo. */
async function launch({ root, gameDir, mc, loader = 'vanilla', loaderVersion, account, ram = 4096, width = 1280, height = 720, server, javaPath, beforeSpawn, onProgress = () => {} }) {
  // As três conferências rodam juntas e somam numa barra só.
  const parts = { libs: 0, assets: 0, java: 0 };
  const report = () => onProgress({ label: 'Preparando o jogo', done: Math.floor(parts.libs + parts.assets + parts.java), total: 300 });
  const step = key => (done, total) => { parts[key] = done / total * 100; report(); };
  const finished = key => value => { parts[key] = 100; report(); return value; };
  fs.mkdirSync(gameDir, { recursive: true });
  onProgress({ label: 'Lendo a versão' });
  const ver = await resolve(root, mc, loader, loaderVersion, javaPath, onProgress);
  const nativesDir = path.join(root, 'versions', mc, 'natives');
  let jar = await download(ver.downloads.client.url, path.join(root, 'versions', mc, mc + '.jar'), ver.downloads.client.sha1, ver.downloads.client.size);
  if (ver.ownJar) { // o Forge espera o jar com o nome da própria versão
    const own = inside(path.join(root, 'versions'), `${ver.id}/${ver.id}.jar`);
    if (!fs.existsSync(own)) { fs.mkdirSync(path.dirname(own), { recursive: true }); fs.copyFileSync(jar, own); }
    jar = own;
  }
  const results = await Promise.allSettled([
    libraries(root, ver, nativesDir, step('libs')).then(finished('libs')),
    assets(root, ver, gameDir, step('assets')).then(finished('assets')),
    Promise.resolve(javaPath || java(root, ver, step('java'))).then(finished('java')),
  ]);
  const failed = results.find(r => r.status === 'rejected');
  if (failed) throw failed.reason;
  const [cp, legacy, bin] = results.map(r => r.value);

  const vars = {
    auth_player_name: account.name, auth_uuid: account.uuid, auth_access_token: account.token || '0',
    auth_session: account.token || '0', auth_xuid: account.xuid || '0', clientid: '0',
    user_type: account.type === 'msa' ? 'msa' : 'legacy', user_properties: '{}',
    version_name: ver.id, version_type: ver.type, game_directory: gameDir,
    assets_root: path.join(root, 'assets'), game_assets: legacy, assets_index_name: ver.assetIndex.id,
    natives_directory: nativesDir, library_directory: path.join(root, 'libraries'),
    classpath: [...cp, jar].join(path.delimiter), classpath_separator: path.delimiter,
    launcher_name: 'TheLastDance', launcher_version: require("../../package.json").version,
    resolution_width: width, resolution_height: height, quickPlayMultiplayer: server || '',
  };
  const features = { has_custom_resolution: true, is_quick_play_multiplayer: !!server };
  const fill = list => list.flatMap(a => typeof a === 'string' ? [a] : allowed(a.rules, features) ? [].concat(a.value) : [])
    .map(a => a.replace(/\$\{(\w+)\}/g, (m, k) => vars[k] ?? m));

  const jvm = [`-Xmx${ram}M`, `-Xms${Math.min(ram, 512)}M`];
  // Java 21+ guarda as classes já carregadas e abre mais rápido da segunda vez em diante.
  if (!javaPath && ver.javaVersion?.majorVersion >= 21)
    jvm.push('-XX:+IgnoreUnrecognizedVMOptions', '-XX:+AutoCreateSharedArchive', `-XX:SharedArchiveFile=${path.join(root, 'versions', mc, `${loader}.jsa`)}`, '-Xshare:auto', '-Xlog:cds=off', '-Xlog:cds+dynamic=off');
  const log = ver.logging?.client;
  if (log) jvm.push(log.argument.replace('${path}', await download(log.file.url, path.join(root, 'assets', 'log_configs', log.file.id), log.file.sha1, log.file.size)));
  let game;
  if (ver.arguments) {
    jvm.push(...fill(ver.arguments.jvm));
    game = fill(ver.arguments.game);
  } else {
    if (OS === 'osx') jvm.push('-XstartOnFirstThread');
    jvm.push(...fill(['-Djava.library.path=${natives_directory}', '-cp', '${classpath}']));
    game = fill(ver.minecraftArguments.split(' '));
    game.push('--width', String(width), '--height', String(height));
  }
  if (server && !game.includes('--quickPlayMultiplayer')) {
    const [host, port = '25565'] = server.split(':');
    game.push('--server', host, '--port', port);
  }
  beforeSpawn?.(jar);
  onProgress({ label: 'Abrindo o Minecraft' });
  return spawn(bin, [...jvm, ver.mainClass, ...game], { cwd: gameDir });
}

/** Steve e Alex saem do próprio jogo: nada da Mojang vai dentro do launcher. */
async function defaultSkin(root, name) {
  const to = path.join(root, 'skins', name + '.png');
  if (fs.existsSync(to)) return to;
  const m = await manifest();
  const ver = await json(m.versions.find(v => v.id === m.latest.release).url);
  const jar = await download(ver.downloads.client.url, path.join(root, 'versions', ver.id, ver.id + '.jar'), ver.downloads.client.sha1);
  const png = new AdmZip(jar).readFile(`assets/minecraft/textures/entity/player/${name === 'alex' ? 'slim' : 'wide'}/${name}.png`);
  if (!png) throw new Error('Não achei a skin dentro do jogo.');
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, png);
  return to;
}

module.exports = { defaultSkin, manifest, launch, totalRam: () => Math.floor(os.totalmem() / 1048576) };
