const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage, nativeImage } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const game = require('./core/game'), auth = require('./core/auth'), mods = require('./core/mods'), update = require('./core/update'), forge = require('./core/forge'), social = require('./core/social');

const BACKGROUNDS = { lastdance: '#100a1c', dark: '#000000', light: '#ffffff' };
let win, running = null, busy = false, updateUrl = null;
const data = () => app.getPath('userData');
const root = () => path.join(data(), 'minecraft');
const gameDir = id => path.join(data(), 'instances', id);
const stateFile = () => path.join(data(), 'launcher.json');
let state = { accounts: [], account: null, instances: [], instance: null, settings: { ram: 4096, width: 1280, height: 720, java: '', hide: false, theme: 'lastdance' }, skins: {}, localCapes: {} };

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
    accounts: state.accounts.map(({ token, refresh, ...a }) => ({ ...a, localSkin: dataUrl(state.skins[a.uuid]?.file), localCape: dataUrl(state.localCapes[a.uuid]) })) };
}
function newInstance({ name, mc, loader, loaderVersion }) {
  need(mc, 'Escolha a versão');
  const id = crypto.randomUUID();
  state.instances.push({ id, name: String(name || mc).slice(0, 40), mc, loader: ['fabric', 'quilt', 'forge', 'neoforge'].includes(loader) ? loader : 'vanilla',
    loaderVersion: /^[\w.+-]+$/.test(loaderVersion || '') ? loaderVersion : undefined });
  state.instance = id;
  fs.mkdirSync(gameDir(id), { recursive: true });
  save();
  return gameDir(id);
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

async function play(server) {
  need(!running && !busy, 'O jogo já está abrindo');
  const i = need(inst(), 'Crie uma instância primeiro');
  const a = need(acc(), 'Adicione uma conta primeiro');
  busy = true;
  try {
    const account = await fresh(a, true);
    const dir = gameDir(i.id), skin = state.skins[a.uuid];
    // Skin e capa de conta local: o mod CustomSkinLoader lê os PNGs destas pastas.
    const local = [['skins', skin?.file], ['capes', state.localCapes[a.uuid]]].filter(([, file]) => file);
    if (a.type === 'local' && local.length && i.loader !== 'vanilla') {
      for (const [folder, file] of local) {
        const to = path.join(dir, 'CustomSkinLoader', 'LocalSkin', folder, a.name + '.png');
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(file, to);
      }
      try { if (!mods.list(dir).some(f => /customskinloader/i.test(f.file))) await mods.install(dir, 'customskinloader', 'mod', i.mc, i.loader, i.projects ||= {}); }
      catch (e) { send('log', 'Skin local indisponível: ' + e.message + '\n'); }
    }
    const { ram, width, height, java, hide } = state.settings;
    const child = await game.launch({ root: root(), gameDir: dir, mc: i.mc, loader: i.loader, loaderVersion: i.loaderVersion, account, ram, width, height, javaPath: java, server: server?.trim(), onProgress: progress });
    running = child;
    i.lastPlayed = Date.now();
    save();
    const out = d => send('log', String(d).replaceAll(account.token || '\0', '***'));
    child.stdout.on('data', out);
    child.stderr.on('data', out);
    const end = msg => { running = null; if (!win.isDestroyed()) win.show(); send('exit', msg); };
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
  removeAccount: id => { state.accounts = state.accounts.filter(a => a.uuid !== id); delete state.skins[id]; delete state.localCapes[id]; state.account = state.accounts[0]?.uuid || null; save(); },
  createInstance: i => { newInstance(i); },
  useInstance: id => { state.instance = id; save(); },
  deleteInstance: id => {
    need(!running && !busy, 'Feche o jogo antes');
    const i = need(state.instances.find(x => x.id === id), 'Instância não encontrada');
    fs.rmSync(gameDir(i.id), { recursive: true, force: true });
    state.instances = state.instances.filter(x => x !== i);
    if (state.instance === id) state.instance = state.instances[0]?.id || null;
    save();
  },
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
    if (type === 'modpack') {
      const previous = state.instance;
      let made;
      try {
        const projects = await mods.modpack(path.join(data(), 'cache'), id, o => { const dir = newInstance(o); made = inst(); return dir; }, progress);
        made.projects = projects;
        save();
      } catch (e) {
        // Não deixa uma instância pela metade.
        if (made) {
          fs.rmSync(gameDir(made.id), { recursive: true, force: true });
          state.instances = state.instances.filter(x => x !== made);
          state.instance = previous;
          save();
        }
        throw e;
      } finally { progress(null); }
      return;
    }
    const i = need(inst(), 'Crie uma instância primeiro');
    try { await mods.install(gameDir(i.id), id, type, i.mc, i.loader, i.projects ||= {}); }
    finally { save(); }
  },
  preset: async name => {
    const i = need(inst(), 'Crie uma instância primeiro');
    need(i.loader !== 'vanilla', 'Crie uma instância Fabric para usar os pacotes.');
    return mods.preset(gameDir(i.id), name, i.mc, i.loader, progress, i.projects ||= {}).finally(() => { save(); progress(null); });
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
  localCape: async () => {
    const a = need(acc(), 'Adicione uma conta primeiro');
    need(a.type === 'local', 'Conta Microsoft usa as capas da própria conta.');
    const r = await dialog.showOpenDialog(win, { filters: [{ name: 'Capa PNG', extensions: ['png'] }], properties: ['openFile'] });
    if (r.canceled) return;
    const buf = fs.readFileSync(r.filePaths[0]);
    const w = buf.length > 24 && buf.toString('ascii', 1, 4) === 'PNG' ? buf.readUInt32BE(16) : 0;
    need([64, 128, 256, 512].includes(w) && buf.readUInt32BE(20) === w / 2 && buf.length < 2e6, 'A capa precisa ser um PNG 64x32 (ou 128x64, 256x128, 512x256).');
    const to = path.join(data(), 'capes', a.uuid + '.png');
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, buf);
    state.localCapes[a.uuid] = to;
    save();
  },
  removeLocalCape: () => {
    const a = need(acc(), 'Adicione uma conta primeiro');
    delete state.localCapes[a.uuid];
    for (const i of state.instances) fs.rmSync(path.join(gameDir(i.id), 'CustomSkinLoader', 'LocalSkin', 'capes', a.name + '.png'), { force: true });
    save();
  },
  // Capas ganhas depois do login só aparecem relendo o perfil.
  refreshProfile: async () => {
    const a = acc();
    if (a?.type !== 'msa') return;
    const { token } = await fresh(a);
    Object.assign(a, await auth.profile(token));
    save();
  },
  setCape: async id => { const a = need(acc(), 'Sem conta'); const { token } = await fresh(a); await auth.setCape(token, id); Object.assign(a, await auth.profile(token)); save(); },
};

app.whenReady().then(() => {
  if (!app.requestSingleInstanceLock()) return app.quit();
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
  try { state = { ...state, ...JSON.parse(fs.readFileSync(stateFile())) }; } catch {}
  if (!Object.hasOwn(BACKGROUNDS, state.settings.theme)) state.settings.theme = 'lastdance';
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
