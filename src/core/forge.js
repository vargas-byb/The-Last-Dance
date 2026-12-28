// Forge e NeoForge: baixa o instalador oficial e gera o version.json.
const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const AdmZip = require('adm-zip');
const { req, json, download, inside } = require('./net');

const FORGE = 'https://maven.minecraftforge.net/net/minecraftforge/forge';
const NEO = 'https://maven.neoforged.net';
const promos = async () => (await json('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json')).promos;
const neoList = async () => (await json(NEO + '/api/maven/versions/releases/net/neoforged/neoforge')).versions;

/** 21.1.5 é do Minecraft 1.21.1; 26.1.0.3 é do 26.1. */
function neoMc(v) {
  const p = v.split('-')[0].split('.');
  if (p[0] === '0') return null;
  if (p.length === 4) return p[2] === '0' ? `${p[0]}.${p[1]}` : p.slice(0, 3).join('.');
  return p[1] === '0' ? `1.${p[0]}` : `1.${p[0]}.${p[1]}`;
}

/** Versões do Minecraft que têm esse loader. Forge antes da 1.6 usa outro formato e fica de fora. */
async function supported(loader) {
  if (loader === 'neoforge') return [...new Set((await neoList()).map(neoMc).filter(Boolean))];
  return [...new Set(Object.keys(await promos()).map(k => k.replace(/-(latest|recommended)$/, '')))]
    .filter(v => !/^1\.[0-5](\.|$)/.test(v) && !v.includes('_'));
}

async function installerUrls(loader, mc, want) {
  if (loader === 'neoforge') {
    const all = (await neoList()).filter(v => neoMc(v) === mc);
    const v = want || all.filter(x => !x.includes('-')).pop() || all.pop();
    if (!v) throw new Error('NeoForge ainda não existe para ' + mc);
    return { version: v, urls: [`${NEO}/releases/net/neoforged/neoforge/${v}/neoforge-${v}-installer.jar`] };
  }
  const p = want ? null : await promos();
  const v = want || p[mc + '-recommended'] || p[mc + '-latest'];
  if (!v) throw new Error('Forge não existe para ' + mc);
  // Algumas versões antigas repetem o Minecraft no fim do nome.
  return { version: v, urls: [`${mc}-${v}`, `${mc}-${v}-${mc}`].map(n => `${FORGE}/${n}/forge-${n}-installer.jar`) };
}

/** Devolve o version.json do loader, instalando se for a primeira vez. */
async function profile(root, loader, mc, want, getJava, onProgress) {
  const marker = path.join(root, 'versions', `${loader}-${mc}${want ? '-' + want : ''}`, 'profile.json');
  if (fs.existsSync(marker)) return JSON.parse(fs.readFileSync(marker));
  onProgress({ label: `Instalando ${loader === 'forge' ? 'Forge' : 'NeoForge'} (só na primeira vez)` });
  const { version, urls } = await installerUrls(loader, mc, want);
  let url = urls[0];
  for (const u of urls) if ((await req(u, { method: 'HEAD' })).ok) { url = u; break; }
  const jar = await download(url, path.join(root, 'installers', `${loader}-${mc}-${version}.jar`));
  const zip = new AdmZip(jar);
  const info = JSON.parse(zip.readAsText('install_profile.json'));
  let prof;
  if (info.versionInfo) { // formato antigo (até a 1.12.1): só extrair
    prof = info.versionInfo;
    const [g, a, v] = info.install.path.split(':');
    const to = inside(path.join(root, 'libraries'), `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}.jar`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, zip.readFile(info.install.filePath));
  } else {
    const profiles = path.join(root, 'launcher_profiles.json');
    if (!fs.existsSync(profiles)) fs.writeFileSync(profiles, '{"profiles":{}}');
    const bin = (await getJava()).replace(/javaw(\.exe)?$/, 'java$1');
    onProgress({ label: 'Preparando os arquivos do loader (pode demorar alguns minutos)' });
    await new Promise((ok, fail) => execFile(bin, ['-jar', jar, '--installClient', root], { cwd: path.dirname(jar), maxBuffer: 64e6 },
      (e, out) => e ? fail(new Error('O instalador falhou: ' + String(out).trim().split('\n').slice(-3).join(' '))) : ok()));
    const id = JSON.parse(zip.readAsText('version.json')).id;
    prof = JSON.parse(fs.readFileSync(inside(path.join(root, 'versions'), `${id}/${id}.json`)));
  }
  fs.mkdirSync(path.dirname(marker), { recursive: true });
  fs.writeFileSync(marker, JSON.stringify(prof));
  return prof;
}
module.exports = { supported, profile, neoMc };
