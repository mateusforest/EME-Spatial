import { useEffect, useState, useRef } from 'react'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import Viewer from './viewer'
import { Card, Btn, Field, Tabs, download, api } from './common'
import { Download } from 'lucide-react'
function build(w, h, r) {
  const a = (w * r) / 100,
    b = h * 0.58,
    door = 0.85,
    mid = (a + w) / 2
  const rooms = [
    [a / 2, h / 2, 'Estar', a * h],
    [mid, b / 2, 'Quarto', (w - a) * b],
    [mid, (b + h) / 2, 'Banho', (w - a) * (h - b)],
  ]
  const walls = [
    [0, 0, w, 0.14],
    [0, h - 0.14, w, 0.14],
    [0, 0, 0.14, h],
    [w - 0.14, 0, 0.14, h],
    [a, 0, 0.12, b - door - 0.3],
    [a, b - 0.3, 0.12, 0.6],
    [a, b + 0.3 + door, 0.12, h - b - door - 0.3],
    [a, b, w - a, 0.12],
  ]
  walls[1] = [0, h - 0.14, a * 0.45, 0.14]
  walls.push([a * 0.45 + door, h - 0.14, w - a * 0.45 - door, 0.14])
  const rects = [
    [0, 0, a, h, '#bb956f'],
    [a, 0, w - a, b, '#c6a483'],
    [a, b, w - a, h - b, '#7a9f96'],
  ]
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ' +
    (w + 2) +
    ' ' +
    (h + 2) +
    '" width="1200" height="' +
    (1200 * (h + 2)) / (w + 2) +
    '"><rect x="-1" y="-1" width="100%" height="100%" fill="#faf9f5"/>' +
    [...rects, ...walls]
      .map(
        ([x, y, W, H, c]) =>
          '<rect x="' +
          x +
          '" y="' +
          y +
          '" width="' +
          W +
          '" height="' +
          H +
          '" fill="' +
          (c || '#273d36') +
          '"/>',
      )
      .join('') +
    '<g font-family="Arial" font-size=".26" text-anchor="middle" fill="#263c34">' +
    rooms
      .map(
        ([x, y, name, n]) =>
          '<text x="' +
          x +
          '" y="' +
          y +
          '">' +
          name +
          '<tspan x="' +
          x +
          '" dy=".38">' +
          n.toFixed(1).replace('.', ',') +
          ' m²</tspan></text>',
      )
      .join('') +
    '<text x="' +
    w / 2 +
    '" y="-.27">' +
    w +
    ' m</text><text transform="translate(-.29 ' +
    h / 2 +
    ') rotate(-90)">' +
    h +
    ' m</text></g></svg>'
  return { svg, walls, rects }
}
export default function Floor({ initial, draft = { text: '' }, onCapture }) {
  const dim = draft.text
    .match(/(\d{1,2}(?:[.,]\d+)?)\s*m?\s*(?:x|×|por)\s*(\d{1,2}(?:[.,]\d+)?)\s*m?\b/i)
    ?.slice(1)
    .map((v) => +v.replace(',', '.'))
  const fits = dim && dim[0] >= 6 && dim[0] <= 12 && dim[1] >= 5 && dim[1] <= 11
  const [sending, B] = useState(false),
    [sent, Done] = useState(false)
  const nonce = useRef(crypto.randomUUID())
  async function share() {
    B(true)
    E('')
    try {
      const buf = await (await fetch(src)).arrayBuffer()
      let bin = ''
      for (const b of new Uint8Array(buf)) bin += String.fromCharCode(b)
      await api('/studio/plan', 'POST', {
        glb: btoa(bin),
        nonce: nonce.current,
        note: w + ' × ' + h + ' m · estar ' + r + '% · ' + draft.text,
      })
      Done(true)
    } catch (e) {
      E(e.message)
    } finally {
      B(false)
    }
  }
  const [view, V] = useState(initial),
    [w, W] = useState(fits ? dim[0] : 8),
    [h, H] = useState(fits ? dim[1] : 7),
    [r, R] = useState(55),
    [src, S] = useState(''),
    [error, E] = useState('')
  const { svg, walls, rects } = build(w, h, r)
  useEffect(() => {
    nonce.current = crypto.randomUUID()
    Done(false)
    S('')
    E('')
    let active = true,
      url
    const timer = setTimeout(async () => {
      const scene = new T.Scene()
      function box([x, z, width, depth, color], height, y) {
        const mesh = new T.Mesh(
          new T.BoxGeometry(width, height, depth),
          new T.MeshStandardMaterial({ color: color || '#fff9eb' }),
        )
        mesh.position.set(x + width / 2, y + height / 2, z + depth / 2)
        scene.add(mesh)
      }
      rects.forEach((r) => box(r, 0.09, -0.09))
      walls.forEach((r) => box(r, 1.35, 0))
      // Volumes indicativos de mobiliário para dar escala aos ambientes.
      const a = (w * r) / 100,
        b = h * 0.58,
        m = (w + a) / 2
      box([0.27, 0.42, 0.88, 2.15, '#70887d'], 0.34, 0)
      box([0.27, 0.42, 0.21, 2.15, '#567064'], 0.41, 0.34)
      for (const z of [0.42, 2.4]) box([0.27, z, 0.88, 0.16, '#567064'], 0.2, 0.34)
      box([1.48, 0.95, 0.58, 1.08, '#7b5138'], 0.32, 0)
      box([m - 0.76, 0.22, 1.52, 2, '#816249'], 0.25, 0)
      box([m - 0.74, 0.23, 1.48, 1.97, '#f6f2eb'], 0.24, 0.25)
      box([m - 0.74, 0.98, 1.48, 1.19, '#82948c'], 0.06, 0.49)
      for (const x of [m - 0.67, m + 0.04]) box([x, 0.34, 0.62, 0.36, '#fffaf2'], 0.11, 0.49)
      box([w - 0.98, b + 0.14, 0.83, 0.9, '#bbc8c7'], 0.09, 0)
      box([w - 1.53, h - 0.64, 1.38, 0.5, '#e3e3d7'], 0.77, 0)
      try {
        const b = await new GLTFExporter().parseAsync(scene, { binary: true })
        if (active) {
          url = URL.createObjectURL(new Blob([b], { type: 'model/gltf-binary' }))
          S(url)
        }
      } catch (e) {
        E(e.message)
      } finally {
        scene.traverse((x) => {
          x.material?.dispose()
          x.geometry?.dispose()
        })
      }
    }, 180)
    return () => {
      clearTimeout(timer)
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [w, h, r])
  return (
    <div className="floor">
      <Card title="Dimensões">
        <p>
          Modelo de três ambientes. As áreas incluem as paredes.{' '}
          {fits
            ? 'Medidas lidas da descrição.'
            : dim
              ? 'Fora dos limites de 6–12 m por 5–11 m. Usamos 8 × 7 m para começar.'
              : ''}{' '}
          {draft.src ? 'A foto não determina as medidas.' : ''}
        </p>
        {[
          ['Largura', w, W, 6, 12, ' m'],
          ['Profundidade', h, H, 5, 11, ' m'],
          ['Fração do estar', r, R, 42, 62, '%'],
        ].map(([n, v, set, min, max, u]) => (
          <Field
            key={n}
            label={n + ' · ' + v + u}
            type="range"
            min={min}
            max={max}
            step={u === '%' ? 1 : 0.01}
            value={v}
            onChange={(x) => set(+x)}
          />
        ))}
        <h3>{(w * h).toLocaleString('pt-BR')} m²</h3>
        <p>Esboço conceitual para apresentação.</p>
        <div className="row wrap">
          <Btn icon={Download} onClick={() => download(svg, 'Planta.svg', 'image/svg+xml')}>
            SVG 2D
          </Btn>
          {src && (
            <a download="Planta.glb" className="btn primary" href={src}>
              <Download size={16} />
              GLB 3D
            </a>
          )}
        </div>
        <Btn kind="space" icon={null} disabled={sending || sent || !src} onClick={share}>
          {sent ? 'Enviado ao portal' : sending ? 'Enviando…' : 'Solicitar edição 3D'}
        </Btn>
        <small>
          {sent
            ? 'Acompanhe em Meus pedidos.'
            : 'Compartilha a descrição e o modelo com a equipe Spatial. Prévia sem cobrança.'}
        </small>
        {error && <p>{error}</p>}
      </Card>
      <Card>
        <Tabs values={['Planta 2D', 'Planta 3D']} value={view} onChange={V} />
        {view === 'Planta 2D' ? (
          <img
            alt="Planta parametrizada"
            className="planImg"
            src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}
          />
        ) : (
          src && <Viewer src={src} onCapture={onCapture} />
        )}
      </Card>
    </div>
  )
}
