-- Resumo do feed sem as fotos, para o launcher atualizar sozinho sem baixar tudo de novo.
create or replace function public.feed_leve(p_key text)
returns json language sql stable security definer set search_path to '' as $$
  select coalesce(json_agg(t order by t.id desc),'[]') from (
    select p.id,
      (select count(*) from public.likes l where l.post_id=p.id) as likes,
      exists(select 1 from public.likes l where l.post_id=p.id and l.owner=public.owner_hash(p_key)) as liked,
      (select count(*) from public.comments c where c.post_id=p.id) as comments
    from public.posts p order by p.id desc limit 100) t
$$;
grant execute on function public.feed_leve(text) to anon;
