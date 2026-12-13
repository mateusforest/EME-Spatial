-- Portal da construtora, 3ª etapa: financeiro das vendas e materiais do projeto.
-- Financeiro: valor de cada venda, repasse, comissão e custo total para a margem. Só gestores da
-- construtora e a equipe Spatial leem e editam. Nada identifica o comprador.
-- Materiais: os arquivos anexados ao projeto no portal Spatial ficam visíveis para quem acessa
-- aquele empreendimento (consulta ou gestor), só para leitura.

create table public.spatial_vendas (
  slug text not null,
  codigo text not null,
  valor numeric(14,2) check (valor is null or (valor > 0 and valor < 1000000000)),
  data date check (data is null or data between '2000-01-01' and '2100-01-01'),
  forma text not null default 'financiamento' check (forma in ('financiamento', 'direto', 'a_vista', 'permuta', 'outro')),
  repasse text not null default 'aguardando' check (repasse in ('nao_se_aplica', 'aguardando', 'em_analise', 'assinado', 'liberado')),
  repasse_valor numeric(14,2) check (repasse_valor is null or (repasse_valor >= 0 and repasse_valor < 1000000000)),
  repasse_data date check (repasse_data is null or repasse_data between '2000-01-01' and '2100-01-01'),
  comissao_pct numeric(5,2) check (comissao_pct is null or comissao_pct between 0 and 20),
  comissao_paga boolean not null default false,
  observacao text check (char_length(observacao) <= 280),
  atualizado timestamptz not null default now(),
  atualizado_por text,
  primary key (slug, codigo),
  foreign key (slug, codigo) references public.spatial_unidades(slug, codigo) on delete cascade
);

create table public.spatial_financeiro (
  slug text primary key references public.spatial_empreendimentos(slug) on delete cascade,
  custo_total numeric(14,2) check (custo_total is null or (custo_total > 0 and custo_total < 100000000000)),
  comissao_padrao numeric(5,2) not null default 5 check (comissao_padrao between 0 and 20),
  atualizado timestamptz not null default now(),
  atualizado_por text
);

create function spatial_construtora_private.carimbo() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.atualizado := now();
  new.atualizado_por := lower(auth.jwt()->>'email');
  return new;
end;
$$;
create trigger spatial_vendas_carimbo before insert or update on public.spatial_vendas
  for each row execute function spatial_construtora_private.carimbo();
create trigger spatial_financeiro_carimbo before insert or update on public.spatial_financeiro
  for each row execute function spatial_construtora_private.carimbo();

alter table public.spatial_vendas enable row level security;
alter table public.spatial_financeiro enable row level security;
revoke all on public.spatial_vendas, public.spatial_financeiro from public, anon, authenticated;
grant select, insert, update, delete on public.spatial_vendas to authenticated;
grant select, insert, update on public.spatial_financeiro to authenticated;
create policy vendas_gestor on public.spatial_vendas for all to authenticated
  using ((select spatial_construtora_private.pode(slug, true)))
  with check ((select spatial_construtora_private.pode(slug, true)));
create policy financeiro_gestor on public.spatial_financeiro for all to authenticated
  using ((select spatial_construtora_private.pode(slug, true)))
  with check ((select spatial_construtora_private.pode(slug, true)));

-- Materiais anexados ao projeto no portal Spatial (documentos 'media' do tipo 'material', não arquivados).
create function public.spatial_construtora_materiais(p_slug text)
returns table (id text, nome text, arquivo text, categoria text, setor text, tamanho bigint, criado timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.document_id, d.payload->>'name', d.payload->>'filename', d.payload->>'category', d.payload->>'sector',
         coalesce((d.payload->>'size')::bigint, 0), (d.payload->>'createdAt')::timestamptz
    from public.spatial_portal_documents d
   where spatial_construtora_private.pode(p_slug, false)
     and d.kind = 'media' and d.payload->>'kind' = 'material'
     and d.payload->>'project' = p_slug
     and coalesce((d.payload->>'archived')::boolean, false) = false
   order by (d.payload->>'createdAt') desc
   limit 500;
$$;
revoke all on function public.spatial_construtora_materiais(text) from public, anon, authenticated;
grant execute on function public.spatial_construtora_materiais(text) to authenticated;

-- Para baixar: devolve a pasta do arquivo (dono no portal Spatial) se quem pede acessa aquele projeto.
create function public.spatial_construtora_material_dono(p_id text) returns uuid
language sql stable security definer set search_path = '' as $$
  select d.owner_id from public.spatial_portal_documents d
   where d.kind = 'media' and d.document_id = p_id and d.payload->>'kind' = 'material'
     and coalesce((d.payload->>'archived')::boolean, false) = false
     and spatial_construtora_private.pode(d.payload->>'project', false)
   limit 1;
$$;
revoke all on function public.spatial_construtora_material_dono(text) from public, anon, authenticated;
grant execute on function public.spatial_construtora_material_dono(text) to authenticated;
