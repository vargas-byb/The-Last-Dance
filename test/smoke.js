// Instala e abre o Minecraft de verdade (rodado no GitHub Actions, com xvfb).
const fs = require('fs'), os = require('os'), path = require('path');
const game = require('../src/core/game'), auth = require('../src/core/auth'), mods = require('../src/core/mods');

(async () => {
  const [loader = 'vanilla', want] = process.argv.slice(2);
  const mc = want || (await game.manifest()).latest.release;
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'tld-'));
  const gameDir = path.join(base, 'instance');
  if (loader === 'fabric' || loader === 'quilt') {
    const skipped = await mods.preset(gameDir, 'boost', mc, loader, () => {});
    console.log('Pacote de FPS, sem versão:', skipped.join(', ') || 'nenhum');
  }
  const child = await game.launch({ root: path.join(base, 'mc'), gameDir, mc, loader, ram: 2048, account: auth.offline('TesteCI') });
  let log = '';
  const finish = (ok, why) => { console.log(log.slice(-4000)); console.log(`${ok ? 'OK' : 'FALHOU'}: ${loader} ${mc} ${why}`); child.kill('SIGKILL'); process.exit(ok ? 0 : 1); };
  const read = d => { log += d; if (/Sound engine started|Created: \d+x\d+.*-atlas/.test(log)) finish(true, 'chegou ao menu'); };
  child.stdout.on('data', read);
  child.stderr.on('data', read);
  child.on('exit', c => finish(false, 'saiu com código ' + c));
  setTimeout(() => finish(/Setting user: TesteCI/.test(log), 'tempo esgotado'), 180000);
})().catch(e => { console.error(e); process.exit(1); });
