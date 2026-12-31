// Grava a capa exclusiva só depois de a Mojang confirmar a conta (o token nunca chega aqui).
// Publicar com verify_jwt = false: o launcher não tem login no Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

const BYB = 'a76abb4c4fb44273be2c6b2908707e63', LINK = 'b798648ca7864870b35661eea32ce83c';
const DONOS: Record<string, string[]> = { '': [BYB, LINK], byb: [BYB, LINK], coroa: [BYB] };

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const { username, serverId, capa } = await req.json().catch(() => ({}));
  // O prefixo tld- impede reaproveitar um login em servidor de Minecraft (lá o serverId é um hash).
  if (!/^\w{1,16}$/.test(username ?? '') || !/^tld-[0-9a-f]{32}$/.test(serverId ?? '') || !Object.hasOwn(DONOS, capa ?? '-'))
    return new Response(null, { status: 400 });
  const r = await fetch('https://sessionserver.mojang.com/session/minecraft/hasJoined?' + new URLSearchParams({ username, serverId }));
  if (r.status !== 200) return new Response(null, { status: 401 });
  const p = await r.json();
  if (!DONOS[capa].includes(p.id)) return new Response(null, { status: 403 });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await db.from('tld_exclusivas').upsert({ uuid: p.id, nick: p.name.toLowerCase(), capa, visto: new Date().toISOString() });
  return new Response(null, { status: error ? 500 : 204 });
});
