import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client'
import { get, put, list, head, issueSignedToken, presignUrl, BlobPreconditionFailedError } from '@vercel/blob'
import { randomUUID, randomBytes, createHash } from 'node:crypto'
import { quote, names, people, packs, plans } from '../spatial-ia/rates.mjs'
const prefix = 'spatial-ia/preview-v1/'
const code = (x) => typeof x === 'string' && /^[a-f0-9-]{36}$/.test(x)
const accountId = (x) => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x)
const now = () => new Date().toISOString()
const hits = new Map()
// The public test balance must never grant access to a paid generation.
// Each server-issued preview pass is a single use capability, independent of simulated checkout.
const passes = () =>
  (process.env.SPATIAL_IA_RENDER_PASSES || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 24)
const cloud = () => Boolean(process.env.OPENAI_API_KEY && passes().length)
const blank = () => ({
  cloud: cloud(),
  balance: 60,
  history: [{ amount: 60, label: 'Boas-vindas · teste', at: now() }],
  orders: [],
})
const fileOpts = { access: 'private', contentType: 'application/json', addRandomSuffix: false }
const pathFor = (a) => prefix + 'accounts/' + a + '.json'
async function load(path) {
  const f = await get(path, { access: 'private', useCache: false })
  if (!f) return null
  if (f.statusCode !== 200) throw Error()
  return { data: await new Response(f.stream).json(), etag: f.blob.etag }
}
function preview(db) {
  return {
    balance: db.balance,
    cloud: cloud(),
    history: db.history.slice(0, 30),
    orders: db.orders.map(({ id, at, name, title, credits, status, brief, result }) => ({
      id,
      at,
      name,
      title,
      credits,
      status,
      brief,
      result: result ? '/api/spatial-ia?action=file&id=' + id : null,
    })),
  }
}
async function member(authorization) {
  const endpoint = process.env.VITE_SPATIAL_SUPABASE_URL,
    apikey = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY
  if (!endpoint || !apikey || !authorization?.startsWith('Bearer ')) return false
  const headers = { authorization, apikey }
  const auth = await fetch(endpoint + '/auth/v1/user', { headers, signal: AbortSignal.timeout(6000) })
  if (!auth.ok) return false
  const user = await auth.json()
  if (!user.email || !user.email_confirmed_at) return false
  const row = await fetch(
    endpoint +
      '/rest/v1/spatial_portal_members?select=enabled,email&enabled=eq.true&email=ilike.' +
      encodeURIComponent(user.email) +
      '&limit=1',
    { headers, signal: AbortSignal.timeout(7000) },
  )
  if (!row.ok) return false
  const members = await row.json()
  return members[0]?.enabled === true && members[0]?.email?.toLowerCase() === user.email.toLowerCase()
}
function validImage(data) {
  const match =
    typeof data === 'string' && data.match(/^data:image\/(jpeg|webp|png);base64,([a-zA-Z0-9+/]+=*)$/)
  if (!match || data.length > 3600000) return false
  const b = Buffer.from(match[2], 'base64')
  return (
    b.length > 20 &&
    (match[1] === 'webp'
      ? b.toString('ascii', 8, 12) === 'WEBP'
      : match[1] === 'jpeg'
        ? b.readUInt16BE(0) === 0xffd8
        : b.readUInt32BE(0) === 0x89504e47)
  )
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  const send = (status, obj) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(obj))
  }
  const fail = (msg = 'Confira os dados do pedido.', code = 400) => send(code, { error: msg })
  const u = new URL(req.url, 'https://www.emespatial.com'),
    action = u.searchParams.get('action')
  const input = req.body || {},
    post = req.method === 'POST',
    admin = action?.startsWith('team-')
  const host = req.headers.host
  if (req.method !== 'GET' && !post) return fail('Método inválido.', 405)
  if (
    (post && req.headers.origin !== 'https://' + host) ||
    req.headers['sec-fetch-site'] === 'cross-site' ||
    (action !== 'file' && req.headers['x-spatial'] !== 'preview')
  )
    return fail('Acesso restrito.', 403)
  if (post && !req.headers['content-type']?.startsWith('application/json')) return fail()
  try {
    if (post && action === 'render') {
      if (!cloud()) return fail('Geração em nuvem ainda não ativada.', 503)
      if (!passes().includes(input.pass)) return fail('Convite inválido.', 403)
      if (
        ![0, 1].includes(input.which) ||
        !validImage(input.image) ||
        !input.image.startsWith('data:image/jpeg;') ||
        typeof input.prompt !== 'string' ||
        input.prompt.length > 2800 ||
        input.confirm !== true
      )
        return fail()
      const id = createHash('sha256').update(input.pass).digest('hex')
      const path = prefix + 'passes/' + id + '.json'
      if (await load(path)) return fail('Convite já utilizado. Confira a sua imagem antes de repetir.', 409)
      const form = new FormData()
      form.append('model', 'gpt-image-2.6-flare')
      form.append('quality', 'xhigh')
      form.append('size', 'auto')
      form.append('output_format', 'jpeg')
      form.append(
        'prompt',
        'Renderize uma fotografia de arquitetura de ' +
          (input.which ? 'interiores' : 'exteriores') +
          '. Preserve proporções, enquadramento, arquitetura, aberturas e layout da referência. Sem texto. ' +
          input.prompt,
      )
      form.append(
        'image[]',
        new Blob([Buffer.from(input.image.split(',')[1], 'base64')], { type: 'image/jpeg' }),
        'referencia.jpg',
      )
      try {
        await put(path, JSON.stringify({ at: now() }), { ...fileOpts, allowOverwrite: false })
      } catch {
        return fail('Convite em uso ou indisponível.', 409)
      }
      try {
        const r = await fetch('https://api.openai.com/v1/images/edits', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY },
          body: form,
          signal: AbortSignal.timeout(160000),
        })
        const data = await r.json(),
          base = data.data?.[0]?.b64_json
        if (!r.ok || !base || base.length > 4200000) throw Error()
        return send(200, { image: 'data:image/jpeg;base64,' + base })
      } catch {
        return fail(
          'A geração não retornou uma imagem. A equipe precisa conferir o uso do convite antes de repetir.',
          502,
        )
      }
    }
    if (admin) {
      if (!(await member(req.headers.authorization)))
        return fail('Entre no Portal com seu acesso de equipe.', 403)
      if (action === 'team-list' && !post) {
        const page = await list({
          prefix: prefix + 'accounts/',
          limit: 12,
          cursor: u.searchParams.get('cursor') || undefined,
        })
        const rows = await Promise.all(
          page.blobs.map(async (item) => {
            const a = item.pathname.split('/').pop().split('.')[0]
            const record = await load(item.pathname)
            return (record?.data.orders || []).map(({ id, name, title, at, status }) => ({
              id,
              name,
              title,
              at,
              status,
              account: a,
            }))
          }),
        )
        return send(200, { rows: rows.flat().sort((a, b) => b.at.localeCompare(a.at)), cursor: page.cursor })
      }
    }
    let token = req.headers.cookie?.match(/(?:^|;\s*)__Secure-spatial_preview=([a-f0-9]{64})(?:;|$)/)?.[1]
    if (!token && !admin) {
      if (action !== 'me') return fail('Reabra a prévia para iniciar uma sessão.', 401)
      token = randomBytes(32).toString('hex')
      res.setHeader(
        'Set-Cookie',
        '__Secure-spatial_preview=' +
          token +
          '; Path=/api/spatial-ia; HttpOnly; SameSite=Strict; Secure; Max-Age=2592000',
      )
      return send(200, blank())
    }
    const a = admin ? input.account : createHash('sha256').update(token).digest('hex')
    if (!accountId(a)) return fail()
    const bucket = pathFor(a),
      record = await load(bucket)
    const db = record?.data || blank()
    const persist = async () =>
      put(bucket, JSON.stringify(db), {
        ...fileOpts,
        allowOverwrite: !!record,
        ...(record ? { ifMatch: record.etag } : {}),
      })
    const change = (n, label) => {
      db.balance += n
      db.history.unshift({ label, amount: n, at: now() })
    }
    if (!post && action === 'me') return send(200, preview(db))
    const order = db.orders.find((o) => o.id === (post ? input.id : u.searchParams.get('id')))
    if (!post && action === 'file' && order?.result) {
      const pathname = order.result
      const grant = await issueSignedToken({ pathname, operations: ['get'], validUntil: Date.now() + 300000 })
      const { presignedUrl } = await presignUrl(grant, { operation: 'get', access: 'private', pathname })
      res.statusCode = 302
      res.setHeader('Location', presignedUrl)
      return res.end()
    }
    if (!post) return fail('Indisponível.', 404)
    if (action === 'team-detail' && order) {
      const item = order.input ? await load(order.input) : null
      return send(200, { ...order, reference: item?.data?.data || '' })
    }
    if ((action === 'cancel' || action === 'team-return') && order?.status === 'Recebido') {
      order.status = 'Cancelado'
      change(order.credits, 'Devolução · ' + order.name)
      await persist()
      return send(200, preview(db))
    }
    if (['team-deliver', 'team-upload'].includes(action) && order?.status === 'Recebido') {
      const { mime } = input
      const allowed =
        order.params.which < 2
          ? ['image/jpeg', 'image/png', 'image/webp']
          : order.params.which === 5
            ? ['model/gltf-binary', 'application/octet-stream']
            : ['video/mp4', 'video/webm']
      if (!allowed.includes(mime)) return fail('O tipo de arquivo não corresponde ao pedido.')
      const suffix =
        {
          'image/png': 'png',
          'image/jpeg': 'jpg',
          'image/webp': 'webp',
          'video/mp4': 'mp4',
          'video/webm': 'webm',
        }[mime] || 'glb'
      const key = action === 'team-upload' ? randomUUID() : input.key
      if (!code(key)) return fail()
      const pathname = prefix + 'out/' + a + '/' + order.id + '/' + key + '.' + suffix
      if (action === 'team-upload') {
        const token = await generateClientTokenFromReadWriteToken({
          pathname,
          maximumSizeInBytes: 250 * 1024 ** 2,
          allowedContentTypes: [mime],
          validUntil: Date.now() + 1800000,
          addRandomSuffix: false,
          allowOverwrite: false,
        })
        return send(200, { token, pathname, key })
      }
      const delivered = await head(pathname)
      if (!delivered?.size || delivered.contentType !== mime || delivered.pathname !== pathname)
        return fail('Confira o arquivo enviado.')
      order.result = pathname
      order.status = 'Entregue'
      const entry = db.history.find((r) => r.at === order.at && r.amount === -order.credits)
      if (entry) entry.label = 'Entrega · ' + order.name
      await persist()
      return send(200, { ok: true })
    }
    if (!code(input.nonce) || !['checkout', 'order', 'plan'].includes(action)) return fail()
    if (db.orders.some((r) => r.nonce === input.nonce) || db.history.some((r) => r.nonce === input.nonce))
      return send(200, { ...preview(db), id: db.orders.find((r) => r.nonce === input.nonce)?.id })
    if (db.history.length >= 50 || db.orders.length >= 12)
      return fail('Limite desta prévia atingido. Fale com a equipe.', 429)
    const ip = req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || 'local',
      time = Date.now()
    const entries = (hits.get(ip) || []).filter((t) => time - t < 600000)
    if (entries.length >= 20) return fail('Aguarde alguns minutos antes de continuar.', 429)
    if (hits.size > 5000) hits.clear()
    hits.set(ip, [...entries, time])
    if (action === 'checkout') {
      if (typeof input.offer !== 'string' || !/^([mp])[0-2]$/.test(input.offer)) return fail()
      const [label, credits] = (input.offer[0] === 'm' ? plans : packs)[+input.offer[1]]
      change(credits, 'Simulação · ' + label)
      db.history[0].nonce = input.nonce
      await persist()
      return send(200, preview(db))
    }
    const { which, tier, model, seconds, person, out } = input
    const params =
      which < 2 ? { which, tier, out } : { which, model, seconds, out, ...(which === 3 ? { person } : {}) }
    let file = '',
      job = { at: now(), id: randomUUID(), nonce: input.nonce, status: 'Recebido' }
    if (action === 'plan') {
      if (
        typeof input.glb !== 'string' ||
        input.glb.length > 600000 ||
        typeof input.note !== 'string' ||
        !input.glb.startsWith('Z2xURg')
      )
        return fail()
      const b = Buffer.from(input.glb, 'base64')
      if (b.length < 24 || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length) return fail()
      const gltf = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
      if (
        !gltf.meshes?.length ||
        gltf.buffers?.length !== 1 ||
        gltf.buffers[0].uri ||
        gltf.images?.length ||
        gltf.extensionsRequired?.length
      )
        return fail()
      file = 'data:model/gltf-binary;base64,' + input.glb
      Object.assign(job, {
        params: { which: 5 },
        brief: String(input.note).slice(0, 3300),
        name: 'Planta 3D',
        title: 'Estudo de planta',
        credits: 0,
      })
    } else {
      let price
      try {
        price = quote(params)
      } catch {
        return fail()
      }
      if (
        price.credits !== input.credits ||
        db.balance < price.credits ||
        typeof input.prompt !== 'string' ||
        input.prompt.length > 3200 ||
        (!input.prompt.trim() && (!input.image || which === 3))
      )
        return fail('Confira a descrição, a referência e o saldo de teste.')
      if (input.image && !validImage(input.image)) return fail('Use uma imagem válida de até 2,5 MB.')
      file = input.image || ''
      const brief = [
        names[which],
        price.title,
        out,
        which === 3
          ? 'Apresentador ' + people[person][0] + ' · Fala exata em português do Brasil'
          : String(which === 2 ? input.move : input.style).slice(0, 65),
        String(input.light).slice(0, 65),
        input.prompt.trim(),
        'Preservar geometria e aberturas.',
      ].join('\n')
      Object.assign(job, { ...price, name: names[which], params, brief })
      change(-price.credits, 'Reserva · ' + job.name)
      db.history[0].at = job.at
    }
    if (file) {
      job.input = prefix + 'in/' + job.id + '.json'
      await put(job.input, JSON.stringify({ data: file }), fileOpts)
    }
    db.orders.unshift(job)
    await persist()
    return send(200, { ...preview(db), id: job.id })
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError)
      return fail('Saldo atualizado em outra aba. Recarregue para conferir.', 409)
    return fail('A prévia não conseguiu acessar o armazenamento. Tente novamente.', 503)
  }
}
