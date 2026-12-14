-- EME Spatial | SQL Editor do projeto wsncsiccdogehkztygjx
-- Executar uma vez. Pode ser reaplicado. Não cria contas nem modifica os acessos existentes.
begin;
do $$
begin
  if to_regclass('public.spatial_construtora_membros') is null
     or to_regclass('public.spatial_empreendimentos') is null
     or to_regclass('public.spatial_portal_members') is null then
    raise exception 'Portal Spatial não encontrado. Confira se está no banco correto.';
  end if;
end $$;

create or replace function public.spatial_gerir_acesso(
 p_acao text, p_slug text, p_email text default null, p_papel text default 'consulta',
 p_nome text default null, p_empresa text default null, p_usuario uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 e text := lower(trim(p_email));
 u uuid;
 confirmado boolean;
 empresa text;
begin
 -- Identidade validada no Auth e na lista interna. Nunca aceitar o administrador pelo formulário.
 if not exists (
  select 1 from auth.users a join public.spatial_portal_members m on m.email=lower(a.email)
  where a.id=auth.uid() and a.email_confirmed_at is not null and m.enabled
    and m.email=lower(auth.jwt()->>'email') and m.email='hub@groupmf.com.br'
 ) then raise exception 'Somente a administração Spatial pode gerenciar acessos.' using errcode='42501'; end if;
 if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug)>60 then
  raise exception 'Identificador de projeto inválido.';
 end if;
 select construtora into empresa from public.spatial_empreendimentos where slug=p_slug;
 if p_acao='listar' then
  return jsonb_build_object('empresa',empresa,'rows',coalesce((
   select jsonb_agg(jsonb_build_object('email',m.email,'papel',m.papel,'ativo',m.enabled,
    'confirmado',exists(select 1 from auth.users a where lower(a.email)=m.email and a.email_confirmed_at is not null)) order by m.email)
   from public.spatial_construtora_membros m where m.slug=p_slug
  ),'[]'::jsonb));
 end if;
 if e is null or e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or length(e)>254
   or exists(select 1 from public.spatial_portal_members where email=e) then
   raise exception 'Use um e-mail válido e externo à equipe Spatial.';
 end if;
 if p_acao='suspender' then
   update public.spatial_construtora_membros set enabled=false where email=e and slug=p_slug;
   if not found then raise exception 'Acesso não encontrado neste projeto.'; end if;
   return '{"ok":true}'::jsonb;
 end if;
 select id,email_confirmed_at is not null into u,confirmado from auth.users where lower(email)=e;
 if p_acao='verificar' then
   return jsonb_build_object('existe',u is not null,'confirmado',confirmado,'usuario',u);
 end if;
 if p_acao is null or p_acao not in ('conceder','reativar','perfil') or u is null or u is distinct from p_usuario
    or p_papel is null or p_papel not in ('gestor','consulta') then
   raise exception 'Confira a conta e o perfil selecionado.';
 end if;
 if p_acao='conceder' then
   if empresa is null then
     if coalesce(length(trim(p_nome)),0) not between 1 and 120 or coalesce(length(trim(p_empresa)),0) not between 1 and 120 then
       raise exception 'Informe o nome do projeto e da construtora.';
     end if;
     insert into public.spatial_empreendimentos(slug,nome,construtora,pagina)
       values(p_slug,trim(p_nome),trim(p_empresa),'/visitar/'||p_slug) on conflict(slug) do nothing;
   end if;
   insert into public.spatial_construtora_membros(slug,email,papel,enabled) values(p_slug,e,p_papel,true)
     on conflict(slug,email) do nothing;
   if not found then raise exception 'Este e-mail já tem um vínculo. Atualize a lista.'; end if;
 else
   update public.spatial_construtora_membros
   set enabled=case when p_acao='reativar' then true else enabled end,
       papel=case when p_acao='perfil' then p_papel else papel end
   where email=e and slug=p_slug;
   if not found then raise exception 'Acesso não encontrado neste projeto.'; end if;
 end if;
 return jsonb_build_object('ok',true,'confirmado',confirmado);
end $$;

revoke all on function public.spatial_gerir_acesso(text,text,text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.spatial_gerir_acesso(text,text,text,text,text,text,uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
select 'Acessos por projeto instalados' as resultado,
 exists(select 1 from public.spatial_portal_members where email='hub@groupmf.com.br' and enabled) as administrador_ativo;
