import {useEffect,useRef,useState,lazy,Suspense} from 'react';
import type {FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {FileSignature,FolderClosed,Presentation,LayoutDashboard,Box,Image,Clapperboard,Calculator,FileText,Receipt,Wallet,ArrowUpRight,Plus,ChevronRight,PanelLeftClose,PanelLeftOpen,Download,FolderOpen,Check,Settings2,X,Layers3,Building2} from 'lucide-react';

import '@fontsource-variable/geist/index.css';
import './portal.css';
import './shell.css';
import {PortalAccess,AccountMenu,AccountSettings} from './PortalAccess';
import {workspace,canLeaveWorkspace,setEditorDirty} from './cloud';
const Materials=lazy(()=>import('./Materials'));
const Studio=lazy(()=>import('./SpatialStudio'));
const CommercialPresentation=lazy(()=>import('./CommercialPresentation'));
const Proposals=lazy(()=>import('./Proposals'));
const Quotes=lazy(()=>import('./Quotes'));
const ContractForm=lazy(()=>import('./ContractForm'));
const LotOperation=lazy(()=>import('./LotOperation'));
const Production=lazy(()=>import('./ProductionStudio74'));
const ShowcaseTools=lazy(()=>import('./ShowcaseTools'));
const Projects=lazy(()=>import('./Projects'));
const sections=[{id:'inicio',label:'Visão geral',icon:LayoutDashboard},{id:'projetos',label:'Projetos',icon:FolderOpen},{id:'materiais',label:'Materiais',icon:FolderClosed},{id:'contratos',label:'Contratos',icon:FileText},{id:'financeiro',label:'Financeiro',icon:Wallet},{id:'orcamentos',label:'Orçamentos',icon:Calculator},{id:'propostas',label:'Propostas',icon:FileSignature},{id:'notas',label:'Notas e faturamento',icon:Receipt},{id:'apresentacao',label:'Apresentação comercial',icon:Presentation},{id:'solucoes',label:'Soluções e ferramentas',icon:Layers3},{id:'estudio',label:'Estúdio 3D',icon:Box},{id:'producao',label:'Produção visual',icon:Clapperboard},{id:'imagens',label:'Imagens',icon:Image},{id:'videos',label:'Vídeos',icon:Clapperboard}];
import type {Entry} from '../../shared/management'
import {dealTerms} from '../../shared/deal'
const Management=lazy(()=>import('./Management'))
type Brief={id:string;type:string;name:string;prompt:string;format:string;reference:string};
const money=(value:number)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
function read<T>(key:string,fallback:T):T{try{const data=JSON.parse(workspace.readRaw(key)||'null');return Array.isArray(data)?data as T:fallback;}catch{return fallback;}}
function download(value:unknown,name:string){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function App(){
 const savingRef=useRef(false),snapshots=useRef<Record<string,string|null>>({'eme-spatial:management:v1':workspace.readRaw('eme-spatial:management:v1'),'eme-spatial:briefs:v1':workspace.readRaw('eme-spatial:briefs:v1')});
 const [saving,setSaving]=useState(false);
 useEffect(()=>{setEditorDirty('records',saving);return()=>setEditorDirty('records',false);},[saving]);
 const route=()=>location.pathname.split('/')[2]||'inicio';
 const [page,setPage]=useState(route),[menu,setMenu]=useState(false),[notice,setNotice]=useState('');
 const [entries,setEntries]=useState<Entry[]>(()=>read('eme-spatial:management:v1',[])),[briefs,setBriefs]=useState<Brief[]>(()=>read('eme-spatial:briefs:v1',[]));
 const [contract,setContract]=useState('demo-1'),[portion,setPortion]=useState(30),[tax,setTax]=useState(6);
 const selected=sections.find(s=>s.id===page);const title=selected?.label||(page==='operacao'?'Etapas e repasses':page==='cadastro'?'Cadastro do projeto':'Configurações');
 const doc=new URLSearchParams(location.search).get('doc')||''
 const managed=['inicio','financeiro'].includes(page)||page==='contratos'&&!doc||page==='projetos'&&!!doc
 const [,reroute]=useState(0)
 function go(id:string,doc?:string){if(!canLeaveWorkspace())return;history.pushState({},'',(id==='inicio'?'/portal':'/portal/'+id)+(doc?'?doc='+encodeURIComponent(doc):''));setPage(id);reroute(n=>n+1);setMenu(false);window.scrollTo(0,0);}
 useEffect(()=>{const onPop=()=>{if(!canLeaveWorkspace()){history.pushState({},'',page==='inicio'?'/portal':'/portal/'+page);return;}setPage(route());reroute(n=>n+1);};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop);},[page]);
 useEffect(()=>{if(!menu)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[menu]);
 useEffect(()=>{document.title=title+' · EME Spatial';},[title]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),6000);return()=>clearTimeout(t);},[notice]);
 async function persist<T>(key:string,value:T,update:()=>void){if(savingRef.current)return false;savingRef.current=true;setSaving(true);try{snapshots.current[key]=await workspace.saveRaw(key,value,snapshots.current[key]);update();setNotice('Salvo na sua conta.');return true;}catch(e){setNotice((e as Error).message);return false;}finally{savingRef.current=false;setSaving(false);}}

 async function saveBrief(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget);const row:Brief={id:crypto.randomUUID(),type:page,name:String(data.get('name')).trim(),prompt:String(data.get('prompt')).trim(),format:String(data.get('format')),reference:String(data.get('reference'))};await persist('eme-spatial:briefs:v1',[...briefs,row],()=>setBriefs([...briefs,row]));}
 const contracts=entries.filter(e=>e.type==='contratos');
 const saveEntries=(rows:Entry[])=>persist('eme-spatial:management:v1',rows,()=>setEntries(rows));

 const picked=contracts.find(e=>e.id===contract)||contracts[0],contractTotal=picked?dealTerms(picked).total:0,invoice=contractTotal*portion/100;

 return <div className="workspace select-portal"><a className="skip-link" href="#main">Pular para o conteúdo</a>{menu&&<button aria-label="Fechar menu" className="scrim" onClick={()=>setMenu(false)}/>}
 <aside className={menu?'sidebar open':'sidebar'}><button className="brand" aria-label="Início do portal" onClick={()=>go("inicio")}><img src="/assets/eme-spatial-logo.png" alt="" width={64} height={64}/><span><b>eme</b>spatial<b>.</b></span></button><p className="nav-label">GESTÃO</p><nav aria-label="Portal">{sections.map(s=><div key={s.id}>{s.id==='orcamentos'&&<p className="nav-label">COMERCIAL</p>}{s.id==='solucoes'&&<p className="nav-label">ESTÚDIO</p>}<button onClick={()=>go(s.id)} className={(page==='operacao'?'contratos':page==='cadastro'?'projetos':page)===s.id?'nav-item active':'nav-item'} aria-current={page===s.id?'page':undefined}><s.icon size={18} strokeWidth={1.65}/>{s.label}</button></div>)}</nav><div className="sidebar-bottom"><a className="nav-item" href="/ia/#equipe" target="_blank" rel="noopener noreferrer"><Layers3 size={18}/>Pedidos Spatial IA</a><a className="nav-item" href="/construtora" target="_blank" rel="noopener"><Building2 size={18}/>Portal das construtoras</a><button className="nav-item" onClick={()=>go('configuracoes')}><Settings2 size={18}/>Configurações</button><div className="profile"><span>MF</span><div>Mateus Forest<small>Minha conta</small></div><button aria-label="Recolher menu" className="mobile-only" onClick={()=>setMenu(false)}><PanelLeftClose size={18}/></button></div></div></aside>
 <div className="workspace-body"><header className="topbar"><div className="breadcrumb"><button className="mobile-only" aria-label="Abrir menu" onClick={()=>setMenu(true)}><PanelLeftOpen size={20}/></button><button className="crumb-home" onClick={()=>go('inicio')}>Portal</button><ChevronRight size={14}/>{(page==='projetos'&&doc)||page==='cadastro'?<button className="crumb-home" onClick={()=>go('projetos')}>Projetos</button>:<strong>{title}</strong>}</div><div className="top-actions"><AccountMenu/><a href="/" target="_blank" rel="noreferrer">Ver site <ArrowUpRight size={15}/></a></div></header>
 <main id="main">{!managed&&!['materiais','cadastro','orcamentos','propostas'].includes(page)&&<div className="page-heading"><div><h1>{page==='operacao'||page==='contratos'?'Etapas e repasses':title}</h1></div>{page==='contratos'||page==='operacao'?<button className="secondary" onClick={()=>go(doc?'projetos':'contratos',doc)}>Voltar à carteira</button>:page==='projetos'?<button className="primary" onClick={()=>go('cadastro')}><Plus size={16}/>Novo projeto</button>:null}</div>}
{page==='materiais'&&<Suspense fallback={<p>Carregando materiais…</p>}><Materials entries={entries} go={go}/></Suspense>}
{managed&&<Suspense fallback={<p>Carregando carteira…</p>}><Management key={page+doc} page={page} doc={doc} go={go} entries={entries} saving={saving} save={saveEntries}/></Suspense>}
{(page==='operacao'||page==='contratos'&&doc)&&<Suspense fallback={<p>Carregando…</p>}><LotOperation/></Suspense>}
 {page==='solucoes'&&<Suspense fallback={<div className="panel">Carregando soluções…</div>}><ShowcaseTools/></Suspense>}
 {page==='projetos'&&!doc&&<Suspense fallback={<div className="panel">Carregando projetos…</div>}><Projects go={go} entries={entries}/></Suspense>}
 {page==='estudio'&&<Suspense fallback={<div className="panel">Carregando ferramentas do estúdio…</div>}><Studio initialTab="project"/></Suspense>}
 {page==='apresentacao'&&<Suspense fallback={<p>Carregando apresentação…</p>}><CommercialPresentation/></Suspense>}
 {page==='propostas'&&<Suspense fallback={<p>Carregando propostas…</p>}><Proposals key={doc} doc={doc} go={go} entries={entries}/></Suspense>}
 {page==='orcamentos'&&<Suspense fallback={<div className="panel">Carregando orçamento…</div>}><Quotes key={doc} doc={doc} go={go} entries={entries} save={saveEntries}/></Suspense>}
 {page==='cadastro'&&<Suspense fallback={<p>Carregando cadastro…</p>}><ContractForm key={doc} doc={doc} go={go} entries={entries} saving={saving} save={saveEntries}/></Suspense>}
 {page==='producao'&&<Suspense fallback={<div className="panel">Carregando biblioteca…</div>}><Production/></Suspense>}
 {(page==='imagens'||page==='videos')&&<><section className="panel spaced"><h2>Produção conectada à MF Video IA</h2><p>Renderize o apartamento 14 ou receba imagens e vídeos da MF. Revise versões e organize a entrega por projeto.</p><button className="primary" onClick={()=>go('producao')}>Abrir produção visual</button></section><div className="creative-layout"><form className="panel brief-form" onSubmit={saveBrief}><span className="eyebrow">{page==='imagens'?'IMAGE':'MOTION'} STUDIO</span><h2>{page==='imagens'?'Imagine a próxima perspectiva.':'Dê movimento à sua visão.'}</h2><label>Nome da criação<input required name="name" maxLength={120} placeholder="Ex.: Sala de estar ao entardecer"/></label><label>Direção criativa<textarea name="prompt" required rows={6} maxLength={3000} placeholder="Descreva o ambiente, a iluminação, os materiais e a sensação que quer transmitir..."/></label><div className="form-columns"><label>Formato<select name="format"><option>Horizontal · 16:9</option><option>Vertical · 9:16</option><option>Quadrado · 1:1</option></select></label><label>Referência<select name="reference"><option>Interiores</option><option>Arquitetura exterior</option><option>Paisagismo</option></select></label></div><button className="primary" type="submit" disabled={saving}><Check size={16}/>Salvar briefing</button><p className="fine">Prepare o briefing aqui. Para gerar e receber imagens ou vídeos, abra Produção visual e use a MF local.</p></form><div className="creative-preview"><img src={page==='imagens'?'/assets/contemporanea.webp':'/assets/interior.webp'} alt="Referência visual de arquitetura"/><span className="image-tag">REFERÊNCIA VISUAL · NÃO GERADA AGORA</span><div><span className="hero-kicker">{page==='imagens'?'LUZ, MATÉRIA E ATMOSFERA':'PERCURSO, RITMO E PERSPECTIVA'}</span><h2>{page==='imagens'?'Cada detalhe conta uma história.':'Espaços que ganham vida.'}</h2></div></div></div><div className="section-head"><h2>Briefings salvos</h2><span className="badge">Na sua conta</span></div><div className="brief-grid">{briefs.filter(b=>b.type===page).map(b=><article className="panel" key={b.id}><span className="badge">{b.format}</span><h3>{b.name}</h3><p>{b.prompt}</p><button className="text-button" onClick={()=>download(b,'briefing-spatial.json')}><Download size={15}/>Exportar briefing</button></article>)}{!briefs.some(b=>b.type===page)&&<div className="empty-state"><Layers3 size={28}/><h3>O primeiro conceito começa com uma ideia.</h3><p>Preencha o briefing acima para organizar sua próxima criação.</p></div>}</div>{page==='videos'&&<a className="panel video-link" href="/apresentar/m" target="_blank" rel="noreferrer"><Clapperboard/><div><h3>Estúdio de vídeo drone</h3><p>Abra a experiência Torre M para explorar a ferramenta de vídeo já existente.</p></div><ArrowUpRight/></a>}</>}


 {page==='notas'&&<div className="invoice-layout"><section className="panel brief-form"><span className="eyebrow">PLANEJAMENTO DE FATURAMENTO</span><h2>Do contrato à parcela.</h2><p>Simule o valor a faturar e uma reserva para tributos.</p><label>Contrato<select value={picked?.id||''} onChange={e=>setContract(e.target.value)}>{contracts.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label>Parcela do contrato (%)<input type="number" min={0} max={100} value={portion} onChange={e=>setPortion(Math.max(0,Math.min(100,Number(e.target.value))))}/></label><label>Alíquota estimada informada por você (%)<input type="number" min={0} max={100} step={0.1} value={tax} onChange={e=>setTax(Math.max(0,Math.min(100,Number(e.target.value))))}/></label><p className="fine">O percentual é apenas uma premissa de simulação. Não há cálculo fiscal validado nem emissão de NFS-e nesta versão.</p><button className="primary" onClick={()=>download({status:'simulacao',contract:picked,portion,invoice,estimatedRate:tax,reserve:invoice*tax/100},'simulacao-faturamento.json')}><Download size={16}/>Exportar simulação</button></section><section className="invoice-summary"><Receipt size={29} strokeWidth={1.4}/><span className="eyebrow">VALOR BRUTO A FATURAR</span><strong>{money(invoice)}</strong><p>{portion}% de {money(contractTotal)}</p><hr/><div><span>Reserva estimada ({tax}%)</span><b>{money(invoice*tax/100)}</b></div><div><span>Valor após reserva</span><b>{money(invoice*(1-tax/100))}</b></div><small>Simulação de reserva. Não representa retenção ou valor líquido de uma nota emitida.</small><span className="badge">Emissão fiscal não conectada</span></section></div>}
 {page==='configuracoes'&&<AccountSettings/>}
 </main></div>
 {notice&&<div className="toast" role="status"><Check size={17}/>{notice}<button aria-label="Fechar aviso" onClick={()=>setNotice('')}><X size={16}/></button></div>}

 </div>;
}
createRoot(document.getElementById('root')!).render(<PortalAccess><App/></PortalAccess>);
