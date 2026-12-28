// Aba Mídias: feed online no Supabase. A chave publishable é pública; o banco só aceita as funções abaixo.
const URL_BASE = 'https://nnyiignbigjiscrrhetm.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_yHJpSYz4FRgOU2MagQkGqQ_OZNcvsix';

async function rpc(name, body) {
  let r;
  try {
    r = await fetch(URL_BASE + name, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  } catch { throw new Error('Sem conexão com o feed. Tente de novo.'); }
  const text = await r.text();
  if (!r.ok) {
    let msg; try { const j = JSON.parse(text); if (j.code === 'P0001') msg = j.message; } catch {}
    throw new Error(msg || 'O feed respondeu com erro ' + r.status);
  }
  return text ? JSON.parse(text) : null;
}
module.exports = { rpc };
