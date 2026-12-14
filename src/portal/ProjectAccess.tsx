import {useEffect,useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import {supabase} from '../spatial-auth';
import './project-access.css';

type Role='consulta'|'gestor';
type Member={email:string;papel:Role;ativo:boolean;confirmado:boolean};
type Props={slug:string;name:string;client:string};

async function access(slug:string,action:string,args:Record<string,string>={}){
 if(!supabase)throw Error('Servidor não configurado.');
 const {data,error}=await supabase.rpc('spatial_gerir_acesso',{p_slug:slug,p_acao:action,...args});
 if(error)throw Error(error.code==='PGRST202'?'A administração precisa executar Spatial-Acessos.sql no Supabase.':
  ['P0001','42501'].includes(error.code)?error.message:'Não foi possível confirmar a operação. Atualize a lista.');
 return data;
}

export default function ProjectAccess({slug,name,client}:Props){
 const [rows,setRows]=useState<Member[]>([]),[company,setCompany]=useState(client),[registered,setRegistered]=useState(false);
 const [busy,setBusy]=useState(true),[ready,setReady]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [email,setEmail]=useState(''),[role,setRole]=useState<Role>('consulta'),[existing,setExisting]=useState(false);
 const url=location.origin+'/construtora';
 async function list(){
  const result=await access(slug,'listar');
  setRows(result.rows);setRegistered(!!result.empresa);if(result.empresa)setCompany(result.empresa);setReady(true);
 }
 async function run(fn:()=>Promise<void>){
  setBusy(true);setNotice('');setError('');
  try{await fn()}catch(e){setError(e instanceof Error?e.message:'Falha de conexão.')}finally{setBusy(false)}
 }
 useEffect(()=>{void run(list)},[slug]);
 async function grant(form:HTMLFormElement){
  const address=email.toLowerCase().trim();
  if(rows.some(m=>m.email===address))throw Error('Este login já está na lista deste projeto.');
  const args={p_email:address,p_nome:name,p_empresa:company.trim(),p_papel:role};
  const check=await access(slug,'verificar',{p_email:address});
  let uid=check.usuario;
  if(existing){
   if(!uid)throw Error('Conta não encontrada. Escolha Novo login.');
   if(!window.confirm('Liberar '+name+' para '+address+' com o perfil '+role+'? A senha atual será mantida.'))return;
  }else{
   if(uid)throw Error('Este e-mail já tem uma conta. Escolha Vincular conta existente.');
   const password=String(new FormData(form).get('password')||'');
   if(password.trim().length<12||new TextEncoder().encode(password).length>72)throw Error('Use pelo menos 12 caracteres e até 72 bytes.');
   // Cliente isolado: criar a conta da construtora nunca troca a sessão do administrador.
   const auth=createClient(import.meta.env.VITE_SPATIAL_SUPABASE_URL,import.meta.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY,
    {auth:{storageKey:'spatial-registration-'+crypto.randomUUID(),persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   const {data,error}=await auth.auth.signUp({email:address,password,options:{emailRedirectTo:url}});
   if(error||!data.user){
    if(error?.code==='signup_disabled')throw Error('Cadastro desativado. Crie o usuário no Supabase Auth e use Vincular conta existente.');
    if(error?.status===429)throw Error('Limite de cadastros atingido. Tente novamente mais tarde.');
    throw Error('Cadastro não confirmado. Confira o e-mail, a senha e as regras do Supabase Auth.');
   }
   uid=data.user.id;form.reset();
  }
  try{
   const result=await access(slug,'conceder',{...args,p_usuario:uid});
   setNotice(result.confirmado?'Acesso liberado para '+address+'.':'Acesso vinculado. A confirmação do e-mail ainda está pendente.');
  }catch(e){
   if(!existing)setExisting(true);
   throw Error('Atualize a lista. Se o acesso não aparecer, use Vincular conta existente. '+(e instanceof Error?e.message:''));
  }
  setEmail('');setRole('consulta');setExisting(false);await list();
 }
 async function change(m:Member,action:string,next=m.papel){
  if(!window.confirm(({suspender:'Suspender o acesso de ',reativar:'Reativar o acesso de ',perfil:'Alterar o perfil de '} as Record<string,string>)[action]+m.email+' em '+name+(action==='perfil'?' para '+next:'')+'?'))return;
  const args={p_email:m.email};
  const uid=action==='suspender'?null:(await access(slug,'verificar',args)).usuario;
  await access(slug,action,{...args,p_papel:next,...(uid?{p_usuario:uid}:{})});await list();setNotice('Acesso atualizado.');
 }
 return <section className="pa project-card" aria-busy={busy}>
  <div className="pa-row"><h2>Portal da construtora</h2><a href={url} target="_blank" rel="noreferrer">Abrir portal ↗︎</a>
  <button className="secondary" onClick={()=>void run(async()=>{await navigator.clipboard.writeText(url);setNotice('Link copiado.')})}>Copiar link</button></div>
  <p>Gerencie quem pode acessar <strong>{name}</strong>. As permissões valem apenas para este projeto.</p>
  {ready&&<form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;void run(()=>grant(form))}}>
    <fieldset disabled={busy}>
    <div className="pa-row"><button type="button" className={!existing?'primary':'secondary'} aria-pressed={!existing} onClick={()=>{setExisting(false);setError('')}}>Novo login</button>
    <button type="button" className={existing?'primary':'secondary'} aria-pressed={existing} onClick={()=>{setExisting(true);setError('')}}>Vincular conta existente</button></div>
    <div className="pa-fields">
    {!registered&&<label>Construtora<input required maxLength={120} pattern=".*\S.*" value={company} onChange={e=>setCompany(e.target.value)}/></label>}
    <label>E-mail de acesso<input required type="email" autoComplete="off" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
    {!existing&&<label>Senha inicial<input type="password" name="password" autoComplete="new-password" required minLength={12} placeholder="Mínimo de 12 caracteres"/></label>}
    <label>Perfil<select value={role} onChange={e=>setRole(e.target.value as Role)}><option value="consulta">Consulta</option><option value="gestor">Gestor</option></select></label>
    </div>
    <p>{role==='consulta'?'Pode consultar os dados sem editar.':'Pode alterar unidades, contatos, vendas e dados financeiros.'} {existing?'A senha atual será mantida.':'Confira o e-mail antes de criar. O Supabase pode enviar uma confirmação. A senha não poderá ser consultada depois.'}</p>
    <button className="primary" type="submit">{existing?'Vincular ao projeto':'Criar acesso'}</button>
    </fieldset>
  </form>}
  <div role="status">{busy?'Aguarde…':notice}</div>{error&&<p role="alert">{error}</p>}
  <div className="pa-row"><h3>Acessos do projeto ({rows.length})</h3><button className="secondary" disabled={busy} onClick={()=>void run(list)}>Atualizar lista</button></div>
  {ready&&!rows.length&&<p>Nenhum login vinculado.</p>}
  {rows.map(m=><div key={m.email} className="pa-row pa-member"><div><strong>{m.email}</strong><p>{!m.ativo?'Suspenso':m.confirmado?'Ativo':'E-mail pendente'}</p></div>
  <select disabled={busy} aria-label={'Perfil de '+m.email} value={m.papel} onChange={e=>{const v=e.target.value as Role;void run(()=>change(m,'perfil',v))}}><option value="consulta">Consulta</option><option value="gestor">Gestor</option></select>
  <button className="secondary" disabled={busy} onClick={()=>void run(()=>change(m,m.ativo?'suspender':'reativar'))}>{m.ativo?'Suspender':'Reativar'}</button></div>)}
 </section>
}
