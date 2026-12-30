// Abre o jogo com a tela do servidor e fotografa (GitHub Actions, com xvfb): node test/tela.js <tema>
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const AdmZip = require('adm-zip');
const game = require('../src/core/game'), auth = require('../src/core/auth'), tela = require('../src/core/tela'), mods = require('../src/core/mods');

(async () => {
  const theme = process.argv[2] || 'lastdance';
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'tld-')), gameDir = path.join(base, 'instance');
  await tela.prepare(gameDir, theme, '26.4.1', 'fabric');
  await mods.install(gameDir, 'modmenu', 'mod', '26.4.1', 'fabric'); // o caso de quem tem mais mods
  const child = await game.launch({ root: path.join(base, 'mc'), gameDir, mc: '26.4.1', loader: 'fabric', ram: 2048, width: 1366, height: 768,
    account: auth.offline('TesteCI'), beforeSpawn: jar => {
      const zip = new AdmZip(jar), falta = tela.HUD.filter(f => !zip.getEntry('assets/minecraft/textures/gui/' + f));
      if (falta.length) throw new Error('Texturas que o jogo não tem: ' + falta);
      tela.pack(gameDir, theme, jar);
    } });
  let log = '';
  child.stdout.on('data', d => { log += d; });
  child.stderr.on('data', d => { log += d; });
  await new Promise(r => setTimeout(r, 150000));
  fs.mkdirSync('prints', { recursive: true });
  execFileSync('import', ['-window', 'root', `prints/${theme}.png`]);
  fs.writeFileSync(`prints/${theme}.log`, log.split('\n').filter(l => /fancymenu|resource|ERROR|Exception/i.test(l)).slice(-150).join('\n'));
  child.kill('SIGKILL');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
