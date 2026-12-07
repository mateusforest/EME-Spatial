import {supabase,openVisit} from '../visita-terreno/session.js';
const form=document.getElementById('form'), message=document.getElementById('status');
const submit=document.getElementById('submit'), toggle=document.getElementById('mode');
const personal=document.getElementById('personal');
personal.onclick=async()=>{
  if(!form.email.reportValidity()) return;
  busy(true);
  message.textContent='Solicitando o link…';
  try {
    const result=await fetch('/acesso-por-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.email.value})});
    if(!result.ok) throw Error(result.status===429?'Aguarde antes de pedir outro link.':'O envio está indisponível. Tente novamente mais tarde.');
    message.textContent='Se este endereço estiver liberado, você receberá um link para abrir a visita.';
  } catch(error) {message.textContent=error.message;}
  finally {busy(false);}
};
let signup=false;
function busy(value) {submit.disabled=value;toggle.disabled=value;personal.disabled=value;}
toggle.onclick=()=>{
  signup=!signup;
  form.password.autocomplete=signup?'new-password':'current-password';
  form.password.minLength=signup?12:1;
  document.getElementById('intro').textContent=signup?'Crie sua conta Spatial com e-mail e uma senha de pelo menos 12 caracteres.':'Entre com sua conta Spatial para personalizar a casa e abrir a câmera.';
  submit.textContent=signup?'Criar conta':'Entrar';
  toggle.textContent=signup?'Já tenho conta':'Criar conta';
  message.textContent='';
};
async function enter(session) {
  await openVisit(session);
  location.replace('/visita-terreno/');
}
form.onsubmit=async event=>{
  event.preventDefault();
  busy(true);
  message.textContent='Aguarde…';
  try {
    const credentials={email:form.email.value.trim(),password:form.password.value};
    const result=signup ? await supabase.auth.signUp({...credentials,options:{emailRedirectTo:new URL('/conta-visita/',location.origin).href}}) : await supabase.auth.signInWithPassword(credentials);
    if(result.error) throw Error(signup?'Não foi possível criar a conta. Confira os dados ou tente entrar com esse e-mail.':'Confira seu e-mail, a senha e a confirmação do cadastro.');
    if(result.data.session) await enter(result.data.session);
    else {toggle.onclick();message.textContent='Confira seu e-mail para confirmar o cadastro. Depois, volte aqui para entrar.';}
  } catch(error) {message.textContent=error.message;}
  finally {busy(false);}
};
busy(true);
try {
  if(!supabase) throw Error('O serviço de contas está indisponível.');
  const link=new URLSearchParams(location.hash.slice(1));
  let data;
  if(link.has('access_token') && link.has('refresh_token')) {
    history.replaceState(null,'',location.pathname);
    const result=await supabase.auth.setSession({access_token:link.get('access_token'),refresh_token:link.get('refresh_token')});
    if(result.error) throw Error('O link expirou. Peça outro em Acessar por e-mail.');
    data=result.data;
  } else {
    ({data}=await supabase.auth.getSession());
  }
  if(data.session) await enter(data.session);
} catch(error) {message.textContent=error.message;}
finally {busy(!supabase);}
