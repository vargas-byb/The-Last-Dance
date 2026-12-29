const crypto = require('crypto'), fs = require('fs');
const { json, req } = require('./net');
// Client ID público do launcher oficial (fluxo "live.com"), usado por launchers da comunidade.
const CLIENT = '00000000402b5328', REDIRECT = 'https://login.live.com/oauth20_desktop.srf';
const SCOPE = 'service::user.auth.xboxlive.com::MBI_SSL';
const API = 'https://api.minecraftservices.com';
const loginUrl = 'https://login.live.com/oauth20_authorize.srf?' +
  new URLSearchParams({ client_id: CLIENT, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPE, prompt: 'select_account' });

function offline(name) {
  if (!/^\w{3,16}$/.test(name)) throw new Error('Use de 3 a 16 letras, números ou _');
  const h = crypto.createHash('md5').update('OfflinePlayer:' + name).digest();
  h[6] = (h[6] & 0x0f) | 0x30; h[8] = (h[8] & 0x3f) | 0x80;
  return { type: 'local', name, uuid: h.toString('hex') };
}

const post = (url, body) => json(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });

/** grant: {code} no primeiro login, {refresh_token} depois. */
async function microsoft(grant) {
  const ms = await json('https://login.live.com/oauth20_token.srf', { method: 'POST', body: new URLSearchParams({
    client_id: CLIENT, redirect_uri: REDIRECT, scope: SCOPE, grant_type: grant.code ? 'authorization_code' : 'refresh_token', ...grant }) });
  const xbl = await post('https://user.auth.xboxlive.com/user/authenticate', {
    Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 't=' + ms.access_token },
    RelyingParty: 'http://auth.xboxlive.com', TokenType: 'JWT' });
  let xsts;
  try {
    xsts = await post('https://xsts.auth.xboxlive.com/xsts/authorize', {
      Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.Token] }, RelyingParty: 'rp://api.minecraftservices.com/', TokenType: 'JWT' });
  } catch { throw new Error('O Xbox recusou a conta. Crie um perfil Xbox (ou peça liberação ao responsável) e tente de novo.'); }
  const mc = await post(API + '/authentication/login_with_xbox', { identityToken: `XBL3.0 x=${xsts.DisplayClaims.xui[0].uhs};${xsts.Token}` });
  const r = await req(API + '/minecraft/profile', { headers: { Authorization: 'Bearer ' + mc.access_token } });
  if (!r.ok) throw new Error('Essa conta não tem o Minecraft Java (ou ainda não criou o nome no minecraft.net).');
  const p = await r.json();
  return { type: 'msa', name: p.name, uuid: p.id, token: mc.access_token, expires: Date.now() + (mc.expires_in - 300) * 1000,
    refresh: ms.refresh_token, ...look(p) };
}
const look = p => {
  const s = p.skins?.find(x => x.state === 'ACTIVE');
  return { skin: s?.url.replace('http:', 'https:'), slim: s?.variant === 'SLIM', capes: (p.capes || []).map(c => ({ id: c.id, alias: c.alias, on: c.state === 'ACTIVE', url: c.url?.replace('http:', 'https:') })) };
};

async function api(token, path, method, body, headers = {}) {
  const r = await req(API + path, { method, body, headers: { Authorization: 'Bearer ' + token, ...headers } }, 1);
  if (!r.ok) throw new Error(`A Mojang recusou a alteração (HTTP ${r.status})`);
}
const profile = async token => look(await json(API + '/minecraft/profile', { headers: { Authorization: 'Bearer ' + token } }));
async function setSkin(token, file, slim) {
  const form = new FormData();
  form.append('variant', slim ? 'slim' : 'classic');
  form.append('file', new Blob([fs.readFileSync(file)], { type: 'image/png' }), 'skin.png');
  await api(token, '/minecraft/profile/skins', 'POST', form);
}
const resetSkin = token => api(token, '/minecraft/profile/skins/active', 'DELETE');
const setCape = (token, id) => id
  ? api(token, '/minecraft/profile/capes/active', 'PUT', JSON.stringify({ capeId: id }), { 'Content-Type': 'application/json' })
  : api(token, '/minecraft/profile/capes/active', 'DELETE');

module.exports = { loginUrl, REDIRECT, offline, microsoft, profile, setSkin, resetSkin, setCape };
