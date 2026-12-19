import { put } from '@vercel/blob/client'
import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { supabase } from '../src/spatial-auth'
import { Card, Head, Badge, Line, Modal, Btn, download, Empty } from './common'
import { Download, RefreshCw, ArrowUpRight, ArrowRight } from 'lucide-react'
async function call(name, body) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw Error('Faça login no Portal da equipe e volte a esta página.')
  const response = await fetch('/api/spatial-ia?action=team-' + name, {
    method: body ? 'POST' : 'GET',
    headers: {
      'x-spatial': 'preview',
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + data.session.access_token,
    },
    body: JSON.stringify(body),
  })
  const obj = await response.json()
  if (!response.ok) throw Error(obj.error || 'Não foi possível abrir o pedido.')
  return obj
}
function Team() {
  const [rows, Rows] = useState([]),
    [error, E] = useState(''),
    [current, C] = useState(null),
    [busy, B] = useState(false),
    [file, F] = useState(null),
    [cursor, Next] = useState('')
  async function load(append = false) {
    B(true)
    E('')
    try {
      const v = await call('list' + (append ? '&cursor=' + encodeURIComponent(cursor) : ''))
      Rows((append ? [...rows, ...v.rows] : v.rows).sort((a, b) => b.at.localeCompare(a.at)))
      Next(v.cursor)
    } catch (e) {
      E(e.message)
    } finally {
      B(false)
    }
  }
  useEffect(() => {
    load()
  }, [])
  async function open(r) {
    B(true)
    E('')
    F(null)
    try {
      const data = await call('detail', { account: r.account, id: r.id })
      C({ ...data, account: r.account })
    } catch (e) {
      E(e.message)
    } finally {
      B(false)
    }
  }
  async function update(name) {
    B(true)
    E('')
    try {
      let delivery = {}
      if (name === 'deliver') {
        if (!file || file.size > 250 * 1024 ** 2) throw Error('Use um arquivo de até 250 MB.')
        const mime = /\.glb$/i.test(file.name) ? 'model/gltf-binary' : file.type
        const { pathname, token, key } = await call('upload', {
          account: current.account,
          id: current.id,
          mime,
        })
        await put(pathname, file, {
          token,
          access: 'private',
          contentType: mime,
          multipart: file.size > 5000000,
        })
        delivery = { key, mime }
      }
      await call(name, { account: current.account, id: current.id, ...delivery })
      C(null)
      await load()
    } catch (e) {
      E(e.message)
    } finally {
      B(false)
    }
  }
  return (
    <main style={{ maxWidth: 1024, margin: 'auto', padding: '44px 5vw' }}>
      <Head title="Pedidos Spatial IA" desc="Prévia do site · Área da equipe">
        <a href="/portal" className="btn">
          Portal
        </a>
        <a className="btn primary" href="/ia/">
          Abrir estúdio
        </a>
        <Btn disabled={busy} icon={RefreshCw} onClick={() => load()}>
          Atualizar
        </Btn>
      </Head>
      {error && !current && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <Card title="Pedidos do site">
        {rows.map((r) => (
          <Line
            key={r.id}
            title={r.name + ' · ' + r.title}
            sub={new Date(r.at).toLocaleString('pt-BR') + ' · ' + r.id.slice(0, 8)}
            onClick={() => open(r)}
          >
            <Badge>{r.status}</Badge>
          </Line>
        ))}
        {!error && !rows.length && <Empty>{busy ? 'Buscando…' : 'Nenhum pedido nesta página.'}</Empty>}
        {cursor && (
          <Btn onClick={() => load(true)} disabled={busy} icon={ArrowRight}>
            Mostrar mais
          </Btn>
        )}
      </Card>
      {current && (
        <Modal title={current.name + ' · ' + current.id.slice(0, 8)} close={() => !busy && C(null)}>
          <p style={{ whiteSpace: 'pre-wrap' }}>{current.brief}</p>
          {current.reference?.startsWith('data:image/') && (
            <img className="preview" src={current.reference} alt="Referência" />
          )}
          <div className="row wrap">
            <Btn
              icon={Download}
              onClick={() =>
                download(
                  JSON.stringify({
                    format: 'spatial-web-1',
                    id: current.id,
                    params: current.params,
                    brief: current.brief,
                    reference: current.reference,
                  }),
                  'Pedido-' + current.id.slice(0, 8) + '.json',
                  'application/json',
                )
              }
            >
              Exportar para a Central
            </Btn>
            {current.reference && (
              <a
                className="btn"
                download={
                  'Referencia.' +
                  (current.params.which === 5 ? 'glb' : current.reference.split(';')[0].split('/')[1])
                }
                href={current.reference}
              >
                Baixar referência
              </a>
            )}
          </div>
          <p>
            Na Central local, entre em Spatial IA e clique em Importar pedido. Confira a referência antes de
            produzir.
          </p>
          {current.status === 'Recebido' && (
            <>
              <label>
                <span>Entrega · até 250 MB</span>
                <input
                  type="file"
                  accept={
                    current.params.which < 2
                      ? '.png,.jpg,.jpeg,.webp'
                      : current.params.which === 5
                        ? '.glb'
                        : '.mp4,.webm'
                  }
                  onChange={(e) => F(e.target.files[0])}
                />
              </label>
              <Btn
                icon={ArrowUpRight}
                kind="primary"
                disabled={busy || !file}
                onClick={() => {
                  if (confirm('Disponibilizar a entrega ao solicitante?')) update('deliver')
                }}
              >
                Entregar arquivo
              </Btn>
              <div className="actions">
                <Btn
                  disabled={busy}
                  kind="danger"
                  icon={null}
                  onClick={() => {
                    if (confirm('Cancelar e devolver créditos de teste?')) update('return')
                  }}
                >
                  Cancelar pedido
                </Btn>
              </div>
            </>
          )}
          {error && <p className="error">{error}</p>}
        </Modal>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')).render(<Team />)
