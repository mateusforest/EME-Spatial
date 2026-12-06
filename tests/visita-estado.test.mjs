import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paradaInicial, criarVisita, recursosSeguintes, paradaQueEscolheTipo } from '../tools/visita-guiada/core/visita.mjs';

const base = JSON.parse(readFileSync(new URL('./fixtures/visita-minima.json', import.meta.url), 'utf8'));
const novo = () => structuredClone(base);

test('paradaInicial: hash de módulo, vazio e desconhecido', () => {
  const r = novo();
  assert.equal(paradaInicial(r, '#mesa'), 'mesa');
  assert.equal(paradaInicial(r, '#inicio'), 'a');
  assert.equal(paradaInicial(r, ''), 'a');
  assert.equal(paradaInicial(r, '#zzz'), 'a');
  assert.equal(paradaInicial(r, '#constructor'), 'a');
  assert.equal(paradaInicial(r, undefined), 'a');
});

test('criarVisita: estado inicial registra a parada de início', () => {
  const v = criarVisita(novo(), 'a');
  assert.equal(v.atual, 'a');
  assert.deepEqual(v.visitadas, ['a']);
  assert.deepEqual(v.duvidas, []);
  assert.equal(v.tipo, null);
  assert.equal(v.preferencia, null);
});

test('ir: visitadas sem repetição e em ordem', () => {
  const v = criarVisita(novo(), 'a');
  v.ir('b');
  v.ir('mesa');
  v.ir('a');
  assert.equal(v.atual, 'a');
  assert.deepEqual(v.visitadas, ['a', 'b', 'mesa']);
});

test('ir com id inexistente lança erro e não muda o estado', () => {
  const v = criarVisita(novo(), 'a');
  assert.throws(() => v.ir('x'));
  assert.throws(() => v.ir('constructor'));
  assert.equal(v.atual, 'a');
  assert.deepEqual(v.visitadas, ['a']);
});

test('criarVisita com início inexistente lança erro', () => {
  assert.throws(() => criarVisita(novo(), 'x'));
});

test('abrirDuvida duas vezes conta uma', () => {
  const v = criarVisita(novo(), 'a');
  v.abrirDuvida('vagas');
  v.abrirDuvida('vagas');
  assert.deepEqual(v.duvidas, ['vagas']);
});

test('abrirDuvida com id inexistente lança erro', () => {
  const v = criarVisita(novo(), 'a');
  assert.throws(() => v.abrirDuvida('nada'));
  assert.deepEqual(v.duvidas, []);
});

test('escolher(1) aplica define.tipo, devolve passagem e move para o destino', () => {
  const v = criarVisita(novo(), 'a');
  const e = v.escolher(1);
  assert.deepEqual(e, { destino: 'b', passagem: null, passagemCelular: null });
  assert.equal(v.tipo, 'final-01');
  assert.equal(v.atual, 'b');
  assert.deepEqual(v.visitadas, ['a', 'b']);
});

test('escolher(0) devolve passagem e passagem de celular', () => {
  const v = criarVisita(novo(), 'a');
  const e = v.escolher(0);
  assert.deepEqual(e, {
    destino: 'b',
    passagem: 'passagens/a-b.mp4',
    passagemCelular: 'passagens/a-b-m.mp4',
  });
});

test('escolher: passagemCelular cai na passagem quando ausente', () => {
  const r = novo();
  delete r.paradas.a.saidas[0].passagem_celular;
  const e = criarVisita(r, 'a').escolher(0);
  assert.equal(e.passagemCelular, 'passagens/a-b.mp4');
});

test('escolher sem define mantém o tipo; índice inválido lança erro', () => {
  const v = criarVisita(novo(), 'b');
  v.escolher(0);
  assert.equal(v.tipo, null);
  assert.equal(v.atual, 'mesa');
  assert.throws(() => v.escolher(3));
  assert.throws(() => v.escolher(-1));
});

test('recursosSeguintes: passagem normal, sem repetir, com prefixo de mídia', () => {
  assert.deepEqual(recursosSeguintes(novo(), 'a', false), [
    '/assets/visita-minima/passagens/a-b.mp4',
    '/assets/visita-minima/cenas/b.webp',
  ]);
});

test('recursosSeguintes: celular usa passagem_celular', () => {
  assert.deepEqual(recursosSeguintes(novo(), 'a', true), [
    '/assets/visita-minima/passagens/a-b-m.mp4',
    '/assets/visita-minima/cenas/b.webp',
  ]);
});

test('recursosSeguintes: celular cai na passagem normal se não houver', () => {
  const r = novo();
  delete r.paradas.a.saidas[0].passagem_celular;
  assert.deepEqual(recursosSeguintes(r, 'a', true), [
    '/assets/visita-minima/passagens/a-b.mp4',
    '/assets/visita-minima/cenas/b.webp',
  ]);
});

test('recursosSeguintes: inclui vídeo e áudio da fala do destino', () => {
  const r = novo();
  r.paradas.b.fala.video = 'falas/b.webm';
  r.paradas.b.fala.audio = 'falas/b.mp3';
  assert.deepEqual(recursosSeguintes(r, 'a', false), [
    '/assets/visita-minima/passagens/a-b.mp4',
    '/assets/visita-minima/cenas/b.webp',
    '/assets/visita-minima/falas/b.webm',
    '/assets/visita-minima/falas/b.mp3',
  ]);
});

test('recursosSeguintes: parada sem saídas dá lista vazia; id inexistente lança', () => {
  assert.deepEqual(recursosSeguintes(novo(), 'mesa', false), []);
  assert.throws(() => recursosSeguintes(novo(), 'x', false));
});

test('paradaQueEscolheTipo: a pergunta de caminho que define o tipo; sem ela, o início', () => {
  const r = novo();
  assert.equal(paradaQueEscolheTipo(r), 'a');
  for (const s of r.paradas.a.saidas) s.define = null;
  assert.equal(paradaQueEscolheTipo(r), 'a'); // início do primeiro módulo
  const r2 = novo();
  r2.modulos[0].inicio = 'b';
  r2.paradas.a.pergunta = undefined;
  assert.equal(paradaQueEscolheTipo(r2), 'b');
});
