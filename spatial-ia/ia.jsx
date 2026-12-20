import { useEffect, useState, lazy, Suspense, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Box,
  Image,
  Film,
  PanelsTopLeft,
  Download,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeftRight,
  Layers,
  Check,
  Coins,
  Sparkles,
  Play,
  Plus,
  Upload,
  MoveRight,
} from 'lucide-react'
import { levels, clips, durations, plans, packs, people, interpret, quote } from './rates.mjs'
import {
  History,
  Paperclip,
  X,
  SlidersHorizontal,
  WandSparkles,
  ImagePlus,
  ArrowUp,
  Menu,
  ChevronDown,
  RotateCcw,
  Clock3,
  Trash2,
  Layers3,
  Scan,
  Video,
  SquareArrowOutUpRight,
} from 'lucide-react'
const Lab = lazy(() => import('./lab'))
import { Btn, Card, Head, Modal, Field, download, Tabs, api, Preview } from './common'
const catalog = [
  ['Render realista', 'pavilhao', 'Luz e profundidade em fotos, plantas ou modelos.'],
  ['Interiores', 'sala', 'Ajuste a iluminação de um ambiente ou de um lote.'],
  ['Vídeo do imóvel', 'mar', 'Monte uma sequência de fotos com trilha e movimento.'],
  ['Apresentador digital', 'apresentador-campanha', 'Combine seu vídeo com as fotos do projeto.'],
  ['Planta 2D', 'planta-01', 'Desenhe ou importe a base da planta.'],
  ['Planta 3D', 'planta-corte', 'Gere um estudo volumétrico em GLB.'],
  ['3D imersivo', 'sala-modelo', 'Crie a partir de uma foto, planta ou arquivo GLB.'],
  ['Post para Instagram', 'deck', 'Crie uma imagem pronta para o feed.'],
  ['Landing page', 'living-mar', 'Monte sua vitrine com galeria e contato.'],
]
const asset = (n) => {
  if (n === 'spatial-selo') return '/assets/marcas/spatial-selo.webp'
  if (['planta-01', 'planta-corte', 'sofia-visita'].includes(n))
    return '/assets/residencial-atlantico/' + n + '.webp'
  if (['sala-mar', 'mar', 'deck'].includes(n)) return '/visitar/residencial-atlantico/galeria/' + n + '.webp'
  if (n === 'living-mar') return '/visitar/residencial-atlantico/living-mar.webp'
  return '/spatial-home/assets/' + (n === 'casa' ? 'fachada' : n) + '.webp'
}
function Compare({ outside = false }) {
  const [pct, L] = useState(37)
  return (
    <div className="compare" style={{ '--pct': pct + '%' }}>
      <img alt="Proposta renderizada" src={asset(outside ? 'casa' : 'sala')} />
      <img className="before" alt="Referência inicial" src={asset(outside ? 'fachada-base' : 'sala-modelo')} />
      <div className="divider">
        <span>
          <ChevronsLeftRight size={21} />
        </span>
      </div>
      <label className="slider">
        <input
          aria-label="Comparar antes e depois"
          type="range"
          min="0"
          max="100"
          value={pct}
          onChange={(e) => L(+e.target.value)}
        />
      </label>
      <div className="comparelabels">
        <span>{outside ? 'Antes' : 'Modelo 3D'}</span>
        <span>{outside ? 'Proposta' : 'Render realista'}</span>
      </div>
    </div>
  )
}
const go = (i) => {
  location.hash = 'criar-' + i
  window.scrollTo(0, 0)
}
const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const blank = { text: '', src: '' }
const scenes = [
  ['casa', 'Fachada'],
  ['sala', 'Interior'],
  ['sala-mar', 'Vista para o mar'],
]
function IA() {
  const parse = () => (/^#criar-[0-8]$/.test(location.hash) ? +location.hash.slice(-1) : -1)
  const [choice, C] = useState(parse),
    [draft, Draft] = useState(blank),
    [mode, Mode] = useState(-1),
    [account, Update] = useState(null),
    [popup, H] = useState(''),
    [brief, T] = useState(''),
    [tab, A] = useState('Pacotes'),
    [selected, D] = useState(null),
    [scene, Scene] = useState(0),
    [err, E] = useState(''),
    [msg, Msg] = useState(''),
    [busy, Busy] = useState(false),
    [fileName, Name] = useState(''),
    [sample, Sample] = useState(3),
    [filter, Filter] = useState('Todas')
  const rail = useRef(),
    input = useRef()
  const monthly = tab === 'Assinaturas'
  const next = mode === -1 ? interpret(draft.text).which : mode
  const refresh = () =>
    api('/studio/me')
      .then((v) => {
        Update(v)
        Msg('')
      })
      .catch(() => Msg('Não foi possível consultar seu saldo.'))
  useEffect(() => {
    refresh()
    const onChange = () => {
      C(parse())
      H('')
      if (location.hash === '#pedidos') H('pedidos')
      if (parse() >= 0 || !location.hash) scrollTo(0, 0)
      else requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView())
    }
    const focus = () => {
      if (!document.hidden) refresh()
    }
    addEventListener('hashchange', onChange)
    document.addEventListener('visibilitychange', focus)
    onChange()
    return () => {
      removeEventListener('hashchange', onChange)
      document.removeEventListener('visibilitychange', focus)
    }
  }, [])
  useEffect(() => {
    if (!['pedidos', 'saldo'].includes(popup)) return
    refresh()
    const t = setInterval(refresh, 5000)
    return () => clearInterval(t)
  }, [popup])
  const jump = (section) => {
    H('')
    location.hash = section
    requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }))
  }
  const show = (key) => {
    E('')
    H(key)
  }
  const start = (i) => {
    E('')
    if (i !== draft.which) Draft({ text: draft.text, src: draft.src, which: i })
    go(i)
  }
  const move = (step) =>
    rail.current.scrollBy({ left: step * (rail.current.firstChild.offsetWidth + 18), behavior: 'smooth' })
  const attach = (f) => {
    if (!f) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 12582912)
      return E('Use JPG, PNG ou WebP de até 12 MB.')
    const reader = new FileReader()
    reader.onload = () => {
      Draft((x) => ({ ...x, src: reader.result }))
      Name(f.name)
      E('')
    }
    reader.readAsDataURL(f)
  }
  const confirm = async () => {
    Busy(true)
    E('')
    try {
      const v = await api('/studio/checkout', 'POST', selected)
      if (v.url) {
        location.assign(v.url)
        return
      }
      Update(v)
      H('saldo')
    } catch (e) {
      E(e.message)
    } finally {
      Busy(false)
    }
  }
  const cancel = async (id) => {
    try {
      Update(await api('/studio/cancel', 'POST', { id }))
    } catch (e) {
      E(e.message)
    }
  }
  const filters = {
    Todas: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    Imagens: [0, 1, 7],
    Vídeos: [2, 3],
    'Plantas e 3D': [4, 5, 6],
    Marketing: [7, 8],
  }
  const sampleCosts = [
    ...levels.map(([n, c]) => ['Render ' + n.toLowerCase(), c]),
    ['Vídeo Magi 2 · 5 s', clips[0][3]],
    ['Vídeo Seedance 2.5 · 5 s', clips[1][3]],
  ]
  const navigation = (
    <>
      <button onClick={() => jump('solucoes')}>Ferramentas</button>
      <button onClick={() => jump('projetos')}>Projetos</button>
      <button onClick={() => jump('planos')}>Preços</button>
      <button onClick={() => show('brief')}>Sob medida</button>
    </>
  )
  return (
    <div className={'publicSite ' + (choice < 0 ? 'landingIA' : 'inStudio')}>
      <header className="iaNav">
        <button className="brand" onClick={() => jump('inicio')}>
          <img src={asset('spatial-selo')} alt="" />
          <span>
            <b>spatial</b>
            <em>IA</em>
          </span>
        </button>
        <nav>{navigation}</nav>
        <div className="row">
          <button className="balanceBtn" title="Ver saldo de teste" onClick={() => show('saldo')}>
            <Coins size={16} />
            {account?.balance ?? '—'} <span>cr. de teste</span>
          </button>
          <button className="myOrders" onClick={() => jump('solucoes')}>
            <Layers size={16} />
            Estúdio
          </button>
          <button aria-label="Menu" className="mobileNav" onClick={() => show('nav')}>
            <Menu size={22} />
          </button>
        </div>
      </header>
      {msg && (
        <div className="row error" role="alert">
          {msg}
          <button onClick={refresh}>Tentar novamente</button>
        </div>
      )}
      {choice < 0 ? (
        <>
          <section id="inicio" className="spot">
            <img
              key={scene}
              fetchPriority="high"
              className="panorama"
              alt={scenes[scene][1]}
              src={asset(scenes[scene][0])}
            />
            <div className="stageContent">
              <h1>
                Seu projeto,
                <br />
                <em>em cena.</em>
              </h1>
              <p>Edite suas imagens, desenhe plantas e explore seu projeto em 3D.</p>
              <div
                className="composer"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  attach(e.dataTransfer.files[0])
                }}
              >
                <textarea
                  rows="2"
                  ref={input}
                  aria-label="Descreva o que quer criar"
                  placeholder="Ex. Iluminar uma fachada ao pôr do sol ou criar uma planta 3D de 9 × 8 m…"
                  maxLength={2800}
                  value={draft.text}
                  onChange={(e) => Draft({ text: e.target.value, src: draft.src })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      start(next)
                    }
                  }}
                />
                <div className="row promptActions">
                  {draft.src ? (
                    <button
                      className="previewRef"
                      title="Remover referência"
                      onClick={() => Draft({ ...draft, src: '' })}
                    >
                      <img src={draft.src} alt="Referência" />
                      <span>{fileName || 'Referência'}</span>
                      <X size={15} />
                    </button>
                  ) : (
                    <label title="Anexar imagem de referência" className="addRef">
                      <ImagePlus size={17} />
                      <span>Referência</span>
                      <input
                        aria-label="Adicionar imagem"
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        onChange={(e) => attach(e.target.files[0])}
                      />
                    </label>
                  )}
                  <label className="smartSelect">
                    <WandSparkles size={15} />
                    <span>{mode === -1 && !draft.text ? 'Automático' : catalog[next][0]}</span>
                    <ChevronDown size={14} />
                    <select
                      aria-label="Escolher ferramenta"
                      value={mode}
                      onChange={(e) => Mode(+e.target.value)}
                    >
                      <option value={-1}>Automático</option>
                      {catalog.map(([n], i) => (
                        <option key={n} value={i}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="startIA" onClick={() => start(next)}>
                    Continuar <ArrowRight size={17} />
                  </button>
                </div>
              </div>
              {err && <div className="promptError">{err}</div>}
            </div>
            <div className="sceneTools">
              {scene !== 2 && (
                <button className="seeCompare" onClick={() => show('compare')}>
                  <ChevronsLeftRight size={16} />
                  Antes e depois
                </button>
              )}
              <div className="row">
                {scenes.map(([pic, n], i) => (
                  <button
                    aria-label={n}
                    key={pic}
                    className={i === scene ? 'current' : ''}
                    onClick={() => Scene(i)}
                  >
                    <img src={asset(pic)} alt="" />
                  </button>
                ))}
              </div>
            </div>
          </section>
          <section id="solucoes">
            <div className="between">
              <h2>Ferramentas</h2>
              <div className="filters">
                {Object.keys(filters).map((n) => (
                  <button
                    key={n}
                    className={filter === n ? 'active' : ''}
                    onClick={() => {
                      Filter(n)
                      rail.current.scrollLeft = 0
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="row">
                <button aria-label="Voltar ferramentas" onClick={() => move(-1)}>
                  <ChevronLeft size={17} />
                </button>
                <button aria-label="Ver mais ferramentas" onClick={() => move(1)}>
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
            <div className="rail" ref={rail}>
              {filters[filter].map((i) => {
                const [n, pic, desc] = catalog[i]
                return (
                  <button key={n} onClick={() => start(i)}>
                    <div>
                      <img loading="lazy" decoding="async" src={asset(pic)} alt="" />
                      {[2, 3].includes(i) && (
                        <span className="play">
                          <Play size={17} fill="currentColor" />
                        </span>
                      )}
                      <span className="priceTag">Grátis · local</span>
                    </div>
                    <h3>
                      {n}
                      <ArrowUpRight size={17} />
                    </h3>
                    <small>{desc}</small>
                  </button>
                )
              })}
            </div>
          </section>
          <section id="projetos" className="caseIA">
            <div>
              <div className="eyebrow">Projeto em destaque</div>
              <h2>Residencial Atlântico</h2>
              <p>Explore o apartamento à beira-mar em Balneário Rincão, SC.</p>
              <div className="row wrap">
                <a
                  className="btn white"
                  href="https://www.emespatial.com/visitar/residencial-atlantico/"
                  rel="noreferrer"
                  target="_blank"
                >
                  Conhecer o projeto <ArrowUpRight size={16} />
                </a>
                <button className="btn glass" onClick={() => start(6)}>
                  <Box size={16} />
                  Criar meu 3D
                </button>
              </div>
            </div>
          </section>
          <section id="planos">
            <div className="between wrap">
              <h2>Planos de IA · simulação</h2>
              <Tabs values={['Pacotes', 'Assinaturas']} value={tab} onChange={A} />
            </div>
            <div className="between wrap estimator">
              <p>As ferramentas locais são grátis. Simule o custo da geração em nuvem, ainda indisponível.</p>
              <select
                aria-label="Calcular quantas criações"
                value={sample}
                onChange={(e) => Sample(+e.target.value)}
              >
                {sampleCosts.map(([n, c], i) => (
                  <option key={i} value={i}>
                    {n} · {c} cr.
                  </option>
                ))}
              </select>
            </div>
            <div className="prices">
              {(monthly ? plans : packs).map(([name, c, v], i) => (
                <Card key={i} cls={i === 1 ? 'featured' : ''}>
                  <div className="eyebrow">{name}</div>
                  <h3>
                    R$ {v} <small>{monthly ? '/ mês' : 'por pacote'}</small>
                  </h3>
                  <p>
                    <b>{c} créditos</b> · {brl(v / c)} por crédito
                  </p>
                  <div className="yield">
                    {c < sampleCosts[sample][1] ? (
                      'Faltam ' + (sampleCosts[sample][1] - c) + ' cr. para uma geração'
                    ) : (
                      <>
                        <strong>
                          {Math.floor(c / sampleCosts[sample][1])} × {sampleCosts[sample][0]}
                        </strong>
                        <br />
                        {sampleCosts[sample][1]} cr. por {sample < 5 ? 'imagem' : 'vídeo'} ·{' '}
                        {brl((v * sampleCosts[sample][1]) / c)} por unidade · saldo de{' '}
                        {c % sampleCosts[sample][1]} cr.
                      </>
                    )}
                  </div>
                  <Btn
                    icon={null}
                    kind={i === 1 ? 'primary' : ''}
                    onClick={() => {
                      D({ offer: (monthly ? 'm' : 'p') + i, nonce: crypto.randomUUID(), name, v, c, monthly })
                      show('comprar')
                    }}
                  >
                    Simular {monthly ? 'assinatura' : 'compra'} <ArrowUpRight size={16} />
                  </Btn>
                </Card>
              ))}
            </div>
          </section>
          <section className="custom">
            <div>
              <h2>Um projeto sob medida?</h2>
              <p>Peça uma proposta para seu empreendimento.</p>
            </div>
            <Btn kind="white" icon={MessageCircle} onClick={() => show('brief')}>
              Falar com a Spatial
            </Btn>
          </section>
        </>
      ) : (
        <div className="iaTool">
          <button className="text" onClick={() => jump('solucoes')}>
            <ArrowLeft size={16} /> Ferramentas
          </button>
          <Head title={catalog[choice][0]} desc={catalog[choice][2]}>
            <span className="labNote">Grátis neste dispositivo</span>
          </Head>
          <Suspense fallback={<p>Carregando estúdio…</p>}>
            <Lab
              cloud={account?.cloud}
              capture={(src) => {
                Draft({ text: draft.text, src, which: 1 })
                Name('Vista 3D')
                go(1)
              }}
              key={choice}
              which={choice}
              draft={draft}
            />
          </Suspense>
        </div>
      )}
      <footer className="between wrap">
        <span>EME Spatial · Prévia pública</span>
        <a href="https://www.emespatial.com/#projetos" target="_blank" rel="noreferrer">
          Portfólio ↗
        </a>
        <button onClick={() => show('saldo')}>Extrato de créditos</button>
        <button onClick={() => show('brief')}>Contato ↗</button>
      </footer>
      {popup === 'brief' && (
        <Modal title="Projeto personalizado" close={() => H('')}>
          <Field label="O que você quer produzir?" type="textarea" value={brief} onChange={T} />
          <p>Revise o pedido antes de enviar pelo WhatsApp.</p>
          <div className="actions">
            <Btn icon={Download} disabled={!brief} onClick={() => download(brief, 'Briefing-Spatial.txt')}>
              Baixar pedido
            </Btn>
            <a
              className="btn primary"
              target="_blank"
              rel="noreferrer"
              href={
                'https://wa.me/5554999902688?text=' +
                encodeURIComponent('Olá, gostaria de um projeto personalizado. ' + brief)
              }
            >
              Abrir WhatsApp
            </a>
          </div>
        </Modal>
      )}

      {popup === 'nav' && (
        <Modal title="Menu" close={() => H('')}>
          <div className="navList">{navigation}</div>
        </Modal>
      )}
      {popup === 'compare' && (
        <Modal large title={scenes[scene][1]} close={() => H('')}>
          <Compare outside={scene === 0} />
          <p>Arraste a divisória para comparar o estudo e a proposta.</p>
          <Btn icon={ArrowRight} kind="primary" onClick={() => start(scene)}>
            Começar meu projeto
          </Btn>
        </Modal>
      )}
      {popup === 'recarga' && (
        <Modal title="Adicionar créditos de teste" close={() => H('')}>
          <p>Seu pedido continua aqui. Escolha um pacote para simular a recarga.</p>
          {packs.map(([name, c, v], i) => (
            <button
              className="line refill"
              key={i}
              onClick={() => {
                D({ name, c, v, offer: 'p' + i, nonce: crypto.randomUUID() })
                show('comprar')
              }}
            >
              {c} créditos <b>R$ {v}</b>
            </button>
          ))}
        </Modal>
      )}
      {popup === 'comprar' && (
        <Modal title={selected.name} close={() => H('')}>
          <p>
            {selected.c} créditos por R$ {selected.v}
            {selected.monthly ? ' ao mês' : ''}.{' '}
            {account?.stripe
              ? 'Checkout de teste da Stripe. O saldo só entra após a confirmação do pagamento de teste.'
              : 'Simulação. Nenhuma cobrança ou renovação real.'}
          </p>
          {err && <p role="alert">{err}</p>}
          <div className="actions">
            <Btn icon={ArrowRight} kind="primary" disabled={busy} onClick={confirm}>
              {account?.stripe ? 'Ir ao checkout de teste' : 'Confirmar simulação'}
            </Btn>
          </div>
        </Modal>
      )}
      {popup === 'saldo' && (
        <Modal title={(account?.balance ?? '—') + ' créditos disponíveis'} close={() => H('')}>
          <p>
            Saldo de teste deste navegador. A produção local não consome créditos. Baixe seus arquivos antes de
            sair.
          </p>
          {account?.history.map((r, i) => (
            <div key={i} className="between line">
              <span>
                {r.label}
                <small>{new Date(r.at).toLocaleString('pt-BR')}</small>
              </span>
              <b>
                {r.amount > 0 ? '+' : ''}
                {r.amount}
              </b>
            </div>
          ))}
          <div className="actions">
            <Btn icon={Clock3} onClick={() => show('pedidos')}>
              Pedidos anteriores
            </Btn>
            <Btn kind="primary" icon={Coins} onClick={() => (choice >= 0 ? show('recarga') : jump('planos'))}>
              Ver pacotes
            </Btn>
          </div>
        </Modal>
      )}
      {popup === 'pedidos' && (
        <Modal title="Meus pedidos" close={() => H('')}>
          {!account?.orders.length && (
            <p>Nenhum pedido anterior. As novas criações locais são baixadas diretamente no editor.</p>
          )}
          {err && <p className="error">{err}</p>}
          {account?.orders.map((o) => (
            <div className="myJob" key={o.id}>
              <div className="between">
                <b>
                  {o.name} · {o.title}
                </b>
                <small>{o.status}</small>
              </div>
              <small>
                {o.id.slice(0, 8)} · {new Date(o.at).toLocaleString('pt-BR')} · {o.credits} cr.
              </small>
              <details>
                <summary>Ver pedido</summary>
                <p>{o.brief}</p>
              </details>
              {o.result && (
                <a className="btn primary" href={o.result} download>
                  <Download size={16} />
                  Baixar resultado
                </a>
              )}
              {o.status === 'Recebido' && (
                <button className="text" onClick={() => cancel(o.id)}>
                  Cancelar e liberar créditos
                </button>
              )}
            </div>
          ))}
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<IA />)
