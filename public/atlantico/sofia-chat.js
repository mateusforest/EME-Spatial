import { contato, temas, iniciais, responder } from './sofia-respostas.js'
import { instalarVoz } from './sofia-voz.js'

async function consultar(dados, signal) {
  const r=await fetch('/api/sofia',{method:'POST',signal,cache:'no-store',
    headers:{'Content-Type':'application/json','X-Sofia':'atlantico'},body:JSON.stringify(dados)})
  if (!r.ok) throw Error('Serviço indisponível')
  return r.json()
}

const paths = {
  som:'M3 10v4m4-9v14M12 2v20m5-16v12m4-9v6',
  desligar:'M2.5 15.5 2 12.7C4.6 8 19.4 8 22 12.7l-.5 2.8-5.2-.4-.7-2.5a13 13 0 0 0-7.2 0l-.7 2.5Z',
  nova:'M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M17.5 3.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z',
  ouvir:'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0M12 18v4M9 22h6',
  estoque:'M4 21V4h11v17m0-12h5v12H2m6-13h3m-3 4h3m-3 4h3',
  chat:'M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4.1-.9L3 21l1.4-4.8A9 9 0 1 1 21 11.5Z M8.5 10h7 M8.5 14H13',
  fechar:'M6 6l12 12M6 18 18 6', voltar:'M20 12H4m7-7-7 7 7 7',
  enviar:'M12 20V4m-7 7 7-7 7 7', seta:'M4 12h16m-7-7 7 7-7 7',
  pessoa:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1a7 6 0 0 1 7-6h2a7 6 0 0 1 7 6v1',
  planta:'M3 3H21V21H3ZM3 11H10M10 3V14M10 18V21M15 14H21',
  lazer:'M3 13q2-3 4.5 0t4.5 0 4.5 0 4.5 0M3 18q2-3 4.5 0t4.5 0 4.5 0 4.5 0M7 8a5 5 0 0 1 10 0',
  valores:'M20 13l-7 7a2 2 0 0 1-3 0l-7-7V3h10l7 7a2 2 0 0 1 0 3ZM8 8h.1',
  local:'M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z'
}
const icone = nome => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[nome]+'"/></svg>'
const foto = '<span class="perfil-sofia" aria-hidden="true"></span>'
const saudacao = 'Oi, eu sou a Sofia! O que você gostaria de saber sobre o Residencial Atlântico?'

function conversaVazia() {
  return { mensagens: [], contexto: {}, sugestoes: iniciais, acao: '', rascunho: '', duvida: '', resumo: '', fala:null }
}

function conversaAtual() {
  // A página e o player incorporado compartilham só a memória desta visita.
  try {
    if (parent !== window && parent.location.origin === location.origin) {
      const conversa = parent.document.querySelector('sofia-atlantico')?.conversa
      if (conversa) return conversa
    }
  } catch { /* Outras incorporações têm uma conversa independente. */ }
  return conversaVazia()
}

export function montarChat({ noFilme = false, fechar, numero = contato } = {}) {
  const host = document.createElement('sofia-atlantico')
  const conversa = host.conversa = conversaAtual()
  const raiz = host.attachShadow({mode:'open'})
  const el = id => raiz.getElementById(id)
  raiz.innerHTML = `
    <link rel="stylesheet" href="${new URL('./sofia-chat.css',import.meta.url)}">
    <button id="abrir" class="acesso-sofia" type="button" hidden aria-label="Abrir chat da Sofia, online" aria-haspopup="dialog">${foto}</button>
    <dialog aria-labelledby="nome" aria-describedby="subtitulo">
      <header>
        <button id="voltar" hidden aria-label="Voltar à conversa">${icone('voltar')}</button>
        ${foto}
        <div><h2 id="nome">Sofia</h2><small id="subtitulo">Guia com IA · Residencial Atlântico</small></div>
        <button id="ouvir" type="button" aria-pressed="false" aria-label="Ouvir as respostas">${icone('ouvir')}</button>
        <button id="fechar" aria-label="Fechar conversa" autofocus>${icone('fechar')}</button>
      </header>
      <div id="historico">
        <div id="mensagens" role="log" aria-label="Conversa com a Sofia" aria-live="polite"></div>
        <div id="aguarde" role="status" hidden>Sofia está digitando<span>…</span></div>
        <div id="atalhos" role="group" aria-label="Sugestões"></div>
      </div>
      <footer>
        <small id="estado" role="status" hidden></small>
        <form>
          <textarea id="pergunta" aria-label="Pergunta para a Sofia" placeholder="Pergunte à Sofia…" rows="1" maxlength="600" enterkeyhint="send" required></textarea>
          <button id="conversar" type="button" hidden aria-label="Conversar por voz" title="Conversar por voz">${icone('mic')}</button>
          <button id="mic" type="button" aria-label="Ditar pergunta" title="Ditar pergunta" aria-pressed="false">${icone('mic')}</button>
          <button class="enviar" disabled aria-label="Enviar pergunta">${icone('enviar')}</button>
        </form>
        <div id="inicioVoz" hidden>
          <button id="cancelarVoz" aria-label="Voltar ao texto">${icone('fechar')}</button>
          <strong>Conversa por voz</strong>
          <small>Suas perguntas em áudio vão para a IA. O microfone volta a ouvir após cada resposta.</small>
          <div><button id="iniciarVoz">${icone('som')} Iniciar</button><button id="soDitar">Só ditar</button></div>
        </div>
        <div id="chamada" hidden>
          <div class="ondas" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <span id="situacao" role="status"></span>
          <button id="interromper" hidden>Interromper</button>
          <button id="desligar" title="Encerrar conversa por voz" aria-label="Encerrar conversa por voz">${icone('desligar')}</button>
        </div>
        <div id="acoes">
          <button id="nova" type="button">${icone('nova')} Nova conversa</button>
          <button id="corretor" type="button">${icone('pessoa')} Falar com corretor</button>
        </div>
      </footer>
      <div id="revisao" hidden>
        <small id="responsavel"></small>
        <label for="texto">Confira sua mensagem</label>
        <textarea id="texto" maxlength="850" rows="6"></textarea>
        <small>Você pode editar a mensagem aqui. O envio só acontece quando você confirmar no WhatsApp.</small>
        <a id="whats" target="_blank" rel="noopener noreferrer">Abrir WhatsApp ${icone('seta')}</a>
      </div>
    </dialog>`
  const modal = raiz.querySelector('dialog')
  const entrada = el('pergunta'), log = el('mensagens'), historico = el('historico')
  const atalhos = el('atalhos'), texto = el('texto'), whats = el('whats')
  const form = raiz.querySelector('form'), botao = form.querySelector('.enviar')
  let pendente=null, destino=numero, buscaDestino
  const voz=instalarVoz({el,consultar,perguntar,entrada,ler:()=>conversa,ajustar:ajustarEntrada})
  const desktop = () => matchMedia('(pointer:fine) and (min-width:701px)').matches
  const fim = () => { historico.scrollTop = historico.scrollHeight }
  const focar = elemento => elemento.focus({preventScroll:true})

  function balao(mensagem, meu=false) {
    const p = document.createElement('p')
    p.className = meu ? 'balao meu' : 'balao'
    p.textContent = mensagem
    log.append(p)
    return p
  }

  function atalho(titulo, executar, simbolo, destaque = false) {
    const b = document.createElement('button')
    if (simbolo) b.innerHTML = icone(simbolo)
    b.append(titulo)
    if (destaque) b.className = 'acao'
    b.onclick = executar
    atalhos.append(b)
  }

  function sugerir() {
    atalhos.replaceChildren()
    const acao = conversa.acao
    if (['contato','oferta','revisar'].includes(acao)) atalho('Continuar no WhatsApp', revisar, 'chat', true)
    if (acao === 'oferta' && noFilme) atalho('Montar proposta', () => sair('offer'))
    if (acao === 'planta') atalho('Comparar plantas', () => sair('map'), 'planta',true)
    if (acao === 'local' && !noFilme) atalho('Ver no mapa', () => sair('local'), 'local',true)
    if (acao === 'filme') atalho(noFilme?'Voltar à visita':'Visitar com a Sofia', () => sair('filme'),'seta',true)
    for (const id of conversa.sugestoes) {
      atalho(temas[id], () => perguntar(temas[id]), iniciais.includes(id) ? id : '')
    }
  }

  function ajustarEntrada() {
    entrada.style.height = 'auto'
    entrada.style.height = entrada.scrollHeight+'px'
    botao.disabled = !!pendente || !entrada.value.trim()
    conversa.rascunho = entrada.value
    voz.atualizar()
  }

  function cancelarEnvio() {
    if (!pendente) return
    pendente.abort()
    pendente=null
    el('aguarde').hidden=true
    log.lastElementChild?.remove()
    entrada.value=conversa.rascunho
    entrada.disabled=el('mic').disabled=false
    ajustarEntrada()
    sugerir()
  }

  async function perguntar(pergunta) {
    const q = pergunta.trim()
    if (!q || pendente) return
    voz.enviar()
    const controle=pendente=new AbortController()
    const tempo=setTimeout(()=>controle.abort(),17500)
    conversa.rascunho=entrada.value.trim() || q
    entrada.value=''
    entrada.style.height='40px'
    entrada.disabled=botao.disabled=el('mic').disabled=true
    voz.atualizar()
    atalhos.replaceChildren()
    balao(q,true)
    el('aguarde').hidden=false
    fim()
    let resultado, falha=false
    try {
      resultado=await consultar({pergunta:q,historico:conversa.mensagens.slice(-4),voz:voz.ativa()},controle.signal)
      if (!resultado?.mensagem || !resultado.contexto || !Array.isArray(resultado.sugestoes)) throw Error()
    } catch {
      falha=true
      resultado=responder(q,conversa.contexto)
    } finally {clearTimeout(tempo)}
    if (pendente!==controle) return
    pendente=null
    el('aguarde').hidden=true
    entrada.disabled=el('mic').disabled=false
    ajustarEntrada()
    el('subtitulo').textContent=falha?'Guia rápida · IA indisponível':'Guia com IA · Residencial Atlântico'
    const { mensagem, acao, contexto, sugestoes } = resultado
    if (!['social','contato'].includes(contexto.tema) && acao !== 'revisar') conversa.duvida = q
    if (!['contato','revisar','social'].includes(contexto.tema)) conversa.resumo=resultado.resumo || ''
    Object.assign(conversa,{acao,contexto,sugestoes,fala:resultado.fala || null})
    conversa.mensagens.push([q,mensagem])
    if (conversa.mensagens.length > 40) conversa.mensagens.shift()
    if (log.childElementCount > 79) { log.children[1].remove(); log.children[1].remove() }
    const resposta = balao(mensagem)
    sugerir()
    fim()
    if (resposta.getBoundingClientRect().top < historico.getBoundingClientRect().top)
      historico.scrollTop -= historico.getBoundingClientRect().top - resposta.getBoundingClientRect().top + 12
    if (acao === 'revisar') return revisar()
    voz.falar(mensagem,conversa.fala)
    if (desktop() && !voz.ativa()) focar(entrada)
  }

  function atualizarLink() {
    const msg = texto.value.trim()
    if (msg && destino) whats.href = 'https://wa.me/'+destino+'?text='+encodeURIComponent(msg.toWellFormed ? msg.toWellFormed() : msg)
    else whats.removeAttribute('href')
    whats.setAttribute('aria-disabled',String(!msg || !destino))
  }

  function painel(revisao) {
    historico.hidden = raiz.querySelector('footer').hidden = revisao
    el('revisao').hidden = el('voltar').hidden = !revisao
    el('nome').textContent = revisao ? 'Corretor' : 'Sofia'
    el('subtitulo').textContent = revisao ? 'Residencial Atlântico' : 'Guia com IA · Residencial Atlântico'
    el('ouvir').hidden=revisao || !voz.disponivel
  }

  async function revisar() {
    voz.cancelar()
    cancelarEnvio()
    const { contexto, duvida, rascunho, resumo } = conversa
    const interesse = contexto.final ? ' Tenho interesse no Final '+contexto.final+'.' : contexto.cobertura ? ' Tenho interesse na cobertura.' : ''
    const detalhe = rascunho.trim() || (contexto.tema === 'visita' ? 'Gostaria de agendar uma visita. Quais horários estão disponíveis?' : resumo || duvida)
    texto.value = 'Olá! Estou conhecendo o Residencial Atlântico, em Balneário Rincão.'+(resumo?'':interesse)+'\n\n'+(detalhe || 'Gostaria de conversar com um corretor sobre as unidades disponíveis.')
    destino=''
    el('responsavel').textContent='Consultando o contato…'
    atualizarLink()
    painel(true)
    focar(el('voltar'))
    const controle=buscaDestino=new AbortController()
    const tempo=setTimeout(()=>controle.abort(),3500)
    const c=await consultar({modo:'destino'},controle.signal).catch(()=>null)
    clearTimeout(tempo)
    if (controle!==buscaDestino) return
    const valido=/^55[1-9]\d{9,10}$/.test(c?.whatsapp)
    destino=valido?c.whatsapp:numero
    const formatado=destino.replace(/^55(\d{2})(\d{4,5})(\d{4})$/,'($1) $2-$3')
    el('responsavel').textContent=(valido?c.nome:'Equipe comercial da Sônego')+' · '+formatado
    atualizarLink()
  }

  function voltar() {
    buscaDestino?.abort()
    buscaDestino=null
    texto.value=''
    whats.removeAttribute('href')
    painel(false)
    fim()
    focar(el('corretor'))
  }

  function ajustarTela() {
    if (!modal.open) return
    const vv = window.visualViewport
    const teclado = vv && innerHeight - vv.height > 90 && vv.scale === 1
    modal.style.maxHeight = teclado ? Math.max(160,vv.height-6)+'px' : ''
    modal.style.bottom = teclado ? Math.max(0,innerHeight-vv.height-vv.offsetTop)+'px' : ''
    if (raiz.activeElement === entrada) fim()
  }

  function mostrarConversa() {
    painel(false)
    log.replaceChildren()
    balao(saudacao)
    for (const [q,r] of conversa.mensagens) { balao(q,true); balao(r) }
    sugerir()
    entrada.value = conversa.rascunho
    ajustarEntrada()
    if (conversa.mensagens.length) fim()
    else historico.scrollTop = 0
    if (desktop()) focar(entrada)
  }

  function novaConversa() {
    voz.cancelar()
    cancelarEnvio()
    // Mantém a referência compartilhada entre a página e a visita em vídeo.
    Object.assign(conversa, conversaVazia())
    mostrarConversa()
  }

  function abrir() {
    if (modal.open) return
    host.setAttribute('aberto','')
    modal.showModal()
    mostrarConversa()
    window.visualViewport?.addEventListener('resize',ajustarTela)
    window.visualViewport?.addEventListener('scroll',ajustarTela)
    ajustarTela()
  }

  function sair(acao) {
    voz.fechar()
    buscaDestino?.abort()
    buscaDestino=null
    cancelarEnvio()
    modal.close()
    log.replaceChildren()
    entrada.value = texto.value = ''
    whats.removeAttribute('href')
    host.removeAttribute('aberto')
    window.visualViewport?.removeEventListener('resize',ajustarTela)
    window.visualViewport?.removeEventListener('scroll',ajustarTela)
    fechar?.(acao)
  }

  el('abrir').onclick = abrir
  el('nova').onclick = novaConversa
  el('corretor').onclick = revisar
  el('voltar').onclick = voltar
  el('fechar').onclick = () => sair()
  texto.oninput = atualizarLink
  entrada.oninput = ajustarEntrada
  entrada.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      form.requestSubmit()
    }
  }
  form.onsubmit = e => {
    e.preventDefault()
    const q = entrada.value.trim()
    if (!q) return
    perguntar(q)
  }
  modal.onkeydown = e => e.stopPropagation()
  modal.oncancel = e => { e.preventDefault(); el('revisao').hidden ? sair() : voltar() }
  modal.onclick = e => {
    if (e.target !== modal) return
    const r = modal.getBoundingClientRect()
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) sair()
  }
  raiz.querySelector('link').onload = () => {
    el('abrir').hidden = noFilme
    if (modal.open) { ajustarEntrada(); fim() }
  }
  const agendar = !noFilme && document.querySelector('body > header > a:last-child')
  if (agendar) agendar.before(host)
  else document.body.append(host)
  return { abrir }
}

if (document.getElementById('go-iara')) {
  const estilo = document.createElement('style')
  estilo.textContent = `
    body:has(sofia-atlantico[aberto]){overflow:hidden}
    body>header>sofia-atlantico{order:1;flex:none;display:flex;margin-left:14px}
    @media(max-width:1150px),(max-aspect-ratio:1/1){
      body>header>sofia-atlantico{margin-left:0}
    }
    @media(max-width:430px){
      body>header{padding-inline:4vw;gap:8px}
      body>header img{width:clamp(82px,26vw,108px)}
      body>header>a:last-child{padding-inline:12px;white-space:nowrap}
    }
    @media(max-width:355px){
      body>header{gap:6px}
      body>header>a:last-child{padding-inline:9px}
      body>header>a:last-child svg{display:none}
    }
  `
  document.head.append(estilo)
  montarChat({ fechar(acao) {
    if (acao === 'filme') document.getElementById('go-iara').click()
    if (acao === 'map' || acao === 'local') document.getElementById(acao==='map'?'apartamento':'local')?.scrollIntoView()
  } })
}
