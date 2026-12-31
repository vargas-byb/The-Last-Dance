// Entra num servidor local e fotografa a virada: fogos, capa, logo no nome e lista de jogadores.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync, spawn } = require('child_process');
const AdmZip = require('adm-zip');
const game = require('../src/core/game'), auth = require('../src/core/auth'), tela = require('../src/core/tela'), mods = require('../src/core/mods');
const { json, download } = require('../src/core/net');
const wait = s => new Promise(r => setTimeout(r, s * 1000));

(async () => {
  const theme = 'green';
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'tld-')), gameDir = path.join(base, 'instance'), srv = path.join(base, 'server');
  const have = {};
  await tela.prepare(gameDir, theme, '26.4.1', 'fabric', have);
  const ver = await json((await game.manifest()).versions.find(v => v.id === '26.4.1').url);
  await download(ver.downloads.server.url, path.join(srv, 'server.jar'), ver.downloads.server.sha1);
  fs.writeFileSync(path.join(srv, 'eula.txt'), 'eula=true');
  fs.writeFileSync(path.join(srv, 'server.properties'), 'online-mode=false\nwhite-list=false\nenforce-whitelist=false\nlevel-type=flat\nspawn-protection=0\ndifficulty=peaceful\n');
  const server = spawn('java', ['-Xmx1G', '-jar', 'server.jar', 'nogui'], { cwd: srv });
  let slog = ''; server.stdout.on('data', d => { slog += d; });
  const cmd = c => server.stdin.write(c + '\n');
  const open = async (name, server) => {
    const child = await game.launch({ root: path.join(base, 'mc'), gameDir, mc: '26.4.1', loader: 'fabric', ram: 2048, width: 1366, height: 768,
      account: auth.offline('TesteCI'), server, beforeSpawn: jar => tela.pack(gameDir, theme, jar) });
    let log = '';
    child.stdout.on('data', d => { log += d; }); child.stderr.on('data', d => { log += d; });
    child.done = () => { fs.writeFileSync(`prints/${theme}-${name}.log`, log.split('\n').filter(l => /thelastdance|mixin|ERROR|Exception|crash/i.test(l)).slice(-120).join('\n')); child.kill('SIGKILL'); };
    return child;
  };
  fs.mkdirSync('prints', { recursive: true });
  const shot = n => execFileSync('import', ['-window', 'root', `prints/virada-${n}.png`]);
  const x = (...a) => execFileSync('xdotool', a);
  for (let i = 0; i < 60 && !slog.includes('Done ('); i++) await wait(2);
  const virada = Date.now() + 160e3;
  fs.writeFileSync(path.join(gameDir, 'config', 'thelastdance.json'), JSON.stringify({ meiaNoite: virada, offset: 0, nick: 'TesteCI', capa: '' }));
  const child = await open('jogo', 'localhost:25565');
  await wait(130);
  if (!slog.includes('TesteCI joined the game')) throw new Error('não entrou no mundo:\n' + slog.slice(-2000));
  cmd('time set midnight'); await wait(3); shot('antes');
  await wait(Math.max(0, (virada - Date.now()) / 1000) + 6); shot('festa');
  cmd('execute as TesteCI at @s run tp @s ~ ~ ~ 0 -25'); await wait(5); shot('fogos');
  cmd('execute as TesteCI at @s run tp @s ~ ~ ~ 0 10');
  x('key', 'F5'); await wait(4); shot('costas'); x('key', 'F5'); await wait(4); shot('frente');
  x('keydown', 'Tab'); await wait(4); shot('lista'); x('keyup', 'Tab');
  child.done();
  server.kill('SIGKILL');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
