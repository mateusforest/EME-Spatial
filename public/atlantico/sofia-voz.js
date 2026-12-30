import { instalarConversa } from './sofia-conversa.js'

export function instalarVoz({el,consultar,perguntar,entrada,ler,ajustar}) {
  const ouvir=el('ouvir'),mic=el('mic'),estado=el('estado')
  const Reconhecer=window.SpeechRecognition || window.webkitSpeechRecognition
  const disponivel=!!window.AudioContext
  const podeDitar=!!Reconhecer && window.isSecureContext
  let rec, fonte, original, ctx, pedido, mostrarTimer, gravacaoTimer, antes='', emVoz=false
  ouvir.hidden=!disponivel
  function contexto(){
    if(!ctx || ctx.state==='closed')ctx=new AudioContext()
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    return ctx
  }
  function aviso(texto,tempo=4500){
    clearTimeout(mostrarTimer)
    estado.textContent=texto
    estado.hidden=!texto
    if(tempo && texto)mostrarTimer=setTimeout(()=>aviso(''),tempo)
  }
  function ativar(valor){
    emVoz=valor
    ouvir.setAttribute('aria-pressed',String(valor))
    ouvir.title=valor?'Desativar leitura em voz alta':'Ouvir as respostas'
    ouvir.setAttribute('aria-label',ouvir.title)
  }
  function pararSom(){
    pedido?.abort()
    pedido=null
    if(fonte){fonte.onended=null;fonte.stop();fonte.disconnect();fonte=null}
    if(original){
      original.ontimeupdate=null
      original.pause()
      original.removeAttribute('src')
      original.load()
      original=null
    }
  }
  async function falar(texto,fala){
    pararSom()
    if(!emVoz || !disponivel || !texto || document.hidden)return
    const c=pedido=new AbortController()
    const timer=setTimeout(()=>c.abort(),15000)
    if(conversa.ativa())conversa.preparando()
    else aviso('Preparando a voz da Sofia…',0)
    try{
      const saida=contexto()
      if(!fala)throw Error()
      const {audio}=await consultar({modo:'falar',fala},c.signal)
      if(pedido!==c)return
      const dados=Uint8Array.from(atob(audio),ch=>ch.charCodeAt(0))
      const buffer=await saida.decodeAudioData(dados.buffer)
      if(pedido!==c)return
      if(saida.state!=='running')throw Error()
      aviso('')
      const tocando=fonte=saida.createBufferSource()
      tocando.buffer=buffer
      tocando.connect(saida.destination)
      tocando.onended=()=>{
        tocando.disconnect()
        if(fonte===tocando){fonte=null;conversa.retomar()}
      }
      conversa.falando()
      tocando.start()
      pedido=null
    }catch{
      if(c!==pedido)return
      pedido=null
      if(conversa.ativa())conversa.encerrar()
      aviso('A voz da Sofia está indisponível agora. A resposta está na conversa.')
    }finally{clearTimeout(timer)}
  }
  function saudacao(){
    const audio=original=new Audio('/atlantico/sofia-v12/34f34e7ab4cb/leveL.mp4#t=1.18,3.25')
    audio.preload='metadata'
    audio.ontimeupdate=()=>{if(original===audio && audio.currentTime>=3.21)pararSom()}
    const limite=setTimeout(()=>{if(original===audio)pararSom()},8000)
    audio.onpause=()=>clearTimeout(limite)
    audio.onended=()=>{if(original===audio)pararSom()}
    audio.play().catch(()=>{if(original===audio)pararSom()})
  }

  // O ditado é opcional. Só a conversa por voz envia a pergunta automaticamente.
  function encerrarDitado(){
    clearTimeout(gravacaoTimer)
    rec=null
    mic.setAttribute('aria-pressed','false')
    mic.setAttribute('aria-label','Ditar pergunta')
    entrada.readOnly=false
    conversa.atualizar()
  }
  function ditar(){
    if(rec){rec.stop();return}
    if(disponivel)contexto()
    pararSom()
    const r=rec=new Reconhecer()
    antes=entrada.value
    r.lang='pt-BR'
    r.continuous=false
    r.interimResults=true
    mic.setAttribute('aria-pressed','true')
    mic.setAttribute('aria-label','Parar de ouvir')
    entrada.readOnly=true
    conversa.atualizar()
    r.onstart=()=>{
      if(r!==rec)return
      aviso('Ouvindo… Revise o texto antes de enviar.',0)
      gravacaoTimer=setTimeout(()=>{if(r===rec)r.stop()},25000)
    }
    r.onresult=e=>{
      if(r!==rec)return
      const partes=Array.from(e.results,x=>x[0].transcript.trim())
      entrada.value=[antes.trim(),...partes].filter(Boolean).join(' ').slice(0,600)
      ajustar()
    }
    r.onerror=e=>{
      if(r!==rec)return
      encerrarDitado()
      aviso(e.error==='not-allowed'?'Permita o microfone no navegador ou digite sua pergunta.':'Não consegui ouvir. Tente novamente ou digite sua pergunta.')
    }
    r.onend=()=>{
      if(r!==rec)return
      encerrarDitado()
      if(entrada.value===antes)return aviso('Não ouvi uma pergunta. Tente novamente.')
      if(disponivel)ativar(true)
      aviso('Confira a pergunta e toque em enviar.')
    }
    try{r.start()}catch{encerrarDitado();aviso('O microfone está indisponível. Você pode digitar sua pergunta.')}
  }
  function cancelar(){
    if(conversa.ativa() || !el('inicioVoz').hidden)conversa.encerrar()
    if(rec){
      const anterior=rec
      encerrarDitado()
      anterior.abort()
      entrada.value=antes
      ajustar()
    }
    pararSom()
    aviso('')
  }
  function fechar(){
    cancelar()
    ativar(false)
    if(ctx){ctx.close().catch(()=>{});ctx=null}
  }
  const conversa=instalarConversa({el,contexto,consultar,perguntar,ativar,pararSom,aviso,ajustar,ditar:podeDitar?ditar:null})
  ativar(false)
  ouvir.onclick=()=>{
    if(rec)cancelar()
    ativar(!emVoz)
    if(!emVoz){pararSom();aviso('Leitura desativada.');return}
    contexto()
    aviso('Respostas com a voz da Sofia gerada por IA.')
    const {mensagens,fala}=ler()
    const ultima=mensagens.at(-1)?.[1]
    if(ultima)falar(ultima,fala)
    else saudacao()
  }
  mic.onclick=ditar
  document.addEventListener('visibilitychange',()=>{if(document.hidden)fechar()})
  window.addEventListener('pagehide',fechar)
  return {falar,cancelar,fechar,disponivel,ativa:conversa.ativa,atualizar:conversa.atualizar,enviar(){
    conversa.pensando()
    if(rec){
      const anterior=rec
      encerrarDitado()
      anterior.abort()
      if(disponivel)ativar(true)
    }
    aviso('')
    pararSom()
  }}
}
