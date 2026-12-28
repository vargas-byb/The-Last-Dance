const fs = require('fs'), path = require('path');
const AdmZip = require('adm-zip');
const { json, download, pool, inside } = require('./net');
const API = 'https://api.modrinth.com/v2';
const FOLDER = { mod: 'mods', resourcepack: 'resourcepacks', shader: 'shaderpacks' };
const PRESETS = {
  boost: ['fabric-api', 'sodium', 'lithium', 'ferrite-core', 'entityculling', 'immediatelyfast', 'iris'],
  extras: ['fabric-api', 'modmenu', 'zoomify', 'appleskin', 'betterf3', 'dynamic-fps'],
};

async function search(query, type, mc, loader) {
  const facets = [[`project_type:${type}`]];
  if (type !== 'modpack' && mc) facets.push([`versions:${mc}`]);
  if (type === 'mod') facets.push([`categories:${loader}`]);
  const r = await json(`${API}/search?` + new URLSearchParams({ query, limit: 30, facets: JSON.stringify(facets) }));
  return r.hits.map(h => ({ id: h.project_id, title: h.title, description: h.description, icon: h.icon_url, downloads: h.downloads }));
}

async function best(id, mc, loader, type) {
  const q = new URLSearchParams();
  if (mc) q.set('game_versions', JSON.stringify([mc]));
  if (type === 'mod') q.set('loaders', JSON.stringify(loader === 'quilt' ? ['quilt', 'fabric'] : [loader]));
  const list = await json(`${API}/project/${encodeURIComponent(id)}/version?${q}`);
  return list.find(v => v.version_type === 'release') || list[0];
}

async function install(gameDir, id, type, mc, loader, seen = new Set()) {
  if (seen.has(id)) return;
  seen.add(id);
  if (type === 'mod' && loader === 'vanilla') throw new Error('Mods precisam de uma instância Fabric ou Quilt.');
  const v = await best(id, mc, loader, type);
  if (!v) throw new Error(`Sem versão compatível com ${mc}`);
  const f = v.files.find(x => x.primary) || v.files[0];
  await download(f.url, inside(path.join(gameDir, FOLDER[type]), path.basename(f.filename)), f.hashes.sha1);
  for (const d of v.dependencies || [])
    if (d.dependency_type === 'required' && d.project_id) await install(gameDir, d.project_id, 'mod', mc, loader, seen);
}

async function preset(gameDir, name, mc, loader, onProgress) {
  const slugs = PRESETS[name], skipped = [], seen = new Set();
  let i = 0;
  for (const s of slugs) {
    onProgress({ label: 'Instalando ' + s, done: i++, total: slugs.length });
    try {
      const p = await json(`${API}/project/${s}`);
      await install(gameDir, p.id, 'mod', mc, loader, seen);
    } catch { skipped.push(s); }
  }
  return skipped;
}

function list(gameDir) {
  return Object.entries(FOLDER).flatMap(([type, folder]) => {
    const dir = path.join(gameDir, folder);
    return fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.(jar|zip)(\.disabled)?$/.test(f))
      .map(file => ({ type, file, on: !file.endsWith('.disabled') })) : [];
  });
}
const fileAt = (gameDir, type, file) => inside(path.join(gameDir, FOLDER[type]), file);
function toggle(gameDir, type, file) {
  const from = fileAt(gameDir, type, file);
  fs.renameSync(from, from.endsWith('.disabled') ? from.slice(0, -9) : from + '.disabled');
}
const remove = (gameDir, type, file) => fs.rmSync(fileAt(gameDir, type, file));

/** Baixa um modpack .mrpack. makeInstance({mc, loader}) devolve a pasta da nova instância. */
async function modpack(cacheDir, id, makeInstance, onProgress) {
  const v = await best(id);
  const f = v?.files.find(x => x.filename.endsWith('.mrpack'));
  if (!f) throw new Error('Esse modpack não tem arquivo .mrpack');
  const file = await download(f.url, inside(cacheDir, path.basename(f.filename)), f.hashes.sha1);
  const zip = new AdmZip(file);
  const index = JSON.parse(zip.readAsText('modrinth.index.json'));
  const d = index.dependencies;
  const loader = d['fabric-loader'] ? 'fabric' : d['quilt-loader'] ? 'quilt' : d.forge || d.neoforge ? null : 'vanilla';
  if (!loader) throw new Error('Modpacks Forge/NeoForge ainda não são suportados nesta beta.');
  const gameDir = makeInstance({ mc: d.minecraft, loader, name: index.name });
  await pool(index.files.filter(x => x.env?.client !== 'unsupported'), x => {
    const url = x.downloads[0];
    if (!url.startsWith('https://')) throw new Error('Link inseguro no modpack');
    return download(url, inside(gameDir, x.path), x.hashes.sha1);
  }, 8, (done, total) => onProgress({ label: 'Baixando modpack', done, total }));
  for (const prefix of ['overrides/', 'client-overrides/'])
    for (const e of zip.getEntries())
      if (!e.isDirectory && e.entryName.startsWith(prefix)) {
        const to = inside(gameDir, e.entryName.slice(prefix.length));
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.writeFileSync(to, e.getData());
      }
}
module.exports = { search, install, preset, list, toggle, remove, modpack };
