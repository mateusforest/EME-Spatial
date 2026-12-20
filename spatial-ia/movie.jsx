import { useEffect, useRef, useState } from 'react'
import { ToolMenu, PhotoStart, Pick, Strip, Save, Choices, bitmap, cover } from './media'
import { Btn, Card, Field } from './common'
import { Play } from 'lucide-react'
export default function Movie({ draft, presenter }) {
  const [pics, P] = useState(draft.src ? [draft.src] : []),
    [index, I] = useState(0),
    [media, M] = useState(''),
    [name, N] = useState(''),
    [title, T] = useState(draft.text),
    [time, D] = useState(5),
    [fmt, F] = useState(/16:9|horizontal/.test(draft.text) ? 1 : 0),
    [pos, A] = useState(1),
    [scale, Z] = useState(31),
    [url, U] = useState(''),
    [err, E] = useState(''),
    [busy, B] = useState(false),
    [progress, G] = useState(0),
    [motion, K] = useState(0)
  const ref = useRef(),
    track = useRef(),
    cancel = useRef(),
    frames = useRef([])
  const w = fmt ? 1920 : 1080,
    h = fmt ? 1080 : 1920
  useEffect(
    () => () => {
      cancel.current?.()
    },
    [],
  )
  useEffect(
    () => () => {
      if (media) URL.revokeObjectURL(media)
    },
    [media],
  )
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  function draw(t = 0, preview = false, playing) {
    const g = ref.current.getContext('2d'),
      arr = frames.current,
      im = arr[preview ? index : Math.min(arr.length - 1, Math.floor(t * arr.length))],
      m = playing || track.current
    g.fillStyle = '#193b32'
    g.fillRect(0, 0, w, h)
    if (im) {
      let step = t === 1 ? 1 : (t * arr.length) % 1
      cover(g, im, w, h, 1 + (motion === 0 ? step : motion === 1 ? 1 - step : 0) * 0.12)
    }
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, '#0009')
    grad.addColorStop(0.4, '#0000')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    if (presenter && m?.readyState >= 2) {
      const d = (1080 * scale) / 100,
        x = pos === 0 ? 40 : w - d - 40,
        y = h - d - 44
      g.save()
      g.beginPath()
      g.arc(x + d / 2, y + d / 2, d / 2, 0, 2 * Math.PI)
      g.strokeStyle = '#ffffffcc'
      g.lineWidth = 6
      g.stroke()
      g.clip()
      g.translate(x, y)
      cover(g, m, d, d)
      g.restore()
    }
    g.fillStyle = '#fff'
    g.font = '500 64px Georgia'
    g.fillText(title || (!im ? 'Adicione suas fotos' : ''), 60, 122, w - 120)
  }
  useEffect(() => {
    let live = true
    U('')
    E('')
    Promise.all(pics.map(bitmap))
      .then((a) => {
        if (live) {
          frames.current = a
          draw(0, true)
        }
      })
      .catch((e) => E(e.message))
    return () => {
      live = false
    }
  }, [pics, title, scale, fmt, pos, index, time, motion, media])
  async function record() {
    B(true)
    G(0)
    E('')
    U('')
    let stream,
      recorder,
      ac,
      raf,
      m,
      stop = false
    const clean = () => {
      stop = true
      cancelAnimationFrame(raf)
      if (recorder?.state === 'recording') recorder.stop()
      m?.pause()
      stream?.getTracks().forEach((t) => t.stop())
      ac?.close()
      cancel.current = null
    }
    cancel.current = () => {
      clean()
      B(false)
    }
    try {
      if (!window.MediaRecorder || !ref.current.captureStream)
        throw Error('Use um navegador com gravação de vídeo, como Chrome ou Edge.')
      frames.current = await Promise.all(pics.map(bitmap))
      if (stop) return
      draw(0, true)
      stream = ref.current.captureStream(30)
      if (media) {
        m = document.createElement(presenter ? 'video' : 'audio')
        m.playsInline = true
        ac = new AudioContext()
        await ac.resume()
        const dest = ac.createMediaStreamDestination()
        ac.createMediaElementSource(m).connect(dest)
        stream.addTrack(dest.stream.getAudioTracks()[0])
        m.src = media
        await m.play()
      }
      if (stop) {
        clean()
        return
      }
      const duration = presenter ? Math.min(m.duration, 120) : time * pics.length
      if (!isFinite(duration) || duration <= 0) throw Error('Confira a duração da mídia.')
      let parts = []
      recorder = new MediaRecorder(stream, {
        mimeType:
          [
            media ? 'video/mp4;codecs=avc1.420028,mp4a.40.2' : 'video/mp4;codecs=avc1.420028',
            'video/mp4',
            'video/webm',
          ].find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm',
        videoBitsPerSecond: 12000000,
      })
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      recorder.onstop = () => {
        if (stop) return
        clean()
        B(false)
        if (parts.length) U(URL.createObjectURL(new Blob(parts, { type: recorder.mimeType })))
        else E('Falha ao gravar o vídeo.')
      }
      recorder.onerror = () => {
        E('Falha do gravador local.')
        clean()
        B(false)
      }
      recorder.start()
      const start = performance.now()
      function tick() {
        if (stop) return
        const t = Math.min(1, (performance.now() - start) / (duration * 1000))
        draw(t, false, m)
        G(Math.round(t * 100))
        if (t >= 1) recorder.stop()
        else raf = requestAnimationFrame(tick)
      }
      tick()
    } catch (e) {
      clean()
      E(e.message)
      B(false)
    }
  }
  return (
    <>
      <ToolMenu items={['Vertical', 'Horizontal']} value={fmt} set={F} disabled={busy} />
      <div className="labGrid">
        <div className="labStage">
          {!pics.length && (
            <PhotoStart
              title="Comece pelas fotos"
              many
              onFiles={(a) => {
                P(a)
                I(0)
              }}
            />
          )}
          <canvas ref={ref} width={w} height={h} hidden={!!url || !pics.length} />
          {url && (
            <>
              <video src={url} controls playsInline />
              <div className="row wrap">
                <Btn
                  icon={null}
                  onClick={() => {
                    U('')
                    draw(0, true)
                  }}
                >
                  Editar
                </Btn>
                <Save
                  href={url}
                  name={'Spatial.' + (MediaRecorder.isTypeSupported('video/mp4') ? 'mp4' : 'webm')}
                >
                  Baixar vídeo
                </Save>
              </div>
            </>
          )}
          {busy ? (
            <Btn icon={null} onClick={() => cancel.current?.()}>
              Cancelar · {progress}%
            </Btn>
          ) : (
            <Strip
              pics={pics}
              index={index}
              set={I}
              remove={(j) => {
                P(pics.filter((_, k) => k !== j))
                I(0)
              }}
            />
          )}
        </div>
        <Card title={presenter ? 'Apresentação em vídeo' : 'Filme de fotos'}>
          <fieldset className="labControls" disabled={busy}>
            <small>
              {presenter
                ? 'Use uma gravação sua falando. A cena mantém sua voz e mostra o apresentador sobre as fotos. Até 2 minutos.'
                : 'Movimento de câmera e áudio opcional no navegador, sem gastar créditos.'}
            </small>
            <Pick
              many
              onFiles={(a) => {
                P(a)
                I(0)
              }}
            >
              Escolher sequência de fotos
            </Pick>
            <Pick
              raw
              accept={presenter ? 'video/mp4,video/webm' : 'audio/*'}
              onFiles={(f) => {
                M(URL.createObjectURL(f))
                N(f.name)
              }}
            >
              {presenter ? 'Adicionar vídeo do apresentador' : 'Adicionar trilha ou narração'}
            </Pick>
            {media && (
              <>
                <small>{name}</small>
                {presenter ? (
                  <video
                    ref={track}
                    src={media}
                    muted
                    playsInline
                    controls
                    style={{ maxHeight: 145, width: '100%' }}
                    onLoadedData={() => draw(0, true)}
                    onSeeked={() => draw(0, true)}
                    onError={() => E('Vídeo incompatível. Use MP4 ou WebM.')}
                  />
                ) : (
                  <audio controls src={media} style={{ width: '100%' }} />
                )}
                <Btn icon={null} onClick={() => M('')}>
                  Remover arquivo
                </Btn>
              </>
            )}
            <Field label="Título na tela" maxLength={80} value={title} onChange={T} />

            <Field
              label="Movimento"
              options={['Aproximar', 'Afastar', 'Fixo'].map((s, i) => [i, s])}
              value={motion}
              onChange={(v) => K(+v)}
            />
            {presenter ? (
              <>
                <Choices items={['À esquerda', 'À direita']} value={pos} set={A} />
                <Field
                  label="Tamanho do apresentador"
                  type="range"
                  min={18}
                  max={70}
                  value={scale}
                  onChange={Z}
                />
              </>
            ) : (
              <Field
                label="Duração por foto"
                value={time}
                onChange={(v) => D(+v)}
                options={[2, 3, 5, 8].map((n) => [n, n + ' segundos'])}
              />
            )}
            <small>
              Deixe esta aba visível durante a gravação. A geração de avatares e cenas por IA na nuvem ainda
              não está ativa.
            </small>
            <Btn kind="primary" icon={Play} disabled={!pics.length || (presenter && !media)} onClick={record}>
              {busy ? 'Gravando…' : 'Gerar vídeo'}
            </Btn>
          </fieldset>
          {err && <p className="error">{err}</p>}
        </Card>
      </div>
    </>
  )
}
