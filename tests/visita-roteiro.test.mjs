import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarRoteiro, duracaoFala, duracaoCaminhoPrincipal, palavras, MAX_PALAVRAS_FALA } from '../tools/visita-guiada/core/roteiro.mjs';

const min = () => JSON.parse(readFileSync(new URL('./fixtures/visita-minima.json', import.meta.url), 'utf8'));

test('roteiro mínimo é válido', () => assert.deepEqual(validarRoteiro(min()), []));
test('destino inexistente', () => { const r = min(); r.paradas.a.saidas[0].destino = 'x'; assert.match(validarRoteiro(r).join('\n'), /parada "a".*destino "x" não existe/); });
test('dúvida citada e não definida', () => { const r = min(); r.paradas.a.duvidas = ['nada']; assert.match(validarRoteiro(r).join(), /dúvida "nada"/); });
test('módulo aponta para parada inexistente', () => { const r = min(); r.modulos[0].inicio = 'x'; assert.match(validarRoteiro(r).join(), /módulo .*"x"/); });
test('parada inalcançável', () => { const r = min(); r.paradas.c = structuredClone(r.paradas.b); assert.match(validarRoteiro(r).join(), /parada "c" não é alcançável/); });
test('fala acima de 75 palavras', () => { const r = min(); r.paradas.a.fala.texto = 'palavra '.repeat(76); assert.match(validarRoteiro(r).join(), /75 palavras/); });
test('WhatsApp fora do padrão 55 + DDD + número', () => { const r = min(); r.mesa.corretores[0].whatsapp = '54999902688'; assert.match(validarRoteiro(r).join(), /WhatsApp/); });
test('mesa sem tipos', () => { const r = min(); r.mesa.tipos = {}; assert.match(validarRoteiro(r).join(), /tipos/); });
test('parada da mesa inexistente', () => { const r = min(); r.mesa.parada = 'x'; assert.match(validarRoteiro(r).join(), /mesa/); });
test('duracaoFala: 25 palavras = 10 s', () => assert.equal(duracaoFala('a '.repeat(25)), 10));
test('caminho principal: 10 + 6 + 10 + 1 + 10 + 4×2 = 45 s', () => assert.equal(duracaoCaminhoPrincipal(min()), 45));
test('caminho com ciclo sem mesa lança erro', () => { const r = min(); r.paradas.b.saidas[0].destino = 'a'; assert.throws(() => duracaoCaminhoPrincipal(r), /ciclo/); });

test('palavras ignora espaços extras e vazio', () => {
  assert.equal(palavras('  um   dois\ntrês '), 3);
  assert.equal(palavras(''), 0);
  assert.equal(palavras(null), 0);
  assert.equal(MAX_PALAVRAS_FALA, 75);
});
test('saída com define de tipo inexistente', () => { const r = min(); r.paradas.a.saidas[0].define = { tipo: 'zzz' }; assert.match(validarRoteiro(r).join(), /tipo "zzz"/); });
test('várias saídas exigem pergunta', () => { const r = min(); delete r.paradas.a.pergunta; assert.match(validarRoteiro(r).join(), /pergunta/); });
test('parada da mesa não pode ter saídas', () => { const r = min(); r.paradas.mesa.saidas = structuredClone(r.paradas.b.saidas); assert.match(validarRoteiro(r).join(), /parada "mesa".*saídas/); });
test('mesa com fala de 76 palavras', () => { const r = min(); r.mesa.falas.gostou = 'x '.repeat(76); assert.match(validarRoteiro(r).join(), /75 palavras/); });
test('roteiro malformado não lança', () => {
  assert.ok(validarRoteiro(null).length > 0);
  assert.ok(validarRoteiro({}).length > 0);
});
test('caminho principal acima de 240 s é reportado', () => {
  const r = min();
  let anterior = 'b';
  for (let i = 0; i < 8; i++) {
    const id = `x${i}`;
    r.paradas[id] = structuredClone(r.paradas.b);
    r.paradas[id].fala.texto = 'x '.repeat(75);
    r.paradas[id].saidas[0].destino = 'mesa';
    r.paradas[anterior].saidas[0].destino = id;
    anterior = id;
  }
  assert.ok(duracaoCaminhoPrincipal(r) > 240);
  assert.match(validarRoteiro(r).join(), /240 s/);
});
