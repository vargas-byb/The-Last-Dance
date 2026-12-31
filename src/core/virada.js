// Virada de ano: hora certa (pela internet, para o relógio do PC não liberar antes) e as capas.
const fs = require('fs'), path = require('path');
const { rpc } = require('./social');
const MEIA_NOITE = Date.parse('2027-01-01T00:00:00-03:00');
const CAPAS = [
  { id: 'virada', nome: 'Virada 2027', desc: 'Presente de Ano Novo', quadros: 24 },
  { id: 'reveillon', nome: 'Réveillon', desc: 'Fogos na praia', quadros: 24 },
  { id: 'redentor', nome: 'Redentor', desc: 'Primeiro sol do ano', quadros: 24 },
  { id: 'ultima-danca', nome: 'Última Dança', desc: 'O globo da casa', quadros: 24 },
  { id: 'atelas', nome: 'Atelas', desc: 'Preta' },
  { id: 'atelas-branca', nome: 'Atelas Branca', desc: 'Branca' },
];
let offset = null;
async function agora() {
  if (process.env.TLD_AGORA) { offset ??= Date.parse(process.env.TLD_AGORA) - Date.now(); }
  if (offset === null) {
    try {
      const r = await fetch('https://nnyiignbigjiscrrhetm.supabase.co/auth/v1/health', { signal: AbortSignal.timeout(5000) });
      const d = Date.parse(r.headers.get('date'));
      if (d) offset = d - Date.now();
    } catch {}
  }
  return Date.now() + (offset || 0);
}
const png = id => path.join(__dirname, '..', 'cosmeticos', id + '.png');
const dados = id => 'data:image/png;base64,' + fs.readFileSync(png(id)).toString('base64');
const capas = () => CAPAS.map(c => ({ ...c, url: dados(c.id),
  frames: c.quadros && Array.from({ length: c.quadros }, (_, q) => dados(q ? `${c.id}-${q}` : c.id)) }));
/** Conta ao mod quem é o jogador e publica a capa dele para os outros verem. */
async function paraOJogo(gameDir, nick, escolha) {
  const capa = escolha ?? 'virada', hora = await agora();
  fs.mkdirSync(path.join(gameDir, 'config'), { recursive: true });
  fs.writeFileSync(path.join(gameDir, 'config', 'thelastdance.json'),
    JSON.stringify({ meiaNoite: MEIA_NOITE, offset: Math.round(hora - Date.now()), nick, capa: hora >= MEIA_NOITE ? capa : '' }));
  await publicar(nick, capa);
}
/** Sem internet ou sem o banco, o jogo abre do mesmo jeito. */
const publicar = (nick, capa) => rpc('tld_usar_cosmetico', { p_nick: nick, p_capa: capa }).catch(() => {});
module.exports = { paraOJogo, publicar,  MEIA_NOITE, CAPAS, agora, capas, png };
