import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {realProjects,summarizeMetrics,summarizeMoney,projectBudgetSeed,projectOperationSeed} from '../shared/portal-projects.ts';

const root=new URL('../',import.meta.url);
test('real projects point to published pages and are counted by the middleware',async()=>{
  const middleware=await readFile(new URL('middleware.ts',root),'utf8');
  const counted=[...middleware.match(/new Set\(\[([^\]]*)\]\)/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]).sort();
  assert.deepEqual(counted,realProjects.map(p=>p.slug).sort());
  for(const p of realProjects){
    assert.equal(p.url,'/visitar/'+p.slug);
    assert.ok(existsSync(new URL('public/visitar/'+p.slug+'/index.html',root)),p.slug);
    assert.ok(existsSync(new URL('public'+p.cover,root)),p.cover);
    assert.ok((await readFile(new URL('public/visitar/'+p.slug+'/index.html',root),'utf8')).includes("p_chave: '"+p.leadKey+"'"),p.leadKey);
    const page=await readFile(new URL('public/visitar/'+p.slug+'/index.html',root),'utf8');
    assert.ok(page.includes("fetch(CONTADOR, {")&&!page.includes('supabase.co')&&!page.includes('sb_publishable'),'a página não carrega endereço nem chave de banco');
  }
});
test('metrics: totals, today, last seven days and unavailable sources',()=>{
  const p=realProjects[0],other=realProjects[1];
  const rows=[{slug:p.slug,day:'2026-12-04',visits:5,clicks:1},{slug:p.slug,day:'2026-11-28',visits:7,clicks:0},{slug:p.slug,day:'2026-11-27',visits:11,clicks:0},{slug:other.slug,day:'2026-12-04',visits:99,clicks:9}];
  const leads=[{chave:p.leadKey,cliques:12,atualizado:'2026-12-03T21:02:15Z'}];
  const s=summarizeMetrics(p,rows,leads,'2026-12-04');
  assert.deepEqual([s.visits,s.visitsToday,s.visitsWeek,s.since,s.clicks,s.lastClick],[23,5,12,'2026-11-27',13,'2026-12-03T21:02:15Z']);
  const none=summarizeMetrics(p,null,null,'2026-12-04');
  assert.deepEqual([none.visits,none.clicks],[null,null]);
  assert.equal(summarizeMetrics(p,null,leads,'2026-12-04').clicks,12);
  assert.equal(summarizeMetrics(p,[],[],'2026-12-04').visits,0);
});
test('money: budget value and received amounts come from the saved documents',()=>{
  const p=realProjects[0];
  assert.deepEqual(summarizeMoney(null,null,'2026-12-04'),{quoted:null,agreed:null,received:null,due:null,hasBudget:false,hasOperation:false});
  const budget=projectBudgetSeed(p),operation=projectOperationSeed(p);
  assert.equal(budget.name,p.name);assert.equal(operation.units,p.units);
  assert.equal(summarizeMoney(budget,operation,'2026-12-04').quoted,null);
  budget.commercial.price='4000';operation.fee='4000';
  operation.receipts=[{id:'a',lot:'Casa 1',entryDate:'2026-11-10',dueDate:'2026-11-17',fee:'4000',received:'1500',paidDate:'2026-11-12'}];
  const m=summarizeMoney(budget,operation,'2026-12-04');
  assert.deepEqual([m.quoted,m.agreed,m.received,m.due],[8000,8000,1500,2500]);
  assert.equal(summarizeMoney({broken:true},{broken:true},'2026-12-04').quoted,null);
});
test('PostgreSQL: anyone can add a hit, only portal members can read the numbers',async t=>{
  const db=new PGlite();t.after(()=>db.close());
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name,'/') $$;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id serial primary key,bucket_id text,name text); alter table storage.objects enable row level security;
    grant usage on schema public,auth,storage to anon,authenticated;`);
  for(const f of ['20261113060601_spatial_portal_private_workspace.sql','20261113062509_spatial_portal_member_initplan.sql','20261204120000_spatial_delivery_metrics.sql'])await db.exec(await readFile(new URL('supabase/migrations/'+f,root),'utf8'));
  async function login(email){await db.exec('reset role');await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:'00000000-0000-0000-0000-000000000001',email})]);await db.exec('set role authenticated');}
  await db.exec('set role anon');
  await db.query("select public.spatial_delivery_hit('casa-bernardi-feliciano')");
  await db.query("select public.spatial_delivery_hit('casa-bernardi-feliciano','visit')");
  await db.query("select public.spatial_delivery_hit('casa-bernardi-feliciano','click')");
  await assert.rejects(db.query("select public.spatial_delivery_hit('Nome Inválido')"),/INVALID_HIT/);
  await assert.rejects(db.query("select public.spatial_delivery_hit('casa-bernardi-feliciano','compra')"),/INVALID_HIT/);
  await assert.rejects(db.query('select * from public.spatial_delivery_metrics'),/permission denied/);
  await assert.rejects(db.query("insert into public.spatial_delivery_metrics(slug,day,visits) values ('x','2026-01-01',999)"),/permission denied/);
  await login('hub@groupmf.com.br');
  const rows=(await db.query('select slug,visits::int,clicks::int from public.spatial_delivery_metrics')).rows;
  assert.deepEqual(rows,[{slug:'casa-bernardi-feliciano',visits:2,clicks:1}]);
  await assert.rejects(db.query("update public.spatial_delivery_metrics set visits=0"),/permission denied/);
  await login('estranho@example.test');
  assert.equal((await db.query('select * from public.spatial_delivery_metrics')).rows.length,0);
  await login('hub@groupmf.com.br');
  assert.deepEqual((await db.query('select chave,cliques::int from public.spatial_lead_rotacao')).rows,[{chave:'bernardi-feliciano',cliques:12}]);
  await db.exec('reset role; set role anon');
  assert.deepEqual((await db.query("select public.spatial_proximo_lead('bernardi-feliciano',3) as vez")).rows,[{vez:0}]);
  assert.deepEqual((await db.query("select public.spatial_proximo_lead('club-veneto',3) as vez")).rows,[{vez:0}]);
  assert.deepEqual((await db.query("select public.spatial_proximo_lead('club-veneto',3) as vez")).rows,[{vez:1}]);
  await assert.rejects(db.query("select public.spatial_proximo_lead('club-veneto',0)"),/INVALID_LEAD/);
  await assert.rejects(db.query('select * from public.spatial_lead_rotacao'),/permission denied/);
  await login('hub@groupmf.com.br');
  assert.deepEqual((await db.query('select chave,cliques::int from public.spatial_lead_rotacao order by chave')).rows,[{chave:'bernardi-feliciano',cliques:13},{chave:'club-veneto',cliques:2}]);
  await db.exec('reset role');
  await db.exec("insert into public.spatial_delivery_metrics(slug,day) select 'lixo-'||n, current_date from generate_series(1,99) n");
  await db.exec('set role anon');
  await assert.rejects(db.query("select public.spatial_delivery_hit('mais-um-inventado')"),/TOO_MANY_DELIVERIES/);
  await db.query("select public.spatial_delivery_hit('casa-bernardi-feliciano')");
});
