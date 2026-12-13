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
  for(const f of ['20261113060601_spatial_portal_private_workspace.sql','20261113062509_spatial_portal_member_initplan.sql','20261204120000_spatial_delivery_metrics.sql','20261213120000_spatial_construtora.sql'])await db.exec(await readFile(new URL('supabase/migrations/'+f,root),'utf8'));
  await db.exec(`insert into public.spatial_empreendimentos(slug,nome,construtora,pagina) values ('outro-predio','Outro','Outra','/visitar/outro-predio');
    insert into public.spatial_unidades(slug,codigo,andar) values ('outro-predio','101',1);
    insert into public.spatial_construtora_membros(email,slug,papel) values ('${SONEGO}','residencial-atlantico','gestor'),('${CONSULTA}','residencial-atlantico','consulta'),('${OUTRA}','outro-predio','gestor');`);
  db.entrar=async email=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:'00000000-0000-0000-0000-000000000009',email})]);await db.exec('set role authenticated');};
  db.anonimo=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claims','',false)");await db.exec('set role anon');};
  return db;
}

test('Atlântico começa com 24 unidades disponíveis e o número do site como contato',async t=>{
  const db=await banco();t.after(()=>db.close());
  await db.entrar(SONEGO);
  const u=(await db.query("select codigo,status from public.spatial_unidades where slug='residencial-atlantico' order by andar,codigo")).rows;
  assert.equal(u.length,24);assert.ok(u.every(r=>r.status==='disponivel'));
  assert.deepEqual(u.slice(-2).map(r=>r.codigo),['1301','1302']);
  assert.deepEqual((await db.query('select whatsapp from public.spatial_contatos_lead')).rows,[{whatsapp:'5548991590915'}]);
});

test('cada construtora vê só o próprio empreendimento; a equipe Spatial vê tudo',async t=>{
  const db=await banco();t.after(()=>db.close());
  await db.entrar(SONEGO);
  assert.deepEqual((await db.query('select slug from public.spatial_empreendimentos')).rows,[{slug:'residencial-atlantico'}]);
  await db.entrar(OUTRA);
  assert.deepEqual((await db.query('select distinct slug from public.spatial_unidades')).rows,[{slug:'outro-predio'}]);
  assert.equal((await db.query("update public.spatial_unidades set status='vendida' where slug='residencial-atlantico' returning codigo")).rows.length,0);
  await db.entrar('ninguem@example.test');
  assert.equal((await db.query('select * from public.spatial_unidades')).rows.length,0);
  await db.entrar(HUB);
  assert.equal((await db.query('select * from public.spatial_empreendimentos')).rows.length,2);
  await db.anonimo();
  await assert.rejects(db.query('select * from public.spatial_unidades'),/permission denied/);
});

test('gestor muda a situação, fica no histórico; consulta só olha; mapa público não mostra observação',async t=>{
  const db=await banco();t.after(()=>db.close());
  await db.entrar(SONEGO);
  await db.query("update public.spatial_unidades set status='reservada', observacao='Cliente da feira' where slug='residencial-atlantico' and codigo='502'");
  await db.query("update public.spatial_unidades set status='vendida' where slug='residencial-atlantico' and codigo='502'");
  await assert.rejects(db.query("update public.spatial_unidades set area=1 where codigo='502'"),/permission denied/);
  await assert.rejects(db.query("update public.spatial_unidades set status='talvez' where codigo='502'"),/check/);
  const h=(await db.query("select de,para,por from public.spatial_unidades_historico where codigo='502' order by id")).rows;
  assert.deepEqual(h,[{de:'disponivel',para:'reservada',por:SONEGO},{de:'reservada',para:'vendida',por:SONEGO}]);
  await db.entrar(CONSULTA);
  assert.equal((await db.query("update public.spatial_unidades set status='disponivel' where codigo='502' returning codigo")).rows.length,0);
  assert.equal((await db.query("insert into public.spatial_contatos_lead(slug,nome,whatsapp) values ('residencial-atlantico','X','5548999990000') returning id").catch(e=>e)).message.includes('row-level security'),true);
  await db.entrar(SONEGO);
  await db.query("update public.spatial_unidades set status='bloqueada' where codigo='601'");
  await db.anonimo();
  const mapa=(await db.query("select * from public.spatial_mapa_unidades('residencial-atlantico')")).rows;
  assert.equal(mapa.length,24);assert.deepEqual(Object.keys(mapa[0]).sort(),['andar','codigo','final','status']);
  assert.equal(mapa.find(r=>r.codigo==='502').status,'vendida');
  assert.equal(mapa.find(r=>r.codigo==='601').status,'vendida');
});

test('contatos: gestor inclui, desativa e o rodízio passa pelos ativos; acessos da página liberados para a construtora',async t=>{
  const db=await banco();t.after(()=>db.close());
  await db.entrar(SONEGO);
  await db.query("insert into public.spatial_contatos_lead(slug,nome,whatsapp,ordem) values ('residencial-atlantico','Ana','5548988887777',1),('residencial-atlantico','Bia','5548977776666',2)");
  await assert.rejects(db.query("insert into public.spatial_contatos_lead(slug,nome,whatsapp) values ('residencial-atlantico','Errado','48999')"),/check/);
  await db.anonimo();
  const vez=[];for(let i=0;i<4;i++)vez.push((await db.query("select public.spatial_proximo_contato('residencial-atlantico') as n")).rows[0].n);
  assert.deepEqual(vez,['5548991590915','5548988887777','5548977776666','5548991590915']);
  await db.entrar(SONEGO);
  await db.query("update public.spatial_contatos_lead set ativo=false where nome='Ana'");
  await db.anonimo();
  assert.equal((await db.query("select public.spatial_proximo_contato('outro-predio') as n")).rows[0].n,null);
  assert.equal((await db.query("select public.spatial_proximo_contato('nao-existe') as n")).rows[0].n,null);
  await db.query("select public.spatial_delivery_hit('residencial-atlantico')");
  await db.query("select public.spatial_delivery_hit('outro-predio')");
  await db.entrar(SONEGO);
  assert.deepEqual((await db.query('select slug from public.spatial_delivery_metrics')).rows,[{slug:'residencial-atlantico'}]);
  assert.deepEqual((await db.query('select chave,cliques::int from public.spatial_lead_rotacao')).rows,[{chave:'residencial-atlantico',cliques:4}]);
});
