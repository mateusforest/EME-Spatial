-- Acessos e cliques por entrega publicada (/visitar/<slug>), um registro por dia.
-- Quem grava: o site, sem login, só pela função abaixo (soma 1). Quem lê: só membros do portal.
create table public.spatial_delivery_metrics (
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  day date not null,
  visits bigint not null default 0 check (visits >= 0),
  clicks bigint not null default 0 check (clicks >= 0),
  primary key (slug, day)
);
alter table public.spatial_delivery_metrics enable row level security;
revoke all on public.spatial_delivery_metrics from public, anon, authenticated;
grant select on public.spatial_delivery_metrics to authenticated;
create policy spatial_metrics_read on public.spatial_delivery_metrics for select to authenticated
  using (exists (select 1 from public.spatial_portal_members where enabled));

-- Só soma 1 ao dia de hoje (horário de Brasília). Não devolve nem permite ler nada.
-- O limite de 100 entregas diferentes impede que alguém encha a tabela com nomes inventados.
create function public.spatial_delivery_hit(p_slug text, p_kind text default 'visit') returns void
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if p_slug is null or p_kind is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) > 60
     or p_kind not in ('visit', 'click') then
    raise exception 'INVALID_HIT' using errcode = '22023';
  end if;
  if not exists (select 1 from public.spatial_delivery_metrics where slug = p_slug)
     and (select count(distinct slug) from public.spatial_delivery_metrics) >= 100 then
    raise exception 'TOO_MANY_DELIVERIES' using errcode = '22023';
  end if;
  insert into public.spatial_delivery_metrics as m (slug, day, visits, clicks)
    values (p_slug, today, (p_kind = 'visit')::int, (p_kind = 'click')::int)
  on conflict (slug, day) do update set visits = m.visits + excluded.visits, clicks = m.clicks + excluded.clicks;
end;
$$;
revoke all on function public.spatial_delivery_hit(text, text) from public, anon, authenticated;
grant execute on function public.spatial_delivery_hit(text, text) to anon, authenticated;
