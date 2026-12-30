// Dados da apresentação e da ficha do Residencial Atlântico. A conversa é local.
export const contato = '5548996439567'
export const temas = {
  estoque: 'Quais unidades estão disponíveis?',
  planta: 'Qual a diferença entre as plantas?',
  apartamento: 'Como é o apartamento?',
  lazer: 'O que tem na área de lazer?',
  valores: 'Quais são os valores?',
  local: 'Onde fica o Atlântico?',
  vagas: 'Quantas vagas tem?',
  suites: 'Como são as suítes?',
  visita: 'Posso agendar uma visita?',
  sala: 'Como é o living?',
  cobertura: 'Tem cobertura?',
  acabamento: 'Quais são os acabamentos?',
  proposta: 'Quero fazer uma proposta',
  final1: 'E o Final 01?',
  final2: 'E o Final 02?',
  sacada: 'Tem churrasqueira?',
  vista: 'Os dois têm vista para o mar?'
}
export const iniciais = ['planta','estoque','valores','lazer']
const fichas = [
  ['eletrico', /\b(eletric\w*|recarga|carregador)\b/, 'Há espera para instalação de carregador de carro elétrico.', ['vagas','acabamento']],
  ['vagas', /\b(vaga\w*|garage\w*|estacion\w*|carros?|box|veiculos?)\b/, 'Cada apartamento tem duas vagas cobertas.', ['apartamento','lazer']],
  ['lazer', /\b(lazer|pisc\w*|academia|salao|festas?|deck|fitness|prainha|quiosque|gourmet|diversao|musculacao|comu(ns|m)|gym)\b/, 'A piscina tem prainha e vista para o mar. Há também deck, quiosque com churrasqueira, salão de festas mobiliado e academia equipada.', ['apartamento','sacada']],
  ['suites', /\b(suites?|dorm\w*|quartos?|banheiros?|lavabo|dormir|comodos)\b/, 'São três suítes. A primeira e a terceira têm sacada própria. Há também um lavabo na área social.', ['sala','planta']],
  ['sacada', /\b(churras\w*|sacadas?|varandas?|terraco)\b/, 'A sacada do living tem 9,18 m² e churrasqueira. Duas das três suítes também têm sacada.', ['sala','lazer']],
  ['sala', /\b(living|salas?|jantar|cozinha|estar integrado)\b/, 'O living tem 50,79 m² e integra estar e jantar à cozinha. A sacada da área social tem churrasqueira.', ['planta','sacada']],
  ['lareira', /\blareira\b/, 'A ficha de acabamentos indica espera para instalação de lareira. O corretor pode confirmar o que será entregue na unidade escolhida.', ['acabamento','sala']],
  ['acabamento', /\b(acabamento\w*|persiana\w*|fechadura\w*|piso\w*|gesso|porcelanato|esquadria\w*|fachada|split|ar condicionado|agua quente|deposito|coifa|diferenciais)\b/, 'Há porcelanato retificado, rebaixo em gesso, esquadrias em PVC, persianas automatizadas, fechadura digital e depósito privativo. O projeto prevê tubulação para água quente e espera para split e coifa.', ['apartamento','lazer']],
  ['local', /\b(onde|local\w*|ender\w*|rua|avenida|bairro|cidade|como cheg\w*|mapa|qual praia|fica em|fica o residencial|fica aonde|aonde|distancia|perto da praia|longe da praia)\b/, 'Fica na Av. Waldemar Carlos Petrini, esquina com a Rua Manoel Hipólito da Silva, em Balneário Rincão, SC. Para chegar à areia, é só atravessar a avenida.', ['vista','visita']],
  ['vista', /\b(vista|mar|praia|beira mar|orla|frente mar|pe na areia|oceano)\b/, 'Os dois apartamentos de cada andar são de frente para o mar. A praia fica do outro lado da avenida.', ['planta','local']],
  ['edificio', /\b(por andar|unidades por|quant[oa]s (apartamentos|unidades|aptos)|por pavimento|quantidade de unidades)\b/, 'São 22 apartamentos, dois por andar, além de duas coberturas duplex.', ['planta','cobertura']],
  ['empresa', /\b(construtora|quem constroi|quem esta construindo|quem faz a obra|sonego|incorporadora)\b/, 'O Residencial Atlântico é da Sônego Construtora, em Balneário Rincão.', ['local','apartamento']],
  ['registro', /\b(registro|matricula|incorporacao)\b/, 'O registro de incorporação informado é o R.25 da matrícula 42.622, no Registro de Imóveis de Içara, SC.', ['local','visita']],
  ['apartamento', /\b(metr\w*|m2|tamanho|area (privativa|util|do apto|do apartamento)|quantos m|dimens\w*|medidas|espaco|area$|area privativa)\b/, 'O apartamento tipo tem 157,43 m² privativos, três suítes, living integrado, sacada com churrasqueira, lavabo e área de serviço. São duas vagas cobertas.', ['planta','lazer']]
]

export function normalizar(texto) {
  return texto.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,' ').trim()
}

function planta(final) {
  if (!final) return 'As plantas são espelhadas. Olhando para o mar, no Final 01 a cozinha e a mesa de jantar ficam à esquerda. No Final 02, ficam à direita. Os dois têm 157,43 m².'
  const lado = final === '01' ? ['esquerda','direita'] : ['direita','esquerda']
  return 'No Final '+final+', de frente para o mar, a cozinha e a mesa de jantar ficam à '+lado[0]+' e o estar à '+lado[1]+'. São 157,43 m² e três suítes.'
}

export function responder(texto, contexto = {}) {
  const q = normalizar(texto)
  const cobertura = /\b(coberturas?|duplex|piscina privativa)\b/.test(q) ||
    (contexto.cobertura && !/\b(apartamento|apto|tipo|planta|final|finais|andar)\b/.test(q))
  const resposta = (mensagem, sugestoes = iniciais, acao = '', tema = '', final = contexto.final) =>
    ({ mensagem, sugestoes, acao, contexto: { tema, final: cobertura ? '' : final, cobertura: Boolean(cobertura) } })
  const humano = /\b(corret\w*|atendente|atendimento|pessoa|humano|consultor\w*|vendedor\w*|whats\w*|zap|telefone|contato|wpp|equipe comercial|alguem)\b/.test(q)
  const visita = /\b(agend\w*|marcar|visita presencial|conhecer pessoalmente|quero visitar|posso visitar|visitar o|visita ao|visita fisica|fazer uma visita|conhecer ao vivo|agendamento)\b/.test(q)
  const proposta = /\b(proposta|oferta|propor|negociar|comprar)\b/.test(q)
  const preco = /\b(valor\w*|prec[oa]s?|custa\w*|custo\w*|quanto (ta|e|fica|sai|vale)|por quanto|tabela|dinheiro|financ\w*|pag\w*|condicoes|condicao|parcel\w*|entrada|sinal|permuta|troca|desconto\w*|fgts|compra a vista|dispon\w*|estoque|vende\w*|a venda|ainda tem|resta\w*|reserv\w*|livres?|vendid\w*)\b/.test(q)
  const confirmar = /\b(condominio|iptu|obra\w*|entreg\w*|prazo|previsao|pront\w*|previsao de conclusao|conclusao|etapa|valoriza\w*|taxa\w*|altura|pe direito|area total|altura do predio|andar mais alto|pavimentos|perto do centro|chaves|pets?|cachorro\w*|animais|aquecid\w*|coberta a piscina|elevador\w*|andares|sol|face norte|orientacao|mobiliad\w*|decorado|mobilia|alug\w*|airbnb|rentabilidade|acessibilidade|cadeirante|portaria|seguranca|playground|brinquedoteca|sauna|quadra|internet|gerador|bicicletario|publico|privacidade)\b/.test(q)
  const dois = /\b0?1\b.*\b0?2\b|\b0?2\b.*\b0?1\b/.test(q)
  const preferencia = q.match(/\b(?:final|planta|opcao|tipo|apartamento|apto) (?:n |numero )?0?([12])\b/) || q.match(/^(?:e |o |e o |e a |a )*0?([12])$/)
  const outro = /^(?:e )?(?:a |o )?outr[oa](?: planta| final)?$/.test(q)
  const final = dois ? '' : preferencia ? '0'+preferencia[1] : outro && contexto.final ? (contexto.final === '01' ? '02' : '01') : ''
  const interesse = cobertura ? '' : final || (dois ? '' : contexto.final)
  if (visita) return resposta('O corretor pode combinar o melhor dia e horário com você. Quer abrir uma mensagem de agendamento?', [], 'contato','visita',interesse)
  if (humano) return resposta('Claro! Vou preparar uma mensagem para o corretor. Você pode conferir e editar o texto antes de abrir o WhatsApp.', [],'contato','contato',interesse)
  if (confirmar) return resposta('Preciso confirmar esse detalhe com a equipe da Sônego. Posso deixar a sua pergunta pronta para o corretor no WhatsApp.', ['apartamento','lazer'],'contato','confirmar',interesse)
  if (proposta || preco || /^(e )?(quanto|tem ainda|da pra parcelar|tem algum|a vista)$/.test(q)) {
    const alvo = cobertura ? 'da cobertura' : interesse ? 'do Final '+interesse : 'de cada unidade'
    return resposta('O corretor confirma os valores, as condições de pagamento e a disponibilidade '+alvo+'. '+(proposta?'Você pode montar sua proposta e revisar os dados antes de enviar.':'Posso preparar sua pergunta para ele.'), ['planta'], 'oferta','valores',interesse)
  }
  if (/\b(coberturas?|duplex|piscina privativa)\b/.test(q) || (cobertura && /\b(metr\w*|m2|tamanho|vagas?|area|quartos?|suites?|piscina)\b/.test(q))) return resposta('São duas coberturas duplex com piscina privativa. O corretor pode confirmar a metragem e as condições de cada uma.', ['valores','apartamento'],'contato','cobertura','')
  if (/\b(assistir|video|passeio|tour|visita guiada|ver a visita|ver o filme|visita virtual|3d|360)\b/.test(q))
    return resposta('Na visita guiada eu te mostro o prédio, os dois apartamentos e a área de lazer.', ['planta','lazer'],'filme','filme')
  if (/\b(plantas?|finais|espelhadas?|diferenca|compar\w*|lado|final um|final dois)\b/.test(q) || dois || outro || (final && !fichas.some(([,re])=>re.test(q)))) {
    const escolhido = final || (q.includes('final um')?'01':q.includes('final dois')?'02':'')
    return resposta(planta(escolhido), [escolhido==='01'?'final2':'final1',escolhido?'vista':'final2'],'planta','planta',escolhido)
  }
  if (/\b(metr\w*|tamanho|area|m2)\b/.test(q) && /\b(suite\w*|quartos?|piscina|academia|banheiro\w*)\b/.test(q))
    return resposta('Tenho a metragem do apartamento tipo, que é de 157,43 m². A medida desse ambiente precisa ser confirmada com a equipe.', ['planta'],'contato','confirmar',interesse)
  const encontrados = fichas.filter(([,re])=>re.test(q))
  // A área de um ambiente não é a área total do apartamento.
  if (encontrados.some(([id])=>['sala','sacada'].includes(id)) && encontrados.at(-1)[0] === 'apartamento') encontrados.pop()
  if (!encontrados.length && /\b(apartamento\w*|aptos?|ape|imovel|residencial|atlantico|predio|empreendimento|projeto|detalhes|saber mais|informacoes|sobre ele)\b/.test(q)) encontrados.push(fichas.find(([id])=>id==='apartamento'))
  if (encontrados.length) {
    const [tema,,mensagem,sugestoes] = encontrados[0]
    const outroTema = encontrados.find(([id])=>id!==tema && !(tema==='local' && id==='vista') && !(tema==='lazer' && id==='sacada') && !(tema==='suites' && id==='sacada'))
    const acao = tema==='local'?'local':['apartamento','sala','suites','vista'].includes(tema)?'planta':''
    return resposta(mensagem+(outroTema?'\n\n'+outroTema[2]:''),sugestoes,acao,tema,interesse)
  }
  if (/^(?:e )?(?:sim|pode|pode ser|claro|quero|ok|por favor|vamos|manda|pode mandar)$/.test(q) && ['valores','contato','visita','confirmar','cobertura'].includes(contexto.tema))
    return resposta('Vamos conferir a mensagem antes de abrir o WhatsApp.', [], 'revisar', contexto.tema)
  if (/^(?:muito )?(?:obrigad[ao]|valeu|agradeco|nao obrigada|nao obrigado|otimo|legal|perfeito|tchau)\b/.test(q)) return resposta('Por nada! Se surgir outra dúvida sobre o Atlântico, estou por aqui.', ['planta','visita'],'','social')
  if (/^(?:oi+|ola|e ai|bom dia|boa tarde|boa noite|tudo bem|sofia|como vai|quem e voce|quem e a sofia|voce e um robo|o que voce faz|ajuda)(?: sofia| tudo bem| como vai| tudo bom)*$/.test(q)) return resposta('Oi! Sou a Sofia, guia virtual do Atlântico. Quer conhecer as plantas ou saber mais sobre o lazer?', iniciais,'','social')
  return resposta('Não tenho essa informação confirmada. Quer perguntar ao corretor ou explorar outro assunto sobre o Atlântico?', ['planta','lazer'], 'contato','confirmar',interesse)
}
