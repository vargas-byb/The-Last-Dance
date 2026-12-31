const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage, nativeImage } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const game = require('./core/game'), auth = require('./core/auth'), mods = require('./core/mods'), update = require('./core/update'), forge = require('./core/forge'), social = require('./core/social');
const tela = require('./core/tela');
const virada = require('./core/virada');

const { TEMAS, PADRAO } = require('./temas');
const BACKGROUNDS = Object.fromEntries(Object.values(TEMAS).map(t => [t.id, t.ui.bg]));
// O launcher existe só para o servidor: uma instância fixa.
const SERVER_INSTANCE = { id: 'servidor', name: 'The Last Dance', mc: '26.4.1', loader: 'fabric' };
let win, running = null, busy = false, updateUrl = null;
const data = () => app.getPath('userData');
const root = () => path.join(data(), 'minecraft');
const gameDir = id => path.join(data(), 'instances', id);
const stateFile = () => path.join(data(), 'launcher.json');
let state = { accounts: [], account: null, instances: [], instance: null, settings: { ram: 4096, width: 1280, height: 720, java: '', hide: false, theme: PADRAO }, skins: {}, capas: {} };

const seal = s => safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(s).toString('base64') : s;
const open = s => s?.startsWith('enc:') ? safeStorage.decryptString(Buffer.from(s.slice(4), 'base64')) : s;
// Grava num arquivo temporário e renomeia: uma queda no meio não apaga as contas.
const save = () => { fs.mkdirSync(data(), { recursive: true }); fs.writeFileSync(stateFile() + '.tmp', JSON.stringify(state, null, 2)); fs.renameSync(stateFile() + '.tmp', stateFile()); };
const send = (ch, v) => win && !win.isDestroyed() && win.webContents.send(ch, v);
let lastProgress = 0;
const progress = p => {
  if (p && p.done < p.total && Date.now() - lastProgress < 100) return;
  lastProgress = p ? Date.now() : 0;
  send('progress', p);
};
const inst = () => state.instances.find(i => i.id === state.instance);
const acc = () => state.accounts.find(a => a.uuid === state.account);
const need = (v, msg) => { if (!v) throw new Error(msg); return v; };
const dataUrl = file => file && fs.existsSync(file) ? 'data:image/png;base64,' + fs.readFileSync(file).toString('base64') : null;

function view() {
  return { ...state, socialKey: undefined, version: app.getVersion(), totalRam: game.totalRam(), running: !!running,
    accounts: state.accounts.map(({ token, refresh, ...a }) => ({ ...a, localSkin: dataUrl(state.skins[a.uuid]?.file) })) };
}

/** Renova o token Microsoft quando estiver perto de vencer. */
async function fresh(a, offlineOk) {
  if (a.type !== 'msa') return a;
  if (Date.now() < a.expires) return { ...a, token: open(a.token) };
  let n;
  try { n = await auth.microsoft({ refresh_token: open(a.refresh) }); }
  catch (e) {
    // Sem internet ainda dá para jogar sozinho com o último token.
    if (offlineOk && e.message.startsWith('Sem resposta de')) return { ...a, token: open(a.token) };
    throw e;
  }
  Object.assign(a, n, { token: seal(n.token), refresh: seal(n.refresh) });
  save();
  return n;
}
function msLogin() {
  return new Promise((resolve, reject) => {
    const w = new BrowserWindow({ parent: win, modal: true, width: 500, height: 660, autoHideMenuBar: true, webPreferences: { partition: 'login-' + Date.now() } });
    let done = false;
    const check = (_e, url) => {
      if (done || !url.startsWith(auth.REDIRECT)) return;
      done = true;
      const code = new URL(url).searchParams.get('code');
      w.close();
      code ? auth.microsoft({ code }).then(resolve, reject) : reject(new Error('Login cancelado'));
    };
    w.webContents.on('will-redirect', check);
    w.webContents.on('did-navigate', check);
    w.on('closed', () => done || reject(new Error('Login cancelado')));
    w.loadURL(auth.loginUrl);
  });
}
function addAccount(a) {
  state.accounts = state.accounts.filter(x => x.uuid !== a.uuid).concat(a);
  state.account = a.uuid;
  save();
}

let renovar = null;
async function play() {
  need(!running && !busy, 'O jogo já está abrindo');
  const i = need(inst(), 'Crie uma instância primeiro');
  const a = need(acc(), 'Adicione uma conta primeiro');
  busy = true;
  try {
    const account = await fresh(a, true);
    const dir = gameDir(i.id), skin = state.skins[a.uuid];
    // Skin de conta local: o mod CustomSkinLoader lê o PNG desta pasta.
    if (a.type === 'local' && skin && i.loader !== 'vanilla') {
      const to = path.join(dir, 'CustomSkinLoader', 'LocalSkin', 'skins', a.name + '.png');
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(skin.file, to);
      try { if (!mods.list(dir).some(f => /customskinloader/i.test(f.file))) await mods.install(dir, 'customskinloader', 'mod', i.mc, i.loader, i.projects ||= {}); }
      catch (e) { send('log', 'Skin local indisponível: ' + e.message + '\n'); }
    }
    progress({ label: 'Montando a tela do servidor' });
    try { await tela.prepare(dir, state.settings.theme, i.mc, i.loader, i.projects ||= {}); } finally { save(); }
    await virada.paraOJogo(dir, { ...account, name: account.name || a.name }, state.capas[a.uuid]);
    const { ram, width, height, java, hide } = state.settings;
    const child = await game.launch({ root: root(), gameDir: dir, mc: i.mc, loader: i.loader, loaderVersion: i.loaderVersion, account, ram, width, height, javaPath: java, beforeSpawn: jar => tela.pack(dir, state.settings.theme, jar), onProgress: progress });
    running = child;
    // Capa exclusiva: renovada enquanto o jogo está aberto e retirada quando fecha.
    const marcar = async capa => { try { await virada.presenca(await fresh(a, true), capa); } catch {} };
    renovar = () => marcar(state.capas[a.uuid]);
    const pulso = setInterval(renovar, 60000);
    i.lastPlayed = Date.now();
    save();
    const out = d => send('log', String(d).replaceAll(account.token || '\0', '***'));
    child.stdout.on('data', out);
    child.stderr.on('data', out);
    const end = msg => { clearInterval(pulso); renovar = null; marcar(''); running = null; if (!win.isDestroyed()) win.show(); send('exit', msg); };
    child.on('error', e => end('Não consegui abrir o Java: ' + e.message));
    child.on('exit', code => end(code ? `O jogo fechou com erro (código ${code}). Veja o Console.` : null));
    child.on('spawn', () => hide && win.minimize());
  } finally { busy = false; progress(null); }
}

async function applySkin(a, file, slim) {
  const buf = fs.readFileSync(file);
  need(buf.length > 24 && buf.length < 1e6 && buf.toString('ascii', 1, 4) === 'PNG' && buf.readUInt32BE(16) === 64 && [32, 64].includes(buf.readUInt32BE(20)), 'A skin precisa ser um PNG 64x64 (ou 64x32).');
  if (a.type === 'msa') {
    const { token } = await fresh(a);
    await auth.setSkin(token, file, slim);
    Object.assign(a, await auth.profile(token));
  } else {
    const to = path.join(data(), 'skins', a.uuid + '.png');
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, buf);
    state.skins[a.uuid] = { file: to };
    a.slim = !!slim;
  }
  save();
}

/** Identifica este PC no feed (para curtir e apagar os próprios posts). */
function socialKey() {
  if (!state.socialKey) { state.socialKey = crypto.randomBytes(32).toString('hex'); save(); }
  return state.socialKey;
}
const nick = () => need(acc(), 'Adicione uma conta primeiro').name;
let photo = null;

/** Abre uma foto, reduz para até 1280px e converte para JPEG. */
async function pickPhoto() {
  const r = await dialog.showOpenDialog(win, { filters: [{ name: 'Fotos', extensions: ['png', 'jpg', 'jpeg'] }], properties: ['openFile'] });
  if (r.canceled) return null;
  need(fs.statSync(r.filePaths[0]).size < 30e6, 'A foto é grande demais (máximo 30 MB).');
  let img = nativeImage.createFromPath(r.filePaths[0]);
  need(!img.isEmpty(), 'Não consegui abrir essa imagem.');
  const { width, height } = img.getSize();
  if (Math.max(width, height) > 1280) img = img.resize(width >= height ? { width: 1280, quality: 'best' } : { height: 1280, quality: 'best' });
  let jpg;
  for (const q of [82, 65, 45]) { jpg = img.toJPEG(q); if (jpg.length < 500000) break; }
  need(jpg.length < 500000, 'Não consegui reduzir essa foto. Tente outra.');
  photo = jpg.toString('base64');
  return 'data:image/jpeg;base64,' + photo;
}

const handlers = {
  pickPhoto,
  feed: before => social.rpc('feed', { p_key: socialKey(), p_before: before || null }),
  feedNovo: () => social.rpc('feed_leve', { p_key: socialKey() }),
  publish: async (title, body) => {
    need(photo, 'Escolha uma foto');
    await social.rpc('publish', { p_key: socialKey(), p_author: nick(), p_title: String(title), p_body: String(body), p_image: photo });
    photo = null;
  },
  like: id => social.rpc('toggle_like', { p_key: socialKey(), p_post: id }),
  comments: id => social.rpc('list_comments', { p_post: id }),
  comment: (id, text) => social.rpc('add_comment', { p_key: socialKey(), p_author: nick(), p_post: id, p_body: String(text) }),
  deletePost: id => social.rpc('delete_post', { p_key: socialKey(), p_post: id }),
  state: view,
  versions: async () => (await game.manifest()).versions.map(({ id, type }) => ({ id, type })),
  addLocal: name => addAccount(auth.offline(name)),
  addMicrosoft: async () => { const a = await msLogin(); addAccount({ ...a, token: seal(a.token), refresh: seal(a.refresh) }); },
  useAccount: id => { state.account = id; save(); },
  removeAccount: id => { state.accounts = state.accounts.filter(a => a.uuid !== id); delete state.skins[id]; state.account = state.accounts[0]?.uuid || null; save(); },
  openFolder: () => { const d = inst() ? gameDir(inst().id) : data(); fs.mkdirSync(d, { recursive: true }); return shell.openPath(d); },
  settings: s => {
    state.settings = { ...state.settings, ram: Math.min(Math.max(+s.ram || 4096, 1024), game.totalRam()), width: +s.width || 1280, height: +s.height || 720, java: String(s.java || ''), hide: !!s.hide };
    save();
  },
  theme: t => { need(Object.hasOwn(BACKGROUNDS, t), 'Tema desconhecido'); state.settings.theme = t; win.setBackgroundColor(BACKGROUNDS[t]); save(); },
  checkUpdate: async () => { const { url, ...info } = await update.check(app.getVersion()); updateUrl = url; return info; },
  update: () => { need(updateUrl, 'Nenhuma atualização encontrada'); return shell.openExternal(updateUrl); },
  play, stop: () => { running?.kill(); },
  search: (q, type, opts) => mods.search(String(q), type, inst()?.mc, inst()?.loader || 'fabric', opts),
  loaderVersions: loader => forge.supported(loader === 'neoforge' ? 'neoforge' : 'forge'),
  install: async (id, type) => {
    need(type !== 'modpack', 'Este launcher usa só a instância do servidor.');
    const i = need(inst(), 'Crie uma instância primeiro');
    try { await mods.install(gameDir(i.id), id, type, i.mc, i.loader, i.projects ||= {}); }
    finally { save(); }
  },
  preset: async name => {
    const i = need(inst(), 'Crie uma instância primeiro');
    need(i.loader !== 'vanilla', 'Crie uma instância Fabric para usar os pacotes.');
    return mods.preset(gameDir(i.id), name, i.mc, i.loader, progress, i.projects ||= {}).finally(() => { save(); progress(null); });
  },
  updateMods: async () => {
    need(!running && !busy, 'Feche o jogo antes');
    const i = need(inst(), 'Crie uma instância primeiro');
    return mods.update(gameDir(i.id), i.mc, i.loader, progress, i.projects ||= {}).finally(() => { save(); progress(null); });
  },
  installed: () => inst() ? mods.list(gameDir(inst().id)) : [],
  toggle: (type, file) => mods.toggle(gameDir(inst().id), type, file),
  remove: (type, file) => mods.remove(gameDir(inst().id), type, file),
  setSkin: async slim => {
    const a = need(acc(), 'Adicione uma conta primeiro');
    const r = await dialog.showOpenDialog(win, { filters: [{ name: 'Skin PNG', extensions: ['png'] }], properties: ['openFile'] });
    if (r.canceled) return;
    await applySkin(a, r.filePaths[0], slim);
  },
  defaultSkin: async name => {
    const a = need(acc(), 'Adicione uma conta primeiro');
    need(['steve', 'alex'].includes(name), 'Skin desconhecida');
    await applySkin(a, await game.defaultSkin(root(), name), name === 'alex');
  },
  resetSkin: async () => {
    const a = need(acc(), 'Adicione uma conta primeiro');
    if (a.type === 'msa') { const { token } = await fresh(a); await auth.resetSkin(token); Object.assign(a, await auth.profile(token)); }
    else {
      delete state.skins[a.uuid];
      for (const i of state.instances) fs.rmSync(path.join(gameDir(i.id), 'CustomSkinLoader', 'LocalSkin', 'skins', a.name + '.png'), { force: true });
    }
    save();
  },
  virada: async () => ({ agora: await virada.agora(), meiaNoite: virada.MEIA_NOITE, capas: virada.capas() }),
  festejou: () => { state.festejou = true; save(); },
  cosmetico: async id => {
    const a = need(acc(), 'Adicione uma conta primeiro');
    need(await virada.agora() >= virada.MEIA_NOITE, 'Os cosméticos abrem à meia-noite');
    need(virada.pode(a, id), 'Essa capa não está disponível para esta conta');
    state.capas[a.uuid] = id;
    save();
    await virada.publicar(a.name, id);
    await renovar?.();
  },
  syncProfile: async () => { const a = need(acc(), 'Sem conta'); const { token } = await fresh(a); Object.assign(a, await auth.profile(token)); save(); },
  setCape: async id => { const a = need(acc(), 'Sem conta'); const { token } = await fresh(a); await auth.setCape(token, id); Object.assign(a, await auth.profile(token)); save(); },
};

app.whenReady().then(() => {
  if (!app.requestSingleInstanceLock()) return app.quit();
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
  try { state = { ...state, ...JSON.parse(fs.readFileSync(stateFile())) }; } catch {}
  if (!Object.hasOwn(BACKGROUNDS, state.settings.theme)) state.settings.theme = PADRAO;
  // As instâncias antigas continuam no disco e ficam guardadas, só não aparecem.
  const mine = state.instances.find(x => x.id === SERVER_INSTANCE.id);
  const old = state.instances.filter(x => x !== mine);
  if (old.length) state.oldInstances = [...(state.oldInstances || []), ...old];
  state.instances = [{ ...mine, ...SERVER_INSTANCE }];
  state.instance = SERVER_INSTANCE.id;
  save();
  ipcMain.handle('call', async (_e, name, ...args) => {
    try {
      if (!Object.hasOwn(handlers, name)) throw new Error('Ação desconhecida');
      return { ok: await handlers[name](...args) };
    } catch (e) { return { error: e.message }; }
  });
  win = new BrowserWindow({ width: 1180, height: 740, minWidth: 940, minHeight: 620, backgroundColor: BACKGROUNDS[state.settings.theme], autoHideMenuBar: true, title: 'The Last Dance',
    webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
