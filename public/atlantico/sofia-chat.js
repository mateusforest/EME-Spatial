import { contato, temas, iniciais, responder } from './sofia-respostas.js'

const paths = {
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
const foto = '<img src="/atlantico/sf27/img-rosto.webp" width="48" height="48" alt="">'
const saudacao = 'Oi, eu sou a Sofia! O que você gostaria de saber sobre o Residencial Atlântico?'

function conversaAtual() {
  // A página e o player incorporado compartilham só a memória desta visita.
  try {
    if (parent !== window && parent.location.origin === location.origin) {
      const conversa = parent.document.querySelector('sofia-atlantico')?.conversa
      if (conversa) return conversa
    }
  } catch { /* Outras incorporações têm uma conversa independente. */ }
  return { mensagens: [], contexto: {}, sugestoes: iniciais, acao: '', rascunho: '', duvida: '' }
}

export function montarChat({ noFilme = false, fechar, numero = contato } = {}) {
  const host = document.createElement('sofia-atlantico')
  const conversa = host.conversa = conversaAtual()
  const raiz = host.attachShadow({mode:'open'})
  const el = id => raiz.getElementById(id)
  raiz.innerHTML = `
    <link rel="stylesheet" href="${new URL('./sofia-chat.css',import.meta.url)}">
    <button id="abrir" type="button" hidden aria-label="Falar com a Sofia" aria-haspopup="dialog">
      ${foto}<span>Falar com a Sofia</span>${icone('chat')}
    </button>
    <dialog aria-labelledby="nome" aria-describedby="subtitulo">
      <header>
        <button id="voltar" hidden aria-label="Voltar à conversa">${icone('voltar')}</button>
        ${foto}
        <div><h2 id="nome">Sofia</h2><small id="subtitulo">Guia virtual · Residencial Atlântico</small></div>
        <button id="fechar" aria-label="Fechar conversa" autofocus>${icone('fechar')}</button>
      </header>
      <div id="historico">
        <div id="mensagens" role="log" aria-label="Conversa com a Sofia" aria-live="polite"></div>
        <div id="atalhos" role="group" aria-label="Sugestões"></div>
      </div>
      <footer>
        <form>
          <textarea id="pergunta" aria-label="Pergunta para a Sofia" placeholder="Pergunte à Sofia…" rows="1" maxlength="600" enterkeyhint="send" required></textarea>
          <button class="enviar" disabled aria-label="Enviar pergunta">${icone('enviar')}</button>
        </form>
        <button id="corretor">${icone('pessoa')} Falar com um corretor</button>
      </footer>
      <div id="revisao" hidden>
        <label for="texto">Confira sua mensagem</label>
        <textarea id="texto" maxlength="850" rows="6"></textarea>
        <small>Você pode editar a mensagem aqui. O envio só acontece quando você confirmar no WhatsApp.</small>
        <a id="whats" target="_blank" rel="noopener noreferrer">Abrir WhatsApp ${icone('seta')}</a>
      </div>
    </dialog>`
  const modal = raiz.querySelector('dialog')
  const entrada = el('pergunta'), log = el('mensagens'), historico = el('historico')
  const atalhos = el('atalhos'), texto = el('texto'), whats = el('whats')
  const form = raiz.querySelector('form'), botao = form.querySelector('button')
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
    if (['contato','oferta','revisar'].includes(acao)) atalho('Preparar mensagem', revisar, 'chat', true)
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
    botao.disabled = !entrada.value.trim()
    conversa.rascunho = entrada.value
  }

  function perguntar(pergunta) {
    const q = pergunta.trim()
    if (!q) return
    const resultado = responder(q,conversa.contexto)
    const { mensagem, acao, contexto, sugestoes } = resultado
    if (!['social','contato'].includes(contexto.tema) && acao !== 'revisar') conversa.duvida = q
    Object.assign(conversa,{acao,contexto,sugestoes})
    conversa.mensagens.push([q,mensagem])
    if (conversa.mensagens.length > 40) conversa.mensagens.shift()
    if (log.childElementCount > 79) { log.children[1].remove(); log.children[1].remove() }
    balao(q,true)
    const resposta = balao(mensagem)
    sugerir()
    fim()
    if (resposta.getBoundingClientRect().top < historico.getBoundingClientRect().top)
      historico.scrollTop -= historico.getBoundingClientRect().top - resposta.getBoundingClientRect().top + 12
    if (acao === 'revisar') revisar()
    else if (desktop()) focar(entrada)
    else if (!raiz.activeElement) { resposta.tabIndex = -1; focar(resposta) }
  }

  function atualizarLink() {
    const msg = texto.value.trim()
    if (msg) whats.href = 'https://wa.me/'+numero+'?text='+encodeURIComponent(msg.toWellFormed ? msg.toWellFormed() : msg)
    else whats.removeAttribute('href')
    whats.setAttribute('aria-disabled',String(!msg))
  }

  function painel(revisao) {
    historico.hidden = raiz.querySelector('footer').hidden = revisao
    el('revisao').hidden = el('voltar').hidden = !revisao
    el('nome').textContent = revisao ? 'Corretor' : 'Sofia'
    el('subtitulo').textContent = revisao ? 'Residencial Atlântico' : 'Guia virtual · Residencial Atlântico'
  }

  function revisar() {
    const { contexto, duvida, rascunho } = conversa
    const interesse = contexto.final ? ' Tenho interesse no Final '+contexto.final+'.' : contexto.cobertura ? ' Tenho interesse na cobertura.' : ''
    const detalhe = rascunho.trim() || (contexto.tema === 'visita' ? 'Gostaria de agendar uma visita. Quais horários estão disponíveis?' : duvida)
    texto.value = 'Olá! Estou conhecendo o Residencial Atlântico, em Balneário Rincão.'+interesse+'\n\n'+(detalhe || 'Gostaria de conversar com um corretor sobre as unidades disponíveis.')
    atualizarLink()
    painel(true)
    focar(el('voltar'))
  }

  function voltar() {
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

  function abrir() {
    if (modal.open) return
    painel(false)
    log.replaceChildren()
    balao(saudacao)
    for (const [q,r] of conversa.mensagens) { balao(q,true); balao(r) }
    sugerir()
    entrada.value = conversa.rascunho
    host.setAttribute('aberto','')
    modal.showModal()
    ajustarEntrada()
    if (conversa.mensagens.length) fim()
    else historico.scrollTop = 0
    if (desktop()) focar(entrada)
    window.visualViewport?.addEventListener('resize',ajustarTela)
    window.visualViewport?.addEventListener('scroll',ajustarTela)
    ajustarTela()
  }

  function sair(acao) {
    modal.close()
    host.removeAttribute('aberto')
    window.visualViewport?.removeEventListener('resize',ajustarTela)
    window.visualViewport?.removeEventListener('scroll',ajustarTela)
    fechar?.(acao)
  }

  el('abrir').onclick = abrir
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
    entrada.value = ''
    ajustarEntrada()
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
  document.body.append(host)
  return { abrir }
}

if (document.getElementById('go-iara')) {
  const estilo = document.createElement('style')
  estilo.textContent = `
    body:has(sofia-atlantico[aberto]){overflow:hidden}
    body:has(dialog[open],#menu-toggle[aria-expanded="true"]) sofia-atlantico{display:none}
    @media(max-aspect-ratio:1/1),(max-width:760px){
      #inicio footer{right:calc(5vw + 68px);gap:8px}
      #inicio .info{gap:8px}
      #inicio .info i{width:clamp(10px,5vw,46px)}
      #inicio .control{gap:6px}
    }
    @media(max-width:374px){#inicio .info i,#inicio .info #label{display:none}}
    @media(max-width:760px) and (min-width:701px),(min-width:701px) and (max-aspect-ratio:1/1){#inicio footer{right:calc(4vw + 250px)}}
    @media(max-height:540px) and (orientation:landscape) and (min-width:600px){#inicio footer{right:auto}}
  `
  document.head.append(estilo)
  montarChat({ fechar(acao) {
    if (acao === 'filme') document.getElementById('go-iara').click()
    if (acao === 'map' || acao === 'local') document.getElementById(acao==='map'?'apartamento':'local')?.scrollIntoView()
  } })
}
