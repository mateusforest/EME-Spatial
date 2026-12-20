import { useState, useRef, useEffect } from 'react'
import { ImagePlus, Download } from 'lucide-react'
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
  ctx.drawImage(img, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k)
}
export const blob = (c, m = 'image/png') =>
  new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(Error('Falha ao exportar.'))), m, 0.94))
export function Pick({ children, onFiles, many = false, accept = '.png,.jpg,.jpeg,.webp', raw = false }) {
  const [err, E] = useState(''),
    [busy, B] = useState(false)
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
          const im = await bitmap(u),
            k = Math.min(1, 2048 / Math.max(im.width, im.height)),
            c = surface(Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k)))
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height)
          a.push(c.toDataURL(f.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.95))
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
        className="labPick"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (!busy) read([...e.dataTransfer.files])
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
