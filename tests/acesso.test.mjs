import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const root=new URL('../',import.meta.url);
const SONEGO='vendas@sonego.test',OUTRA='gestor@outra.test',HUB='hub@groupmf.com.br',CONSULTA='olhar@sonego.test';
async function banco(){
  const db=new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name,'/') $$;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id serial primary key,bucket_id text,name text); alter table storage.objects enable row level security;
    grant usage on schema public,auth,storage to anon,authenticated;`);
  for(const f of ['20261113060601_spatial_portal_private_workspace.sql','20261113062509_spatial_portal_member_initplan.sql','20261204120000_spatial_delivery_metrics.sql','20261213120000_spatial_construtora.sql','20261213180000_spatial_construtora_desempenho.sql','20261213220000_spatial_construtora_financeiro.sql'])await db.exec(await readFile(new URL('supabase/migrations/'+f,root),'utf8'));
  await db.exec(`insert into public.spatial_empreendimentos(slug,nome,construtora,pagina) values ('outro-predio','Outro','Outra','/visitar/outro-predio');
    insert into public.spatial_unidades(slug,codigo,andar) values ('outro-predio','101',1);
    insert into public.spatial_construtora_membros(email,slug,papel) values ('${SONEGO}','residencial-atlantico','gestor'),('${CONSULTA}','residencial-atlantico','consulta'),('${OUTRA}','outro-predio','gestor');`);
  db.entrar=async email=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:'00000000-0000-0000-0000-000000000009',email})]);await db.exec('set role authenticated');};
  db.anonimo=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims','',false)");await db.exec('set role anon');};
  return db;
}
test('Acesso por projeto, suspensão e restrição à administração',async t=>{
 const db=await banco();t.after(()=>db.close());
 const uid='00000000-0000-0000-0000-000000000008',email='novo@example.test';
 await db.exec(`alter table auth.users add email text,add email_confirmed_at timestamptz;
 insert into auth.users values ('00000000-0000-0000-0000-000000000009','${HUB}',now()),('${uid}','${email}',now())`);
 const migration=await readFile('supabase/migrations/20261214190000_spatial_acessos.sql','utf8');
 await db.exec(migration);await db.exec(migration);
 const rpc=(action,slug='novo')=>db.query("select spatial_gerir_acesso($1,$2,$3,'consulta','Novo','Empresa',$4) as r",[action,slug,email,uid]);
 await db.anonimo();await assert.rejects(rpc('listar'),/permission denied/);
 await db.entrar(HUB);await rpc('conceder');assert.equal((await rpc('listar')).rows[0].r.rows.length,1);
 await assert.rejects(rpc('suspender','outro-predio'),/não encontrado/);
 const check=async n=>{
 await db.entrar(email);await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:uid,email})]);
 await assert.rejects(rpc('conceder','outro-predio'),/administração/);
 assert.deepEqual((await db.query("select slug from spatial_empreendimentos")).rows,n?[{slug:'novo'}]:[]);
 };
 await check(1);await db.entrar(HUB);await rpc('suspender');await check(0);
 await db.entrar(HUB);await rpc('reativar');await check(1);
});
