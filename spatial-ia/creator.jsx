import { useEffect, useState, useRef } from 'react'
import { Download, Image, Film, Globe, Save, FileUp } from 'lucide-react'
import { Card, Btn, Field, download, upload, Tabs } from './common'
const esc = (s) =>
  String(s || '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  )
const pageHtml = (v, data) =>
  `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(v.name)}</title><style>*{box-sizing:border-box}body{margin:0;background:#173c33;color:white;font:18px Arial,sans-serif}main{min-height:100svh;padding:7vw;display:flex;flex-direction:column;justify-content:space-between;position:relative;isolation:isolate;gap:3em}img,main:after{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}main:after{content:"";background:linear-gradient(70deg,#081915d6,transparent),linear-gradient(#091f193d,transparent);z-index:-1}h1{font:normal clamp(42px,7vw,115px)/1 Georgia,serif;letter-spacing:-.04em;max-width:14em;margin:0}p{max-width:40em;line-height:1.5;white-space:pre-wrap}a{display:inline-block;padding:1em 1.5em;background:#fff;color:#173c33;border-radius:40px;text-decoration:none;margin-top:1em}b{letter-spacing:.15em;text-transform:uppercase;font-size:14px}body{overflow-wrap:anywhere}</style><main><img alt="" src="${data}"><b>${esc(v.brand)}</b><section><h1>${esc(v.name)}</h1><p>${esc(v.copy)}</p>${/^https?:\/\//i.test(v.url) ? '<a rel="noreferrer" href="' + esc(v.url) + '">' + esc(v.action) + ' ↗</a>' : ''}</section></main></html>`
export function Creator({ mode, images = [], project = {}, archive, charge }) {
  const landing = mode === 'Landing page'
  const [v, V] = useState({
    name: project.name || 'Vista para o mar',
    copy: project.location || '',
    brand: project.client || 'EME Spatial',
    url: project.site || '',
    action: 'Conhecer projeto',
    src: project.cover || images[0]?.src || '/visitar/residencial-atlantico/galeria/sala-mar.webp',
    format: mode === 'Vídeo vertical' ? 'Vídeo 9:16' : 'Feed 4:5',
    shade: 60,
  })
  const [busy, B] = useState(false),
    [msg, M] = useState(''),
    [ready, R] = useState(false)
  const ref = useRef(),
    source = useRef(),
    local = useRef(''),
    video = v.format.startsWith('Vídeo')
  const set = (k, x) => V((prev) => ({ ...prev, [k]: x }))
  const field = (k, label, type, props) => (
    <Field label={label} value={v[k]} onChange={(x) => set(k, x)} type={type} {...props} />
  )
  useEffect(
    () => () => {
      if (local.current) URL.revokeObjectURL(local.current)
    },
    [],
  )
  function paint(im, progress = 1) {
    const c = ref.current
    if (!c) return
    const w = (c.width = landing ? 1440 : 1080),
      h = (c.height = landing ? 900 : v.format === 'Feed 4:5' ? 1350 : v.format === 'Quadrado' ? 1080 : 1920)
    const ctx = c.getContext('2d'),
      ratio = Math.max(w / im.width, h / im.height)
    ctx.drawImage(
      im,
      (w - im.width * ratio) / 2,
      (h - im.height * ratio) / 2,
      im.width * ratio,
      im.height * ratio,
    )
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#081f1b77')
    g.addColorStop(0.32, '#081f1b03')
    g.addColorStop(1, 'rgba(5,21,17,' + v.shade / 100 + ')')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'white'
    ctx.font = '500 29px Geist, Arial'
    ctx.fillText(v.brand.toUpperCase(), 75, 98, w - 150)
    ctx.globalAlpha = Math.min(1, progress * 3)
    function lines(str, fs) {
      ctx.font = fs
      const list = []
      let s = ''
      for (const word of str.split(/\s+/)) {
        const next = s ? s + ' ' + word : word
        if (ctx.measureText(next).width > w - 152 && s) {
          list.push(s)
          s = word
        } else s = next
      }
      if (s) list.push(s)
      return list
    }
    const caption = lines(v.copy, '34px Geist, Arial'),
      title = lines(v.name, '88px Georgia')
    let y =
      h -
      80 -
      (landing && v.url ? 95 : 0) -
      caption.length * 47 -
      (title.length - 1) * 96 +
      (1 - ctx.globalAlpha) * 55
    for (const l of title) {
      ctx.fillText(l, 75, y, w - 150)
      y += 96
    }
    y -= 40
    ctx.font = '34px Geist,Arial'
    for (const l of caption) {
      ctx.fillText(l, 75, y, w - 150)
      y += 47
    }
    if (landing && v.url) {
      ctx.font = '30px Geist,Arial'
      ctx.fillText(v.action + ' ↗', 75, h - 60, w - 150)
    }
    if (video) {
      ctx.globalAlpha = 1
      ctx.fillRect(75, h - 37, (w - 150) * progress, 4)
    }
  }
  useEffect(() => {
    let live = true
    const im = new window.Image()
    R(false)
    im.onload = async () => {
      await document.fonts.ready
      if (live) {
        source.current = im
        paint(im)
        R(true)
      }
    }
    im.onerror = () => live && M('Não foi possível ler a imagem.')
    im.src = v.src
    return () => {
      live = false
    }
  }, [v])
  const produce = async (save) => {
    if (!ready || busy) return
    B(true)
    M('')
    try {
      if (!v.name.trim()) throw Error('Informe o título.')
      if (landing && v.url && !/^https?:\/\/[^\s]+$/i.test(v.url))
        throw Error('Use o endereço completo, começando por https://.')
      const c = ref.current
      let blob, ext
      if (landing) {
        const im = source.current,
          a = document.createElement('canvas'),
          scale = Math.min(1, 2400 / Math.max(im.width, im.height))
        a.width = im.width * scale
        a.height = im.height * scale
        a.getContext('2d').drawImage(im, 0, 0, a.width, a.height)
        blob = new Blob([pageHtml(v, a.toDataURL('image/jpeg', 0.94))], { type: 'text/html' })
        ext = 'html'
      } else if (video) {
        if (!window.MediaRecorder || !c.captureStream)
          throw Error('Gravação de vídeo indisponível neste navegador.')
        const mime = ['video/mp4;codecs=avc1.42E033', 'video/webm;codecs=vp9', 'video/webm'].find((t) =>
          MediaRecorder.isTypeSupported(t),
        )
        if (!mime) throw Error('Formato de vídeo indisponível.')
        const stream = c.captureStream(25),
          rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 }),
          chunks = []
        blob = await new Promise((resolve, reject) => {
          rec.ondataavailable = (e) => chunks.push(e.data)
          rec.onerror = reject
          rec.onstop = () => resolve(new Blob(chunks, { type: mime }))
          paint(source.current, 0)
          rec.start()
          const start = performance.now()
          const t = setInterval(() => {
            const f = (performance.now() - start) / 6000
            paint(source.current, Math.min(1, f))
            if (f >= 1) {
              clearInterval(t)
              rec.stop()
              stream.getTracks().forEach((t) => t.stop())
            }
          }, 40)
        })
        ext = mime.includes('mp4') ? 'mp4' : 'webm'
      } else {
        blob = await new Promise((r) => c.toBlob(r, 'image/png'))
        ext = 'png'
      }
      if (!blob?.size) throw Error('Falha ao criar arquivo.')
      const filename = 'Spatial-' + v.name.replace(/[^\p{Letter}\d_-]/gu, '-') + '.' + ext
      if (save) {
        const src = await upload(new File([blob], filename))
        await archive({ src, filename, name: v.name, area: video ? 'Vídeos' : 'Instagram', note: v.copy })
      } else {
        if (charge) charge()
        download(blob, filename)
      }
      M(save ? 'Salvo na biblioteca.' : 'Arquivo gerado.')
    } catch (e) {
      M(e.message)
    } finally {
      B(false)
    }
  }
  return (
    <div className="creator">
      <Card title={landing ? 'Conteúdo da página' : 'Composição'}>
        <fieldset disabled={busy}>
          {!landing && !charge && (
            <Tabs
              values={['Feed 4:5', 'Story 9:16', 'Quadrado', 'Vídeo 9:16']}
              value={v.format}
              onChange={(x) => set('format', x)}
            />
          )}
          <div className="fields">
            {images.length > 0 && (
              <Field
                wide
                label="Imagem do projeto"
                options={[
                  [v.src, 'Imagem atual'],
                  ...images.filter((x) => x.src !== v.src).map((x) => [x.src, x.name]),
                ]}
                value={v.src}
                onChange={(x) => set('src', x)}
              />
            )}
            <label className="wide">
              <span>Usar imagem do computador</span>
              <input
                type="file"
                accept="image/jpeg,image/webp,image/png"
                onChange={(e) => {
                  if (!e.target.files.length) return
                  if (local.current) URL.revokeObjectURL(local.current)
                  local.current = URL.createObjectURL(e.target.files[0])
                  set('src', local.current)
                }}
              />
            </label>
            {field('brand', 'Assinatura', 'text', { maxLength: 60 })}
            {field('name', 'Título', 'text', { maxLength: 64 })}
            {field('copy', 'Texto', 'textarea', { maxLength: landing ? 200 : 125 })}
            {landing ? (
              <>
                {field('action', 'Botão')}
                {field('url', 'Destino do botão', 'url', { placeholder: 'https://' })}
              </>
            ) : (
              field('shade', 'Contraste', 'range', { min: 15, max: 100, wide: true })
            )}
          </div>
        </fieldset>
        <div className="actions">
          {!landing && archive && (
            <Btn icon={Save} disabled={!ready || busy} onClick={() => produce(true)}>
              Salvar na biblioteca
            </Btn>
          )}
          <Btn icon={Download} kind="primary" disabled={!ready || busy} onClick={() => produce(false)}>
            {busy ? 'Gerando…' : landing ? 'Baixar site HTML' : video ? 'Gerar vídeo de 6 s' : 'Baixar PNG'}
          </Btn>
        </div>
        <p className="hint">
          {msg ||
            (landing
              ? 'A prévia é aproximada. O HTML é responsivo e inclui a foto.'
              : 'Confira o enquadramento antes de exportar.')}
        </p>
      </Card>
      <div className="canvaswrap">
        <canvas ref={ref} />
      </div>
    </div>
  )
}
