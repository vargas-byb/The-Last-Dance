// Único cadastro de tópicos e temas, usado pelo launcher, pelo jogo e por tools/*.py.
// Tema novo: copie um bloco, troque o id e rode "python3 tools/tela.py <id>" e "python3 tools/hud.py <id>".
// Tópico novo: mais um item em TOPICOS. O id de um tema não muda, pois fica salvo nas configurações do jogador.
const TOPICOS = [{
  id: 'lastdance', nome: 'The Last Dance', temas: [
    { id: 'lastdance', nome: 'Roxo', desc: 'O tema da casa',
      ui: { scheme: 'dark', bg: '#100a1c', side: '#0b0713', surf: '#1a1129', hi: '#271a3d', hover: '#34244f', line: '#35264e', tx: '#f6f1ff', mu: '#a99bc4', acc: '#e9e3a6', 'on-acc': '#1a1129', sel: '#b98cff', glow: '#4a2476', l2: '#ff7ac8', ball: '262' },
      // painel, borda, slot, luz, sombra, faixa dos títulos (o texto do jogo é cinza escuro)
      janela: ['#1a1129', '#e9e3a6', '#2e2147', '#5b4488', '#0b0713', '#cdbdf0'],
      hud: ['#f3f0ff', '#1a1129', '#8b5cf6'], // texto, fundo, destaque
      dica: ['#1a1129', '#e9e3a6'], menu: '#1a1129',
      slots: { linha: '#5b4488', destaque: '#e9e3a6' },
      // fundo, horizonte, luzes do piso, luz principal, título, botão, borda, hover, botão Entrar, borda em destaque
      cena: ['#0b0713', '#2b1552', ['#b98cff', '#ff7ac8', '#e9e3a6', '#4a2476'], '#b98cff', '#e9e3a6', '#1a1129', '#4a3870', '#34244f', '#5b3596', '#e9e3a6'],
      globo: [0, 0, 18] },
    { id: 'dark', nome: 'Preto', desc: 'Monocromático',
      ui: { scheme: 'dark', bg: '#000000', side: '#000000', surf: '#101010', hi: '#1d1d20', hover: '#2d2d31', line: '#2a2a2e', tx: '#f5f5f7', mu: '#98989f', acc: '#ffffff', 'on-acc': '#000000', sel: '#ffffff', glow: '#26262b', l2: '#98989f', ball: '262' },
      janela: ['#101010', '#8a8a92', '#232327', '#4a4a52', '#000000', '#c8c8ce'],
      hud: ['#f2f2f2', '#101010', '#8a8a92'],
      dica: ['#101010', '#8a8a92'], menu: '#101010',
      slots: { linha: '#4a4a52', destaque: '#ffffff' },
      cena: ['#000000', '#1c1c20', ['#ffffff', '#98989f', '#55555c', '#2a2a2e'], '#ffffff', '#ffffff', '#101010', '#3a3a3f', '#2d2d31', '#3a3a3f', '#ffffff'],
      globo: [0, 0, 0] },
    { id: 'light', nome: 'Branco', desc: 'Claro, para o dia', claro: true,
      ui: { scheme: 'light', bg: '#ffffff', side: '#f3f3f5', surf: '#f7f7f9', hi: '#e9e9ed', hover: '#dcdce2', line: '#dedee4', tx: '#141417', mu: '#5d5d66', acc: '#141417', 'on-acc': '#ffffff', sel: '#141417', glow: '#e4e4ea', l2: '#5d5d66', ball: '262' },
      janela: ['#ececf0', '#141417', '#c9c9d1', '#ffffff', '#8a8a94', '#ececf0'],
      hud: ['#141417', '#ececf0', '#55555e'],
      dica: ['#141417', '#c9c9d1'], menu: '#141417', // o texto do jogo nos tooltips e menus é claro
      slots: { linha: '#8a8a94', destaque: '#141417' },
      cena: ['#ffffff', '#dcdce2', ['#141417', '#5d5d66', '#b9b9c2', '#e9e9ed'], '#ffffff', '#141417', '#141417', '#55555c', '#3a3a3f', '#141417', '#98989f'],
      globo: [0, 0, 0] },
    { id: 'pink', nome: 'Rosa', desc: 'Luz neon na pista',
      ui: { scheme: 'dark', bg: '#230a18', side: '#1a0611', surf: '#351026', hi: '#4a1836', hover: '#642149', line: '#5c2445', tx: '#fff0f7', mu: '#d7a0bd', acc: '#ff9ecb', 'on-acc': '#35081f', sel: '#ff5fae', glow: '#8a1f5c', l2: '#ffd6ea', ball: '330' },
      janela: ['#5a163d', '#ffb3d6', '#751f50', '#b8497f', '#2a0a1c', '#ffd1e6'],
      hud: ['#fff0f7', '#4a1233', '#ff5fae'],
      dica: ['#35081f', '#ff9ecb'], menu: '#3d0f2a',
      slots: { linha: '#b8497f', destaque: '#ffd1e6' },
      cena: ['#230a18', '#7a1c52', ['#ff5fae', '#ffb3d6', '#fff0f7', '#8a1f5c'], '#ff7ac0', '#ffc2df', '#4a1233', '#a83a74', '#751f50', '#b02a72', '#ffc2df'],
      globo: [28, 0, 10] },
  ],
}];
const TEMAS = Object.fromEntries(TOPICOS.flatMap(t => t.temas).map(t => [t.id, t]));
if (typeof module !== 'undefined') module.exports = { TOPICOS, TEMAS, PADRAO: 'lastdance' };
