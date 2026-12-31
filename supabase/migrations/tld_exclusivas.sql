-- Capas exclusivas: só a função tld-exclusiva (service_role) grava, e o check prende cada capa aos UUIDs dos donos.
create table public.tld_exclusivas (
  uuid text primary key,
  nick text not null check (nick ~ '^[a-z0-9_]{1,16}$'),
  capa text not null default '',
  visto timestamptz not null default now(),
  constraint tld_exclusivas_dono check (
    capa = ''
    or (capa = 'byb' and uuid in ('a76abb4c4fb44273be2c6b2908707e63', 'b798648ca7864870b35661eea32ce83c'))
    or (capa = 'coroa' and uuid = 'a76abb4c4fb44273be2c6b2908707e63'))
);
alter table public.tld_exclusivas enable row level security;
revoke all on public.tld_exclusivas from anon, authenticated;

-- A exclusiva só vale enquanto o jogo do dono está aberto (renovada a cada minuto).
create or replace function public.tld_cosmeticos()
returns table(nick text, capa text) language sql stable security definer set search_path to '' as $$
  select coalesce(e.nick, t.nick), coalesce(e.capa, t.capa)
  from public.tld_cosmeticos t
  full join (select x.nick, x.capa, x.visto from public.tld_exclusivas x
             where x.capa <> '' and x.visto > now() - interval '3 minutes') e on e.nick = t.nick
  order by coalesce(e.visto, t.atualizado) desc limit 1000;
$$;
