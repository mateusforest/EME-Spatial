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

test('recursosSeguintes: no Safari (hevc) pré-carrega o video_hevc, nos outros o video', () => {
  const r = novo();
  Object.assign(r.paradas.b.fala, { video: 'falas/b.webm', video_hevc: 'falas/b.mov', audio: 'falas/b.m4a' });
  const fora = recursosSeguintes(r, 'a', false);
  assert.ok(fora.includes('/assets/visita-minima/falas/b.webm'));
  assert.ok(!fora.includes('/assets/visita-minima/falas/b.mov'));
  const safari = recursosSeguintes(r, 'a', false, { hevc: true });
  assert.ok(safari.includes('/assets/visita-minima/falas/b.mov'));
  assert.ok(!safari.includes('/assets/visita-minima/falas/b.webm'));
  assert.ok(safari.includes('/assets/visita-minima/falas/b.m4a'));
});

test('recursosSeguintes: o video_alfa vale para todo navegador e vem no lugar do WebM e do HEVC', () => {
  const r = novo();
  Object.assign(r.paradas.b.fala, { video: 'falas/b.webm', video_hevc: 'falas/b.mov', video_alfa: 'falas/b-alfa.mp4', audio: 'falas/b.m4a' });
  for (const hevc of [false, true]) {
    const l = recursosSeguintes(r, 'a', false, { hevc });
    assert.ok(l.includes('/assets/visita-minima/falas/b-alfa.mp4'));
    assert.ok(!l.includes('/assets/visita-minima/falas/b.webm') && !l.includes('/assets/visita-minima/falas/b.mov'));
    assert.ok(l.includes('/assets/visita-minima/falas/b.m4a'));
  }
});

test('recursosSeguintes: celular pode ser uma função da cena de destino', () => {
  const vistas = [];
  const lista = recursosSeguintes(novo(), 'a', (cena) => { vistas.push(cena.img); return true; });
  assert.ok(lista.includes('/assets/visita-minima/passagens/a-b-m.mp4'));
  assert.ok(vistas.includes('cenas/b.webp'));
  assert.ok(recursosSeguintes(novo(), 'a', () => false).includes('/assets/visita-minima/passagens/a-b.mp4'));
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

test('recursosSeguintes: pré-carrega o filme da parada de destino, em pé ou deitado conforme a tela', () => {
  const r = novo();
  Object.assign(r.paradas.b.fala, { video_cena: 'filme/b.mp4', video_cena_celular: 'filme/b-m.mp4', audio: 'filme/b.m4a' });
  const deitado = recursosSeguintes(r, 'a', false);
  assert.ok(deitado.includes('/assets/visita-minima/filme/b.mp4'));
  assert.ok(!deitado.includes('/assets/visita-minima/filme/b-m.mp4'));
  const emPe = recursosSeguintes(r, 'a', true, { emPe: true });
  assert.ok(emPe.includes('/assets/visita-minima/filme/b-m.mp4'));
  assert.ok(!emPe.includes('/assets/visita-minima/filme/b.mp4'));
  assert.ok(emPe.includes('/assets/visita-minima/filme/b.m4a'));
});
