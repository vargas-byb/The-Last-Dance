// Bancada, fornalha, criativo, tooltips e fundos de menu nas cores do tema, repintados a partir do jar do jogador.
const png = require('./png');
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
// painel, borda, slot, luz, sombra, faixa dos títulos (o texto do jogo é cinza escuro)
const T = {
  lastdance: ['#1a1129', '#e9e3a6', '#2e2147', '#5b4488', '#0b0713', '#cdbdf0'],
  dark: ['#101010', '#8a8a92', '#232327', '#4a4a52', '#000000', '#c8c8ce'],
  light: ['#ececf0', '#141417', '#c9c9d1', '#ffffff', '#8a8a94', '#ececf0'],
};
const PANEL = 0xc6, GREY = { 0x00: 1, 0x8b: 2, 0xff: 3, 0x37: 4, 0x55: 4, [PANEL]: 0 };
const GUI = 'assets/minecraft/textures/gui/';

/** Troca os cinzas do jogo pelas cores do tema; ícones coloridos (chama, setas) ficam. */
function paint(img, colors, titles) {
  const { w, px } = img, k = w / 256;
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b, a] = px.subarray(i, i + 4);
    if (!a || r !== g || g !== b) continue;
    const y = Math.floor(i / 4 / w) / k;
    // Faixa clara atrás do nome da tela (y 4–15) e de "Inventário" (y 71–82).
    const n = r === PANEL && titles && ((y >= 4 && y < 16) || (titles > 1 && y >= 71 && y < 82)) ? 5 : GREY[r];
    if (n !== undefined) px.set(hex(colors[n]), i);
  }
  return img;
}

const solid = (color, alpha) => {
  const px = Buffer.alloc(16 * 16 * 4);
  for (let i = 0; i < px.length; i += 4) px.set([...hex(color), alpha], i);
  return { w: 16, h: 16, px };
};

/** zip: jar do jogo aberto. write(caminho, dados) grava dentro do pacote. */
function apply(zip, theme, write) {
  const c = T[theme] || T.lastdance;
  for (const e of zip.getEntries()) {
    const name = e.entryName;
    if (!name.startsWith(GUI) || !name.endsWith('.png')) continue;
    const f = name.slice(GUI.length);
    // Inventário e baú já têm textura própria em src/tela.
    const window = f.startsWith('container/') && !['container/inventory.png', 'container/generic_54.png'].includes(f);
    const sprite = f.startsWith('sprites/container/') || f.startsWith('sprites/recipe_book/') || f === 'recipe_book.png';
    if (!window && !sprite) continue;
    try {
      const titles = !window ? 0 : f.startsWith('container/creative_inventory/') ? 1 : 2;
      write(name, png.write(paint(png.read(e.getData()), c, titles)));
    } catch {} // textura num formato diferente fica como no jogo
  }
  for (const [f, alpha] of [['menu_background', 150], ['inworld_menu_background', 165], ['menu_list_background', 110], ['inworld_menu_list_background', 110]])
    write(`${GUI}${f}.png`, png.write(solid(c[4] === '#8a8a94' ? '#141417' : c[0], alpha)));
  const tip = (name, color, border) => {
    const px = Buffer.alloc(100 * 100 * 4);
    for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) {
      const d = Math.min(x, y, 99 - x, 99 - y);
      if (border ? d === 9 : d >= 8) px.set([...hex(color), border ? 255 : 240], (y * 100 + x) * 4);
    }
    write(`${GUI}sprites/tooltip/${name}.png`, png.write({ w: 100, h: 100, px }));
    write(`${GUI}sprites/tooltip/${name}.png.mcmeta`, Buffer.from(JSON.stringify({ gui: { scaling: { type: 'nine_slice', width: 100, height: 100, border: 10 } } })));
  };
  // Tooltip escuro em todos os temas, porque o texto do jogo é claro.
  tip('background', theme === 'light' ? '#141417' : c[0]);
  tip('frame', theme === 'light' ? '#c9c9d1' : c[1], true);
}
module.exports = { apply };
