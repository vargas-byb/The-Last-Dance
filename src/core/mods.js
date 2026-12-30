const fs = require('fs'), path = require('path');
const AdmZip = require('adm-zip');
const { json, download, pool, inside, sha1 } = require('./net');
const API = 'https://api.modrinth.com/v2';
const FOLDER = { mod: 'mods', resourcepack: 'resourcepacks', shader: 'shaderpacks' };
const FABRIC = {
  boost: ['fabric-api', 'sodium', 'lithium', 'ferrite-core', 'entityculling', 'immediatelyfast', 'iris'],
  extras: ['fabric-api', 'modmenu', 'zoomify', 'appleskin', 'betterf3', 'dynamic-fps'],
};
const EXTRAS = ['appleskin', 'jei', 'dynamic-fps'];
const PRESETS = {
  fabric: FABRIC, quilt: FABRIC,
  forge: { boost: ['embeddium', 'ferrite-core', 'entityculling', 'immediatelyfast', 'oculus'], extras: EXTRAS },
  neoforge: { boost: ['sodium', 'lithium', 'ferrite-core', 'entityculling', 'immediatelyfast', 'iris'], extras: EXTRAS },
};

async function search(query, type, mc, loader, { category, sort = 'relevance', offset = 0 } = {}) {
  const facets = [[`project_type:${type}`]];
  if (type !== 'modpack' && mc) facets.push([`versions:${mc}`]);
  if (type === 'mod') facets.push([`categories:${loader}`]);
  if (category) facets.push([`categories:${category}`]);
  const r = await json(`${API}/search?` + new URLSearchParams({ query, limit: 30, offset, index: sort, facets: JSON.stringify(facets) }));
  return r.hits.map(h => ({ id: h.project_id, title: h.title, description: h.description, icon: h.icon_url, downloads: h.downloads }));
}

async function best(id, mc, loader, type) {
  const q = new URLSearchParams();
  if (mc) q.set('game_versions', JSON.stringify([mc]));
  if (type === 'mod') q.set('loaders', JSON.stringify(loader === 'quilt' ? ['quilt', 'fabric'] : [loader]));
  const list = await json(`${API}/project/${encodeURIComponent(id)}/version?${q}`);
  return list.find(v => v.version_type === 'release') || list[0];
}

/** have: projeto -> arquivo já instalado, para nunca ficar com duas versões do mesmo mod. */
async function install(gameDir, id, type, mc, loader, have = {}, seen = new Set()) {
  if (seen.has(id)) return have[id];
  seen.add(id);
  if (have[id]) {
    const at = path.join(gameDir, FOLDER[type], have[id]);
    if (fs.existsSync(at)) return have[id];
    if (fs.existsSync(at + '.disabled')) { fs.renameSync(at + '.disabled', at); return have[id]; }
  }
  if (type === 'mod' && loader === 'vanilla') throw new Error('Mods precisam de uma instância com loader (Fabric, Quilt, Forge ou NeoForge).');
  const v = await best(id, mc, loader, type);
  if (!v) throw new Error(`Sem versão compatível com ${mc}`);
  const f = v.files.find(x => x.primary) || v.files[0];
  await download(f.url, inside(path.join(gameDir, FOLDER[type]), path.basename(f.filename)), f.hashes.sha1);
  const file = path.basename(f.filename);
  have[id] = file;
  // Textura ou shader no Vanilla não tem onde colocar dependência que é mod.
  for (const d of v.dependencies || [])
    if (d.dependency_type === 'required' && d.project_id && loader !== 'vanilla') await install(gameDir, d.project_id, 'mod', mc, loader, have, seen);
  return file;
}

async function preset(gameDir, name, mc, loader, onProgress, have = {}) {
  const slugs = PRESETS[loader][name], skipped = [], seen = new Set();
  let i = 0;
  for (const s of slugs) {
    onProgress({ label: 'Instalando ' + s, done: i++, total: slugs.length });
    try {
      const p = await json(`${API}/project/${s}`);
      await install(gameDir, p.id, 'mod', mc, loader, have, seen);
    } catch { skipped.push(s); }
  }
  return skipped;
}

/** Atualiza os mods ativados que vieram do Modrinth; os demais ficam como estão. */
async function update(gameDir, mc, loader, onProgress, have = {}) {
  const dir = path.join(gameDir, FOLDER.mod);
  const files = list(gameDir).filter(m => m.type === 'mod' && m.on).map(m => m.file);
  const result = { updated: 0, failed: [] };
  if (!files.length) return result;
  const hashes = await Promise.all(files.map(f => sha1(path.join(dir, f))));
  const known = await json(`${API}/version_files`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hashes, algorithm: 'sha1' }) });
  const mine = files.map((file, n) => ({ file, v: known[hashes[n]] })).filter(x => x.v);
  for (const { file, v } of mine) have[v.project_id] = file;
  let i = 0;
  for (const { file, v } of mine) {
    onProgress({ label: 'Atualizando mods', done: i++, total: mine.length });
    try {
      const next = await best(v.project_id, mc, loader, 'mod');
      // Só troca por algo mais novo, para nunca voltar de um beta para uma versão antiga.
      if (!next || next.id === v.id || Date.parse(next.date_published) <= Date.parse(v.date_published)) continue;
      const f = next.files.find(x => x.primary) || next.files[0];
      const name = path.basename(f.filename);
      await download(f.url, inside(dir, name), f.hashes.sha1);
      if (name !== file) fs.rmSync(path.join(dir, file));
      have[v.project_id] = name;
      result.updated++;
      for (const d of next.dependencies || [])
        if (d.dependency_type === 'required' && d.project_id) await install(gameDir, d.project_id, 'mod', mc, loader, have);
    } catch { result.failed.push(file); }
  }
  return result;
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
  const [loader, key] = [['fabric', 'fabric-loader'], ['quilt', 'quilt-loader'], ['forge', 'forge'], ['neoforge', 'neoforge']].find(([, k]) => d[k]) || ['vanilla'];
  const gameDir = makeInstance({ mc: d.minecraft, loader, loaderVersion: d[key], name: index.name });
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
  // Mods do pacote que vieram do Modrinth, para não serem baixados de novo como dependência.
  return Object.fromEntries(index.files.flatMap(x => {
    const project = /cdn\.modrinth\.com\/data\/([^/]+)\//.exec(x.downloads[0])?.[1];
    return project && x.path.startsWith('mods/') ? [[project, x.path.slice(5)]] : [];
  }));
}
module.exports = { search, install, preset, list, toggle, remove, modpack, update };
