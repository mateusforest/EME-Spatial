// Reconhecimento sob demanda. O site recebe somente a transcrição.
export function instalarVoz({ouvir,mic,estado,entrada,ler,ajustar}) {
  const Reconhecer = window.SpeechRecognition || window.webkitSpeechRecognition
  const sintese = window.speechSynthesis
  const suportaFala = !!sintese && !!window.SpeechSynthesisUtterance
  let rec, frase, original, mostrarTimer, gravacaoTimer, antes='', emVoz=false
  mic.hidden = !Reconhecer || !window.isSecureContext
  ouvir.hidden = !suportaFala
  function aviso(texto, tempo=4500) {
    clearTimeout(mostrarTimer)
    estado.textContent=texto
    estado.hidden=!texto
    if (tempo && texto) mostrarTimer=setTimeout(()=>aviso(''),tempo)
  }
  function ativar(valor) {
    emVoz=valor
    ouvir.setAttribute('aria-pressed',String(valor))
    ouvir.title=valor?'Desativar leitura em voz alta':'Ouvir as respostas'
    ouvir.setAttribute('aria-label',ouvir.title)
  }
  function pararSom() {
    if (original) {
      original.oncanplay=original.ontimeupdate=original.onerror=null
      original.pause()
      original.removeAttribute('src')
      original.load()
      original=null
    }
    if (frase) {frase=null;sintese.cancel()}
  }
  function falar(texto) {
    pararSom()
    if (!emVoz || !suportaFala || !texto || document.hidden) return
    const s = new SpeechSynthesisUtterance(texto.replace(/m²/g,'metros quadrados').replace(/Final 0([12])/gi,'final $1').replace(/Av\. /g,'Avenida '))
    const vozes=sintese.getVoices().filter(v=>/^pt[-_]br/i.test(v.lang))
    s.lang='pt-BR'
    const voz=vozes.find(v=>/Francisca|Thalita|Luciana|Maria|Vit[oó]ria|Camila|Fernanda|Let[ií]cia/i.test(v.name)) || vozes.find(v=>/Google|Natural/i.test(v.name)) || vozes[0]
    if (voz) s.voice=voz
    s.rate=1.02
    s.onerror=()=>{if(frase===s){ativar(false);aviso('A leitura não está disponível neste aparelho. Você pode continuar por texto.')}}
    s.onend=()=>{if(frase===s)frase=null}
    frase=s
    sintese.speak(s)
  }
  function saudacao() {
    // Trecho original “Oi, eu sou a Sofia” do filme. As novas falas usam a voz do aparelho.
    const audio = original = new Audio('/atlantico/sofia-v12/34f34e7ab4cb/leveL.mp4#t=1.18,3.25')
    audio.preload='metadata'
    audio.ontimeupdate=()=>{if(original===audio && audio.currentTime>=3.21)pararSom()}
    const limite = setTimeout(()=>{if(original===audio)pararSom()},8000)
    audio.onpause=()=>clearTimeout(limite)
    audio.onended=()=>{if(original===audio)pararSom()}
    audio.play().catch(()=>{if(original===audio)falar('Oi, eu sou a Sofia!')})
  }
  function encerrar() {
    clearTimeout(gravacaoTimer)
    mic.setAttribute('aria-pressed','false')
    mic.setAttribute('aria-label','Ditar pergunta')
    entrada.readOnly=false
    rec=null
  }
  function cancelar() {
    if (rec) {
      const anterior=rec
      encerrar()
      anterior.abort()
      entrada.value=antes
      ajustar()
    }
    pararSom()
    aviso('')
  }
  ativar(false)
  ouvir.onclick=()=>{
    if (rec) cancelar()
    ativar(!emVoz)
    if (!emVoz) { pararSom();aviso('Leitura desativada.');return }
    aviso('Respostas em voz alta com a voz do aparelho.')
    const ultima=ler()
    if (ultima) falar(ultima)
    else saudacao()
  }
  mic.onclick=()=>{
    if (rec) {rec.stop();return}
    pararSom()
    const r=rec=new Reconhecer()
    antes=entrada.value
    r.lang='pt-BR'
    r.continuous=false
    r.interimResults=true
    r.onstart=()=>{
      if (r!==rec) return
      aviso('Ouvindo… Revise o texto antes de enviar.',0)
      mic.setAttribute('aria-pressed','true')
      mic.setAttribute('aria-label','Parar de ouvir')
      entrada.readOnly=true
      gravacaoTimer=setTimeout(()=>{if(r===rec)r.stop()},25000)
    }
    r.onresult=e=>{
      if (r!==rec) return
      const partes=Array.from(e.results,x=>x[0].transcript.trim())
      entrada.value=[antes.trim(),...partes].filter(Boolean).join(' ').slice(0,600)
      ajustar()
    }
    r.onerror=e=>{
      if (r!==rec) return
      encerrar()
      aviso(e.error==='not-allowed'?'Permita o microfone no navegador ou digite sua pergunta.':'Não consegui ouvir. Tente novamente ou digite a pergunta.')
    }
    r.onend=()=>{
      if (r!==rec) return
      encerrar()
      if (entrada.value===antes) return aviso('Não ouvi uma pergunta. Tente novamente.')
      if (suportaFala) ativar(true)
      aviso('Confira a pergunta e toque em enviar.')
    }
    try { r.start() } catch { encerrar(); aviso('O microfone está indisponível. Você pode digitar sua pergunta.') }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelar()})
  return {falar,cancelar,pausar:pararSom,fechar(){cancelar();ativar(false)},enviar(){
    if (rec) {
      const anterior=rec
      encerrar()
      anterior.abort()
      if (suportaFala) ativar(true)
    }
    aviso('')
    pararSom()
  }}
}
