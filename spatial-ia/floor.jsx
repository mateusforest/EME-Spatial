import { trace } from './trace.mjs'
import { useState, useRef, useEffect } from 'react'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import Viewer from './viewer'
import { Card, Btn, Field, download } from './common'
import { ToolMenu, Pick, Save, bitmap, notice, useDepth } from './media'
import { interpret } from './rates.mjs'
import { Box, Download, Trash2 } from 'lucide-react'
const clamp = (x, max = 50) => Math.max(1, Math.min(+x || 1, max))
const clean = (x) => Math.round(x * 10) / 10
const fills = ['#dfcaac', '#b5cdbe', '#c6ced8', '#efe4d4', '#beb39f']
async function model(rooms, height) {
  const scene = new T.Group()
  function block(x, y, w, h, z, t, color) {
    const m = new T.Mesh(new T.BoxGeometry(w, t, h), new T.MeshStandardMaterial({ color, roughness: 0.78 }))
    m.position.set(x + w / 2, z + t / 2, y + h / 2)
    scene.add(m)
  }
  for (const { x, y, w, h, color, door } of rooms) {
    block(x, y, w, h, -0.12, 0.12, color)
    const mat = '#f3eee6',
      opening = Math.min(0.9, w * 0.55)
    block(x, y, w, 0.07, 0, height, mat)
    block(x, y, 0.07, h, 0, height, mat)
    block(x + w - 0.07, y, 0.07, h, 0, height, mat)
    if (door) {
      const side = (w - opening) / 2
      for (let a of [0, w - side]) block(x + a, y + h - 0.07, side, 0.07, 0, height, mat)
      if (height > 2.1) block(x + side, y + h - 0.07, opening, 0.07, 2.1, height - 2.1, mat)
    } else block(x, y + h - 0.07, w, 0.07, 0, height, mat)
  }
  return exportModel(scene)
}
async function exportModel(obj) {
  const data = await new GLTFExporter().parseAsync(obj, { binary: true, maxTextureSize: 2048 })
  obj.traverse((m) => {
    m.geometry?.dispose()
    m.material?.map?.dispose()
    m.material?.dispose()
  })
  return URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }))
}
async function relief(src, depth) {
  const im = await bitmap(src),
    { w, h, out } = await depth(im)
  const geo = new T.PlaneGeometry(10, (10 * im.height) / im.width, w - 1, h - 1)
  for (let i = 0; i < out.length; i++) geo.attributes.position.setZ(i, out[i] / 180)
  geo.computeVertexNormals()
  const map = new T.Texture(im)
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = true
  return exportModel(new T.Mesh(geo, new T.MeshBasicMaterial({ map, side: T.DoubleSide })))
}
export default function Floor({ which, draft, onCapture, initialMode }) {
  const dim = interpret(draft.text).dims || [10, 8]
  const [mode, M] = useState(initialMode ?? (which === 6 ? (draft.src ? 2 : 3) : draft.src ? 1 : 0)),
    [base, B] = useState(draft.src),
    [w, W] = useState(clamp(dim[0])),
    [h, H] = useState(clamp(dim[1])),
    [height, Z] = useState(2.8),
    [rooms, R] = useState([]),
    [i, I] = useState(0),
    [src, S] = useState(''),
    [err, E] = useState(''),
    [busy, U] = useState(false),
    [alpha, A] = useState(70)
  const svg = useRef(),
    drag = useRef(),
    r = rooms[i],
    depth = useDepth()
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src)
    },
    [src],
  )
  const edit = (o, id = i) => {
    S('')
    R((list) => list.map((room, j) => (j === id ? { ...room, ...o } : room)))
  }
  async function detect() {
    if (rooms.length && !confirm('Substituir os ambientes atuais pela leitura da planta?')) return
    E('')
    try {
      const im = await bitmap(base),
        c = document.createElement('canvas')
      c.width = 560
      c.height = Math.max(120, Math.round(Math.min(760, (560 * im.height) / im.width)))
      const g = c.getContext('2d')
      g.drawImage(im, 0, 0, c.width, c.height)
      const boxes = trace(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, w, h)
      if (!boxes.length)
        throw Error(
          'Não localizei contornos fechados. Use uma imagem com paredes escuras e fundo branco ou adicione os ambientes manualmente.',
        )
      R(
        boxes.map((o, j) => ({
          ...o,
          door: false,
          color: fills[j % fills.length],
          name: 'Ambiente ' + (j + 1),
        })),
      )
      I(0)
      S('')
    } catch (e) {
      E(e.message)
    }
  }
  function add() {
    const last = rooms.at(-1),
      size = rooms.length ? Math.min(3, w) : Math.max(1, clean(w / 2)),
      l = rooms.length ? Math.min(3, h) : Math.max(1, clean(h / 2))
    R([
      ...rooms,
      {
        x: last && last.x + last.w + size <= w ? clean(last.x + last.w) : 0,
        y: last && last.x + last.w + size > w && last.y + last.h + l <= h ? clean(last.y + last.h) : 0,
        w: size,
        h: l,
        name: 'Ambiente ' + (rooms.length + 1),
        color: fills[rooms.length % 5],
        door: true,
      },
    ])
    I(rooms.length)
    S('')
  }
  const overlaps = rooms.some((a, j) =>
    rooms
      .slice(j + 1)
      .some(
        (b) =>
          a.x < b.x + b.w - 0.01 &&
          a.x + a.w > b.x + 0.01 &&
          a.y < b.y + b.h - 0.01 &&
          a.y + a.h > b.y + 0.01,
      ),
  )
  function resize(a, b) {
    W(a)
    H(b)
    S('')
    R(
      rooms.map((v) => ({
        ...v,
        w: Math.min(v.w, a),
        h: Math.min(v.h, b),
        x: Math.min(v.x, Math.max(0, a - v.w)),
        y: Math.min(v.y, Math.max(0, b - v.h)),
      })),
    )
  }
  async function build() {
    U(true)
    E('')
    try {
      S(mode === 2 ? await relief(base, depth) : await model(rooms, height))
    } catch (e) {
      E(e.message)
    } finally {
      U(false)
    }
  }
  function point(e) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse())
  }
  function move(e) {
    if (!drag.current) return
    const { p, room, id } = drag.current,
      q = point(e)
    edit(
      {
        x: clean(Math.max(0, Math.min(w - room.w, room.x + q.x - p.x))),
        y: clean(Math.max(0, Math.min(h - room.h, room.y + q.y - p.y))),
      },
      id,
    )
  }
  function save() {
    const node = svg.current.cloneNode(true)
    node.removeAttribute('style')
    node.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    node.setAttribute('width', '1400')
    node.setAttribute('height', Math.round((1400 * h) / w))
    node.querySelectorAll('image,.guides').forEach((el) => el.remove())
    node.querySelectorAll('rect[data-room]').forEach((el) => el.setAttribute('stroke', '#253f35'))
    download(new XMLSerializer().serializeToString(node), 'Spatial-planta.svg', 'image/svg+xml')
  }
  const field = (name, n, set, min, max) => (
    <label>
      <span>
        {name} · {clean(n)} m
      </span>
      <input
        aria-label={name}
        type="range"
        min={min}
        max={max}
        step=".1"
        value={n}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  )
  const glbPicker = (
    <Pick
      raw
      accept=".glb"
      onFiles={async (f) => {
        if (f.size < 12 || new DataView(await f.slice(0, 4).arrayBuffer()).getUint32(0, true) !== 0x46546c67)
          throw Error('Escolha um GLB válido.')
        S(URL.createObjectURL(f))
      }}
    >
      Importar GLB
    </Pick>
  )
  return (
    <>
      <ToolMenu
        disabled={busy}
        items={['Do zero', 'Importar planta', 'Foto em 3D', 'Abrir GLB']}
        value={mode}
        set={(m) => {
          M(m)
          S('')
          E('')
        }}
      />
      <div className="labGrid">
        <div className="labStage">
          {src ? (
            <>
              <Viewer src={src} onCapture={onCapture} front={mode === 2} />
              <div className="row wrap">
                {mode < 2 && (
                  <Btn icon={null} onClick={() => S('')}>
                    Editar planta
                  </Btn>
                )}
                <Save href={src} name="Spatial.glb">
                  Baixar GLB
                </Save>
              </div>
            </>
          ) : mode < 2 ? (
            <>
              <svg
                ref={svg}
                style={{ width: '100%', maxHeight: '54vh', touchAction: 'none' }}
                viewBox={'0 0 ' + w + ' ' + h}
                onPointerMove={move}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              >
                <defs>
                  <pattern id="meter" width="1" height="1" patternUnits="userSpaceOnUse">
                    <path d="M0 1V0H1" fill="none" stroke="#9bb6ae" strokeWidth=".02" />
                  </pattern>
                </defs>
                <rect width={w} height={h} fill="#fff" />
                {mode === 1 && base && (
                  <image href={base} width={w} height={h} preserveAspectRatio="none" opacity={alpha / 100} />
                )}
                <rect className="guides" width={w} height={h} fill="url(#meter)" />
                {rooms.map((v, j) => (
                  <g
                    key={j}
                    transform={'translate(' + v.x + ' ' + v.y + ')'}
                    style={{ cursor: 'move' }}
                    onPointerDown={(e) => {
                      I(j)
                      svg.current.setPointerCapture(e.pointerId)
                      drag.current = { p: point(e), room: v, id: j }
                    }}
                  >
                    <rect
                      data-room=""
                      width={v.w}
                      height={v.h}
                      fill={v.color}
                      fillOpacity={mode === 1 ? 0.48 : 1}
                      stroke={i === j ? '#00885c' : '#273d36'}
                      strokeWidth=".083"
                    />
                    {v.door && (
                      <path
                        stroke="white"
                        strokeWidth=".1"
                        d={
                          'M' +
                          (v.w - Math.min(0.9, v.w * 0.55)) / 2 +
                          ' ' +
                          v.h +
                          'h' +
                          Math.min(0.9, v.w * 0.55)
                        }
                      />
                    )}
                    <text
                      textAnchor="middle"
                      fontSize={Math.min(0.38, v.w / (Math.max(4, v.name.length) * 0.65), v.h / 3)}
                      fill="#193f34"
                      x={v.w / 2}
                      y={v.h / 2}
                    >
                      {v.name}
                      <tspan x={v.w / 2} dy="1.25em">
                        {clean(v.w * v.h)} m²
                      </tspan>
                    </text>
                  </g>
                ))}
              </svg>
              <div className="row wrap">
                <b>
                  {w} × {h} m
                </b>
                <small>
                  {rooms.length
                    ? 'Arraste para posicionar · grade de 1 m'
                    : 'Tela vazia · adicione um ambiente'}
                </small>
                {!!rooms.length && (
                  <Btn icon={Download} onClick={save}>
                    Baixar SVG
                  </Btn>
                )}
              </div>
            </>
          ) : mode === 2 && base ? (
            <img className="labMain" src={base} alt="Sua foto" />
          ) : (
            <div className="labBlank">
              <Box size={32} />
              <h2>{mode === 2 ? 'Escolha uma foto' : 'Abra seu modelo GLB'}</h2>
              <p>Arraste para cá ou selecione no dispositivo.</p>
              {mode === 3 ? (
                glbPicker
              ) : (
                <Pick
                  onFiles={(a) => {
                    B(a)
                    S('')
                    E('')
                  }}
                >
                  Selecionar imagem
                </Pick>
              )}
              <small>
                {mode === 3 ? 'GLB com texturas incorporadas · até 150 MB' : 'JPG, PNG ou WebP · 12 MB'}
              </small>
            </div>
          )}
        </div>
        <Card title={['Medidas e ambientes', 'Planta e escala', 'Profundidade', 'Modelo 3D'][mode]}>
          <fieldset disabled={busy} className="labControls">
            {mode === 3 ? (
              <>
                {src && glbPicker}
                <small>
                  Use um modelo com texturas incorporadas. Gire, ajuste a luz e capture a vista para
                  renderizar.
                </small>
              </>
            ) : (
              <>
                {mode > 0 && (
                  <Pick
                    onFiles={(a) => {
                      B(a)
                      S('')
                      E('')
                    }}
                  >
                    {mode === 1 ? 'Abrir planta em JPG, PNG ou WebP' : 'Escolher foto'}
                  </Pick>
                )}
                {mode === 2 ? (
                  <>
                    <p>
                      Crie uma superfície em relevo da vista fotografada. A profundidade é aproximada e não
                      mostra o que está atrás dos objetos.
                    </p>
                    {notice}
                    <Btn icon={Box} kind="primary" disabled={!base} onClick={build}>
                      {busy ? 'Estimando profundidade…' : 'Gerar relevo 3D'}
                    </Btn>
                  </>
                ) : (
                  <>
                    {mode === 1 && (
                      <>
                        <small>
                          Use a planta como guia. Ajuste a escala e desenhe os ambientes por cima. A imagem de
                          fundo não sai na exportação.
                        </small>
                        {base && (
                          <>
                            <Btn icon={null} onClick={detect}>
                              Detectar ambientes
                            </Btn>
                            <small>
                              Leitura experimental de retângulos fechados em plantas de fundo branco. Confira
                              medidas e inclua as portas.
                            </small>
                          </>
                        )}
                        <Field type="range" label="Opacidade da referência" value={alpha} onChange={A} />
                      </>
                    )}
                    <div className="labPair">
                      {['Largura (m)', 'Fundo (m)'].map((label, k) => (
                        <input
                          key={k + '-' + mode}
                          type="number"
                          aria-label={label}
                          title={label}
                          min={1}
                          max={50}
                          step=".1"
                          value={k ? h : w}
                          onChange={(e) => {
                            const n = clean(clamp(e.target.value))
                            resize(k ? w : n, k ? n : h)
                          }}
                        />
                      ))}
                    </div>
                    <small>Largura × fundo em metros · até 50 m</small>
                    <Btn disabled={rooms.length >= 45} onClick={add}>
                      Adicionar ambiente
                    </Btn>
                    {r && (
                      <>
                        <Field
                          label="Ambiente selecionado"
                          value={i}
                          onChange={(j) => I(+j)}
                          options={rooms.map((a, j) => [j, j + 1 + ' · ' + a.name])}
                        />
                        <div className="labPair">
                          <Field
                            label="Nome"
                            maxLength={28}
                            value={r.name}
                            onChange={(name) => edit({ name })}
                          />
                          <Field
                            label="Piso"
                            type="color"
                            value={r.color}
                            onChange={(color) => edit({ color })}
                          />
                        </div>
                        <div className="labPair">
                          {field('Largura', r.w, (v) => edit({ w: v, x: Math.min(r.x, w - v) }), 1, w)}
                          {field('Comprimento', r.h, (v) => edit({ h: v, y: Math.min(r.y, h - v) }), 1, h)}
                        </div>
                        {field(
                          'Pé-direito',
                          height,
                          (v) => {
                            Z(v)
                            S('')
                          },
                          2,
                          5,
                        )}
                        <div className="between">
                          <label className="row">
                            <input
                              style={{ width: 16 }}
                              type="checkbox"
                              checked={r.door}
                              onChange={(e) => edit({ door: e.target.checked })}
                            />
                            Abertura frontal
                          </label>
                          <Btn
                            icon={Trash2}
                            onClick={() => {
                              R(rooms.filter((_, j) => j !== i))
                              I(0)
                              S('')
                            }}
                          >
                            Excluir
                          </Btn>
                        </div>
                      </>
                    )}
                    {overlaps && (
                      <small className="error">
                        Ambientes sobrepostos. Redimensione ou arraste para separar.
                      </small>
                    )}
                    <Btn icon={Box} kind="primary" disabled={!rooms.length || overlaps} onClick={build}>
                      {busy ? 'Construindo…' : 'Gerar 3D'}
                    </Btn>
                    <small>Estudo de volumes. Revise medidas, paredes e acessos antes de projetar.</small>
                  </>
                )}
              </>
            )}
          </fieldset>
          {err && <p className="error">{err}</p>}
        </Card>
      </div>
    </>
  )
}
