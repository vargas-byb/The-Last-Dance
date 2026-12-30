// HUD do EvergreenHUD: um arquivo por item em config/huds. O jogador move e desliga no editor (Shift direito).
const fs = require('fs'), path = require('path');
const BASE = 'org.polyfrost.evergreenhud.client.hud.';
// canto da tela e distância até ele, em pontos da interface; o que o jogador mudar fica.
const ITEMS = {
  fps: ['FpsHud', 'TopLeft', 4, 4],
  coords: ['PositionHud', 'TopLeft', 4, 22],
  direcao: ['direction.DirectionHud', 'TopCenter', 0, 4],
  ping: ['PingHud', 'TopLeft', 4, 74],
  cps: ['CpsHud', 'TopLeft', 4, 92],
  teclas: ['keystrokes.KeystrokesHud', 'TopLeft', 4, 130],
  armadura: ['ArmorHud', 'CenterRight', 4, 0],
  efeitos: ['potion.PotionEffectsHud', 'TopRight', 4, 30],
};
// texto, fundo, destaque
const T = {
  lastdance: ['#f3f0ff', '#1a1129', '#8b5cf6'],
  dark: ['#f2f2f2', '#101010', '#8a8a92'],
  light: ['#141417', '#ececf0', '#55555e'],
};
const color = (hex, a = 255) => ({ value: [...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), a], class: 'org.polyfrost.compose.render.PolyColor' });
// Nos itens do HUD a cor é um número ARGB; só o themes.json usa o objeto PolyColor.
const argb = (hex, a = 255) => (a << 24) | parseInt(hex.slice(1), 16);
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const write = (f, data) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(data, null, 2)); };

function configure(gameDir, theme) {
  const config = path.join(gameDir, 'config'), [text, bg, accent] = T[theme] || T.lastdance;
  const registry = path.join(config, 'hud-registry.json'), marca = path.join(config, 'thelastdance-hud');
  const first = !fs.existsSync(marca);
  for (const [id, [cls, section, relativeX, relativeY]] of Object.entries(ITEMS)) {
    const file = path.join(config, 'huds', `tld-${id}.json`);
    const data = first ? { hudClass: BASE + cls, section: { class: 'org.polyfrost.oneconfig.api.hud.v1.Section', value: section }, relativeX, relativeY, posSchema: 1 } : read(file);
    if (data) write(file, { ...data, textColor: argb(text), bgColor: argb(bg, 200), showBackground: data.showBackground ?? true });
  }
  if (first) {
    // O HUD de música vem ligado no mod; marcado como conhecido, ele não é criado.
    const r = read(registry) || {};
    write(registry, { ...r, knownHuds: [...new Set([...(r.knownHuds || []), BASE + 'media.MediaHud'])] });
    fs.writeFileSync(marca, '1');
  }
  const themes = path.join(config, 'themes.json');
  write(themes, { ...read(themes), accentColor: color(accent) });
  // O Hotbar Momentum já desliza a seleção; o Smooth GUI fica só com a abertura das telas.
  const gui = path.join(config, 'smoothgui.json');
  write(gui, { ...read(gui), smoothHotbar: false });
}
module.exports = { configure, ITEMS };
