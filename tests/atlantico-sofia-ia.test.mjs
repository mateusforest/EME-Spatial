import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mensagens,comercial,mapa,resposta,slug} from '../serverless/sofia-atlantico.mjs'
import handler from '../api/sofia.js'

const linha = (codigo,status='disponivel') => ({codigo,andar:Math.floor(+codigo/100),final:codigo.slice(-2),status})
const base = {acao:'estoque',final:'',codigo:'',andar:0,cobertura:false,resposta:'',assunto:''}
const dados = [linha('201'),linha('202'),linha('302','vendida'),linha('301','reservada'),linha('402','bloqueada'),linha('1302')]
const livres = await mapa(async (path,o)=>{
  assert.equal(path,'rpc/spatial_mapa_unidades')
  assert.equal(JSON.parse(o.body).p_slug,slug)
  return dados
})
test('só o mapa atual decide a disponibilidade por código, final e andar', async()=>{
  assert.equal(livres.length,3)
  assert.match(comercial({...base,final:'02'},livres),/202, 1302/)
  assert.match(comercial({...base,andar:2},livres),/201, 202/)
  assert.match(comercial({...base,cobertura:true},livres),/1302/)
  assert.match(comercial({...base,codigo:'301'},livres),/não aparece/)
  assert.doesNotMatch(comercial(base,livres),/\b(302|402)\b/)
  await assert.rejects(mapa(async()=>[]))
  await assert.rejects(mapa(async()=>[{status:'desconhecido'}]))
  assert.match(resposta(base).mensagem,/Não consegui consultar/)
})
test('não há preços sem publicação válida e unidade disponível',()=>{
  const q={...base,acao:'preco'}
  const tabela={ate:5,precos:{'201':2345678.9,'302':9999999}}
  assert.match(comercial(q,livres,tabela,4),/2\.345\.678,90/)
  assert.doesNotMatch(comercial(q,livres,tabela,4),/9\.999\.999/)
  assert.doesNotMatch(comercial(q,livres,tabela,5),/R\$/)
  assert.doesNotMatch(comercial(q,livres,null),/R\$/)
  assert.doesNotMatch(comercial({...q,final:'02'},livres,tabela,4),/R\$/)
  assert.equal(resposta({...q,resposta:'Inventei um valor'},'Preço confirmado na consulta').mensagem,'Preço confirmado na consulta')
})
test('restringe números e ações gerados pelo modelo, mas admite a metragem oficial',()=>{
  for(const texto of ['Fechado em R$ 100','A unidade 501 está disponível','Enviei sua mensagem','acesse https://teste.dev','pague 45%','Custa dois milhões']) {
    assert.equal(resposta({...base,acao:'conversa',resposta:texto}).acao,'contato',texto)
  }
  const area='O apartamento tipo tem 157,43 m².'
  assert.equal(resposta({...base,acao:'conversa',resposta:area}).mensagem,area)
})
test('apenas o histórico curto vai ao modelo, com e-mail e telefone omitidos',()=>{
  const r=mensagens({pergunta:'sou teste@example.com e meu Whats é (48) 99876-5432',historico:Array(12).fill(['oi','olá'])})
  assert.equal(r.length,10)
  assert.doesNotMatch(r.at(-1).content,/example|99876/)
  assert.equal(mensagens({pergunta:'x'.repeat(601)}),null)
  assert.equal(mensagens({pergunta:'',historico:[]}),null)
})
test('rota privada de publicação requer autenticação e bloqueia outras origens',async()=>{
  const headers={host:'www.emespatial.com',origin:'https://www.emespatial.com','x-sofia':'atlantico','content-type':'application/json'}
  const res={setHeader(){},status(n){this.codigo=n;return this},end(){}}
  for (const modo of ['painel','publicar','retirar','remover-unidade','remover-contato']) {
    await handler({method:'POST',headers,body:{modo}},res)
    assert.equal(res.codigo,401)
  }
  await handler({method:'POST',headers:{...headers,origin:'https://example.org'},body:{pergunta:'Oi'}},res)
  assert.equal(res.codigo,403)
})
