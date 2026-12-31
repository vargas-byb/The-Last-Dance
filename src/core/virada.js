// Virada de ano: hora certa (pela internet, para o relógio do PC não liberar antes) e as capas.
const fs = require('fs'), path = require('path');
const MEIA_NOITE = Date.parse('2027-01-01T00:00:00-03:00');
const CAPAS = [
  { id: 'virada', nome: 'Virada 2027', desc: 'Presente de Ano Novo' },
  { id: 'ultima-danca', nome: 'Última Dança', desc: 'O globo da casa' },
  { id: 'eclipse', nome: 'Eclipse Esmeralda', desc: 'Lua sobre a floresta' },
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
const capas = () => CAPAS.map(c => ({ ...c, url: 'data:image/png;base64,' + fs.readFileSync(png(c.id)).toString('base64') }));
module.exports = { MEIA_NOITE, CAPAS, agora, capas, png };
