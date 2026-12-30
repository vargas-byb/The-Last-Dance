// Abre o jogo num servidor local e fotografa telas e HUD (GitHub Actions, com xvfb): node test/tela.js <tema>
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync, spawn } = require('child_process');
const AdmZip = require('adm-zip');
const game = require('../src/core/game'), auth = require('../src/core/auth'), tela = require('../src/core/tela'), mods = require('../src/core/mods');
const { json, download } = require('../src/core/net');
const wait = s => new Promise(r => setTimeout(r, s * 1000));

(async () => {
  const theme = process.argv[2] || 'lastdance';
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'tld-')), gameDir = path.join(base, 'instance'), srv = path.join(base, 'server');
  const have = {};
  await tela.prepare(gameDir, theme, '26.4.1', 'fabric', have);
  await mods.install(gameDir, 'modmenu', 'mod', '26.4.1', 'fabric', have);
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
    child.done = () => { fs.writeFileSync(`prints/${theme}-${name}.log`, log.split('\n').filter(l => /fancymenu|drippy|oneconfig|evergreen|momentum|ERROR|Exception|crash/i.test(l)).slice(-120).join('\n')); child.kill('SIGKILL'); };
    return child;
  };
  fs.mkdirSync('prints', { recursive: true });
  const shot = n => execFileSync('import', ['-window', 'root', `prints/${theme}-${n}.png`]);
  const x = (...a) => execFileSync('xdotool', a);
  let child = await open('menu');
  await wait(25); shot('carregando');
  await wait(110); shot('menu'); child.done();
  for (let i = 0; i < 60 && !slog.includes('Done ('); i++) await wait(2);
  child = await open('jogo', 'localhost:25565');
  await wait(130);
  if (!slog.includes('TesteCI joined the game')) throw new Error('não entrou no mundo:\n' + slog.slice(-2000));
  for (const c of ['op TesteCI', 'give TesteCI diamond_sword', 'item replace entity TesteCI armor.head with diamond_helmet', 'item replace entity TesteCI armor.chest with iron_chestplate[damage=100]',
    'effect give TesteCI speed 999', 'execute at TesteCI run setblock ~ ~ ~1 crafting_table', 'execute as TesteCI at @s run tp @s ~ ~ ~ 0 50']) cmd(c);
  await wait(10); shot('hud');
  x('key', 'e'); await wait(5); x('mousemove', '560', '560'); await wait(3); shot('inventario'); x('key', 'Escape'); await wait(3);
  x('mousemove', '683', '384'); x('click', '3'); await wait(6); shot('bancada'); x('key', 'Escape'); await wait(3);
  x('key', 'Escape'); await wait(5); shot('pausa'); x('key', 'Escape'); await wait(3);
  x('key', 'Shift_R'); await wait(6); shot('editor');
  child.done();
  // Configurações geradas pelos mods, para ajustar as cores e posições.
  execFileSync('sh', ['-c', `cd "${gameDir}" && (find config -type f -size -40k | grep -viE 'assets|fancymenu/' ; ls mods) > "$0/files.txt" && tar czf "$0/config.tgz" --exclude=assets config`, path.resolve('prints')]);
  server.kill('SIGKILL');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
