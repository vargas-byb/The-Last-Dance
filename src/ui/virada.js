// Contagem da virada, festa à meia-noite e a aba Cosméticos.
let V, skew = 0, unlocked = false, capeViewer;
const equipped = () => unlocked ? V.capas.find(c => c.id === S.capas[S.account]) : null;

async function startVirada() {
  V = await call('virada');
  for (const c of V.capas) c.imgs = c.frames && await Promise.all(c.frames.map(src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = src; })));
  setInterval(animar, 100);
  skew = V.agora - Date.now();
  tick();
}
function tick() {
  const left = V.meiaNoite - (Date.now() + skew);
  if (left <= 0) return unlock();
  const t = Math.ceil(left / 1000), two = n => String(n).padStart(2, '0');
  $('#countdown').hidden = false;
  $('#countdownTime').textContent = `${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`;
  setTimeout(tick, left % 1000 || 1000);
}
function unlock() {
  unlocked = true;
  $('#countdown').hidden = true;
  $('#navCosmetics').hidden = false;
  drawCapes(); drawSkin();
  if (!S.festejou) party();
}
function drawCapes() {
  if (!unlocked) return;
  // Todo mundo ganha a capa de Ano Novo já equipada, também em conta adicionada depois.
  if (S.account && S.capas[S.account] === undefined) { S.capas[S.account] = 'virada'; run(act('cosmetico', 'virada')); }
  const on = S.capas[S.account] || '';
  $('#capeHelp').textContent = S.account ? 'Escolha a capa que você quer usar.' : 'Adicione uma conta para equipar uma capa.';
  $('#capeList').replaceChildren(...[...V.capas.filter(c => !c.donos || (account()?.type === 'msa' && c.donos.includes(S.account))), { id: '', nome: 'Sem capa', desc: 'Volta à capa da sua conta' }].map(c =>
    el('button', { type: 'button', className: 'cape' + (on === c.id ? ' on' : ''), disabled: !S.account, onclick: () => run(act('cosmetico', c.id)) },
      c.url ? el('span', { className: 'face', style: `background-image:url(${c.url})` }) : el('span', { className: 'face' }),
      el('b', { textContent: c.nome }), el('small', { textContent: c.desc }))));
  if (!shown('cosmetics')) return;
  if (!window.skinview3d) return loadViewer();
  if (!capeViewer) {
    capeViewer = new skinview3d.SkinViewer({ canvas: $('#capeViewer'), width: 300, height: 420 });
    capeViewer.playerWrapper.rotation.y = Math.PI * .85; // de costas, para ver a capa
    capeViewer.animation = new skinview3d.WalkingAnimation();
  }
  const a = account(), url = a?.localSkin || a?.skin, cape = equipped()?.url;
  capeViewer.loadSkin(url || blankSkin(), { model: url && a.slim ? 'slim' : 'default' });
  cape ? capeViewer.loadCape(cape) : capeViewer.resetCape();
}

/** Troca o quadro da capa animada nos bonecos que estão na tela. */
function animar() {
  const c = equipped();
  if (!c?.imgs || document.body.classList.contains('idle')) return;
  const img = c.imgs[Math.floor(Date.now() / 100) % c.imgs.length];
  for (const [v, aba] of [[capeViewer, 'cosmetics'], [viewer, 'skin'], [hero, 'play']]) if (v && shown(aba)) v.loadCape(img);
}

function party() {
  const box = $('#party'), c = $('#fireworks'), g = c.getContext('2d');
  box.hidden = false;
  c.width = innerWidth; c.height = innerHeight;
  const cores = ['#ffd646', '#ff7ac8', '#7dffb0', '#8fd0ff', '#ffffff'];
  let parts = [], last = 0;
  const frame = now => {
    if (box.hidden) return;
    if (now - last > 420) {
      last = now;
      const x = Math.random() * c.width, y = Math.random() * c.height * .6, cor = cores[Math.random() * cores.length | 0];
      for (let i = 0; i < 70; i++) { const a = i / 70 * 2 * Math.PI, v = 1.5 + Math.random() * 3.5; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, cor }); }
    }
    g.clearRect(0, 0, c.width, c.height);
    parts = parts.filter(p => (p.life -= .014) > 0);
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vx *= .97; p.vy = p.vy * .97 + .05; g.globalAlpha = p.life; g.fillStyle = p.cor; g.fillRect(p.x, p.y, 4, 4); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
const closeParty = () => { $('#party').hidden = true; S.festejou = true; run(() => call('festejou')); };
$('#partyClose').onclick = closeParty;
$('#partyGo').onclick = () => { closeParty(); $('#nav [data-v=cosmetics]').click(); drawCapes(); };
$('#nav').addEventListener('click', () => setTimeout(drawCapes));
