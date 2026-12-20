import { useState, useRef, useEffect } from 'react'
import {
  ImagePlus,
  Download,
  Image as Photo,
  Layers,
  Box,
  PenTool,
  Monitor,
  Smartphone,
  Layout,
  Shapes,
  GalleryHorizontal,
  RectangleVertical,
} from 'lucide-react'
import { download, Btn } from './common'
export function bitmap(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(Error('Não foi possível abrir a imagem.'))
    img.src = src
  })
}
export function surface(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function cover(ctx, img, w, h, scale = 1) {
  const iw = img.videoWidth || img.width,
    ih = img.videoHeight || img.height
  const k = scale * Math.max(w / iw, h / ih)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k)
}
export const blob = (c, m = 'image/png') =>
  new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(Error('Falha ao exportar.'))), m, 0.94))
export function Pick({ children, onFiles, many = false, accept = '.png,.jpg,.jpeg,.webp', raw = false }) {
  const [err, E] = useState(''),
    [busy, B] = useState(false)
  const pick = useRef(null)
  useEffect(() => {
    const stage = pick.current?.closest('.labStage')
    if (!stage || !pick.current.closest('.labBlank')) return
    const over = (e) => e.preventDefault()
    const drop = (e) => {
      e.preventDefault()
      if (!busy) read([...e.dataTransfer.files])
    }
    stage.addEventListener('dragover', over)
    stage.addEventListener('drop', drop)
    return () => {
      stage.removeEventListener('dragover', over)
      stage.removeEventListener('drop', drop)
    }
  })
  async function read(list) {
    if (!list.length) return
    E('')
    B(true)
    try {
      if (list.length > (many ? 10 : 1)) throw Error('Selecione até ' + (many ? 10 : 1) + ' arquivo(s).')
      let a = []
      for (const f of list) {
        if (f.size > (raw ? 150 : 12) * 1024 ** 2)
          throw Error('Limite de ' + (raw ? 150 : 12) + ' MB por arquivo.')
        if (raw) {
          a.push(f)
          continue
        }
        if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw Error('Escolha JPG, PNG ou WebP.')
        let u = URL.createObjectURL(f)
        try {
          const im = await bitmap(u)
          if (im.naturalWidth * im.naturalHeight > 50000000)
            throw Error('Escolha uma imagem de até 50 megapixels.')
          a.push(
            await new Promise((resolve, reject) => {
              const reader = new FileReader()
              reader.onload = () => resolve(reader.result)
              reader.onerror = () => reject(Error('Falha ao ler o arquivo.'))
              reader.readAsDataURL(f)
            }),
          )
        } finally {
          URL.revokeObjectURL(u)
        }
      }
      await onFiles(many ? a : a[0])
    } catch (e) {
      E(e.message)
    } finally {
      B(false)
    }
  }
  return (
    <div>
      <label
        ref={pick}
        className="labPick"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (!pick.current.closest('.labBlank') && !busy) read([...e.dataTransfer.files])
        }}
      >
        <ImagePlus size={18} />
        {busy ? 'Abrindo…' : children}
        <input
          type="file"
          aria-label={String(children)}
          disabled={busy}
          accept={accept}
          multiple={many}
          onChange={(e) => {
            read([...e.target.files])
            e.target.value = ''
          }}
        />
      </label>
      {err && (
        <p role="alert" className="error">
          {err}
        </p>
      )}
    </div>
  )
}
export function useDepth() {
  const ref = useRef()
  useEffect(() => () => ref.current?.terminate(), [])
  return (im) =>
    new Promise((ok, fail) => {
      let worker = (ref.current ??= new Worker(new URL('./depth.js', import.meta.url), { type: 'module' }))
      const k = 350 / Math.max(im.width, im.height),
        size = (n) => Math.max(56, 14 * Math.round((n * k) / 14)),
        w = size(im.width),
        h = size(im.height)
      const c = surface(w, h),
        ctx = c.getContext('2d')
      ctx.drawImage(im, 0, 0, w, h)
      const reject = () => {
        clearTimeout(timer)
        worker.terminate()
        ref.current = null
        fail(Error('IA local indisponível. Verifique a conexão e a memória ou use o modo rápido.'))
      }
      const timer = setTimeout(reject, 150000)
      worker.onerror = reject
      worker.onmessage = ({ data }) => {
        clearTimeout(timer)
        if (data.error) reject()
        else ok(data)
      }
      worker.postMessage({ pixels: ctx.getImageData(0, 0, w, h).data, w, h })
    })
}
export const notice = (
  <small>
    A primeira execução baixa cerca de 42 MB. O modelo{' '}
    <a href="https://huggingface.co/onnx-community/depth-anything-v2-small" target="_blank" rel="noreferrer">
      Depth Anything V2 Small
    </a>{' '}
    estima a profundidade neste dispositivo. A foto fica aqui.
  </small>
)
export function ToolMenu({ items, value, set, disabled = false }) {
  const icons = {
    'Do zero': PenTool,
    'Importar planta': Layers,
    'Foto em 3D': Photo,
    'Abrir GLB': Box,
    Vertical: Smartphone,
    Horizontal: Monitor,
    Minimalista: Layout,
    Clean: GalleryHorizontal,
    Impactante: Shapes,
  }
  return (
    <div className="labMenu">
      {items.map((item, i) => {
        const Icon = icons[item] || RectangleVertical
        return (
          <button
            key={item}
            type="button"
            disabled={disabled}
            aria-pressed={i === value}
            onClick={() => set(i)}
          >
            <Icon size={17} />
            {item}
          </button>
        )
      })}
    </div>
  )
}
export function PhotoStart({ many = false, onFiles, title }) {
  return (
    <div className="labBlank">
      <Photo size={32} />
      <h2>{title}</h2>
      <p>Arraste para cá ou selecione no dispositivo.</p>
      <Pick many={many} onFiles={onFiles}>
        {many ? 'Selecionar fotos' : 'Selecionar imagem'}
      </Pick>
      <small>JPG, PNG ou WebP · 12 MB por imagem</small>
    </div>
  )
}
export function Choices({ items, value, set }) {
  return (
    <div className="labTabs">
      {items.map((v, i) => (
        <button type="button" key={v} aria-pressed={value === i} onClick={() => set(i)}>
          {v}
        </button>
      ))}
    </div>
  )
}
export function Save({ href, name, children }) {
  return (
    <a className="btn primary" href={href} download={name}>
      <Download size={16} />
      {children}
    </a>
  )
}
export function Strip({ pics, index, set, remove }) {
  return (
    <div className="labStrip">
      {pics.map((p, i) => (
        <div key={i}>
          <button aria-label={'Imagem ' + (i + 1)} aria-pressed={i === index} onClick={() => set(i)}>
            <img src={p} alt="" />
          </button>
          {remove && (
            <button aria-label="Remover imagem" onClick={() => remove(i)}>
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
