// Tela inicial do servidor: FancyMenu + pacote de recursos, nas cores do tema do launcher.
const fs = require('fs'), path = require('path');
const AdmZip = require('adm-zip');
const mods = require('./mods');
const cores = require('./cores');
const hud = require('./hud');
// HUD e animações. Se algum faltar no Modrinth, o jogo abre sem ele.
const VISUAL = ['evergreenhud', 'smooth-gui', 'hotbar-momentum', 'drippy-loading-screen'];
const ART = path.join(__dirname, '..', 'tela');
const SERVER = 'substrate-chronicle.tun.ply.gg:25565';

const HUD = [...['hotbar', 'hotbar_selection', 'hotbar_offhand_left', 'hotbar_offhand_right'].map(n => `sprites/hud/${n}.png`),
  'container/inventory.png', 'container/generic_54.png'];
const write = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); };
const copy = (from, to) => write(to, fs.readFileSync(from)); // readFileSync também lê de dentro do app.asar
const block = (name, props) => `${name} {\n${Object.entries(props).map(([k, v]) => `  ${k} = ${v}`).join('\n')}\n}\n`;
// 80% da largura da tela (onde o fundo desenha o globo), menos metade do boneco.
const sobHolofote = '{"placeholder":"calc","values":{"decimal":"false","expression":"{"placeholder":"guiwidth"}*0.8-30"}}';
const asset = f => `[source:local]/config/fancymenu/assets/tld/${f}`;
const at = (anchor_point, x, y, width, height) => ({ anchor_point, x, y, width, height, sticky_anchor: false });

function layout(boneco) {
  const el = (type, id, props) => block('element', { element_type: type, instance_identifier: id, ...props });
  const vanilla = (id, props) => block('vanilla_button', { element_type: 'vanilla_button', instance_identifier: id, ...props });
  const hidden = ['mc_titlescreen_singleplayer_button', 'mc_titlescreen_multiplayer_button', 'mc_titlescreen_realms_button',
    'mc_titlescreen_language_button', 'mc_titlescreen_accessibility_button',
    'minecraft_logo_widget', 'minecraft_splash_widget', 'minecraft_realms_notification_icons_widget',
    '466370']; // ícone de amigos: o FancyMenu o identifica pela posição numa tela 1000x1000
  return ['type = fancymenu_layout\n',
    block('layout-meta', { identifier: 'title_screen', is_enabled: true, render_custom_elements_behind_vanilla: false }),
    block('menu_background', { instance_identifier: 'tld_fundo', background_type: 'image', image_path: asset('fundo.apng') }),
    el('image', 'tld_titulo', { source: asset('titulo.png'), ...at('mid-left', 24, -100, 170, 64) }),
    ...(boneco ? [el('player_entity_v2', 'tld_boneco', { copy_client_player: true, head_follows_mouse: true, body_follows_mouse: false, ...at('bottom-left', 0, -150, 60, 120), advanced_posx: sobHolofote })] : []),
    el('custom_button', 'tld_entrar', {
      label: 'Entrar no servidor', ...at('mid-left', 24, -22, 170, 26),
      backgroundnormal: asset('entrar.png'), backgroundhovered: asset('entrar_hover.png'), nine_slice_custom_background: true,
      button_element_executable_block_identifier: 'tld_bloco',
      '[executable_block:tld_bloco][type:generic]': '[executables:tld_acao;]',
      '[executable_action_instance:tld_acao][action_type:joinserver]': SERVER,
    }),
    vanilla('mc_titlescreen_options_button', at('mid-left', 24, 10, 83, 20)),
    vanilla('mc_titlescreen_quit_button', at('mid-left', 111, 10, 83, 20)),
    ...hidden.map(id => vanilla(id, { is_hidden: true })),
  ].join('\n');
}

/** Tela de carregamento (Drippy): fundo e título do tema no lugar do logo da Mojang; a barra é a do jogo. */
function loading() {
  return ['type = fancymenu_layout\n',
    block('layout-meta', { identifier: 'drippy_loading_overlay', is_enabled: true, render_custom_elements_behind_vanilla: false }),
    block('menu_background', { instance_identifier: 'tld_carregando', background_type: 'image', image_path: asset('carregando.png') }),
    block('element', { element_type: 'image', instance_identifier: 'tld_carregando_titulo', source: asset('titulo.png'), ...at('mid-centered', -74, -60, 212, 80) }),
    block('vanilla_button', { element_type: 'vanilla_button', instance_identifier: 'mojang_logo', is_hidden: true }),
  ].join('\n');
}

/** Botão do Mod Menu na tela de título: desloca o ícone de amigos e sobra no meio da tela. */
function semBotaoMods(gameDir) {
  const file = path.join(gameDir, 'config', 'modmenu.json');
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  write(file, JSON.stringify({ ...cfg, modify_title_screen: false }, null, 2));
}

/** Pacote de recursos com os botões do tema, valendo em todos os menus. */
function pack(gameDir, theme, jar) {
  const zip = new AdmZip(jar), info = JSON.parse(zip.readAsText('version.json'));
  const format = info.pack_version.resource_major ?? info.pack_version.resource;
  const dir = path.join(gameDir, 'resourcepacks', 'TheLastDance');
  write(path.join(dir, 'pack.mcmeta'), JSON.stringify({ pack: { description: 'The Last Dance', pack_format: format, min_format: format, max_format: format } }));
  for (const name of ['button', 'button_highlighted', 'button_disabled']) {
    const to = path.join(dir, 'assets/minecraft/textures/gui/sprites/widget', name + '.png');
    copy(path.join(ART, theme, name + '.png'), to);
    write(to + '.mcmeta', JSON.stringify({ gui: { scaling: { type: 'nine_slice', width: 200, height: 20, border: 3 } } }));
  }
  // Hotbar, inventário e baús no mesmo tema.
  for (const f of HUD) copy(path.join(ART, theme, 'gui', f), path.join(dir, 'assets/minecraft/textures/gui', f));
  cores.apply(zip, theme, (f, data) => write(path.join(dir, f), data));
  const options = path.join(gameDir, 'options.txt');
  const lines = fs.existsSync(options) ? fs.readFileSync(options, 'utf8').split(/\r?\n/).filter(Boolean) : [`version:${info.world_version}`];
  const i = lines.findIndex(l => l.startsWith('resourcePacks:'));
  let list = ['vanilla'];
  try { if (i >= 0) list = JSON.parse(lines[i].slice(14)); } catch {}
  list = [...list.filter(x => x !== 'file/TheLastDance'), 'file/TheLastDance'];
  lines[i >= 0 ? i : lines.length] = 'resourcePacks:' + JSON.stringify(list);
  // Pula a pergunta de acessibilidade da primeira abertura, que viria antes da tela do servidor.
  if (!lines.some(l => l.startsWith('onboardAccessibility:'))) lines.push('onboardAccessibility:false');
  if (!lines.some(l => l.startsWith('tutorialStep:'))) lines.push('tutorialStep:none');
  // Português uma vez só: depois disso vale o idioma que o jogador escolher.
  const marca = path.join(gameDir, 'config', 'thelastdance-idioma');
  if (!fs.existsSync(marca)) {
    const l = lines.findIndex(x => x.startsWith('lang:'));
    lines[l >= 0 ? l : lines.length] = 'lang:pt_br';
    write(marca, 'pt_br');
  }
  write(options, lines.join('\n') + '\n');
  semBotaoMods(gameDir);
  hud.configure(gameDir, theme);
}

/** Instala o FancyMenu e grava a tela. Sem o mod não abre o jogo, para o menu normal não aparecer. */
async function prepare(gameDir, theme, mc, loader, have = {}) {
  try { await mods.install(gameDir, 'fancymenu', 'mod', mc, loader, have); }
  catch (e) {
    try { await mods.install(gameDir, 'fancymenu', 'mod', mc.split('.').slice(0, 2).join('.'), loader, have); }
    catch { throw new Error('Não consegui instalar a tela do servidor (FancyMenu): ' + e.message); }
  }
  // O boneco precisa do mod FER; sem ele a tela fica sem boneco, em vez de um quadrado vermelho.
  let boneco = true;
  try { await mods.install(gameDir, 'fancy-entity-renderer', 'mod', mc, loader, have); }
  catch { boneco = false; }
  for (const slug of VISUAL)
    try { await mods.install(gameDir, slug, 'mod', mc, loader, have); }
    catch (e) { console.warn(`Sem ${slug} para ${mc}: ${e.message}`); }
  // Mod do launcher (capas, logo no nome e virada). O jar é compilado na publicação.
  const jar = path.join(__dirname, '..', 'cosmeticos', 'thelastdance.jar');
  if (fs.existsSync(jar)) {
    await mods.install(gameDir, 'fabric-api', 'mod', mc, loader, have);
    copy(jar, path.join(gameDir, 'mods', 'thelastdance.jar'));
  }
  const config = path.join(gameDir, 'config', 'fancymenu');
  for (const f of ['fundo.apng', 'titulo.png', 'entrar.png', 'entrar_hover.png', 'carregando.png']) copy(path.join(ART, theme, f), path.join(config, 'assets', 'tld', f));
  write(path.join(config, 'customization', 'thelastdance.txt'), layout(boneco));
  write(path.join(config, 'customization', 'thelastdance-carregando.txt'), loading());
  write(path.join(config, 'customizablemenus.txt'), 'type = customizablemenus\n\nnet.minecraft.client.gui.screens.TitleScreen {\n}\n');
  write(path.join(config, 'options.txt'), "##[customization]\n\nB:modpack_mode = 'true';\nB:show_customization_overlay = 'false';\n\n##[tutorial]\n\nB:show_welcome_screen = 'false';\n");
}
module.exports = { prepare, pack, layout, loading, HUD };
