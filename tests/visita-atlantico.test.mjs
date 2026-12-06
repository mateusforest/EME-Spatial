import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarRoteiro, duracaoCaminhoPrincipal, MAX_SEGUNDOS_CAMINHO } from '../tools/visita-guiada/core/roteiro.mjs';
import { paradaQueEscolheTipo } from '../tools/visita-guiada/core/visita.mjs';

const atlantico = () => JSON.parse(readFileSync(new URL('../tools/visita-guiada/roteiros/residencial-atlantico/roteiro.json', import.meta.url), 'utf8'));

// Todas as falas: paradas, dúvidas e as quatro da mesa.
function falas(r) {
  return [
    ...Object.values(r.paradas).map((p) => p.fala.texto),
    ...Object.values(r.duvidas).map((d) => d.fala.texto),
    ...Object.values(r.mesa.falas),
  ];
}

test('Atlântico: o roteiro é válido', () => assert.deepEqual(validarRoteiro(atlantico()), []));

test('Atlântico: o caminho principal leva no máximo 240 s', () => {
  assert.ok(duracaoCaminhoPrincipal(atlantico()) <= MAX_SEGUNDOS_CAMINHO);
  assert.equal(MAX_SEGUNDOS_CAMINHO, 240);
});

test('Atlântico: é amostra com valores de exemplo', () => assert.equal(atlantico().exemplo, true));

test('Atlântico: todos os corretores levam ao WhatsApp de demonstração', () => {
  const { corretores } = atlantico().mesa;
  assert.ok(corretores.length > 0);
  for (const c of corretores) assert.equal(c.whatsapp, '5554999902688');
});

test('Atlântico: a página não é indexada', () => assert.equal(atlantico().publicacao.indexar, false));

test('Atlântico: nenhuma fala cita preço em reais', () => {
  const todas = falas(atlantico());
  assert.equal(todas.length, 9 + 10 + 4);
  for (const t of todas) assert.ok(!t.includes('R$'), `fala com "R$": ${t}`);
});

test('Atlântico: ids que as próximas tarefas usam', () => {
  const r = atlantico();
  assert.deepEqual(Object.keys(r.paradas), ['recepcao', 'hall', 'lobby', 'sala', 'sacada', 'piscina', 'academia', 'cozinha', 'mesa']);
  assert.deepEqual(Object.keys(r.duvidas), ['localizacao', 'metragem', 'vagas', 'entrega', 'coberturas', 'lazer', 'hall', 'financiamento', 'condominio', 'acabamento']);
  assert.deepEqual(r.modulos.map((m) => [m.id, m.inicio]), [['recepcao', 'recepcao'], ['hall', 'hall'], ['apartamento', 'sala'], ['lazer', 'piscina'], ['mesa', 'mesa']]);
  assert.deepEqual(Object.keys(r.mesa.tipos), ['final-01', 'final-02']);
});

test('Atlântico: o caminho principal passa pelo hall e pelo lobby', () => {
  const { paradas } = atlantico();
  assert.deepEqual(paradas.recepcao.saidas.map((s) => [s.rotulo, s.destino, s.passagem]), [['Entrar no hall', 'hall', null]]);
  assert.deepEqual(paradas.hall.saidas.map((s) => [s.destino, s.passagem]), [['lobby', null]]);
});

test('Atlântico: o lobby pergunta o apartamento e cada final define o tipo', () => {
  const { pergunta, saidas } = atlantico().paradas.lobby;
  assert.equal(pergunta, 'Qual apartamento você quer ver?');
  assert.deepEqual(saidas.map((s) => [s.rotulo, s.destino, s.define.tipo]), [['Final 01', 'sala', 'final-01'], ['Final 02', 'sala', 'final-02']]);
  for (const s of saidas) {
    assert.equal(s.passagem, 'passagens/fachada-sala.mp4');
    assert.equal(s.passagem_celular, 'passagens/fachada-sala-m.mp4');
  }
});

test('Atlântico: a sacada oferece o lazer, e a academia volta ao apartamento', () => {
  const { paradas } = atlantico();
  const [cozinha, lazer] = paradas.sacada.saidas;
  assert.equal(paradas.sacada.pergunta, 'Seguimos para a cozinha ou quer ver o lazer?');
  assert.deepEqual([cozinha.rotulo, cozinha.destino, cozinha.passagem], ['Ver a cozinha', 'cozinha', null]);
  assert.deepEqual([lazer.rotulo, lazer.destino, lazer.passagem, lazer.passagem_celular], ['Ver o lazer', 'piscina', 'passagens/sacada-piscina.mp4', 'passagens/sacada-piscina-m.mp4']);
  assert.deepEqual(paradas.piscina.saidas.map((s) => s.destino), ['academia']);
  assert.deepEqual(paradas.academia.saidas.map((s) => [s.rotulo, s.destino]), [['Voltar ao apartamento', 'cozinha']]);
});

test('Atlântico: toda dúvida aparece em alguma parada', () => {
  const r = atlantico();
  const usadas = new Set(Object.values(r.paradas).flatMap((p) => p.duvidas));
  for (const id of Object.keys(r.duvidas)) assert.ok(usadas.has(id), `dúvida sem parada: ${id}`);
});

test('Atlântico: "Quero ver outras opções" volta ao lobby, que pergunta o apartamento', () => {
  assert.equal(paradaQueEscolheTipo(atlantico()), 'lobby');
});
