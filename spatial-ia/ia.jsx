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
const Creator = lazy(() => import('./creator').then((m) => ({ default: m.Creator })))
import { Btn, Card, Head, Modal, Field, download, Tabs, api, Preview } from './common'
const Viewer = lazy(() => import('./viewer')),
  Floor = lazy(() => import('./floor'))
const catalog = [
  ['Render realista', 'pavilhao', 'Fachadas, volumes e paisagismo.'],
  ['Interiores', 'sala', 'Materiais, luz e decoração.'],
  ['Vídeo com IA', 'mar', 'Movimento de câmera e roteiro.'],
  ['Apresentador digital', 'apresentador-campanha', 'Escolha um avatar e escreva a fala.'],
  ['Planta 2D', 'planta-01', 'Dimensione os ambientes e baixe em SVG.'],
  ['Planta 3D', 'planta-corte', 'Gere um estudo volumétrico em GLB.'],
  ['3D imersivo', 'sala-modelo', 'Explore seu modelo de qualquer ângulo.'],
  ['Post para Instagram', 'deck', 'Crie uma imagem pronta para o feed.'],
  ['Landing page', 'living-mar', 'Transforme uma foto em uma página.'],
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
function StudioForm({ which, account, shop, draft, update, orders, saveDraft }) {
  const render = which < 2,
    avatar = which === 3,
    video = which === 2,
    name = catalog[which][0]
  const defaults = interpret(draft.text)
  const [tier, T] = useState(draft.tier ?? defaults.tier),
    [model, Model] = useState(draft.model ?? 0),
    [prev, Undo] = useState(''),
    [nonce, Nonce] = useState(() => crypto.randomUUID()),
    [person, P] = useState(draft.person ?? 0),
    [out, F] = useState(
      draft.out ||
        (!draft.text && !render ? '9:16' : !render && defaults.out === '4:5' ? '9:16' : defaults.out),
    ),
    [light, L] = useState(draft.light || defaults.light),
    [style, Y] = useState(draft.style || 'Preservar referência'),
    [seconds, S] = useState(draft.seconds || defaults.seconds),
    [move, M] = useState(draft.move || 'Aproximação suave'),
    [prompt, W] = useState(draft.text),
    [src, U] = useState(draft.src),
    [success, B] = useState(false),
    [busy, H] = useState(false),
    [error, E] = useState('')
  const fields = { which, tier, model, person, seconds, out, move, style, light }
  const result = quote(fields),
    cost = result.credits,
    balance = account?.balance ?? 0
  useEffect(() => {
    if (!success) saveDraft({ ...fields, src, text: prompt })
  }, [src, prompt, tier, model, person, seconds, out, move, style, light])
  async function refine() {
    H(true)
    E('')
    try {
      const { text } = await api('/studio/improve', 'POST', { text: prompt })
      Undo(prompt)
      W(text)
    } catch (e) {
      E(e.message)
    } finally {
      H(false)
    }
  }
  const brief = [
    name,
    render ? 'Qualidade desejada: ' + levels[tier][0] : 'Duração: ' + seconds + ' s',
    avatar ? 'Apresentador: ' + people[person][0] : render ? 'Estilo: ' + style : 'Câmera: ' + move,
    'Luz: ' + light,
    'Formato: ' + out,
    avatar ? 'Fala: ' + prompt : 'Direção: ' + prompt,
    'Preservar as proporções e aberturas da referência.',
  ].join('\n')
  async function send() {
    H(true)
    E('')
    try {
      if (cost > balance) throw Error('Créditos de teste insuficientes.')
      const response = await api('/studio/order', 'POST', {
        ...fields,
        prompt,
        image: src,
        nonce,
        credits: cost,
      })
      update(response)
      B(response.id)
      saveDraft({ text: '', src: '' })
    } catch (e) {
      E(e.message)
    } finally {
      H(false)
    }
  }
  const choose = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 2621440 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      return E('Use um JPG, PNG ou WebP de até 2,5 MB.')
    const reader = new FileReader()
    reader.onload = () => {
      U(reader.result)
      E('')
    }
    reader.readAsDataURL(file)
  }
  if (success)
    return (
      <Card cls="success">
        <Check />
        <h2>Pedido enviado para revisão</h2>
        <p>
          O pedido {success.slice(0, 8)} está no portal da equipe. Reservamos {cost} créditos de teste até a
          entrega. Se o pedido for cancelado ou a geração falhar, o saldo volta automaticamente.
        </p>
        <div className="row wrap">
          <Btn kind="primary" icon={Clock3} onClick={orders}>
            Meus pedidos
          </Btn>
          <Btn icon={Download} onClick={() => download(brief, 'Briefing-Spatial.txt')}>
            Baixar briefing
          </Btn>
          <Btn
            onClick={() => {
              Nonce(crypto.randomUUID())
              W('')
              U('')
              B(false)
            }}
          >
            Novo pedido
          </Btn>
        </div>
      </Card>
    )
  return (
    <div className="iaForm">
      <div className="iaPre">
        {src ? (
          <img alt="Referência selecionada" src={src} />
        ) : render ? (
          <Compare outside={which === 0} />
        ) : avatar ? (
          <img className="avatarshot" src={asset(people[person][1])} alt={people[person][0]} />
        ) : (
          <video
            controls
            preload="none"
            poster={asset('sala-mar')}
            src="/assets/residencial-atlantico/abertura-15s-m.mp4"
          />
        )}
        <div className="between">
          <span>
            {src
              ? 'Referência do pedido'
              : avatar
                ? 'Avatar de exemplo · ' + people[person][0]
                : video
                  ? 'Vídeo de exemplo · Spatial'
                  : 'Exemplo do acervo · arraste para comparar'}
          </span>
          {src && (
            <button className="text" onClick={() => U('')}>
              Remover
            </button>
          )}
        </div>
        <label
          className="upload"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            choose({ target: e.dataTransfer })
          }}
        >
          <Upload size={22} />
          <b>{avatar ? 'Adicionar cenário' : 'Adicionar referência'}</b>
          <small>JPG, PNG ou WebP · até 2,5 MB</small>
          <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={choose} />
        </label>
      </div>
      <Card title={render ? 'Grau de realismo' : avatar ? 'Escolha o apresentador' : 'Direção de vídeo'}>
        {render && (
          <>
            <div className="levels">
              {levels.map(([n, c], i) => (
                <button key={n} onClick={() => T(i)} className={tier === i ? 'on' : ''}>
                  {n}
                  <small>{c} cr.</small>
                </button>
              ))}
            </div>
            <p className="hint">
              {levels[tier][2]} · {result.size.replace('x', ' × ')} px
            </p>
          </>
        )}
        {avatar && (
          <div className="people">
            {people.map(([n, url, tone], i) => (
              <button key={n} className={person === i ? 'on' : ''} onClick={() => P(i)}>
                <img src={asset(url)} />
                <b>{n}</b>
                <small>{tone}</small>
              </button>
            ))}
          </div>
        )}
        <div className="fields">
          {!render && (
            <Field
              wide
              label="Vídeo com áudio · 1080p"
              options={clips.map(([n, , , c], i) => [i, n + ' · ' + c + ' créditos a cada 5 s'])}
              value={model}
              onChange={(x) => Model(+x)}
            />
          )}

          {render ? (
            <Field
              label="Estilo"
              value={style}
              options={['Contemporâneo', 'Minimalista', 'Clássico', 'Industrial', 'Preservar referência']}
              onChange={Y}
            />
          ) : (
            <Field
              label="Duração"
              options={durations.map((n) => [n, n + ' segundos'])}
              value={seconds}
              onChange={(x) => S(+x)}
            />
          )}
          <Field
            label="Formato"
            value={out}
            options={render ? ['16:9', '9:16', '4:5', '1:1'] : ['16:9', '9:16', '1:1']}
            onChange={F}
          />
          <Field
            label="Iluminação"
            wide={!video}
            value={light}
            options={['Luz natural', 'Amanhecer', 'Fim de tarde', 'Noturna']}
            onChange={L}
          />
          {video && (
            <Field
              label="Câmera"
              value={move}
              options={['Aproximação suave', 'Travelling lateral', 'Órbita', 'Voo de drone', 'Câmera fixa']}
              onChange={M}
            />
          )}
          <Field
            label={avatar ? 'O que o apresentador deve dizer?' : 'Descreva a cena'}
            type="textarea"
            placeholder={
              avatar ? 'Escreva a fala completa…' : 'Indique o ambiente, os materiais e o que preservar…'
            }
            maxLength={2800}
            value={prompt}
            onChange={W}
          />
        </div>
        {!avatar && account?.writer && (
          <div className="row refine">
            <Btn icon={WandSparkles} onClick={refine} disabled={!prompt.trim() || busy}>
              Revisar com Claude
            </Btn>
            {prev && (
              <Btn
                icon={RotateCcw}
                onClick={() => {
                  W(prev)
                  Undo('')
                }}
              >
                Desfazer
              </Btn>
            )}
            <small>Envia o texto à Anthropic e usa a API contratada.</small>
          </div>
        )}
        <div className="between space wrap orderBottom">
          <div>
            <b>{cost} créditos</b>
            <small>{render ? result.size.replace('x', ' × ') : seconds + ' s · 1080p'} · teste</small>
          </div>
          {cost > balance ? (
            <Btn onClick={shop}>Ver planos</Btn>
          ) : (
            <Btn
              kind="primary"
              icon={ArrowRight}
              disabled={busy || (!prompt.trim() && !src) || (avatar && !prompt.trim())}
              onClick={send}
            >
              Enviar pedido
            </Btn>
          )}
        </div>
        <p className="hint">
          Prévia gratuita. Ao enviar, você compartilha a descrição e a referência com a equipe Spatial para
          avaliação. A geração depende de revisão. Acompanhe neste navegador por até 30 dias.
        </p>
        {error && <p className="error">{error}</p>}
      </Card>
    </div>
  )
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
    [model, S] = useState('/assets/residencial-atlantico/3d/apartamento/planta-mobiliada.glb'),
    [err, E] = useState(''),
    [msg, Msg] = useState(''),
    [busy, Busy] = useState(false),
    [fileName, Name] = useState(''),
    [sample, Sample] = useState(0),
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
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 2621440)
      return E('Use JPG, PNG ou WebP de até 2,5 MB.')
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
  const chooseModel = async (e) => {
    try {
      const file = e.target.files[0]
      if (!file) return
      if (new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(0, true) !== 0x46546c67)
        throw Error('Arquivo GLB inválido.')
      if (model.startsWith('blob:')) URL.revokeObjectURL(model)
      S(URL.createObjectURL(file))
      E('')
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
    ['Vídeo Magi 2 · 5 s', 10],
    ['Vídeo Seedance 2.5 · 5 s', 45],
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
            {account?.balance ?? '—'} <span>créditos</span>
          </button>
          <button className="myOrders" onClick={() => show('pedidos')}>
            <History size={16} />
            Meus pedidos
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
              <p>Crie renders, vídeos e plantas a partir de uma ideia ou imagem.</p>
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
                  placeholder="Ex. Fachada com brises de madeira e luz de fim de tarde…"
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
                      <span className="priceTag">
                        {i < 2 ? 'A partir de 2 cr.' : i < 4 ? '10 cr. / 5 s' : 'Grátis'}
                      </span>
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
                  Abrir em 3D
                </button>
              </div>
            </div>
          </section>
          <section id="planos">
            <div className="between wrap">
              <h2>Créditos e planos</h2>
              <Tabs values={['Pacotes', 'Assinaturas']} value={tab} onChange={A} />
            </div>
            <div className="between wrap estimator">
              <p>Compare o rendimento dos créditos. Esta prévia usa valores de teste, sem cobrança real.</p>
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
                    {Math.floor(c / sampleCosts[sample][1]) || 'Saldo insuficiente para'}{' '}
                    {c < sampleCosts[sample][1] ? '1' : null} {sample >= 5 ? 'vídeo' : 'render'}
                    {Math.floor(c / sampleCosts[sample][1]) > 1 ? 's' : ''} · {c % sampleCosts[sample][1]} cr.
                    restantes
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
            {choice < 4 && (
              <Btn icon={History} onClick={() => show('pedidos')}>
                Acompanhar pedidos
              </Btn>
            )}
          </Head>
          <Suspense fallback={<p>Carregando estúdio…</p>}>
            {choice < 4 ? (
              <StudioForm
                key={choice}
                which={choice}
                account={account}
                draft={draft}
                update={Update}
                saveDraft={Draft}
                shop={() => show('recarga')}
                orders={() => show('pedidos')}
              />
            ) : choice < 6 ? (
              <Floor
                key={choice}
                initial={catalog[choice][0]}
                draft={draft}
                onCapture={(src) => {
                  Draft({ src, text: draft.text, which: 1, out: '16:9' })
                  Name('Planta 3D')
                  go(1)
                }}
              />
            ) : choice === 6 ? (
              <Card>
                <label>
                  <span>Modelo 3D em GLB</span>
                  <input type="file" accept=".glb" onChange={chooseModel} />
                </label>
                <p>{err}</p>
                <Viewer
                  src={model}
                  onCapture={(src) => {
                    Draft({ src, text: draft.text, which: 1, out: '16:9' })
                    Name('Vista 3D')
                    go(1)
                  }}
                />
              </Card>
            ) : (
              <Creator
                key={choice}
                mode={choice === 7 ? 'Imagem para Instagram' : 'Landing page'}
                project={{ location: draft.text, cover: draft.src }}
              />
            )}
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
            Saldo de teste deste navegador. Use a mesma sessão para acessar os pedidos. Consultar e exportar
            modelos 3D é grátis.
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
              Meus pedidos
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
            <p>
              Ao solicitar uma imagem ou um vídeo, você poderá acompanhar a produção e baixar o resultado aqui.
            </p>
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
