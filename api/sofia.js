import { get, put } from '@vercel/blob'
import { slug, mensagens, interpretar, mapa, comercial, resposta } from '../serverless/sofia-atlantico.mjs'
import { autorizarFala, validaFala, validaGravacao, sintetizar, transcrever } from '../serverless/sofia-voz.mjs'

const pasta = 'sofia/residencial-atlantico/'
const arquivo = pasta+'divulgacao.json'
const opts = { access:'private', addRandomSuffix:false, contentType:'application/json' }
const limite = new Map()
const vazio = () => ({ate:0, precos:{}, contato:null})
const url = process.env.VITE_SPATIAL_SUPABASE_URL
const apikey = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY

async function banco(caminho, opcoes={}, auth) {
  const r = await fetch(url+'/'+caminho,{
    ...opcoes,cache:'no-store',signal:AbortSignal.timeout(3800),
    headers:{apikey, 'Content-Type':'application/json', ...(auth ? {Authorization:auth} : {})}
  })
  if (!r.ok) throw Error('consulta')
  return r.json()
}
const publico = (path,opts) => banco('rest/v1/'+path,opts)

async function ler(path) {
  const f = await get(path,{ access:'private', useCache:false })
  if (!f) return null
  if (f.statusCode!==200) throw Error('leitura')
  return { data:await new Response(f.stream).json(), etag:f.blob.etag }
}
const gravar = (path, data, versao) => put(path,JSON.stringify(data),{
  ...opts,allowOverwrite:!!versao,...(versao?{ifMatch:versao}:{})
})

// Limite curto por instância e cota compartilhada. Nenhuma conversa é gravada.
function permitir(ip, maximo, periodo) {
  const agora = Date.now()
  if (limite.size>=4000) for (const [chave,v] of limite) if (v.ate<=agora) limite.delete(chave)
  let v = limite.get(ip)
  if (!v || v.ate<=agora) {
    if (limite.size>=4000) return false
    v = {n:0, ate:agora+periodo}
    limite.set(ip,v)
  }
  return ++v.n<=maximo
}
const lotes = new Map()
async function cota(tipo='') {
  const lote = lotes.get(tipo)
  const dia = new Date().toISOString().slice(0,10)
  if (lote?.dia===dia && lote.saldo>0) {lote.saldo--; return true}
  const path = pasta+'cota'+tipo+'.json'
  for (let i=0;i<3;i++) {
    const atual = await ler(path)
    const n = atual?.data.dia===dia ? atual.data.n : 0
    if (n>=100) return false
    try {
      await gravar(path,{dia,n:n+4},atual?.etag)
      lotes.set(tipo,{dia,saldo:3})
      return true
    } catch(e) { if (i===2) throw e }
  }
  return false
}

async function gerenciar(req,res) {
  const auth = req.headers.authorization
  if (!auth?.startsWith('Bearer ')) return res.status(401).end()
  const usuario = await banco('auth/v1/user',{},auth)
  if (!usuario?.email) return res.status(403).end()
  const consulta = path=>banco('rest/v1/'+path,{},auth)
  const filtro = 'slug=eq.'+slug
  const [equipe,gestor] = await Promise.all([
    consulta('spatial_portal_members?select=enabled&enabled=eq.true&limit=1'),
    consulta('spatial_construtora_membros?select=papel&'+filtro+'&enabled=eq.true&papel=eq.gestor&email=eq.'+encodeURIComponent(usuario.email.toLowerCase()))
  ])
  if (!equipe.length && !gestor.length) return res.status(403).end()
  const atual = await ler(arquivo)
  const dados = atual?.data || vazio()
  const {modo,precos,contatoId} = req.body
  if (modo==='painel') return res.json(dados)
  if (modo==='retirar') {
    await gravar(arquivo,vazio(),atual?.etag)
    return res.json(vazio())
  }
  if (modo==='remover-contato') {
    if (dados.contato && dados.contato.id===contatoId) {
      dados.contato=null
      await gravar(arquivo,dados,atual?.etag)
    }
    return res.json({ok:true})
  }
  if (modo==='remover-unidade') {
    const codigo = req.body.codigo
    if (!/^\d{3,4}$/.test(codigo)) return res.status(400).end()
    if (dados.precos[codigo]) {
      delete dados.precos[codigo]
      await gravar(arquivo,dados,atual?.etag)
    }
    return res.json({ok:true})
  }
  if (modo!=='publicar' || req.body.confirmar!==true || !precos || typeof precos!=='object' || Array.isArray(precos)) return res.status(400).end()
  // Confere os valores aprovados de novo no banco, com o acesso do gestor e RLS.
  const unidades = await consulta('spatial_unidades?select=codigo,preco&status=eq.disponivel&'+filtro)
  const out = vazio()
  for (const [codigo,preco] of Object.entries(precos)) {
    const u = unidades.find(r=>r.codigo===codigo)
    if (!u || !Number.isFinite(preco) || preco<=0 || Number(u.preco)!==preco) return res.status(409).end()
    out.precos[codigo] = preco
  }
  if (contatoId) {
    const contatos = await consulta('spatial_contatos_lead?select=id,nome,whatsapp&ativo=eq.true&'+filtro)
    const c = contatos.find(x=>x.id===contatoId)
    if (!c || !/^55[1-9]\d{9,10}$/.test(c.whatsapp)) return res.status(409).end()
    out.contato={id:c.id,nome:c.nome,whatsapp:c.whatsapp}
  }
  out.ate=Date.now()+86400000
  await gravar(arquivo,out,atual?.etag)
  return res.json(out)
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  if (req.method!=='POST') return res.status(405).end()
  if (!['www.emespatial.com','emespatial.com'].includes(req.headers.host) ||
      req.headers.origin!=='https://'+req.headers.host || req.headers['sec-fetch-site']==='cross-site' ||
      req.headers['x-sofia']!=='atlantico' || !req.headers['content-type']?.startsWith('application/json')) return res.status(403).end()
  if (!req.body || JSON.stringify(req.body).length>(req.body.modo==='transcrever'?960100:8500)) return res.status(400).end()
  try {
    const ip = req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'geral'
    if (!permitir(ip,60,60000)) return res.status(429).end()
    if (req.body.modo==='destino') {
      const tabela=(await ler(arquivo))?.data
      const c=tabela?.ate>Date.now() && tabela.contato
      return res.json(c?{nome:c.nome,whatsapp:c.whatsapp}:{})
    }
    const token=req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN
    const {modo}=req.body
    if (modo==='falar' || modo==='transcrever') {
      const falar=modo==='falar'
      if (falar ? !validaFala(req.body.fala) : !validaGravacao(req.body.audio)) return res.status(400).end()
      if (!token || !process.env.SOFIA_VOZ) return res.status(503).end()
      if (!permitir(modo+':'+ip,20,600000) || !await cota('-'+modo)) return res.status(429).end()
      if (falar) return res.json({audio:await sintetizar(token,req.body.fala)})
      return res.json({texto:await transcrever(token,req.body.audio)})
    }
    if (modo) return await gerenciar(req,res)
    const lista=mensagens(req.body)
    if (!lista) return res.status(400).end()
    if (!token) return res.status(503).end()
    if (!permitir('ia:'+ip,20,600000) || !await cota()) return res.status(429).end()
    const info=await interpretar(lista,token)
    let texto
    if (['estoque','preco'].includes(info.acao)) {
      try {
        const [livres, tabela] = await Promise.all([mapa(publico),ler(arquivo).catch(()=>null)])
        texto=comercial(info,livres,tabela?.data)
      } catch { /* Um mapa indisponível não significa estoque esgotado. */ }
    }
    const resultado=resposta(info,texto)
    resultado.fala=autorizarFala(resultado.mensagem)
    return res.json(resultado)
  } catch {
    return res.status(503).json({erro:'indisponivel'})
  }
}
