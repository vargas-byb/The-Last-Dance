const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
const btn = (text, fn, cls = 'btn sm') => el('button', { type: 'button', className: cls, textContent: text, onclick: e => run(fn, e.currentTarget) });
const synced = new Set();
let formSaved, S, versions = [], viewer, logText = '';

let timer;
function toast(msg) { $('#toast').textContent = msg; $('#toast').classList.add('show'); clearTimeout(timer); timer = setTimeout(() => $('#toast').classList.remove('show'), 5000); }
async function run(fn, button) {
  if (button) button.disabled = true;
  try { await fn(); } catch (e) { toast(e.message); }
  if (button) button.disabled = false;
  if (button?.dataset.id) markInstalled();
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
    el('button', { type: 'button', onclick: () => run(act('useAccount', x.uuid)) }, head(x), el('span', {}, x.name, el('small', { textContent: x.type === 'msa' ? 'Microsoft' : 'Local' }))),
    el('button', { type: 'button', className: 'btn sm', textContent: '✕', title: `Remover ${x.name}`, ariaLabel: `Remover a conta ${x.name}`, onclick: e => run(async () => { if (confirm(`Remover a conta "${x.name}" deste launcher?`)) await act('removeAccount', x.uuid)(); }, e.currentTarget) }))));
  $('#who').textContent = a ? `Pronto para jogar, ${a.name}.` : 'Entre com a Microsoft ou crie um nick local para começar.';
  drawPicks();
  if (!launching) $('#go').textContent = S.running ? 'Fechar jogo' : 'Jogar';
  $('#nowName').textContent = i ? i.name : 'Sua primeira instância';
  $('#playInfo').textContent = i ? `Minecraft ${label(i)}. ${ago(i.lastPlayed)}.` : 'Escolha a versão e o loader na aba Instâncias.';
  $('.quick').hidden = !i;
  $('#instanceList').replaceChildren(...S.instances.map(x => {
    const on = x.id === S.instance;
    return el('article', { className: 'card inst' + (on ? ' on' : '') },
      el('div', { className: 'who' }, block(x), el('div', {}, el('b', { textContent: x.name }), el('small', { textContent: ago(x.lastPlayed) }))),
      el('div', { className: 'tags' }, el('span', { textContent: x.mc }), el('span', { textContent: LOADER_NAMES[x.loader] }), on ? el('span', { className: 'sel', textContent: 'Selecionada' }) : null),
      el('div', { className: 'row actions' },
        on ? null : btn('Usar', act('useInstance', x.id), 'btn sm pri'),
        btn('Mods', async () => { await act('useInstance', x.id)(); $('#nav [data-v=mods]').click(); await search(); }),
        btn('Abrir pasta', async () => { await act('useInstance', x.id)(); await call('openFolder'); }),
        btn('Apagar', async () => { if (confirm(`Apagar "${x.name}" com mundos e mods?`)) await act('deleteInstance', x.id)(); }, 'btn sm danger')));
  }));
  if (!S.instances.length) $('#instanceList').append(el('p', { className: 'muted', textContent: 'Nenhuma instância ainda. Escolha a versão acima e clique em Criar instância.' }));
  $('#target').textContent = i ? `Instalando em: ${i.name} (${label(i)})` : 'Crie uma instância para instalar mods. Modpacks criam a própria.';
  const f = $('#settingsForm').elements;
  f.ram.max = S.totalRam;
  const saved = JSON.stringify(['ram', 'width', 'height', 'java', 'hide'].map(k => S.settings[k]));
  if (saved !== formSaved) {
    formSaved = saved;
    for (const k of ['ram', 'width', 'height', 'java']) f[k].value = S.settings[k];
    f.hide.checked = S.settings.hide;
  }
  setTheme(S.settings.theme);
  document.querySelector(`#themes [value="${S.settings.theme}"]`).checked = true;
  $('#ramValue').textContent = f.ram.value + ' MB';
  $('#version').textContent = `Versão instalada: ${S.version}`;
  drawSkin();
  drawCapes();
  saveEnergy();
  await drawInstalled();
  markInstalled();
}

// Cada loader tem o seu bloco.
const BLOCKS = { vanilla: 'terra', fabric: 'endstone', quilt: 'stone', forge: 'netherrack', neoforge: 'netherrack' };
const block = i => el('span', { className: 'mini' }, el('span', { className: `cube ${BLOCKS[i.loader]}` }, el('i'), el('i'), el('i')));
function ago(time) {
  if (!time) return 'Ainda não jogada';
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 864e5);
  return days <= 0 ? 'Jogada hoje' : days === 1 ? 'Jogada ontem' : `Jogada há ${days} dias`;
}
function drawPicks() {
  const strip = $('#picks'), x = strip.scrollLeft;
  const add = text => el('button', { type: 'button', className: 'pick add', textContent: text, onclick: () => $('#nav [data-v=instances]').click() });
  strip.replaceChildren(...(S.instances.length ? [...S.instances.map(i => el('button', { type: 'button', className: 'pick' + (i.id === S.instance ? ' on' : ''), ariaPressed: String(i.id === S.instance), onclick: () => run(act('useInstance', i.id)) },
    block(i), el('span', {}, el('b', { textContent: i.name }), el('small', { textContent: label(i) }), el('small', { textContent: ago(i.lastPlayed) })))), add('+ Nova instância')]
    : [add('+ Criar a primeira instância')]));
  strip.scrollLeft = x;
}

/** Cabeça da skin (rosto + camada do chapéu) para a lista de contas. */
function head(a) {
  const c = el('canvas', { width: 8, height: 8, className: 'face' }), g = c.getContext('2d');
  const paint = img => { g.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8); g.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8); };
  const url = a.localSkin || a.skin;
  if (url) { const img = new Image(); img.onload = () => paint(img); img.src = url; } else paint(blankSkin());
  return c;
}

/** Personagem da tela Jogar. Só recarrega quando a skin muda. */
let hero, heroKey;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Passo de dança: quadril, braços alternados e cabeça no ritmo. */
function dance(player, time) {
  if (starting) return cheer(player, time);
  const t = time * 4.2, s = Math.sin(t), k = player.skin;
  player.position.y = Math.abs(Math.cos(t)) * 1.2 - .6;
  player.position.x = s * 1.6;
  player.rotation.y = .25 + Math.sin(t / 4) * .5;
  k.body.rotation.z = -s * .06;
  k.head.rotation.z = s * .14; k.head.rotation.x = Math.abs(s) * .12;
  k.leftArm.rotation.x = -1.2 - s * 1.1; k.leftArm.rotation.z = .25;
  k.rightArm.rotation.x = -1.2 + s * 1.1; k.rightArm.rotation.z = -.25;
  k.leftLeg.rotation.x = Math.max(0, s) * -.45; k.rightLeg.rotation.x = Math.max(0, -s) * -.45;
}
/** Comemoração enquanto o jogo abre: pulos, braços para cima e uma volta. */
function cheer(player, time) {
  const hop = Math.abs(Math.sin(time * 6)), k = player.skin;
  player.position.set(0, hop * 2.5 - .6, 0);
  player.rotation.y = time * 2.5;
  k.body.rotation.z = k.head.rotation.z = 0; k.head.rotation.x = -.2;
  k.leftArm.rotation.set(-2.9, 0, .35 + hop * .2); k.rightArm.rotation.set(-2.9, 0, -.35 - hop * .2);
  k.leftLeg.rotation.x = k.rightLeg.rotation.x = 0;
}

let launching = false;
// Do clique em Jogar até o menu do Minecraft aparecer: o personagem segue comemorando.
let starting = false;
/** Luzes, personagem e botão entram em clima de show enquanto o jogo é preparado. */
function setLaunching(on) {
  launching = on;
  if (on) starting = true;
  document.body.classList.toggle('launching', on);
  $('#go').style.removeProperty('--p');
  if (on) $('#go').textContent = 'Abrindo...';
}

function drawHero() {
  if (!window.skinview3d) return loadViewer();
  try {
    if (!hero) {
      hero = new skinview3d.SkinViewer({ canvas: $('#heroSkin'), width: 300, height: 400 });
      hero.animation = calm ? new skinview3d.IdleAnimation() : new skinview3d.FunctionAnimation(dance);
      hero.zoom = .8;
      hero.controls.enableZoom = false;
    }
    const a = account(), url = a?.localSkin || a?.skin, key = `${url} ${a?.slim}`;
    if (key === heroKey) return;
    heroKey = key;
    const done = () => hero.render();
    const loading = url ? hero.loadSkin(url, { model: a.slim ? 'slim' : 'default' }) : hero.loadSkin(blankSkin(), { model: 'default' });
    loading?.then ? loading.then(done, () => toast('Não consegui carregar a skin.')) : done();
  } catch { $('#heroSkin').hidden = true; }
}

// Um grupo por tópico de temas.js.
$('#themes').append(...TOPICOS.map(t => el('fieldset', {}, el('legend', { textContent: t.nome }), ...t.temas.map(x => {
  const swatch = el('span', { className: 'swatch' }, el('i'), el('i'), el('i'));
  swatch.dataset.theme = x.id;
  return el('label', { className: 'theme' }, el('input', { type: 'radio', name: 'theme', value: x.id }), swatch, el('b', { textContent: x.nome }), el('small', { textContent: x.desc }));
}))));

/** Globo de espelhos em pixels, como o do logo. Gira deslocando o brilho entre as pastilhas. */
let spin = 0;
function drawBall() {
  const g = $('#ball').getContext('2d');
  g.clearRect(0, 0, 24, 24);
  const ball = getComputedStyle(document.documentElement).getPropertyValue('--ball');
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const dx = (x - 11.5) / 12, dy = (y - 11.5) / 12, d = dx * dx + dy * dy;
    if (d > 1) continue;
    const u = Math.floor((Math.asin(dx / Math.sqrt(1 - dy * dy || 1)) * 5) + spin);
    const spark = ((u * 7 + y * 13) % 11 + 11) % 11 === 0;
    const light = spark ? 96 : 24 + 38 * Math.sqrt(1 - d) - dx * 12 - dy * 12 + (((u + y) % 2) ? 7 : 0);
    g.fillStyle = `hsl(${ball} ${spark ? 60 : 14}% ${light}%)`;
    g.fillRect(x, y, .9, .9);
  }
}
drawBall();
setInterval(() => { if (!calm && shown('play') && !document.body.classList.contains('idle')) { spin++; drawBall(); } }, 320);
// Piso: algumas pastilhas acendem em tempos diferentes.
for (let n = 0; n < 80; n++) {
  const tile = el('i');
  if (n % 3 === 0 || n % 7 === 0) { tile.className = 'lit l' + (n % 3); tile.style.animationDelay = `-${(n * 37 % 50) / 10}s`; }
  $('#floor').append(tile);
}

let installedFiles = new Set();
async function drawInstalled() {
  const list = await call('installed');
  installedFiles = new Set(list.map(m => m.file.replace('.disabled', '')));
  $('#installedTitle').textContent = `Instalados nesta instância (${list.length})`;
  $('#installed').replaceChildren(...(list.length ? list.map(m => el('div', { className: 'item' },
    el('div', { className: 'inf' }, m.file.replace('.disabled', ''), el('small', { textContent: m.on ? 'Ativado' : 'Desativado' })),
    btn(m.on ? 'Desativar' : 'Ativar', async () => { await call('toggle', m.type, m.file); await drawInstalled(); }),
    btn('Remover', async () => { await call('remove', m.type, m.file); await drawInstalled(); markInstalled(); })))
    : [el('p', { className: 'muted', textContent: 'Nada instalado ainda.' })]));
}

$('#updateMods').onclick = e => run(async () => {
  const r = await call('updateMods');
  await drawInstalled(); markInstalled();
  toast((r.updated ? `Mods atualizados: ${r.updated}.` : 'Nenhum mod novo para atualizar.') + (r.failed.length ? ` Falharam: ${r.failed.join(', ')}` : ''));
}, e.currentTarget);

/** Marca na busca o que já está na instância selecionada. */
function markInstalled() {
  const done = current()?.projects || {};
  document.querySelectorAll('#results [data-id]').forEach(b => {
    const has = installedFiles.has(done[b.dataset.id]);
    b.textContent = has ? '✓ Instalado' : 'Instalar';
    b.disabled = has;
  });
}

/** Boneco roxo para quem ainda não escolheu skin. */
function blankSkin() {
  const c = el('canvas', { width: 64, height: 64 }), g = c.getContext('2d');
  g.fillStyle = '#7a5cb8'; g.fillRect(0, 0, 64, 64);
  g.clearRect(32, 0, 32, 16); g.clearRect(0, 32, 64, 16); g.clearRect(0, 48, 16, 16); g.clearRect(48, 48, 16, 16);
  g.fillStyle = '#f6f1ff'; g.fillRect(9, 11, 2, 2); g.fillRect(13, 11, 2, 2);
  return c;
}
function drawSkin() {
  drawHero();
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
  if (a?.capes?.some(c => !c.url) && !synced.has(a.uuid)) { synced.add(a.uuid); run(act('syncProfile')); }
  if (!window.skinview3d) return loadViewer();
  try {
    viewer ||= new skinview3d.SkinViewer({ canvas: $('#viewer'), width: 320, height: 440 });
    viewer.animation ||= animation();
    const url = a?.localSkin || a?.skin;
    url ? viewer.loadSkin(url, { model: a.slim ? 'slim' : 'default' })?.catch?.(() => toast('Não consegui carregar a skin.')) : viewer.loadSkin(blankSkin(), { model: 'default' });
    const cape = equipped()?.url || a?.capes?.find(c => c.on)?.url;
    cape ? viewer.loadCape(cape)?.catch?.(() => toast('Não consegui carregar a capa.')) : viewer.resetCape();
  } catch { $('#viewer').hidden = true; }
}

let anim = 'walk';
const animation = () => new skinview3d[{ idle: 'IdleAnimation', walk: 'WalkingAnimation', run: 'RunningAnimation' }[anim]]();
$('#anim').onclick = e => {
  if (!e.target.dataset.a) return;
  anim = e.target.dataset.a;
  for (const b of $('#anim').children) b.classList.toggle('on', b === e.target);
  if (viewer) viewer.animation = animation();
};
const shown = id => $('#' + id).classList.contains('on');
let viewerScript;
function loadViewer() {
  if (viewerScript) return;
  viewerScript = el('script', { src: 'assets/skinview3d.bundle.js', onload: () => { drawSkin(); drawCapes(); saveEnergy(); }, onerror: () => { $('#viewer').hidden = $('#heroSkin').hidden = true; } });
  document.head.append(viewerScript);
}
/** Para as animações que ninguém está vendo (janela em segundo plano ou jogo aberto). */
function saveEnergy() {
  // Enquanto o jogo abre, a janela dele rouba o foco: só pausa se o launcher sumir da tela.
  const away = document.hidden || (!starting && (!document.hasFocus() || !!S?.running));
  document.body.classList.toggle('idle', away);
  if (viewer) viewer.renderPaused = away || !shown('skin');
  if (capeViewer) capeViewer.renderPaused = away || !shown('cosmetics');
  if (hero) hero.renderPaused = away || !shown('play');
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
  if (v === 'mods' && (!$('#results').childElementCount || searched !== targetKey())) run(() => search());
  if (v === 'console' && logText) drawLog();
  if (v === 'media') run(() => feedAt ? syncFeed() : loadFeed());
  saveEnergy();
};
$('#addMs').onclick = e => run(act('addMicrosoft'), e.currentTarget);
$('#localForm').onsubmit = e => { e.preventDefault(); run(async () => { await act('addLocal', $('#localName').value.trim())(); $('#localName').value = ''; }); };
document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => $(`#nav [data-v=${b.dataset.go}]`).click(); });
$('#playFolder').onclick = e => run(() => call('openFolder'), e.currentTarget);
// Lembra o último servidor e deixa o Enter abrir o jogo.
try { $('#server').value = localStorage.getItem('server') || ''; } catch {}
$('#server').oninput = e => { try { localStorage.setItem('server', e.target.value); } catch {} };
$('#server').onkeydown = e => { if (e.key === 'Enter' && !S.running) $('#go').click(); };
$('#go').onclick = e => run(async () => {
  if (S.running) return call('stop');
  logText = '';
  setLaunching(true);
  try { await call('play', $('#server').value); }
  catch (err) { starting = false; throw err; }
  finally { setLaunching(false); $('#go').textContent = S.running ? 'Fechar jogo' : 'Jogar'; }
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
let offset = 0, seq = 0, searched;
const targetKey = () => current() && `${current().mc} ${current().loader}`;
function drawCategories() {
  $('#category').replaceChildren(el('option', { value: '', textContent: 'Todas as categorias' }),
    ...Object.entries(CATEGORIES[$('#type').value]).map(([value, textContent]) => el('option', { value, textContent })));
}
async function search(more) {
  const s = ++seq, type = $('#type').value;
  const from = more ? offset + 30 : 0;
  searched = targetKey();
  $('#more').hidden = true;
  if (!more) $('#results').replaceChildren(...Array.from({ length: 6 }, () => el('div', { className: 'item skeleton' })));
  let hits;
  try { hits = await call('search', $('#query').value, type, { category: $('#category').value, sort: $('#sort').value, offset: from }); }
  catch (e) { if (s === seq && !more) $('#results').replaceChildren(el('p', { className: 'muted', textContent: 'A busca falhou. Confira a internet e clique em Buscar.' })); throw e; }
  if (s !== seq) return;
  offset = from;
  const items = hits.map(h => {
    const install = btn('Instalar', async () => { await call('install', h.id, type); await refresh(); toast(h.title + ' instalado.'); }, 'btn sm pri');
    // Modpack cria uma instância nova, então não há o que marcar.
    if (type !== 'modpack') install.dataset.id = h.id;
    return el('article', { className: 'item' },
      h.icon ? el('img', { src: h.icon, alt: '', loading: 'lazy' }) : el('span', { className: 'noicon' }),
      el('div', { className: 'inf' }, el('b', { textContent: h.title }), el('small', { textContent: h.description })),
      el('footer', {}, el('small', { textContent: h.downloads.toLocaleString('pt-BR', { notation: 'compact' }) + ' downloads' }), install));
  });
  if (more) $('#results').append(...items);
  else $('#results').replaceChildren(...(items.length ? items : [el('p', { className: 'muted', textContent: type === 'mod' && current()?.loader === 'vanilla' ? 'Instâncias Vanilla não aceitam mods. Crie uma com Fabric, Quilt, Forge ou NeoForge.' : 'Nada encontrado para essa versão.' })]));
  markInstalled();
  $('#more').hidden = hits.length < 30;
}
$('#searchForm').onsubmit = e => { e.preventDefault(); run(() => search(), e.submitter); };
$('#type').onchange = () => { drawCategories(); run(() => search()); };
$('#category').onchange = $('#sort').onchange = () => run(() => search());
$('#more').onclick = e => run(() => search(true), e.currentTarget);
drawCategories();
document.querySelectorAll('[data-skin]').forEach(b => { b.onclick = () => run(act('defaultSkin', b.dataset.skin), b); });
$('#upload').onclick = e => run(act('setSkin', $('#slim').checked), e.currentTarget);
$('#resetSkin').onclick = e => run(act('resetSkin'), e.currentTarget);
$('#cape').onchange = e => run(act('setCape', e.target.value));
$('#themes').onchange = e => { setTheme(e.target.value); drawBall(); run(act('theme', e.target.value)); };
$('#ramPresets').onclick = e => {
  const f = $('#settingsForm').elements;
  if (!e.target.dataset.mb) return;
  f.ram.value = Math.min(e.target.dataset.mb, S.totalRam);
  $('#ramValue').textContent = f.ram.value + ' MB';
};
$('#settingsForm').oninput = () => { $('#ramValue').textContent = $('#settingsForm').elements.ram.value + ' MB'; };
$('#settingsForm').onsubmit = e => {
  e.preventDefault();
  const f = e.target.elements;
  run(async () => { await act('settings', { ram: f.ram.value, width: f.width.value, height: f.height.value, java: f.java.value.trim(), hide: f.hide.checked })(); toast('Configurações salvas.'); });
};
const when = d => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
let lastPost = null, feedSeq = 0, feedAt = 0;
function postCard(p) {
  const src = 'data:image/jpeg;base64,' + p.image;
  const box = el('div', { className: 'comments', hidden: true }), list = el('div');
  const input = el('input', { placeholder: 'Escreva um comentário', maxLength: 300, required: true });
  const drawComments = async () => {
    const all = await call('comments', p.id);
    count.textContent = `Comentários (${all.length})`;
    list.replaceChildren(...all.map(c => el('p', {}, el('b', { textContent: c.author + ' ' }), c.body)));
  };
  const like = btn('', async () => { Object.assign(p, await call('like', p.id)); drawLike(); });
  const drawLike = () => { like.textContent = `${p.liked ? '♥' : '♡'} ${p.likes}`; like.classList.toggle('pri', p.liked); like.setAttribute('aria-pressed', p.liked); };
  drawLike();
  const count = btn(`Comentários (${p.comments})`, async () => { box.hidden = !box.hidden; if (!box.hidden) await drawComments(); });
  box.append(list, el('form', { className: 'row', onsubmit: e => { e.preventDefault(); run(async () => { await call('comment', p.id, input.value); input.value = ''; await drawComments(); }, e.submitter); } },
    Object.assign(input, { className: 'grow' }), el('button', { className: 'btn sm', textContent: 'Enviar' })));
  const card = el('article', { className: 'post' },
    el('div', { className: 'who' }, el('i', { textContent: p.author[0].toUpperCase() }), el('div', {}, el('b', { textContent: p.author }), el('small', { textContent: when(p.created_at) }))),
    p.title ? el('h3', { textContent: p.title }) : null,
    el('button', { type: 'button', className: 'photo', title: 'Ampliar foto', onclick: () => { $('#zoom img').src = src; $('#zoom').showModal(); } },
      el('img', { src, alt: p.title || 'Foto de ' + p.author, loading: 'lazy' })),
    p.body ? el('p', { textContent: p.body }) : null,
    el('div', { className: 'row' }, like, count, p.mine ? btn('Apagar', async () => { if (confirm('Apagar este post?')) { await call('deletePost', p.id); card.remove(); } }) : null),
    box);
  card.post = p.id;
  // Atualiza curtidas e comentários sem recriar o cartão (não perde o que está sendo digitado).
  card.sync = async n => {
    const mudou = n.comments !== p.comments;
    Object.assign(p, n); drawLike(); count.textContent = `Comentários (${p.comments})`;
    if (mudou && !box.hidden) await drawComments();
  };
  return card;
}
/** Com a aba aberta, traz o que os outros publicaram, curtiram, comentaram ou apagaram. */
async function syncFeed() {
  if (!$('#media').classList.contains('on') || document.hidden) return;
  if (!feedAt) return loadFeed();
  const s = feedSeq, agora = await call('feedNovo');
  if (s !== feedSeq) return;
  const cards = [...$('#feed').children].filter(c => c.post);
  const topo = cards[0]?.post || 0, novos = agora.filter(n => n.id > topo).length;
  if (novos > 8 || (novos && !cards.length)) return loadFeed();
  const fim = agora.length < 100 ? 0 : agora[agora.length - 1].id;
  for (const c of cards) {
    const n = agora.find(x => x.id === c.post);
    if (n) await c.sync(n); else if (c.post >= fim) c.remove();
  }
  if (!novos) return;
  const posts = await call('feed', null);
  if (s === feedSeq) $('#feed').prepend(...posts.filter(p => p.id > topo).map(postCard));
}
setInterval(() => syncFeed().catch(() => {}), 15000);
async function loadFeed(more) {
  const s = ++feedSeq;
  const posts = await call('feed', more ? lastPost : null);
  if (s !== feedSeq) return;
  if (!more) feedAt = Date.now();
  if (posts.length) lastPost = posts[posts.length - 1].id;
  const cards = posts.map(postCard);
  if (more) $('#feed').append(...cards);
  else $('#feed').replaceChildren(...(cards.length ? cards : [el('p', { className: 'muted', textContent: 'Nenhuma foto ainda. Publique a primeira!' })]));
  $('#morePosts').hidden = posts.length < 8;
}
$('#pickPhoto').onclick = e => run(async () => {
  const src = await call('pickPhoto');
  if (src) showPreview(src);
}, e.currentTarget);
function showPreview(src) {
  $('#preview').src = src || '';
  $('#preview').hidden = !src;
  $('#pickText').hidden = !!src;
}
$('#postForm').onsubmit = e => {
  e.preventDefault();
  const f = e.target;
  run(async () => {
    await call('publish', f.elements.title.value, f.elements.body.value);
    f.reset(); showPreview();
    toast('Publicado!');
    await loadFeed();
  }, e.submitter);
};
$('#reload').onclick = e => run(() => loadFeed(), e.currentTarget);
$('#morePosts').onclick = e => run(() => loadFeed(true), e.currentTarget);
$('#zoom').onclick = () => $('#zoom').close();
api.on('progress', p => {
  if (launching && p?.total) {
    const pct = Math.floor(p.done / p.total * 100);
    $('#go').style.setProperty('--p', pct + '%');
    $('#go').textContent = `Preparando ${pct}%`;
  }
  // Na tela Jogar o próprio botão mostra o andamento.
  $('#bar').hidden = !p || (launching && !!p.total && shown('play'));
  if (!p) return;
  $('#barText').textContent = p.total ? `${p.label} ${p.done}/${p.total}` : p.label;
  p.total ? $('#barValue').value = p.done / p.total : $('#barValue').removeAttribute('value');
});
$('#copyLog').onclick = () => run(async () => { await navigator.clipboard.writeText(logText); toast('Registro copiado.'); });
$('#clearLog').onclick = () => { logText = ''; $('#log').textContent = ''; };
api.on('log', t => { if (starting && t.includes('Sound engine started')) { starting = false; saveEnergy(); } logText = (logText + t).slice(-60000); logTimer ||= setTimeout(drawLog, 250); });
api.on('exit', msg => { starting = false; if (msg) toast(msg); run(refresh); });

async function loadVersions() { versions = await call('versions'); drawVersions(); }
async function checkUpdate(manual) {
  const status = $('#updateStatus');
  if (manual) status.textContent = 'Verificando...';
  let u;
  try { u = await call('checkUpdate'); }
  catch (e) { if (manual) status.textContent = e.message; return; }
  status.textContent = u.newer ? `Nova versão disponível: ${u.latest}` : manual ? 'Você já está na versão mais recente.' : '';
  if (!u.newer) return;
  $('#updateText').textContent = `A versão ${u.latest} está disponível (você tem a ${u.current}).`;
  $('#updateDialog').returnValue = '';
  $('#updateDialog').showModal();
}
$('#checkUpdate').onclick = e => run(() => checkUpdate(true), e.currentTarget);
$('#updateDialog').onclose = () => { if ($('#updateDialog').returnValue === 'yes') run(() => call('update')); };
run(() => checkUpdate());
run(async () => { await refresh(); await startVirada(); await loadVersions(); });
