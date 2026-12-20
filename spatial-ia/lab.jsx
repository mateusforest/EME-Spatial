import { useState, lazy, Suspense } from 'react'
import { Image as Photo, Layers3, Box, PenTool, ArrowDownToLine } from 'lucide-react'
import { Card, Btn, Field, download, api } from './common'
import { Choices, Pick, Strip, Save, bitmap, surface, notice, useDepth } from './media'
import { interpret } from './rates.mjs'
import './lab.css'
const Floor = lazy(() => import('./floor')),
  Creator = lazy(() => import('./creator')),
  Movie = lazy(() => import('./movie'))
export default function Lab({ which, draft, capture, cloud }) {
  const [mode, M] = useState(
      /lote|várias imagens/i.test(draft.text)
        ? 1
        : /planta|2d/i.test(draft.text)
          ? 2
          : /\bglb\b|3d/i.test(draft.text)
            ? 3
            : 0,
    ),
    [pics, P] = useState(draft.src ? [draft.src] : []),
    [index, I] = useState(0),
    [outputs, O] = useState([]),
    [status, S] = useState(''),
    [err, E] = useState(''),
    [compare, C] = useState(false)
  const [light, L] = useState(interpret(draft.text).light),
    [ia, A] = useState(0),
    [force, F] = useState(60),
    [tone, T] = useState(0)
  const [pass, Pass] = useState(''),
    [prompt, Prompt] = useState(draft.text)
  const depth = useDepth()
  function reset() {
    O([])
    E('')
    C(false)
  }
  function load(a) {
    P(a)
    I(0)
    reset()
  }
  async function run() {
    if (
      ia === 2 &&
      !confirm(
        'Enviar a imagem e o texto à OpenAI? Cada convite permite uma tentativa e gera custo na conta da Spatial.',
      )
    )
      return
    reset()
    const out = []
    try {
      for (let j = 0; j < pics.length; j++) {
        S(
          (ia === 2 ? 'Gerando com OpenAI' : ia ? 'Estimando profundidade' : 'Ajustando luz') +
            ' · ' +
            (j + 1) +
            ' de ' +
            pics.length,
        )
        const im = await bitmap(pics[j]),
          k = Math.min(1, (ia === 2 ? 1536 : 4096) / Math.max(im.width, im.height)),
          c = surface(Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k))),
          ctx = c.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        if (ia === 2) {
          ctx.drawImage(im, 0, 0, c.width, c.height)
          const res = await api('/studio/render', 'POST', {
            image: c.toDataURL('image/jpeg', 0.9),
            pass,
            which,
            prompt: prompt.slice(0, 2700) + ' · ' + light,
            confirm: true,
          })
          O([res.image])
          Pass('')
          return
        }
        const d = ia ? await depth(im) : null
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, c.width, c.height)
        ctx.drawImage(im, 0, 0, c.width, c.height)
        const pixels = ctx.getImageData(0, 0, c.width, c.height),
          p = pixels.data
        const warm = { 'Fim de tarde': 1, Amanhecer: 0.47, Noturna: -0.72 }[light] || 0,
          f = force / 100
        const shadows = d && new Float32Array(d.out.length)
        if (d)
          for (let b = 0; b < d.h; b++)
            for (let a = 0; a < d.w; a++) {
              const n = b * d.w + a
              const dx = d.out[n + (a < d.w - 1 ? 1 : 0)] - d.out[n - (a ? 1 : 0)],
                dy = d.out[n + (b < d.h - 1 ? d.w : 0)] - d.out[n - (b ? d.w : 0)]
              shadows[n] =
                0.31 * Math.tanh((dx * (warm > 0 ? -1 : 1) + dy * 0.6) / 17) + 0.12 * (d.out[n] / 255 - 0.5)
            }
        for (let y = 0, i = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++, i += 4) {
            let shade = 0
            if (d) {
              const u = (x * (d.w - 1)) / Math.max(c.width - 1, 1),
                v = (y * (d.h - 1)) / Math.max(c.height - 1, 1),
                a = Math.floor(u),
                b = Math.floor(v),
                n = b * d.w + a,
                right = n + (a < d.w - 1 ? 1 : 0),
                row = b < d.h - 1 ? d.w : 0,
                fx = u - a,
                fy = v - b
              shade =
                (1 - fy) * (shadows[n] * (1 - fx) + shadows[right] * fx) +
                fy * (shadows[n + row] * (1 - fx) + shadows[right + row] * fx)
            }
            const lum = p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114
            const gain =
              f *
              (shade +
                (light === 'Noturna' ? -0.48 : which === 1 ? 0.14 : 0.07) +
                warm * 0.14 * (0.5 - x / c.width))
            const sat = f * [0.08, -0.32, 0.37, -1][tone]
            for (let t = 0; t < 3; t++) {
              let v = p[i + t]
              p[i + t] =
                v +
                gain * v * (1 - v / 340) +
                (v - lum) * sat +
                f *
                  ((v - 115) * 0.105 +
                    warm * (t === 0 ? 26 : t === 1 ? 5 : -23) +
                    (which === 1 ? 15 : 7) * (1 - v / 255))
            }
          }
        ctx.putImageData(pixels, 0, 0)
        out.push(c.toDataURL('image/jpeg', 0.98))
        O([...out])
        I(j)
      }
    } catch (e) {
      E(e.message)
    } finally {
      S('')
    }
  }
  async function zip() {
    const { zipSync } = await import('fflate')
    download(
      new Blob(
        [
          zipSync(
            Object.fromEntries(
              outputs.map((u, i) => [
                'Spatial-' + (i + 1) + '.jpg',
                Uint8Array.from(atob(u.split(',')[1]), (x) => x.charCodeAt(0)),
              ]),
            ),
            { level: 0 },
          ),
        ],
        { type: 'application/zip' },
      ),
      'Spatial.zip',
    )
  }
  if (which >= 7) return <Creator landing={which === 8} draft={draft} />
  if (which >= 4) return <Floor which={which} draft={draft} onCapture={capture} />
  if (which >= 2) return <Movie presenter={which === 3} draft={draft} />
  return (
    <>
      <div className="labMenu">
        {['Imagem única', 'Lote de imagens', 'Planta baixa / 2D', 'Modelo 3D'].map((s, i) => {
          const Icon = [Photo, Layers3, PenTool, Box][i]
          return (
            <button
              key={i}
              disabled={!!status}
              aria-pressed={mode === i}
              onClick={() => {
                if (ia === 2) {
                  A(0)
                  reset()
                }
                M(i)
                if (i === 0 && pics.length > 1) load([pics[index]])
              }}
            >
              <Icon size={18} />
              {s}
            </button>
          )
        })}
      </div>
      {mode >= 2 ? (
        <Floor
          key={mode}
          which={mode === 2 ? 4 : 6}
          initialMode={mode === 3 ? 3 : undefined}
          draft={{ ...draft, src: pics[index] || draft.src }}
          onCapture={(src) => {
            load([src])
            M(0)
          }}
        />
      ) : (
        <div className="labGrid">
          <section className="labStage">
            {pics.length ? (
              <>
                <img
                  className="labMain"
                  alt="Vista do projeto"
                  src={compare ? pics[index] : outputs[index] || pics[index]}
                />
                <div className="row wrap">
                  <small>
                    {compare || !outputs[index] ? 'Original' : 'Resultado'} · {index + 1}/{pics.length}
                  </small>
                  {outputs[index] && (
                    <>
                      <Btn icon={null} onClick={() => C(!compare)}>
                        {compare ? 'Ver resultado' : 'Ver original'}
                      </Btn>
                      <Save href={outputs[index]} name={'Spatial-' + (index + 1) + '.jpg'}>
                        Baixar JPG
                      </Save>
                    </>
                  )}
                </div>
                <Strip
                  pics={pics}
                  index={index}
                  set={I}
                  remove={!status && ((i) => load(pics.filter((_, j) => i !== j)))}
                />
                {outputs.length > 1 && (
                  <Btn icon={ArrowDownToLine} onClick={zip}>
                    Baixar lote em ZIP
                  </Btn>
                )}
              </>
            ) : (
              <div className="labBlank">
                <Photo size={32} />
                <h2>{mode ? 'Escolha até 10 imagens' : 'Comece com uma imagem'}</h2>
                <p>Arraste para cá ou selecione no dispositivo.</p>
                <Pick many={!!mode} onFiles={(a) => load(mode ? a : [a])}>
                  {mode ? 'Selecionar imagens' : 'Selecionar imagem'}
                </Pick>
                <small>JPG, PNG ou WebP · 12 MB por imagem</small>
              </div>
            )}
          </section>
          <Card title="Luz e acabamento">
            <fieldset className="labControls" disabled={!!status}>
              {pics.length > 0 && (
                <Pick
                  many={!!mode}
                  onFiles={(a) => {
                    if (mode && pics.length + a.length > 10) throw Error('Máximo de dez imagens.')
                    load(mode ? [...pics, ...a] : [a])
                  }}
                >
                  {mode ? 'Adicionar imagens' : 'Trocar imagem'}
                </Pick>
              )}
              <Choices
                items={cloud && !mode ? ['Rápido', 'IA local', 'OpenAI'] : ['Rápido', 'IA local']}
                value={ia}
                set={(v) => {
                  A(v)
                  reset()
                }}
              />
              {ia === 2 ? (
                <>
                  <Field
                    label="Descrição do render"
                    type="textarea"
                    maxLength={2700}
                    value={prompt}
                    onChange={Prompt}
                  />
                  <Field
                    label="Convite de uso único"
                    type="password"
                    autoComplete="off"
                    value={pass}
                    onChange={Pass}
                  />
                  <small>
                    Envio à OpenAI por convite. Baixe o resultado antes de sair. Os créditos de teste não
                    pagam a geração.
                  </small>
                </>
              ) : (
                <small>
                  {ia
                    ? 'A iluminação acompanha o relevo estimado.'
                    : 'Ajuste local de cor, contraste e luz. A geometria permanece intacta.'}{' '}
                  {!cloud && 'A geração de novos materiais e móveis em nuvem ainda não está ativa.'}
                </small>
              )}
              {ia === 1 && notice}
              <Field
                label="Iluminação"
                options={['Luz natural', 'Fim de tarde', 'Amanhecer', 'Noturna']}
                value={light}
                onChange={(v) => {
                  L(v)
                  reset()
                }}
              />
              {ia !== 2 && (
                <>
                  <Field
                    label="Estilo"
                    options={['Natural', 'Suave', 'Vibrante', 'Dessaturado'].map((x, i) => [i, x])}
                    value={tone}
                    onChange={(v) => {
                      T(+v)
                      reset()
                    }}
                  />
                  <Field
                    type="range"
                    label={'Intensidade · ' + force + '%'}
                    value={force}
                    onChange={(v) => {
                      F(+v)
                      reset()
                    }}
                  />
                </>
              )}
              {err && (
                <div role="alert" className="error">
                  {err}
                </div>
              )}
              <Btn kind="primary" icon={null} disabled={!pics.length || (ia === 2 && !pass)} onClick={run}>
                {status || (mode ? 'Processar lote' : 'Gerar imagem')}
              </Btn>
            </fieldset>
          </Card>
        </div>
      )}
    </>
  )
}
