import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { lerRota, escreverRota } from '../tools/residencial-atlantico/palco/rota.js';
import { descartar } from '../tools/residencial-atlantico/palco/descartar.js';
import { criarTrocador } from '../tools/residencial-atlantico/palco/trocador.js';

const DISP = ['predio', 'planta'];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

test('rota: hash vazio abre o primeiro disponível', () =>
  assert.deepEqual(lerRota('', '', DISP), { cena: 'predio', final: '01', andar: null, embed: false }));
test('rota: planta no final 02', () =>
  assert.deepEqual(lerRota('#planta', '?final=02', DISP), { cena: 'planta', final: '02', andar: null, embed: false }));
test('rota: andar válido, cobertura e inválido', () => {
  assert.equal(lerRota('#vista', '?andar=13', DISP).andar, 13);
  assert.equal(lerRota('#vista', '?andar=5', DISP).andar, 5);
  assert.equal(lerRota('#vista', '?andar=12', DISP).andar, null);
  assert.equal(lerRota('#vista', '?andar=x', DISP).andar, null);
});
test('rota: embed é preservado na escrita', () =>
  assert.deepEqual(escreverRota({ cena: 'vista', final: '02', andar: 13, embed: true }), { hash: '#vista', search: '?embed=1&final=02&andar=13' }));
test('rota: cena que ainda não existe cai no prédio', () =>
  assert.equal(lerRota('#lazer', '', DISP).cena, 'predio'));
test('rota: ida e volta', () => {
  assert.deepEqual(escreverRota({ cena: 'planta', final: '02' }), { hash: '#planta', search: '?final=02' });
  assert.deepEqual(escreverRota({ cena: 'predio', final: '01' }), { hash: '#predio', search: '' });
});

test('rota: ambiente só no apartamento, e só com nome simples', () => {
  const D = [...DISP, 'apartamento'];
  assert.deepEqual(lerRota('#apartamento', '?final=02&ambiente=suite1', D), { cena: 'apartamento', final: '02', andar: null, embed: false, ambiente: 'suite1' });
  assert.equal(lerRota('#apartamento', '?ambiente=%3Cx%3E', D).ambiente, null);
  assert.equal('ambiente' in lerRota('#planta', '?ambiente=suite1', D), false);
  assert.deepEqual(escreverRota({ cena: 'apartamento', final: '01', ambiente: 'cozinha' }), { hash: '#apartamento', search: '?ambiente=cozinha' });
  assert.deepEqual(escreverRota({ cena: 'planta', final: '01', ambiente: 'cozinha' }), { hash: '#planta', search: '' });
});

test('descartar: libera cada geometria, material e textura uma vez', () => {
  const espia = (o) => { o.n = 0; const d = o.dispose.bind(o); o.dispose = () => { o.n++; d(); }; return o; };
  const geoA = espia(new THREE.BoxGeometry()), geoB = espia(new THREE.PlaneGeometry());
  const tex = espia(new THREE.Texture());
  const m1 = espia(new THREE.MeshStandardMaterial({ map: tex })), m2 = espia(new THREE.MeshBasicMaterial()), m3 = espia(new THREE.MeshBasicMaterial());
  const raiz = new THREE.Group();
  raiz.add(new THREE.Mesh(geoA, m1), new THREE.Mesh(geoA, m1), new THREE.Mesh(geoB, [m2, m3]));
  assert.deepEqual(descartar(raiz), { geometrias: 2, materiais: 3, texturas: 1 });
  for (const o of [geoA, geoB, tex, m1, m2, m3]) assert.equal(o.n, 1);
});

// cenas falsas que registram o que acontece com elas
function cenasFalsas(log, atrasos = {}) {
  const cena = (id) => async () => ({
    async criar(alvo, params) {
      log.push('criar:' + id);
      if (atrasos[id] === 'erro') throw new Error('falhou');
      if (atrasos[id]) await espera(atrasos[id]);
      return { sair: () => log.push('sair:' + id), aplicar: (p) => log.push('aplicar:' + id + ':' + p.final) };
    },
  });
  return { predio: cena('predio'), planta: cena('planta') };
}

test('trocador: clique rápido deixa só o último ativo', async () => {
  const log = [];
  const t = criarTrocador({ cenas: cenasFalsas(log, { planta: 50 }), alvo: {} });
  t.ir('planta', {}); t.ir('predio', {});
  await espera(80);
  assert.equal(t.atual(), 'predio');
  const conta = (x) => log.filter((l) => l === x).length;
  assert.equal(conta('sair:planta'), conta('criar:planta')); // a planta não fica viva
  assert.equal(conta('sair:predio'), 0);
});

test('trocador: cenário que termina de carregar atrasado é descartado', async () => {
  const log = [];
  const t = criarTrocador({ cenas: cenasFalsas(log, { planta: 50 }), alvo: {} });
  t.ir('planta', {}); await espera(10); // a planta já está montando
  await t.ir('predio', {});
  await espera(80);
  assert.equal(t.atual(), 'predio');
  assert.deepEqual(log, ['criar:planta', 'criar:predio', 'sair:planta']);
});

test('trocador: trocar sai do anterior antes de criar o próximo', async () => {
  const log = [];
  const t = criarTrocador({ cenas: cenasFalsas(log), alvo: {} });
  await t.ir('predio', {}); await t.ir('planta', {});
  assert.deepEqual(log, ['criar:predio', 'sair:predio', 'criar:planta']);
});

test('trocador: mesma cena com outro final só aplica', async () => {
  const log = [];
  const t = criarTrocador({ cenas: cenasFalsas(log), alvo: {} });
  await t.ir('planta', { final: '01' }); await t.ir('planta', { final: '02' });
  assert.deepEqual(log, ['criar:planta', 'aplicar:planta:02']);
});

test('trocador: erro ao carregar avisa e não deixa cena ativa', async () => {
  const log = [], fases = [];
  const t = criarTrocador({ cenas: cenasFalsas(log, { planta: 'erro' }), alvo: {}, aoMudar: (e) => fases.push(e.fase) });
  await t.ir('planta', {});
  assert.equal(t.atual(), null);
  assert.deepEqual(fases, ['carregando', 'erro']);
});

const { estadoLajes } = await import('../tools/residencial-atlantico/palco/lajes.js');
test('lajes: escolher 01 fecha o 02', () =>
  assert.deepEqual(estadoLajes('01', 1, { '01': 0, '02': 0 }), { '01': 0, '02': 1 }));
test('lajes: troca no meio da animação parte de onde estava', () => {
  const meio = estadoLajes('02', 0.5, { '01': 0, '02': 1 });
  assert.ok(meio['01'] > 0 && meio['01'] < 1 && meio['02'] > 0 && meio['02'] < 1);
  assert.deepEqual(estadoLajes('01', 1, meio), { '01': 0, '02': 1 });
});
test('lajes: t fora de 0..1 é limitado', () =>
  assert.deepEqual(estadoLajes('02', 7, { '01': 0, '02': 1 }), { '01': 1, '02': 0 }));

test('trocador: voltar à cena ativa durante o fade não deixa o véu preso', async () => {
  const log = [], fases = [];
  const t = criarTrocador({ cenas: cenasFalsas(log), alvo: {}, transicao: () => espera(30), aoMudar: (e) => fases.push(e.fase + ':' + e.id) });
  await t.ir('predio', {});
  fases.length = 0;
  const a = t.ir('planta', {}); t.ir('predio', { final: '02' });
  await a; await espera(60);
  assert.equal(t.atual(), 'predio');
  assert.equal(fases.at(-1), 'pronto:predio');
  assert.ok(!log.includes('criar:planta'));
  assert.ok(log.includes('aplicar:predio:02'));
});

test('trocador: avisa a cena abandonada para ela parar de montar', async () => {
  const visto = [];
  const cenas = {
    planta: async () => ({ async criar(alvo, params, aoProgresso, cancelado) { await espera(40); visto.push(cancelado()); return { sair() {} }; } }),
    predio: async () => ({ async criar() { return { sair() {} }; } }),
  };
  const t = criarTrocador({ cenas, alvo: {} });
  t.ir('planta', {}); await espera(5);
  await t.ir('predio', {});
  await espera(60);
  assert.deepEqual(visto, [true]);
});

import { solEm, horarios } from '../tools/residencial-atlantico/palco/sol.js';
test('sol: nasce sobre o mar (−z) e se põe atrás do prédio (+z), alto ao meio-dia no verão', () => {
  const { nasce, poe } = horarios(12, 21);
  assert.ok(nasce > 5 && nasce < 6, `nasce ${nasce}`);
  assert.ok(poe > 19 && poe < 20, `poe ${poe}`);
  const manha = solEm(12, 21, nasce + 0.3), tarde = solEm(12, 21, poe - 0.3), meio = solEm(12, 21, 12.5);
  assert.ok(manha.dir[2] < 0 && manha.altura > 0 && manha.manha);
  assert.ok(tarde.dir[2] > 0 && !tarde.manha);
  assert.ok(meio.altura > 75, `meio-dia ${meio.altura}`);
  assert.ok(Math.abs(Math.hypot(...meio.dir) - 1) < 1e-9);
});
