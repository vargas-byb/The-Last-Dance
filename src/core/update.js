// Procura uma versão mais nova nas releases do GitHub.
const API = 'https://api.github.com/repos/vargas-byb/The-Last-Dance/releases?per_page=30';
const parse = tag => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(tag)?.slice(1).map(Number);
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Arquivo certo para como o launcher está rodando. */
function pick(assets) {
  const want = process.platform === 'linux' ? /\.AppImage$/ : process.env.PORTABLE_EXECUTABLE_DIR ? /Portable.*\.exe$/ : /Setup.*\.exe$/;
  return assets.find(a => want.test(a.name))?.browser_download_url;
}

async function check(current) {
  const res = await fetch(API, { headers: { 'User-Agent': 'TheLastDance' }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error('Não consegui verificar atualizações. Tente de novo mais tarde.');
  // Só tags no formato v1.2.3: a antiga v0.1.0-beta.1 fica de fora.
  const best = (await res.json()).filter(r => !r.draft && parse(r.tag_name))
    .sort((a, b) => compare(parse(b.tag_name), parse(a.tag_name)))[0];
  const newer = !!best && compare(parse(best.tag_name), parse(current)) > 0;
  return { current, latest: newer ? best.tag_name.replace(/^v/, '') : current, newer, url: newer ? pick(best.assets) || best.html_url : null };
}
module.exports = { check };
