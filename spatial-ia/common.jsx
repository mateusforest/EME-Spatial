import { createContext, useContext, useState, useEffect, useRef } from 'react'
import {
  X,
  Plus,
  Download,
  ArrowUpRight,
  ChevronRight,
  Folder,
  Image,
  FileText,
  Check,
  Trash2,
} from 'lucide-react'
export const Ctx = createContext(null),
  useApp = () => useContext(Ctx)
export const money = (n, d = 0) =>
  Number(n || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })
export const num = (n) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const dt = (d) => (d ? d.split('T')[0].split('-').reverse().join('/') : 'Sem data')
export const time = (s) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
export const isImg = (s) => /\.(png|gif|webp|jpe?g|avif)$/i.test(s || '')
export const isVideo = (s) => /\.(mp4|webm|mov)$/i.test(s || '')
export const isAudio = (s) => /\.(mp3|m4a|ogg|wav)$/i.test(s || '')
export const link = (s) => (/^https?:\/\//i.test(s) ? s : null)
export function download(file, name, type = 'text/plain') {
  const a = document.createElement('a'),
    url = URL.createObjectURL(file instanceof Blob ? file : new Blob([file], { type }))
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export async function api(path, method = 'GET', payload) {
  const isFile = payload instanceof Blob
  if (!path.startsWith('/studio/')) throw Error('Disponível na Central local.')
  const r = await fetch('/api/spatial-ia?action=' + path.slice(8), {
    method,
    headers: { 'x-spatial': 'preview', ...(!isFile && payload ? { 'Content-Type': 'application/json' } : {}) },
    body: isFile ? payload : JSON.stringify(payload),
  })
  if (r.status === 204) return null
  const data = await r.json()
  if (!r.ok) throw Error(data.error || 'Erro ao salvar.')
  return data
}
export const upload = async (file) =>
  (await api('/api/file?ext=' + encodeURIComponent(file.name.split('.').pop()), 'POST', file)).src
export function Head({ title, desc, children }) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      <div className="row wrap">{children}</div>
    </div>
  )
}
export function Btn({ children, icon: Icon = Plus, onClick, kind = '', ...attr }) {
  return (
    <button type="button" className={'btn ' + kind} onClick={onClick} {...attr}>
      {Icon && <Icon size={16} />}
      {children}
    </button>
  )
}
export function IconBtn({ title, icon: Icon, onClick, ...props }) {
  return (
    <button type="button" className="ic" onClick={onClick} aria-label={title} title={title} {...props}>
      <Icon size={17} />
    </button>
  )
}
export function Ext({ url, children }) {
  return link(url) ? (
    <a className="btn" href={url} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={15} />
    </a>
  ) : null
}
export function Card({ title, action, children, cls = '' }) {
  return (
    <section className={'card ' + cls}>
      {(title || action) && (
        <div className="between sect">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function Stat({ name, value, hint }) {
  return (
    <div className="stat">
      <small>{name}</small>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  )
}
export function Badge({ children }) {
  return (
    <span
      className={
        'badge ' +
        (['Em produção', 'Aprovado', 'Entregue', 'Recebido', 'Concluído', 'Pago', 'Em uso', 'Fechado'].includes(
          children,
        )
          ? 'green'
          : ['Em revisão', 'Ajustes', 'Conferir', 'Em aberto', 'Proposta', 'Pendente'].includes(children)
            ? 'gold'
            : '')
      }
    >
      {children}
    </span>
  )
}
export function Empty({ children }) {
  return <div className="empty">{children}</div>
}
export function Meta({ title, sub }) {
  return (
    <div className="meta">
      <b>{title}</b>
      {sub && <small>{sub}</small>}
    </div>
  )
}
export function Line({ title, sub, icon: Icon, photo, onClick, children }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <div className="line">
      <Tag className="mainline" onClick={onClick}>
        {photo ? (
          <img className="thumb" src={photo} alt="" />
        ) : Icon ? (
          <span className="ico">
            <Icon size={18} />
          </span>
        ) : null}
        <Meta title={title} sub={sub} />
      </Tag>
      {children}
    </div>
  )
}
export function Tabs({ values, value, onChange }) {
  return (
    <div className="tabs">
      {values.map((x) => (
        <button key={x} className={x === value ? 'sel' : ''} onClick={() => onChange(x)}>
          {x}
        </button>
      ))}
    </div>
  )
}
export function Field({ label, value, onChange, type = 'text', options, wide = false, ...props }) {
  const attrs = {
    ...props,
    value: value ?? '',
    onChange: (e) =>
      onChange(type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value),
  }
  return (
    <label className={wide ? 'wide' : ''}>
      <span>{label}</span>
      {options ? (
        <select {...attrs}>
          {options.map((o) =>
            Array.isArray(o) ? (
              <option value={o[0]} key={o[0]}>
                {o[1]}
              </option>
            ) : (
              <option key={o}>{o}</option>
            ),
          )}
        </select>
      ) : type === 'textarea' ? (
        <textarea {...attrs} />
      ) : (
        <input {...(type === 'number' ? { min: 0, step: 'any' } : {})} type={type} {...attrs} />
      )}
    </label>
  )
}
export function Modal({ title, close, children, large = false }) {
  const ref = useRef()
  useEffect(() => {
    let el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={large ? 'large' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="between sect">
        <h2>{title}</h2>
        <IconBtn title="Fechar" icon={X} onClick={close} />
      </div>
      {children}
    </dialog>
  )
}
export function Form({ title, init, fields, submit, remove, children, saveText = 'Salvar', large }) {
  const { close } = useApp(),
    [v, set] = useState(init),
    [busy, b] = useState(false),
    [err, E] = useState('')
  const submitForm = async (e) => {
    e.preventDefault()
    if (busy) return
    b(true)
    E('')
    try {
      const r = { ...v }
      for (const [k, x] of Object.entries(r)) {
        if (x instanceof File) {
          r[k] = await upload(x)
          if (k === 'src') r.filename = x.name
        }
        if (typeof x === 'string') r[k] = x.trim()
      }
      if (fields.some(([k, , t, p]) => p?.required && !String(r[k] ?? '').trim()))
        throw Error('Preencha os campos obrigatórios.')
      await submit(r)
      close()
    } catch (e) {
      E(e.message)
    } finally {
      b(false)
    }
  }
  return (
    <Modal title={title} close={() => !busy && close()} large={large}>
      <form onSubmit={submitForm}>
        <div className="fields">
          {fields.map(([key, label, t = 'text', props = {}]) =>
            t === 'file' ? (
              <label key={key} className="wide">
                <span>
                  {label}
                  {typeof v[key] === 'string' && v[key] ? ' · anexado' : ''}
                </span>
                <input
                  type="file"
                  {...props}
                  onChange={(e) => {
                    const file = e.target.files[0]
                    set({
                      ...v,
                      [key]: file || init[key],
                      ...(key === 'src' && file && !v.name ? { name: file.name } : {}),
                    })
                  }}
                />
              </label>
            ) : (
              <Field
                key={key}
                label={label}
                value={v[key]}
                type={Array.isArray(t) ? 'select' : t}
                options={Array.isArray(t) ? t : undefined}
                wide={t === 'textarea'}
                onChange={(x) => set({ ...v, [key]: x })}
                {...props}
              />
            ),
          )}
        </div>
        {typeof children === 'function' ? children(v, set) : children}
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
        <div className="actions">
          {remove && (
            <Btn
              kind="danger"
              icon={Trash2}
              disabled={busy}
              onClick={async () => {
                if (confirm('Remover este registro da central?'))
                  try {
                    await remove()
                    close()
                  } catch (e) {
                    E(e.message)
                  }
              }}
            >
              Remover
            </Btn>
          )}
          <span className="grow" />
          <Btn icon={null} disabled={busy} onClick={close}>
            Cancelar
          </Btn>
          <Btn icon={Check} kind="primary" type="submit" disabled={busy}>
            {busy ? 'Salvando…' : saveText}
          </Btn>
        </div>
      </form>
    </Modal>
  )
}
export function FileLink({ src, name = 'arquivo' }) {
  return src ? (
    <a className="btn" href={src} download={name.includes('.') ? name : name + '.' + src.split('.').pop()}>
      <Download size={15} /> Baixar
    </a>
  ) : null
}
export function Preview({ src }) {
  return isImg(src) ? (
    <img className="preview" src={src} alt="" />
  ) : isVideo(src) ? (
    <video className="preview" src={src} controls />
  ) : isAudio(src) ? (
    <audio controls src={src} />
  ) : null
}
