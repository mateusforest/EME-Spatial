-- Banco ANTIGO (EME Select, projeto vjoajqrwqdeujqaognac). NÃO rodar no banco novo do Spatial.
-- As páginas das entregas já contam cada clique de WhatsApp na tabela spatial_lead_rotacao
-- (função spatial_proximo_lead). Esta função só deixa o portal LER esses totais.
-- Não altera a tabela nem o rodízio dos corretores. Expõe apenas: chave, total de cliques e data do último.
create or replace function public.spatial_lead_cliques()
returns table (chave text, cliques bigint, atualizado timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.chave, r.cliques, r.atualizado from public.spatial_lead_rotacao r;
$$;
revoke all on function public.spatial_lead_cliques() from public, anon, authenticated;
grant execute on function public.spatial_lead_cliques() to anon, authenticated;
