// O áudio só sai do dispositivo depois de uma pergunta detectada.
// Cada bloco tem 40 ms. A pausa final e a espera entre falas ficam fora do envio.
export function codificar(blocos) {
  const tamanho=blocos.length*640
  const b=new Uint8Array(44+tamanho*2), v=new DataView(b.buffer)
  const tag=(pos,s)=>{for(let i=0;i<s.length;i++) b[pos+i]=s.charCodeAt(i)}
  tag(0,'RIFF');v.setUint32(4,b.length-8,true);tag(8,'WAVEfmt ');v.setUint32(16,16,true)
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true)
  v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,tamanho*2,true)
  let pos=44
  for (const x of blocos) {
    const fator=x.length/640
    for(let j=0;j<640;j++) {
      let soma=0
      const a=Math.floor(j*fator), z=Math.max(a+1,Math.floor((j+1)*fator))
      for (let k=a;k<z;k++) soma+=x[k]
      v.setInt16(pos,Math.round(32767*Math.min(1,Math.max(-1,soma/(z-a)))),true)
      pos+=2
    }
  }
  let bin=''
  for(let i=0;i<b.length;i+=8192)bin+=String.fromCharCode(...b.subarray(i,i+8192))
  return btoa(bin)
}

export function detectar(aoComecar,aoFinalizar) {
  const blocos=[]
  let falando=false, fortes=0, pausa=0, fundo=.002
  return x=>{
    let energia=0
    for(const v of x) energia+=v*v
    const rms=Math.sqrt(energia/x.length)
    const acima=rms>Math.max(.007,fundo*2.8)
    blocos.push(x)
    if(!falando){
      if(blocos.length>12) blocos.shift()
      if(!acima) fundo=fundo*.92+Math.min(.016,rms)*.08
      fortes=acima ? fortes+1 : Math.max(0,fortes-1)
      if(fortes>=4) {falando=true;aoComecar()}
      return
    }
    if(acima) fortes++
    pausa=acima?0:pausa+1
    if(pausa>=22 || blocos.length>=500) {
      if(fortes<6) {falando=false;fortes=pausa=0;blocos.length=0;return}
      aoFinalizar(codificar(blocos.slice(0,blocos.length-Math.max(0,pausa-6))))
    }
  }
}

export function instalarConversa({el,contexto,consultar,perguntar,ativar,pararSom,aviso,ajustar,ditar}) {
  const Reconhecer=window.SpeechRecognition || window.webkitSpeechRecognition
  const form=el('pergunta').closest('form'),abrir=el('conversar'),painel=el('inicioVoz')
  const chamada=el('chamada'),status=el('situacao'),interromper=el('interromper')
  const disponivel=!!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && window.AudioContext)
  let sessao=null, contador=0, capturador, timer, pedido, stream, microfone, ditado
  const ativa=()=>!!sessao
  const estado=(etapa,msg)=>{
    chamada.dataset.etapa=etapa
    status.textContent=msg
    interromper.hidden=etapa!=='falando'
  }
  function pausar(){
    clearTimeout(timer)
    if(ditado){
      const anterior=ditado
      ditado=null
      anterior.abort()
    }
    capturador?.port.postMessage(0)
    if(capturador)capturador.port.onmessage=null
    pedido?.abort()
    pedido=null
  }
  function soltarMicrofone(){
    stream?.getTracks().forEach(t=>t.stop())
    stream=null
    microfone?.disconnect()
    capturador?.disconnect()
    microfone=capturador=null
  }
  function encerrar(motivo=''){
    const ligada=ativa()
    sessao=null
    pausar()
    soltarMicrofone()
    chamada.hidden=painel.hidden=true
    form.hidden=false
    if(ligada) {
      pararSom()
      ativar(false)
      el('ouvir').hidden=false
    }
    if(!el('pergunta').disabled)ajustar()
    if(motivo) aviso(motivo,6500)
  }
  async function enviar(audio){
    pausar()
    estado('pensando','Entendendo…')
    const c=pedido=new AbortController()
    const limite=setTimeout(()=>c.abort(),15000)
    try {
      const {texto}=await consultar({modo:'transcrever',audio},c.signal)
      if(pedido!==c || !ativa())return
      pedido=null
      if(!texto?.trim()){
        if(++sessao.falhas>=2)return encerrar('Não consegui ouvir. Tente de novo em um lugar mais silencioso.')
        return escutar('Pode repetir?')
      }
      sessao.falhas=0
      perguntar(texto)
    } catch {
      if(pedido!==c)return
      if(!Reconhecer)return encerrar('Não consegui transcrever agora. Tente novamente ou digite sua pergunta.')
      soltarMicrofone()
      sessao.navegador=true
      aviso('A transcrição mudou para o navegador. Repita a pergunta, por favor.',6000)
      escutar('Pode repetir?')
    } finally {clearTimeout(limite)}
  }
  function peloNavegador(){
    const r=ditado=new Reconhecer()
    r.lang='pt-BR'
    r.continuous=false
    let texto=''
    r.onspeechstart=()=>{if(ditado===r)estado('ouvindo','Ouvindo…')}
    r.onresult=e=>{
      if(ditado===r)texto=Array.from(e.results,x=>x[0].transcript.trim()).join(' ').slice(0,600)
    }
    r.onerror=()=>{if(ditado===r)encerrar('Não consegui ouvir. Tente novamente ou digite sua pergunta.')}
    r.onend=()=>{
      if(ditado!==r)return
      ditado=null
      if(!texto.trim())return encerrar('Microfone desligado por inatividade.')
      perguntar(texto)
    }
    try{r.start()}catch{encerrar('O navegador não conseguiu iniciar o microfone.')}
  }
  function escutar(msg='Pode falar'){
    if(!ativa())return
    pausar()
    const vez=++contador
    estado('ouvindo',msg)
    timer=setTimeout(()=>encerrar('Microfone desligado por inatividade.'),30000)
    if(sessao.navegador)return peloNavegador()
    if(!capturador)return
    const consumir=detectar(()=>{
      estado('ouvindo','Ouvindo…')
      clearTimeout(timer)
      timer=setTimeout(()=>encerrar('Não consegui ouvir. Tente novamente.'),24000)
    },enviar)
    capturador.port.onmessage=e=>{
      if(e.data.vez===vez && ativa())consumir(e.data.bloco)
    }
    capturador.port.postMessage(vez)
  }
  function retomar(){
    if(!ativa())return
    pausar()
    estado('pausa','Sua vez…')
    timer=setTimeout(()=>escutar(),360)
  }
  function atualizar(){
    const usar=disponivel && !el('pergunta').value.trim() && el('mic').getAttribute('aria-pressed')!=='true'
    abrir.hidden=!usar
    abrir.disabled=el('pergunta').disabled
    form.querySelector('.enviar').hidden=usar
    el('mic').hidden=usar || !ditar
  }
  async function iniciar(){
    const id=sessao={falhas:0}
    pararSom()
    aviso('')
    painel.hidden=true
    chamada.hidden=false
    el('ouvir').hidden=true
    el('desligar').focus({preventScroll:true})
    estado('inicio','Ativando microfone…')
    try{
      const ctx=contexto()
      const pedidoMic=await navigator.mediaDevices.getUserMedia({video:false,audio:{
        channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true
      }})
      if (sessao!==id) {pedidoMic.getTracks().forEach(t=>t.stop());return}
      stream=pedidoMic
      stream.getAudioTracks()[0].onended=()=>{if(sessao===id && !id.navegador) encerrar('O microfone foi desconectado.')}
      if(!idCarregado.has(ctx)){
        await ctx.audioWorklet.addModule(new URL('./sofia-captura.js',import.meta.url))
        idCarregado.add(ctx)
      }
      if(sessao!==id)return
      if(ctx.state!=='running')await ctx.resume()
      if(sessao!==id)return
      capturador=new AudioWorkletNode(ctx,'captura-sofia')
      microfone=ctx.createMediaStreamSource(stream)
      microfone.connect(capturador).connect(ctx.destination)
      ativar(true)
      escutar()
    }catch(e){
      if(sessao===id)encerrar(e.name==='NotAllowedError'?'Permita o microfone no navegador para conversar por voz.':'Microfone indisponível. Você pode continuar por texto.')
    }
  }
  const idCarregado=new WeakSet()
  abrir.onclick=()=>{
    pararSom()
    aviso('')
    form.hidden=true
    painel.hidden=false
    el('iniciarVoz').focus({preventScroll:true})
  }
  el('iniciarVoz').onclick=iniciar
  el('cancelarVoz').onclick=()=>{encerrar();abrir.focus({preventScroll:true})}
  el('soDitar').hidden=!ditar
  el('soDitar').onclick=()=>{encerrar();ditar()}
  el('desligar').onclick=()=>{encerrar('Conversa por voz encerrada.');abrir.focus({preventScroll:true})}
  interromper.onclick=()=>{pararSom();retomar()}
  atualizar()
  return {ativa,atualizar,retomar,encerrar,
    pensando(){
      if(!painel.hidden)encerrar()
      if(ativa()){pausar();estado('pensando','Pensando…')}
    },
    falando(){if(ativa())estado('falando','Sofia falando')},
    preparando(){if(ativa())estado('pensando','Preparando a voz…')}
  }
}
