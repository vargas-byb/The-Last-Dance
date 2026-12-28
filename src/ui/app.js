const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
const btn = (text, fn, cls = 'btn sm') => el('button', { type: 'button', className: cls, textContent: text, onclick: e => run(fn, e.currentTarget) });
let S, versions = [], viewer, logText = '';

let timer;
function toast(msg) { $('#toast').textContent = msg; $('#toast').classList.add('show'); clearTimeout(timer); timer = setTimeout(() => $('#toast').classList.remove('show'), 5000); }
async function run(fn, button) {
  if (button) button.disabled = true;
  try { await fn(); } catch (e) { toast(e.message); }
  if (button) button.disabled = false;
}
const call = (...a) => api.call(...a);
const act = (...a) => async () => { await call(...a); await refresh(); };
const current = () => S.instances.find(i => i.id === S.instance);
const account = () => S.accounts.find(a => a.uuid === S.account);
const LOADER_NAMES = { vanilla: 'Vanilla', fabric: 'Fabric', quilt: 'Quilt', forge: 'Forge', neoforge: 'NeoForge' };
const label = i => `${i.mc} ${LOADER_NAMES[i.loader]}`;

async function refresh() {
  S = await call('state');
  const a = account(), i = current();
  $('#accounts').replaceChildren(...S.accounts.map(x => el('div', { className: 'acc' + (x.uuid === S.account ? ' on' : '') },
    el('button', { type: 'button', onclick: () => run(act('useAccount', x.uuid)) }, x.name, el('small', { textContent: x.type === 'msa' ? 'Microsoft' : 'Local' })),
    btn('✕', act('removeAccount', x.uuid)))));
  $('#who').textContent = a ? `Pronto para jogar, ${a.name}.` : 'Entre com a Microsoft ou crie um nick local para começar.';
  $('#instance').replaceChildren(...(S.instances.length ? S.instances.map(x => el('option', { value: x.id, textContent: `${x.name} (${label(x)})`, selected: x.id === S.instance })) : [el('option', { textContent: 'Nenhuma instância ainda' })]));
  $('#go').textContent = S.running ? 'Fechar jogo' : 'Jogar';
  $('#instanceList').replaceChildren(...S.instances.map(x => el('div', { className: 'item' + (x.id === S.instance ? ' on' : '') },
    el('div', { className: 'inf' }, el('b', { textContent: x.name }), el('small', { textContent: label(x) })),
    btn('Usar', act('useInstance', x.id)),
    btn('Abrir pasta', async () => { await call('useInstance', x.id); await refresh(); await call('openFolder'); }),
    btn('Apagar', async () => { if (confirm(`Apagar "${x.name}" com mundos e mods?`)) await act('deleteInstance', x.id)(); }))));
  $('#target').textContent = i ? `Instalando em: ${i.name} (${label(i)})` : 'Crie uma instância para instalar mods. Modpacks criam a própria.';
  const f = $('#settingsForm').elements;
  f.ram.max = S.totalRam;
  for (const k of ['ram', 'width', 'height', 'java']) f[k].value = S.settings[k];
  f.hide.checked = S.settings.hide;
  setTheme(S.settings.theme);
  document.querySelector(`#themes [value="${S.settings.theme}"]`).checked = true;
  $('#ramValue').textContent = f.ram.value + ' MB';
  $('#version').textContent = `Versão instalada: ${S.version}`;
  drawSkin();
  saveEnergy();
  await drawInstalled();
}

async function drawInstalled() {
  const list = await call('installed');
  $('#installed').replaceChildren(...(list.length ? list.map(m => el('div', { className: 'item' },
    el('div', { className: 'inf' }, m.file.replace('.disabled', ''), el('small', { textContent: m.on ? 'Ativado' : 'Desativado' })),
    btn(m.on ? 'Desativar' : 'Ativar', async () => { await call('toggle', m.type, m.file); await drawInstalled(); }),
    btn('Remover', async () => { await call('remove', m.type, m.file); await drawInstalled(); })))
    : [el('p', { className: 'muted', textContent: 'Nada instalado ainda.' })]));
}

/** Boneco cinza para quem ainda não escolheu skin. */
function blankSkin() {
  const c = el('canvas', { width: 64, height: 64 }), g = c.getContext('2d');
  g.fillStyle = '#8a8a90'; g.fillRect(0, 0, 64, 64);
  g.clearRect(32, 0, 32, 16); g.clearRect(0, 32, 64, 16); g.clearRect(0, 48, 16, 16); g.clearRect(48, 48, 16, 16);
  g.fillStyle = '#111'; g.fillRect(9, 11, 2, 2); g.fillRect(13, 11, 2, 2);
  return c;
}
function drawSkin() {
  const a = account();
  $('#skinHelp').textContent = !a ? 'Adicione uma conta para trocar a skin.' : a.type === 'msa'
    ? 'A skin é enviada para a sua conta Microsoft e vale em qualquer servidor.'
    : 'Conta local: a skin aparece no seu jogo em instâncias Fabric ou Quilt (usa o mod CustomSkinLoader). Outros jogadores só veem se usarem o mesmo mod e o mesmo arquivo.';
  document.querySelectorAll('#upload,#resetSkin,[data-skin]').forEach(b => { b.disabled = !a; });
  $('#slim').checked = !!a?.slim;
  $('#capeBox').hidden = !(a?.capes?.length);
  $('#cape').replaceChildren(el('option', { value: '', textContent: 'Sem capa' }), ...(a?.capes || []).map(c => el('option', { value: c.id, textContent: c.alias, selected: c.on })));
  // O visualizador 3D só é carregado quando a aba Skin é aberta.
  if (!shown('skin')) return;
  if (!window.skinview3d) return loadViewer();
  try {
    viewer ||= new skinview3d.SkinViewer({ canvas: $('#viewer'), width: 320, height: 440 });
    viewer.animation ||= new skinview3d.WalkingAnimation();
    const url = a?.localSkin || a?.skin;
    url ? viewer.loadSkin(url, { model: a.slim ? 'slim' : 'default' })?.catch?.(() => toast('Não consegui carregar a skin.')) : viewer.loadSkin(blankSkin(), { model: 'default' });
  } catch { $('#viewer').hidden = true; }
}

const shown = id => $('#' + id).classList.contains('on');
let viewerScript;
function loadViewer() {
  if (viewerScript) return;
  viewerScript = el('script', { src: 'assets/skinview3d.bundle.js', onload: () => { drawSkin(); saveEnergy(); }, onerror: () => { $('#viewer').hidden = true; } });
  document.head.append(viewerScript);
}
/** Para as animações que ninguém está vendo (janela em segundo plano ou jogo aberto). */
function saveEnergy() {
  const away = document.hidden || !document.hasFocus() || !!S?.running;
  document.body.classList.toggle('idle', away);
  if (viewer) viewer.renderPaused = away || !shown('skin');
}
for (const ev of ['focus', 'blur', 'visibilitychange']) addEventListener(ev, saveEnergy);

/** O jogo escreve muito: o Console é redesenhado no máximo 4x por segundo e só quando aberto. */
let logTimer;
const drawLog = () => { logTimer = null; if (shown('console')) $('#log').textContent = logText; };

const loaderMc = {};
$('#newInstance').elements.loader.onchange = e => run(async () => {
  const l = e.target.value;
  if (l === 'forge' || l === 'neoforge') {
    $('#versions').replaceChildren();
    loaderMc[l] = await call('loaderVersions', l);
  }
  drawVersions();
});

function drawVersions() {
  const all = $('#snapshots').checked, only = loaderMc[$('#newInstance').elements.loader.value];
  $('#versions').replaceChildren(...versions.filter(v => only ? only.includes(v.id) : all || v.type === 'release').map(v => el('option', { value: v.id, textContent: v.id })));
}

$('#nav').onclick = e => {
  const v = e.target.dataset.v;
  if (!v) return;
  if (v === 'instances' && !versions.length) run(loadVersions);
  document.querySelectorAll('.view,#nav button').forEach(n => n.classList.toggle('on', n.id === v || n.dataset.v === v));
  if (v === 'skin') drawSkin();
  if (v === 'mods' && !$('#results').childElementCount) run(() => search());
  if (v === 'console' && logText) drawLog();
  saveEnergy();
};
$('#addMs').onclick = e => run(act('addMicrosoft'), e.currentTarget);
$('#localForm').onsubmit = e => { e.preventDefault(); run(async () => { await act('addLocal', $('#localName').value.trim())(); $('#localName').value = ''; }); };
$('#instance').onchange = e => run(act('useInstance', e.target.value));
$('#go').onclick = e => run(async () => {
  if (S.running) return call('stop');
  logText = '';
  await call('play', $('#server').value);
  await refresh();
}, e.currentTarget);
$('#newInstance').onsubmit = e => { e.preventDefault(); run(async () => { await act('createInstance', Object.fromEntries(new FormData(e.target)))(); toast('Instância criada.'); }, e.submitter); };
$('#snapshots').onchange = drawVersions;
document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => run(async () => {
  const skipped = await call('preset', b.dataset.preset);
  await refresh();
  toast(skipped.length ? 'Instalado. Sem versão compatível: ' + skipped.join(', ') : 'Pacote instalado.');
}, b));
const CATEGORIES = {
  mod: { adventure: 'Aventura', decoration: 'Decoração', equipment: 'Equipamentos', food: 'Comida', library: 'Bibliotecas', magic: 'Magia', mobs: 'Mobs', optimization: 'Otimização', storage: 'Armazenamento', technology: 'Tecnologia', transportation: 'Transporte', utility: 'Utilidades', worldgen: 'Mundo' },
  modpack: { adventure: 'Aventura', magic: 'Magia', multiplayer: 'Multiplayer', optimization: 'Otimização', quests: 'Missões', technology: 'Tecnologia', lightweight: 'Leve' },
  shader: { cartoon: 'Cartoon', fantasy: 'Fantasia', realistic: 'Realista', 'vanilla-like': 'Estilo vanilla' },
  resourcepack: { decoration: 'Decoração', realistic: 'Realista', simplistic: 'Simples', themed: 'Temático', 'vanilla-like': 'Estilo vanilla' },
};
let offset = 0, seq = 0;
function drawCategories() {
  $('#category').replaceChildren(el('option', { value: '', textContent: 'Todas as categorias' }),
    ...Object.entries(CATEGORIES[$('#type').value]).map(([value, textContent]) => el('option', { value, textContent })));
}
async function search(more) {
  const s = ++seq, type = $('#type').value;
  offset = more ? offset + 30 : 0;
  $('#more').hidden = true;
  const hits = await call('search', $('#query').value, type, { category: $('#category').value, sort: $('#sort').value, offset });
  if (s !== seq) return;
  const items = hits.map(h => el('div', { className: 'item' },
    h.icon ? el('img', { src: h.icon, alt: '', loading: 'lazy' }) : null,
    el('div', { className: 'inf' }, el('b', { textContent: h.title }), el('small', { textContent: h.description }), el('small', { textContent: h.downloads.toLocaleString('pt-BR') + ' downloads' })),
    btn('Instalar', async () => { await call('install', h.id, type); await refresh(); toast(h.title + ' instalado.'); })));
  if (more) $('#results').append(...items);
  else $('#results').replaceChildren(...(items.length ? items : [el('p', { className: 'muted', textContent: 'Nada encontrado para essa versão.' })]));
  $('#more').hidden = hits.length < 30;
}
$('#searchForm').onsubmit = e => { e.preventDefault(); run(() => search(), e.submitter); };
$('#type').onchange = () => { drawCategories(); run(() => search()); };
$('#category').onchange = $('#sort').onchange = () => run(() => search());
$('#more').onclick = e => run(() => search(true), e.currentTarget);
drawCategories();
document.querySelectorAll('[data-skin]').forEach(b => { b.onclick = () => run(act('defaultSkin', b.dataset.skin), b); });
async function checkUpdate() {
  const status = $('#updateStatus');
  status.textContent = 'Verificando…';
  let u;
  try { u = await call('checkUpdate'); }
  catch { status.textContent = 'Não consegui verificar. Confira sua internet e tente de novo.'; return; }
  status.textContent = u.newer ? `Nova versão disponível: ${u.latest}.` : 'Você está na última versão.';
  if (!u.newer) return;
  const d = $('#updateDialog');
  $('#updateText').textContent = `A versão ${u.latest} está disponível (você tem a ${u.current}). Ao escolher Sim, o download abre no navegador; depois é só fechar o launcher e abrir o arquivo baixado.`;
  d.returnValue = '';
  if (!d.open) d.showModal();
}
$('#updateDialog').onclose = e => { if (e.target.returnValue === 'yes') run(() => call('update')); };
$('#checkUpdate').onclick = e => run(checkUpdate, e.currentTarget);
$('#themes').onchange = e => { setTheme(e.target.value); run(act('theme', e.target.value)); };
$('#upload').onclick = e => run(act('setSkin', $('#slim').checked), e.currentTarget);
$('#resetSkin').onclick = e => run(act('resetSkin'), e.currentTarget);
$('#cape').onchange = e => run(act('setCape', e.target.value));
$('#settingsForm').oninput = () => { $('#ramValue').textContent = $('#settingsForm').elements.ram.value + ' MB'; };
$('#settingsForm').onsubmit = e => {
  e.preventDefault();
  const f = e.target.elements;
  run(async () => { await act('settings', { ram: f.ram.value, width: f.width.value, height: f.height.value, java: f.java.value.trim(), hide: f.hide.checked })(); toast('Configurações salvas.'); });
};
api.on('progress', p => {
  $('#bar').hidden = !p;
  if (!p) return;
  $('#barText').textContent = p.total ? `${p.label} ${p.done}/${p.total}` : p.label;
  p.total ? $('#barValue').value = p.done / p.total : $('#barValue').removeAttribute('value');
});
api.on('log', t => { logText = (logText + t).slice(-60000); logTimer ||= setTimeout(drawLog, 250); });
api.on('exit', msg => { if (msg) toast(msg); run(refresh); });

async function loadVersions() { versions = await call('versions'); drawVersions(); }
run(checkUpdate);
run(async () => { await refresh(); await loadVersions(); });
