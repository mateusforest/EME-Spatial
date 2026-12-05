import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarRoteiro, duracaoCaminhoPrincipal, MAX_SEGUNDOS_CAMINHO } from '../tools/visita-guiada/core/roteiro.mjs';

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
  assert.equal(todas.length, 5 + 4 + 4);
  for (const t of todas) assert.ok(!t.includes('R$'), `fala com "R$": ${t}`);
});

test('Atlântico: ids que as próximas tarefas usam', () => {
  const r = atlantico();
  assert.deepEqual(Object.keys(r.paradas), ['recepcao', 'sala', 'sacada', 'cozinha', 'mesa']);
  assert.deepEqual(Object.keys(r.duvidas), ['localizacao', 'metragem', 'vagas', 'entrega']);
  assert.deepEqual(r.modulos.map((m) => [m.id, m.inicio]), [['recepcao', 'recepcao'], ['apartamento', 'sala'], ['mesa', 'mesa']]);
  assert.deepEqual(Object.keys(r.mesa.tipos), ['final-01', 'final-02']);
});

test('Atlântico: a recepção pergunta o apartamento e cada final define o tipo', () => {
  const { pergunta, saidas } = atlantico().paradas.recepcao;
  assert.equal(pergunta, 'Qual apartamento você quer ver?');
  assert.deepEqual(saidas.map((s) => [s.rotulo, s.destino, s.define.tipo]), [['Final 01', 'sala', 'final-01'], ['Final 02', 'sala', 'final-02']]);
  for (const s of saidas) {
    assert.equal(s.passagem, 'passagens/fachada-sala.mp4');
    assert.equal(s.passagem_celular, 'passagens/fachada-sala-m.mp4');
  }
});
