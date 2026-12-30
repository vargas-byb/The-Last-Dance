const fs = require('fs'), path = require('path'), crypto = require('crypto');
const UA = 'byb-dev/the-last-dance (byb.dev.br)';

async function req(url, opts = {}, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(300000), ...opts, headers: { 'User-Agent': UA, ...opts.headers } });
      if (r.status === 429 && i < tries) {
        await new Promise(s => setTimeout(s, Math.min(+r.headers.get('retry-after') || 2, 60) * 1000));
        continue;
      }
      if (r.status >= 500 && i < tries) throw new Error('HTTP ' + r.status);
      return r;
    } catch (e) {
      if (i >= tries) throw new Error(`Sem resposta de ${new URL(url).host}: ${e.message}`);
      await new Promise(s => setTimeout(s, 800 * i));
    }
  }
}
async function json(url, opts) {
  const r = await req(url, opts);
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${new URL(url).host}`);
  return r.json();
}
// Leitura assíncrona: conferir arquivos não trava a janela.
const sha1 = async f => crypto.createHash('sha1').update(await fs.promises.readFile(f)).digest('hex');

const active = new Map();
/** Dois pedidos para o mesmo arquivo viram um só download. */
function download(url, dest, hash, size) {
  if (!active.has(dest)) active.set(dest, fetchFile(url, dest, hash, size).finally(() => active.delete(dest)));
  return active.get(dest);
}
async function fetchFile(url, dest, hash, size) {
  const have = await fs.promises.stat(dest).catch(() => null);
  // Com o tamanho conhecido, basta compará-lo (milhares de sons e texturas a cada abertura).
  if (have && (size ? have.size === size : !hash || await sha1(dest) === hash)) return dest;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  for (let i = 1; ; i++) {
    try {
      const r = await req(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      fs.writeFileSync(dest + '.part', Buffer.from(await r.arrayBuffer()));
      if (hash && await sha1(dest + '.part') !== hash) throw new Error('arquivo corrompido');
      fs.renameSync(dest + '.part', dest);
      return dest;
    } catch (e) {
      if (i >= 3) throw new Error(`Falha ao baixar ${path.basename(dest)}: ${e.message}`);
    }
  }
}
async function pool(items, fn, n = 16, onStep) {
  let i = 0, done = 0, error;
  // Na primeira falha ninguém pega item novo, e o erro só sai depois que todos param.
  await Promise.all(Array.from({ length: n }, async () => {
    while (!error && i < items.length) {
      try { await fn(items[i++]); onStep?.(++done, items.length); } catch (e) { error ||= e; }
    }
  }));
  if (error) throw error;
}
/** Caminho dentro de base, ou erro (nomes vindos da internet). */
function inside(base, rel) {
  const p = path.resolve(base, rel);
  if (!p.startsWith(path.resolve(base) + path.sep)) throw new Error('Caminho inválido: ' + rel);
  return p;
}
module.exports = { req, json, download, pool, inside, sha1 };
