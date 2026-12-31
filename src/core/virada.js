// Virada de ano: hora certa (pela internet, para o relógio do PC não liberar antes) e as capas.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { rpc } = require('./social');
// Contas Microsoft (UUID) donas das capas exclusivas. O banco confere de novo.
const BYB = 'a76abb4c4fb44273be2c6b2908707e63', LINK = 'b798648ca7864870b35661eea32ce83c';
const MEIA_NOITE = Date.parse('2027-01-01T00:00:00-03:00');
const CAPAS = [
  { id: 'virada', nome: 'Virada 2027', desc: 'Presente de Ano Novo', quadros: 24 },
  { id: 'reveillon', nome: 'Réveillon', desc: 'Fogos na praia', quadros: 24 },
  { id: 'redentor', nome: 'Jesus', desc: 'Primeiro sol do ano', quadros: 24 },
  { id: 'ultima-danca', nome: 'Última Dança', desc: 'O globo da casa', quadros: 24 },
  { id: 'atelas', nome: 'Atelas', desc: 'Preta' },
  { id: 'atelas-branca', nome: 'Atelas Branca', desc: 'Branca' },
  { id: 'byb', nome: 'by.b', desc: 'Exclusiva', quadros: 24, donos: [BYB, LINK] },
  { id: 'coroa', nome: 'Coroa', desc: 'Exclusiva', quadros: 24, donos: [BYB] },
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
const exclusiva = id => !!CAPAS.find(c => c.id === id)?.donos;
const dono = (conta, donos) => conta?.type === 'msa' && donos.includes(conta.uuid);
const pode = (conta, id) => !id || CAPAS.some(c => c.id === id && (!c.donos || dono(conta, c.donos)));

/** Prova à Mojang que a conta é nossa e renova a capa exclusiva no banco (vale 3 minutos). */
async function presenca(conta, escolha) {
  if (!dono(conta, [BYB, LINK]) || await agora() < MEIA_NOITE) return;
  const capa = exclusiva(escolha) && pode(conta, escolha) ? escolha : '';
  const serverId = 'tld-' + crypto.randomBytes(16).toString('hex');
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  try {
    const r = await post('https://sessionserver.mojang.com/session/minecraft/join', { accessToken: conta.token, selectedProfile: conta.uuid, serverId });
    if (r.ok) await post('https://nnyiignbigjiscrrhetm.supabase.co/functions/v1/tld-exclusiva', { username: conta.name, serverId, capa });
  } catch {}
}
/** Conta ao mod quem é o jogador e publica a capa dele para os outros verem. */
async function paraOJogo(gameDir, conta, escolha) {
  const capa = pode(conta, escolha) ? escolha ?? 'virada' : '', hora = await agora();
  fs.mkdirSync(path.join(gameDir, 'config'), { recursive: true });
  fs.writeFileSync(path.join(gameDir, 'config', 'thelastdance.json'),
    JSON.stringify({ meiaNoite: MEIA_NOITE, offset: Math.round(hora - Date.now()), nick: conta.name, capa: hora >= MEIA_NOITE ? capa : '' }));
  await publicar(conta.name, capa);
  await presenca(conta, capa);
}
/** Sem internet ou sem o banco, o jogo abre do mesmo jeito. A exclusiva nunca vai pela função pública. */
const publicar = (nick, capa) => rpc('tld_usar_cosmetico', { p_nick: nick, p_capa: exclusiva(capa) ? '' : capa }).catch(() => {});
module.exports = { paraOJogo, publicar, presenca, pode, MEIA_NOITE, CAPAS, agora, capas, png };
