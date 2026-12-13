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

test('valor da unidade: gestor grava, consulta não, mapa público não mostra',async t=>{
  const db=await banco();t.after(()=>db.close());
  await db.entrar(SONEGO);
  await db.query("update public.spatial_unidades set preco=1250000 where codigo='502'");
  await assert.rejects(db.query("update public.spatial_unidades set preco=-1 where codigo='502'"),/check/);
  assert.equal(Number((await db.query("select preco from public.spatial_unidades where codigo='502'")).rows[0].preco),1250000);
  await db.entrar(CONSULTA);
  assert.equal((await db.query("update public.spatial_unidades set preco=1 where codigo='502' returning codigo")).rows.length,0);
  await db.anonimo();
  assert.ok(!('preco' in (await db.query("select * from public.spatial_mapa_unidades('residencial-atlantico')")).rows[0]));
});

test('desempenho: a página soma seções, imagens e cliques; só a construtora lê; lixo é recusado',async t=>{
  const db=await banco();t.after(()=>db.close());
  await db.anonimo();
  const visita=JSON.stringify([{tipo:'sessao',alvo:'total',n:1,ms:90000},{tipo:'secao',alvo:'apartamento',rotulo:'O apartamento',n:1,ms:40000},{tipo:'imagem',alvo:'piscina.webp',rotulo:'Piscina',n:2,ms:8000},{tipo:'clique',alvo:'contato:falar',rotulo:'Falar com um corretor',n:1},{tipo:'inventado',alvo:'x',n:1},{tipo:'secao',alvo:'local',n:999,ms:99999999}]);
  await db.query("select public.spatial_pagina_registrar('residencial-atlantico',$1::jsonb)",[visita]);
  await db.query("select public.spatial_pagina_registrar('residencial-atlantico',$1::jsonb)",[visita]);
  await assert.rejects(db.query("select public.spatial_pagina_registrar('nao-cadastrado','[]'::jsonb)"),/INVALID_EVENT/);
  await assert.rejects(db.query('select * from public.spatial_pagina_eventos'),/permission denied/);
  await db.entrar(OUTRA);
  assert.equal((await db.query('select * from public.spatial_pagina_eventos')).rows.length,0);
  await db.entrar(SONEGO);
  const r=Object.fromEntries((await db.query('select tipo,alvo,n::int,ms::int from public.spatial_pagina_eventos order by tipo,alvo')).rows.map(x=>[x.tipo+'/'+x.alvo,[x.n,x.ms]]));
  assert.deepEqual(r,{'clique/contato:falar':[2,0],'imagem/piscina.webp':[4,16000],'secao/apartamento':[2,80000],'secao/local':[100,3600000],'sessao/total':[2,180000]});
});

test('financeiro: só gestor e equipe Spatial leem e editam vendas e custo',async t=>{
  const db=await banco();t.after(()=>db.close());
  await db.entrar(SONEGO);
  await db.query("insert into public.spatial_vendas(slug,codigo,valor,data,repasse,comissao_pct) values ('residencial-atlantico','702',1290000,'2026-12-01','em_analise',5)");
  await db.query("insert into public.spatial_financeiro(slug,custo_total) values ('residencial-atlantico',18000000)");
  const v=(await db.query("select valor,atualizado_por from public.spatial_vendas")).rows[0];
  assert.equal(Number(v.valor),1290000);assert.equal(v.atualizado_por,SONEGO);
  await assert.rejects(db.query("insert into public.spatial_vendas(slug,codigo,comissao_pct) values ('residencial-atlantico','801',50)"),/check/);
  await db.entrar(CONSULTA);
  assert.equal((await db.query('select * from public.spatial_vendas')).rows.length,0);
  assert.equal((await db.query('select * from public.spatial_financeiro')).rows.length,0);
  await db.entrar(OUTRA);
  assert.equal((await db.query('select * from public.spatial_vendas')).rows.length,0);
  await assert.rejects(db.query("insert into public.spatial_vendas(slug,codigo) values ('residencial-atlantico','801')"),/row-level security/);
  await db.entrar(HUB);
  assert.equal((await db.query('select * from public.spatial_vendas')).rows.length,1);
});

test('materiais anexados no portal Spatial aparecem para quem acessa o projeto',async t=>{
  const db=await banco();t.after(()=>db.close());
  const dono='00000000-0000-0000-0000-0000000000aa';
  await db.exec(`insert into auth.users(id) values ('${dono}');
    insert into public.spatial_portal_documents(owner_id,kind,document_id,payload) values
    ('${dono}','media','mat-11111111-1111-1111-1111-111111111111','{"kind":"material","name":"Tabela de vendas","filename":"tabela.pdf","project":"residencial-atlantico","sector":"Comercial","category":"Documentos","size":2048,"createdAt":"2026-12-10T10:00:00Z","archived":false}'),
    ('${dono}','media','mat-22222222-2222-2222-2222-222222222222','{"kind":"material","name":"Antigo","filename":"a.pdf","project":"residencial-atlantico","sector":"Comercial","category":"Documentos","size":1,"createdAt":"2026-12-01T10:00:00Z","archived":true}'),
    ('${dono}','media','mat-33333333-3333-3333-3333-333333333333','{"kind":"material","name":"De outro","filename":"o.pdf","project":"outro-predio","sector":"Comercial","category":"Documentos","size":1,"createdAt":"2026-12-01T10:00:00Z","archived":false}');`);
  await db.entrar(CONSULTA);
  const m=(await db.query("select id,nome,tamanho from public.spatial_construtora_materiais('residencial-atlantico')")).rows;
  assert.deepEqual(m.map(r=>r.nome),['Tabela de vendas']);
  assert.equal((await db.query("select public.spatial_construtora_material_dono('mat-11111111-1111-1111-1111-111111111111') d")).rows[0].d,dono);
  assert.equal((await db.query("select public.spatial_construtora_material_dono('mat-33333333-3333-3333-3333-333333333333') d")).rows[0].d,null);
  assert.equal((await db.query("select public.spatial_construtora_material_dono('mat-22222222-2222-2222-2222-222222222222') d")).rows[0].d,null);
  await db.entrar(OUTRA);
  assert.equal((await db.query("select * from public.spatial_construtora_materiais('residencial-atlantico')")).rows.length,0);
  await db.anonimo();
  await assert.rejects(db.query("select * from public.spatial_construtora_materiais('residencial-atlantico')"),/permission denied/);
});
