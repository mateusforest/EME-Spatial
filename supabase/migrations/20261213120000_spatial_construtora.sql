-- Portal da construtora: cada construtora entra com e-mail e senha e vê só os próprios empreendimentos.
-- Guarda a situação das unidades (sem dados de comprador), quem recebe os leads e libera a leitura
-- dos acessos e cliques da página. A equipe Spatial (spatial_portal_members) vê e edita tudo.
-- O registro de reserva não constitui compromisso de venda.

create table public.spatial_empreendimentos (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  nome text not null check (char_length(nome) between 1 and 120),
  construtora text not null check (char_length(construtora) between 1 and 120),
  pagina text check (pagina is null or pagina ~ '^/visitar/[a-z0-9-]+$'),
  lead_chave text check (lead_chave is null or lead_chave ~ '^[a-z0-9-]{1,40}$'),
  criado timestamptz not null default now()
);

create table public.spatial_construtora_membros (
  email text not null check (email = lower(email) and char_length(email) <= 254),
  slug text not null references public.spatial_empreendimentos(slug) on delete cascade,
  papel text not null default 'gestor' check (papel in ('gestor', 'consulta')),
  enabled boolean not null default true,
  criado timestamptz not null default now(),
  primary key (email, slug)
);

create table public.spatial_unidades (
  slug text not null references public.spatial_empreendimentos(slug) on delete cascade,
  codigo text not null check (codigo ~ '^[A-Za-z0-9 -]{1,20}$'),
  andar integer check (andar between -5 and 200),
  final text check (char_length(final) <= 20),
  tipo text check (char_length(tipo) <= 60),
  area numeric(8,2) check (area is null or area > 0),
  status text not null default 'disponivel' check (status in ('disponivel', 'reservada', 'vendida', 'bloqueada')),
  observacao text check (char_length(observacao) <= 280),
  atualizado timestamptz not null default now(),
  atualizado_por text,
  primary key (slug, codigo)
);

create table public.spatial_unidades_historico (
  id bigint generated always as identity primary key,
  slug text not null,
  codigo text not null,
  de text,
  para text not null,
  por text,
  em timestamptz not null default now()
);

create table public.spatial_contatos_lead (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.spatial_empreendimentos(slug) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  whatsapp text not null check (whatsapp ~ '^55[1-9][0-9]9?[0-9]{8}$'),
  email text check (email is null or (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254)),
  ativo boolean not null default true,
  ordem integer not null default 0,
  criado timestamptz not null default now(),
  unique (slug, whatsapp)
);

-- Quem pode ver (consulta ou gestor) e quem pode editar (gestor) um empreendimento.
create schema if not exists spatial_construtora_private;
revoke all on schema spatial_construtora_private from public;
grant usage on schema spatial_construtora_private to authenticated;
create function spatial_construtora_private.pode(p_slug text, p_editar boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.spatial_portal_members m where m.enabled and m.email = lower(auth.jwt()->>'email'))
      or exists (select 1 from public.spatial_construtora_membros c
                 where c.enabled and c.slug = p_slug and c.email = lower(auth.jwt()->>'email')
                   and (not p_editar or c.papel = 'gestor'));
$$;
revoke all on function spatial_construtora_private.pode(text, boolean) from public;
grant execute on function spatial_construtora_private.pode(text, boolean) to authenticated;

alter table public.spatial_empreendimentos enable row level security;
alter table public.spatial_construtora_membros enable row level security;
alter table public.spatial_unidades enable row level security;
alter table public.spatial_unidades_historico enable row level security;
alter table public.spatial_contatos_lead enable row level security;
revoke all on public.spatial_empreendimentos, public.spatial_construtora_membros, public.spatial_unidades,
  public.spatial_unidades_historico, public.spatial_contatos_lead from public, anon, authenticated;

grant select on public.spatial_empreendimentos to authenticated;
create policy emp_ler on public.spatial_empreendimentos for select to authenticated
  using ((select spatial_construtora_private.pode(slug, false)));

-- Cada pessoa vê os próprios acessos; quem é da equipe Spatial vê todos. A lista é mantida por nós.
grant select on public.spatial_construtora_membros to authenticated;
create policy membros_ler on public.spatial_construtora_membros for select to authenticated
  using (email = lower((select auth.jwt()->>'email')) or (select spatial_construtora_private.pode(slug, true)));

grant select on public.spatial_unidades to authenticated;
grant update (status, observacao) on public.spatial_unidades to authenticated;
create policy unidades_ler on public.spatial_unidades for select to authenticated
  using ((select spatial_construtora_private.pode(slug, false)));
create policy unidades_editar on public.spatial_unidades for update to authenticated
  using ((select spatial_construtora_private.pode(slug, true)))
  with check ((select spatial_construtora_private.pode(slug, true)));

grant select on public.spatial_unidades_historico to authenticated;
create policy historico_ler on public.spatial_unidades_historico for select to authenticated
  using ((select spatial_construtora_private.pode(slug, false)));

grant select, insert, update, delete on public.spatial_contatos_lead to authenticated;
create policy contatos_ler on public.spatial_contatos_lead for select to authenticated
  using ((select spatial_construtora_private.pode(slug, false)));
create policy contatos_criar on public.spatial_contatos_lead for insert to authenticated
  with check ((select spatial_construtora_private.pode(slug, true)));
create policy contatos_editar on public.spatial_contatos_lead for update to authenticated
  using ((select spatial_construtora_private.pode(slug, true)))
  with check ((select spatial_construtora_private.pode(slug, true)));
create policy contatos_apagar on public.spatial_contatos_lead for delete to authenticated
  using ((select spatial_construtora_private.pode(slug, true)));

-- Toda troca de situação fica registrada, com quem fez e quando.
create function spatial_construtora_private.registrar_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.atualizado := now();
  new.atualizado_por := lower(auth.jwt()->>'email');
  if new.status is distinct from old.status then
    insert into public.spatial_unidades_historico (slug, codigo, de, para, por)
    values (new.slug, new.codigo, old.status, new.status, new.atualizado_por);
  end if;
  return new;
end;
$$;
create trigger unidades_status before update on public.spatial_unidades
  for each row execute function spatial_construtora_private.registrar_status();

-- A construtora acompanha os acessos e cliques da própria página.
create policy spatial_metrics_construtora on public.spatial_delivery_metrics for select to authenticated
  using (exists (select 1 from public.spatial_empreendimentos e
                 where e.pagina = '/visitar/' || spatial_delivery_metrics.slug and (select spatial_construtora_private.pode(e.slug, false))));
create policy spatial_lead_construtora on public.spatial_lead_rotacao for select to authenticated
  using (exists (select 1 from public.spatial_empreendimentos e
                 where e.lead_chave = spatial_lead_rotacao.chave and (select spatial_construtora_private.pode(e.slug, false))));

-- Mapa público: só código e situação, nunca comprador nem observação.
create function public.spatial_mapa_unidades(p_slug text)
returns table (codigo text, andar integer, final text, status text)
language sql stable security definer set search_path = '' as $$
  select u.codigo, u.andar, u.final, case when u.status = 'bloqueada' then 'vendida' else u.status end
  from public.spatial_unidades u where u.slug = p_slug order by u.andar desc nulls last, u.codigo;
$$;
revoke all on function public.spatial_mapa_unidades(text) from public, anon, authenticated;
grant execute on function public.spatial_mapa_unidades(text) to anon, authenticated;

-- Clique no WhatsApp da página: soma 1 no rodízio do empreendimento e devolve o número da vez.
-- Sem contato ativo devolve null e a página usa o número fixo dela.
create function public.spatial_proximo_contato(p_slug text) returns text
language plpgsql security definer set search_path = '' as $$
declare total integer; v_chave text; n bigint; numero text;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'INVALID_LEAD' using errcode = '22023';
  end if;
  select coalesce(e.lead_chave, e.slug) into v_chave from public.spatial_empreendimentos e where e.slug = p_slug;
  if v_chave is null then return null; end if;
  select count(*) into total from public.spatial_contatos_lead where slug = p_slug and ativo;
  if total = 0 then return null; end if;
  insert into public.spatial_lead_rotacao as r (chave, cliques) values (v_chave, 1)
  on conflict (chave) do update set cliques = r.cliques + 1, atualizado = now()
  returning cliques into n;
  select c.whatsapp into numero from public.spatial_contatos_lead c where c.slug = p_slug and c.ativo
  order by c.ordem, c.criado, c.id offset ((n - 1) % total) limit 1;
  return numero;
end;
$$;
revoke all on function public.spatial_proximo_contato(text) from public, anon, authenticated;
grant execute on function public.spatial_proximo_contato(text) to anon, authenticated;

-- Residencial Atlântico (Sonego). Andares e finais a confirmar com a construtora:
-- 11 andares tipo com finais 01 e 02 (2º ao 12º) e 2 coberturas duplex de 269,11 m².
insert into public.spatial_empreendimentos (slug, nome, construtora, pagina, lead_chave)
values ('residencial-atlantico', 'Residencial Atlântico', 'Sonego Empreendimentos', '/visitar/residencial-atlantico', 'residencial-atlantico');
insert into public.spatial_unidades (slug, codigo, andar, final, tipo)
select 'residencial-atlantico', (a * 100 + f)::text, a, lpad(f::text, 2, '0'), 'Apartamento tipo'
from generate_series(2, 12) a, generate_series(1, 2) f;
insert into public.spatial_unidades (slug, codigo, andar, final, tipo, area) values
  ('residencial-atlantico', '1301', 13, '01', 'Cobertura duplex', 269.11),
  ('residencial-atlantico', '1302', 13, '02', 'Cobertura duplex', 269.11);
insert into public.spatial_contatos_lead (slug, nome, whatsapp, ordem)
values ('residencial-atlantico', 'Sonego (número do site)', '5548991590915', 0);
