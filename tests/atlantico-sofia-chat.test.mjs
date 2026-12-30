import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { responder, temas, contato } from '../public/atlantico/sofia-respostas.js'

test('o chat usa o mesmo WhatsApp da proposta da Sofia', () => {
  const player = readFileSync(new URL('../public/atlantico/sofia.html',import.meta.url),'utf8')
  const data = JSON.parse(player.match(/<script id="data" type="application\/json">(.+?)<\/script>/s)[1])
  assert.equal(data.wpp, contato)
})

test('todas as sugestões têm resposta e ações locais', () => {
  for (const [id, texto] of Object.entries(temas)) {
    const r = responder(texto)
    assert.notEqual(r.contexto.tema, 'confirmar',id)
    for (const proxima of r.sugestoes) assert.ok(temas[proxima],proxima)
  }
})

test('entende perguntas em português com e sem acentos', () => {
  for (const [q,re] of [
    ['QUANTAS SUÍTES?',/três suítes/i],['Quantas vagas de garagem?',/duas vagas cobertas/i],
    ['onde fica?',/Waldemar Carlos Petrini/],['qual a metragem?',/157,43/],
    ['Tem piscina?',/prainha/],['Tem ar condicionado?',/split/],
    ['Como é a vista?',/frente para o mar/],['Onde é a praia?',/avenida/],
    ['quantos m² tem o living?',/50,79/],['Tem lareira?',/espera/],
    ['Quantas unidades por andar?',/dois por andar/],['Tem cobertura?',/duplex/]
  ]) assert.match(responder(q).mensagem,re,q)
})

test('distingue os finais e mantém a preferência nas perguntas seguintes', () => {
  let r = responder('Me fala do Final 02')
  assert.equal(r.contexto.final,'02')
  r = responder('E o outro?', r.contexto)
  assert.match(r.mensagem,/Final 01.+esquerda/)
  r = responder('E o preço?',r.contexto)
  assert.equal(r.acao,'oferta')
  assert.match(r.mensagem,/Final 01/)
  assert.equal(responder('sim',r.contexto).acao,'revisar')
  r = responder('Tem cobertura?', r.contexto)
  assert.match(responder('E o valor?',r.contexto).mensagem,/da cobertura/)
  assert.doesNotMatch(responder('Qual a metragem?',r.contexto).mensagem,/157/)
})

test('encaminha valores, dúvidas sem confirmação e agendamentos ao corretor', () => {
  for (const q of ['qual o valor?', 'ainda tem unidades disponíveis?', 'Tem financiamento?', 'Quero uma proposta']) {
    assert.equal(responder(q).acao,'oferta',q)
  }
  for (const q of ['aceita pets?', 'valor do condomínio?', 'qual o prazo de entrega?', 'tem piscina aquecida?', 'algum andar tem sauna?', 'quero falar com alguém','Agendar visita','Gostaria de saber sobre X']) {
    assert.equal(responder(q).acao, 'contato',q)
  }
})
