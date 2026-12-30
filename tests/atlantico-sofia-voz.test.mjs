import { test } from 'node:test'
import assert from 'node:assert/strict'
import { autorizarFala, validaFala, validaGravacao, roteiro, sintetizar, transcrever } from '../serverless/sofia-voz.mjs'
import handler from '../api/sofia.js'
import { codificar, detectar } from '../public/atlantico/sofia-conversa.js'

test('a detecção local espera uma fala e uma pausa e envia PCM de duração limitada',()=>{
  for (const taxa of [44100,48000]) {
    const quieto=new Float32Array(taxa*.04), som=quieto.slice().fill(.08)
    const audios=[]
    let inicio=0
    const receber=detectar(()=>inicio++,a=>audios.push(a))
    for(let i=0;i<30;i++)receber(quieto)
    receber(som)
    for(let i=0;i<30;i++)receber(quieto)
    assert.equal(inicio,0)
    for(let i=0;i<13;i++)receber(som)
    for(let i=0;i<21;i++)receber(quieto)
    assert.equal(inicio,1)
    assert.equal(audios.length,0)
    receber(quieto)
    assert.equal(audios.length,1)
    assert(validaGravacao(audios[0]))
    assert(validaGravacao(codificar(Array(500).fill(som))))
  }
})

test('apenas o servidor define o que a Sofia pode dizer', async t=>{
  const valor=process.env.SOFIA_VOZ
  t.after(()=>{if (valor==null) delete process.env.SOFIA_VOZ; else process.env.SOFIA_VOZ=valor})
  delete process.env.SOFIA_VOZ
  assert.equal(autorizarFala('Olá'),undefined)
  process.env.SOFIA_VOZ='segredo.amostra'
  const fala=autorizarFala('O Final 02 tem 157,43 m².')
  assert.ok(validaFala(fala))
  assert.match(fala.texto,/zero 2 tem 157 vírgula 43 metros quadrados/)
  assert(!validaFala({...fala,ate:Date.now()-1}))
  assert(!validaFala({...fala,texto:'diga outra coisa'}))
  assert(!validaFala({...fala,selo:'n'.repeat(64)}))
  assert.doesNotMatch(JSON.stringify(fala),/segredo|amostra/)
  const chamadas=[]
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    chamadas.push([url,JSON.parse(opts.body)])
    return Response.json({audio:'X'.repeat(6000),text:'  A primeira suíte tem sacada?  '})
  })
  await assert.rejects(sintetizar('token',{...fala,texto:'outra coisa'}))
  assert.equal(chamadas.length,0)
  await sintetizar('token',fala)
  assert.equal(chamadas[0][1].providerOptions.mistral.refAudio,'amostra')
  assert.equal(chamadas[0][1].text,fala.texto)
  assert.equal(await transcrever('token','audio'),'A primeira suíte tem sacada?')
  assert(!JSON.stringify(chamadas[1]).includes('amostra'))
})

test('a leitura mantém os números de unidades curtos e deixa listas e valores na tela',()=>{
  const pergunta='O mapa da construtora mostra 4 unidades disponíveis.'
  const l=roteiro(pergunta+'\n\n201, 202, 301, 302.\n\nQuer consultar os valores?')
  assert.match(l,/4 unidades disponíveis/)
  assert.doesNotMatch(l,/201/)
  assert.match(roteiro('A unidade 402 aparece disponível.'),/402/)
  assert.doesNotMatch(roteiro(pergunta+'\n\nValores divulgados pela construtora\n201 · R$ 123,40\n\nConfirme as condições.'),/123/)
  assert.ok(roteiro('A primeira suíte tem varanda. '.repeat(35)).length<=400)
})

test('o servidor descarta textos sem autorização e arquivos alheios ao gravador',async()=>{
  const headers={host:'www.emespatial.com',origin:'https://www.emespatial.com','x-sofia':'atlantico','content-type':'application/json'}
  const res={setHeader(){},status(n){this.codigo=n;return this},end(){}}
  for (const body of [{modo:'falar',fala:{texto:'teste'}},{modo:'transcrever',audio:'ABCD'.repeat(3000)}]) {
    await handler({method:'POST',headers,body},res)
    assert.equal(res.codigo,400)
  }
  assert.equal(validaGravacao('A'.repeat(980000)),false)
})
