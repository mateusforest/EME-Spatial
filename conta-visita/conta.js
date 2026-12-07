import {supabase,openVisit} from '../visita-terreno/session.js';
const form=document.getElementById('form'), message=document.getElementById('status');
const submit=document.getElementById('submit'), toggle=document.getElementById('mode');
let signup=false;
function busy(value) {submit.disabled=value;toggle.disabled=value;}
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
  const {data}=await supabase.auth.getSession();
  if(data.session) await enter(data.session);
} catch(error) {message.textContent=error.message;}
finally {busy(!supabase);}
