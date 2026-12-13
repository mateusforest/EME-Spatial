-- Portal da construtora, 2ª etapa: valor das unidades e desempenho detalhado da página.
-- Nada aqui identifica pessoas: a página manda somas (quantas vezes, quanto tempo) por seção,
-- imagem e botão; a sessão é um número aleatório que nunca sai do navegador.

alter table public.spatial_unidades add column preco numeric(14,2) check (preco is null or (preco > 0 and preco < 1000000000));
grant update (preco) on public.spatial_unidades to authenticated;

create table public.spatial_pagina_eventos (
  slug text not null references public.spatial_empreendimentos(slug) on delete cascade,
  day date not null,
  tipo text not null check (tipo in ('sessao', 'secao', 'imagem', 'clique')),
  alvo text not null check (char_length(alvo) between 1 and 80),
  rotulo text check (char_length(rotulo) <= 120),
  n bigint not null default 0 check (n >= 0),
  ms bigint not null default 0 check (ms >= 0),
  primary key (slug, day, tipo, alvo)
);
alter table public.spatial_pagina_eventos enable row level security;
revoke all on public.spatial_pagina_eventos from public, anon, authenticated;
grant select on public.spatial_pagina_eventos to authenticated;
create policy eventos_ler on public.spatial_pagina_eventos for select to authenticated
  using ((select spatial_construtora_private.pode(slug, false)));

-- Recebe o resumo de uma visita: [{tipo, alvo, rotulo, n, ms}, ...]. Só para empreendimentos cadastrados,
-- no máximo 80 itens, 30 min por item e 300 alvos diferentes por dia e tipo (contra lixo).
create function public.spatial_pagina_registrar(p_slug text, p_itens jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare item jsonb; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_tipo text; v_alvo text; v_rotulo text; v_n bigint; v_ms bigint;
begin
  if p_slug is null or not exists (select 1 from public.spatial_empreendimentos where slug = p_slug)
     or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 80 then
    raise exception 'INVALID_EVENT' using errcode = '22023';
  end if;
  for item in select * from jsonb_array_elements(p_itens) loop
    v_tipo := item->>'tipo'; v_alvo := left(btrim(item->>'alvo'), 80); v_rotulo := left(btrim(item->>'rotulo'), 120);
    v_n := least(greatest(coalesce((item->>'n')::bigint, 0), 0), 50);
    v_ms := least(greatest(coalesce((item->>'ms')::bigint, 0), 0), 1800000);
    continue when v_tipo is null or v_tipo not in ('sessao', 'secao', 'imagem', 'clique') or v_alvo is null or v_alvo = '' or (v_n = 0 and v_ms = 0);
    continue when not exists (select 1 from public.spatial_pagina_eventos e where e.slug = p_slug and e.day = hoje and e.tipo = v_tipo and e.alvo = v_alvo)
      and (select count(*) from public.spatial_pagina_eventos e where e.slug = p_slug and e.day = hoje and e.tipo = v_tipo) >= 300;
    insert into public.spatial_pagina_eventos as e (slug, day, tipo, alvo, rotulo, n, ms)
    values (p_slug, hoje, v_tipo, v_alvo, nullif(v_rotulo, ''), v_n, v_ms)
    on conflict (slug, day, tipo, alvo) do update
      set n = e.n + excluded.n, ms = e.ms + excluded.ms, rotulo = coalesce(excluded.rotulo, e.rotulo);
  end loop;
end;
$$;
revoke all on function public.spatial_pagina_registrar(text, jsonb) from public, anon, authenticated;
grant execute on function public.spatial_pagina_registrar(text, jsonb) to anon, authenticated;
