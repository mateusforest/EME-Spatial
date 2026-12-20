import { useState, useRef, useEffect } from 'react'
import { Card, Btn, Field, download } from './common'
import { ToolMenu, PhotoStart, Pick, Choices, bitmap, cover, blob, Strip } from './media'
import { Download, Move, Smartphone, Monitor } from 'lucide-react'
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const themes = [
  ['Minimalista', '#eeebe4', '#192f28', 'Georgia'],
  ['Clean', '#f8fafb', '#162237', 'Arial'],
  ['Impactante', '#15211e', '#f6ebc8', 'Arial'],
]
function html(v, pics, logo, m) {
  const [, bg, fg, font] = themes[m]
  const url = /^https?:\/\//i.test(v.url)
    ? v.url
    : /^\+?[\d() -]{10,22}$/.test(v.url)
      ? 'https://wa.me/' + v.url.replace(/\D/g, '')
      : ''
  const link = url
    ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(v.cta) + ' ↗</a>'
    : ''
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(v.title)}</title><style>
 *{box-sizing:border-box}body{margin:0;background:${bg};color:${fg};font:16px/1.6 Arial;overflow-wrap:anywhere}nav,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:24px 6vw}nav img{max-width:150px;max-height:55px}b,small{font-size:12px;letter-spacing:.15em;text-transform:uppercase;font-weight:600}h1,h2{font:${m === 2 ? 800 : 400} clamp(38px,6.7vw,115px)/1 ${font};letter-spacing:-.055em;margin:.34em 0;text-transform:${m === 2 ? 'uppercase' : 'none'}}h2{font-size:clamp(26px,4vw,62px)}a{background:${fg};color:${bg};border-radius:${m === 2 ? 0 : 40}px;text-decoration:none;padding:13px 22px;display:inline-block;font-size:14px}
 main{display:grid;align-items:center;position:relative;isolation:isolate;min-height:70svh;grid-template-columns:${m === 1 ? '46% 54%' : '1fr'};background:#102119;color:white}header{padding:7vw 6vw}main img{width:100%;height:100%;object-fit:cover;position:${m === 1 ? 'absolute' : 'absolute'};right:0;top:0;z-index:-1;${m === 1 ? 'width:54%' : 'opacity:.73;mask-image:linear-gradient(70deg,#0003,#000)'}}section{max-width:1250px;padding:6vw;margin:auto}p{white-space:pre-line;max-width:700px;font-size:clamp(16px,1.6vw,23px)}article{border-block:1px solid;display:flex;gap:20px;flex-wrap:wrap;justify-content:space-between;padding:24px 0;margin-top:40px}figure{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:14px;margin:0 6vw}figure img{width:100%;height:46vh;object-fit:cover}footer{padding-block:6vw} @media(max-width:600px){main{grid-template-columns:1fr;min-height:55svh}main img{width:100%;opacity:.48}section{padding-block:40px}nav a{font-size:12px;padding:10px}}
 </style></head><body><nav>${logo ? '<img alt="' + esc(v.brand) + '" src="' + logo + '">' : '<b>' + esc(v.brand) + '</b>'}${link}</nav><main>${pics.length ? '<img alt="" src="' + pics[0] + '">' : ''}<header><small>${esc(v.place)}</small><h1>${esc(v.title)}</h1><p>${esc(v.sub)}</p></header></main><section><h2>${esc(v.section)}</h2><p>${esc(v.text)}</p>${
   v.features
     ? '<article>' +
       v.features
         .split('|')
         .map((x) => '<b>' + esc(x) + '</b>')
         .join('') +
       '</article>'
     : ''
 }</section><figure>${pics
   .slice(1)
   .map((u) => '<img loading="lazy" alt="" src="' + u + '">')
   .join('')}</figure><footer><b>${esc(v.brand)}</b>${link}</footer></body></html>`
}
const layouts = [
  [
    [7, 63, 82],
    [7, 83, 32],
    [7, 8, 28],
    [73, 7, 180],
  ],
  [
    [7, 12, 70],
    [7, 30, 32],
    [7, 89, 29],
    [72, 82, 180],
  ],
  [
    [6, 48, 100],
    [6, 74, 40],
    [6, 90, 28],
    [6, 6, 230],
  ],
]
const labels = ['Título', 'Texto', 'Assinatura', 'Logo']
const preset = (m) =>
  layouts[m].map(([x, y, size], i) => ({
    x,
    y,
    size,
    font: i === 0 ? themes[m][3] : 'Arial',
    color: m === 2 ? '#f9efbf' : '#ffffff',
    bold: m === 2 || i === 2,
  }))
export default function Creator({ landing, draft }) {
  const [v, V] = useState({
    title: landing ? 'Seu empreendimento' : 'Seu título',
    text: draft.text || 'Escreva aqui os detalhes do projeto.',
    brand: 'Sua marca',
    place: 'Cidade · Bairro',
    sub: '',
    section: 'O projeto',
    features: '',
    url: '',
    cta: 'Agendar visita',
  })
  const [showEmpty, ShowEmpty] = useState(false)
  const [pics, P] = useState(draft.src ? [draft.src] : []),
    [logo, L] = useState(''),
    [style, M] = useState(0),
    [mobile, D] = useState(false),
    [fmt, F] = useState(0),
    [items, A] = useState(preset(0)),
    [i, I] = useState(0),
    [shade, S] = useState(68),
    [ready, R] = useState(false),
    [err, E] = useState('')
  const ref = useRef(),
    drag = useRef(),
    bounds = useRef([])
  const [exporting, SetExporting] = useState(false)
  async function exportSite() {
    SetExporting(true)
    E('')
    try {
      // Re-encode only the public copy so the page does not embed camera metadata.
      const clean = async (src, mark = false) => {
        const im = await bitmap(src),
          canvas = document.createElement('canvas'),
          k = Math.min(1, (mark ? 1600 : 4096) / Math.max(im.width, im.height))
        canvas.width = Math.max(1, Math.round(im.width * k))
        canvas.height = Math.max(1, Math.round(im.height * k))
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(im, 0, 0, canvas.width, canvas.height)
        const result = canvas.toDataURL(mark ? 'image/png' : 'image/webp', 0.96)
        if (result === 'data:,') throw Error('Imagem muito grande para este dispositivo.')
        canvas.width = canvas.height = 1
        return result
      }
      const gallery = []
      for (const pic of pics) gallery.push(await clean(pic))
      download(
        html(v, gallery, logo ? await clean(logo, true) : '', style),
        'Meu-projeto.html',
        'text/html;charset=utf-8',
      )
    } catch (e) {
      E(e.message)
    } finally {
      SetExporting(false)
    }
  }
  const page = landing ? html(v, pics, logo, style) : '',
    a = items[i],
    h = [1350, 1920, 1080][fmt]
  function change(o, j = i) {
    A((list) => list.map((item, k) => (k === j ? { ...item, ...o } : item)))
  }
  function field(k, label, type) {
    return (
      <Field
        label={label}
        value={v[k]}
        type={type}
        maxLength={landing ? 2400 : 220}
        onChange={(s) => V({ ...v, [k]: s })}
      />
    )
  }
  useEffect(() => {
    if (landing) return
    let stop = false
    R(false)
    Promise.all([pics[0] && bitmap(pics[0]), logo && bitmap(logo)])
      .then(([bg, mark]) => {
        if (stop) return
        const c = ref.current,
          g = c.getContext('2d')
        c.width = 1080
        c.height = h
        g.fillStyle = '#274437'
        g.fillRect(0, 0, 1080, h)
        if (bg) cover(g, bg, 1080, h)
        let grad = g.createLinearGradient(0, 0, 0, h)
        for (let [t, k] of [
          [0, style === 1 ? 1 : 0.52],
          [0.38, style === 1 ? 0.7 : 0.05],
          [1, 1],
        ])
          grad.addColorStop(t, 'rgba(6,18,16,' + (k * shade) / 100 + ')')
        g.fillStyle = grad
        g.fillRect(0, 0, 1080, h)
        bounds.current = []
        items.forEach(({ x, y, font, size, color, bold }, j) => {
          let left = x * 10.8,
            top = (y * h) / 100
          if (j === 3) {
            if (!mark) return
            const width = Math.min(size, 1080 - left, ((h - top) * mark.width) / mark.height),
              height = (width * mark.height) / mark.width
            g.drawImage(mark, left, top, width, height)
            bounds.current.push({ j, left, top, width, height })
            return
          }
          g.fillStyle = color
          g.font = (bold ? '700 ' : '400 ') + size + 'px ' + font
          g.textBaseline = 'top'
          let text = [v.title, v.text, v.brand][j]
          if (!text) return
          const lines = []
          for (const par of text.split('\n')) {
            let line = ''
            for (const word of par.split(/\s+/)) {
              let next = line ? line + ' ' + word : word
              if (line && g.measureText(next).width > 950) {
                lines.push(line)
                line = word
              } else line = next
            }
            lines.push(line)
          }
          const height = lines.length * size * 1.14,
            width = Math.min(950, Math.max(...lines.map((l) => g.measureText(l).width)))
          top = Math.max(0, Math.min(top, h - height))
          left = Math.min(left, 1070 - width)
          lines.forEach((l, k) => g.fillText(l, left, top + size * 1.14 * k, 950))
          bounds.current.push({ j, left, top, width, height })
        })
        E(bounds.current.some((b) => b.height > h) ? 'Reduza a fonte ou o texto para caber na arte.' : '')
        R(true)
      })
      .catch(() => E('Não foi possível carregar a foto.'))
    return () => {
      stop = true
    }
  }, [items, v, style, pics, logo, h, shade])
  function point(e) {
    const b = ref.current.getBoundingClientRect()
    return [((e.clientX - b.left) * 1080) / b.width, ((e.clientY - b.top) * h) / b.height]
  }
  function down(e) {
    const [x, y] = point(e),
      b = bounds.current
        .slice()
        .reverse()
        .find(
          (b) =>
            x >= b.left - 10 && x <= b.left + b.width + 10 && y >= b.top - 10 && y <= b.top + b.height + 10,
        )
    if (b) {
      I(b.j)
      drag.current = { b, dx: x - b.left, dy: y - b.top }
      ref.current.setPointerCapture(e.pointerId)
    }
  }
  function move(e) {
    if (!drag.current) return
    const [x, y] = point(e),
      { b, dx, dy } = drag.current
    change(
      {
        x: Math.max(0, Math.min(x - dx, 1080 - b.width)) / 10.8,
        y: (Math.max(0, Math.min(y - dy, h - b.height)) * 100) / h,
      },
      b.j,
    )
  }
  return (
    <>
      <ToolMenu
        items={themes.map((x) => x[0])}
        value={style}
        set={(m) => {
          M(m)
          A(preset(m))
        }}
      />
      <div className="labGrid">
        <div className="labStage">
          {!pics.length && !showEmpty && (
            <PhotoStart
              title={landing ? 'Comece pela capa' : 'Comece com uma foto'}
              many={landing}
              onFiles={(a) => P(landing ? a : [a])}
            />
          )}
          <div className="designPreview" hidden={!pics.length && !showEmpty}>
            {landing ? (
              <>
                <div className="row">
                  <Btn icon={mobile ? Monitor : Smartphone} onClick={() => D(!mobile)}>
                    {mobile ? 'Computador' : 'Celular'}
                  </Btn>
                </div>
                <iframe
                  title="Página ao vivo"
                  style={{ maxWidth: mobile ? 390 : '100%' }}
                  sandbox=""
                  srcDoc={page}
                />
              </>
            ) : (
              <>
                <canvas
                  className="postCanvas"
                  ref={ref}
                  onPointerDown={down}
                  onPointerMove={move}
                  onPointerUp={() => (drag.current = null)}
                  onPointerCancel={() => (drag.current = null)}
                />
                <small>
                  <Move size={14} /> Arraste o texto e o logo na arte para posicionar.
                </small>
              </>
            )}
          </div>
          {!pics.length && (
            <button className="text emptyDesign" onClick={() => ShowEmpty(!showEmpty)}>
              {showEmpty ? 'Ocultar prévia' : 'Criar sem foto'}
            </button>
          )}
        </div>
        <Card title={landing ? 'Página do imóvel' : 'Editar arte'}>
          <div className="labControls">
            <Pick many={landing} onFiles={(a) => P(landing ? a : [a])}>
              {landing ? 'Capa e galeria · até 10 fotos' : 'Escolher foto'}
            </Pick>
            {landing && (
              <>
                <small>A primeira foto vira capa. Toque em outra para destacá-la.</small>
                <Strip
                  pics={pics}
                  index={0}
                  set={(k) => P([pics[k], ...pics.filter((_, j) => j !== k)])}
                  remove={(k) => P(pics.filter((_, j) => j !== k))}
                />
              </>
            )}
            <div className="row wrap">
              <Pick
                onFiles={(l) => {
                  L(l)
                  I(3)
                }}
              >
                Anexar logo
              </Pick>
              {logo && (
                <Btn icon={null} onClick={() => L('')}>
                  Remover logo
                </Btn>
              )}
            </div>
            {landing ? (
              <>
                {field('brand', 'Marca')}
                {field('title', 'Nome do projeto')}
                {field('place', 'Localização')}
                {field('sub', 'Chamada')}
                {field('section', 'Título da seção')}
                {field('text', 'Descrição', 'textarea')}
                {field('features', 'Diferenciais separados por |')}
                {field('cta', 'Texto do botão')}
                {field('url', 'Link ou WhatsApp com DDI e DDD')}
                {v.url && !page.includes('<a href=') && (
                  <small className="error">Use https:// ou um telefone com DDI.</small>
                )}
                <Btn
                  icon={Download}
                  kind="primary"
                  disabled={
                    exporting || (!pics.length && !showEmpty) || (!!v.url && !page.includes('<a href='))
                  }
                  onClick={exportSite}
                >
                  {exporting ? 'Preparando site…' : 'Baixar site em HTML'}
                </Btn>
                {err && (
                  <small role="alert" className="error">
                    {err}
                  </small>
                )}
                <small>As fotos ficam incorporadas. A publicação em um domínio é separada.</small>
              </>
            ) : (
              <>
                <Choices items={['Feed 4:5', 'Story 9:16', 'Quadrado']} value={fmt} set={F} />
                <Field label="Escurecer fundo" type="range" value={shade} onChange={S} />
                <Choices items={labels} value={i} set={I} />
                {i < 3 ? (
                  <>
                    {field(['title', 'text', 'brand'][i], labels[i], i === 1 ? 'textarea' : 'text')}
                    <div className="labPair">
                      <Field
                        label="Fonte"
                        value={a.font}
                        options={['Georgia', 'Arial', 'Verdana', 'Courier New', 'Trebuchet MS', 'Impact']}
                        onChange={(font) => change({ font })}
                      />
                      <Field
                        label="Cor"
                        type="color"
                        value={a.color}
                        onChange={(color) => change({ color })}
                      />
                    </div>
                    <Choices
                      items={['Normal', 'Negrito']}
                      value={+a.bold}
                      set={(j) => change({ bold: !!j })}
                    />
                  </>
                ) : (
                  !logo && <small>Anexe sua marca acima.</small>
                )}
                <Field
                  type="range"
                  label={'Tamanho · ' + a.size + ' px'}
                  min={14}
                  max={i === 3 ? 800 : 175}
                  value={a.size}
                  onChange={(size) => change({ size: +size })}
                />
                <div className="labPair">
                  {['x', 'y'].map((key, j) => (
                    <Field
                      key={key}
                      type="range"
                      label={j ? 'Vertical' : 'Horizontal'}
                      max={95}
                      value={a[key]}
                      onChange={(v) => change({ [key]: +v })}
                    />
                  ))}
                </div>
                {err && <small className="error">{err}</small>}
                <Btn
                  kind="primary"
                  icon={Download}
                  disabled={(!pics.length && !showEmpty) || !ready || !!err}
                  onClick={async () => download(await blob(ref.current), 'Spatial-Instagram.png')}
                >
                  Baixar arte · 1080 × {h}
                </Btn>
              </>
            )}
          </div>
        </Card>
      </div>
    </>
  )
}
