// Visita 360° do Residencial Atlântico: o manifesto bate com os arquivos publicados e a página traz o essencial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'visitar', 'residencial-atlantico', '360');
const dados = JSON.parse(readFileSync(join(raiz, 'pontos.json'), 'utf8'));
const html = readFileSync(join(raiz, 'index.html'), 'utf8');
const nomes = Object.keys(dados.pontos);

test('todo panorama do manifesto existe em disco, em todos os tamanhos anunciados', () => {
  const faltando = [];
  for (const [nome, p] of Object.entries(dados.pontos)) {
    for (const [hora, luzes] of Object.entries(p.horas)) {
      for (const luz of luzes) {
        for (const tam of Object.keys(dados.tamanhos)) {
          const arq = join(raiz, 'img', tam, `${nome}__${hora}__${luz}.webp`);
          if (!existsSync(arq) || statSync(arq).size < 2000) faltando.push(`${tam}/${nome}__${hora}__${luz}`);
        }
      }
    }
  }
  assert.deepEqual(faltando, []);
});

test('cada ponto tem a luz acesa em toda hora que anuncia, e a hora é uma das do manifesto', () => {
  for (const [nome, p] of Object.entries(dados.pontos)) {
    assert.ok(Object.keys(p.horas).length > 0, nome);
    for (const [hora, luzes] of Object.entries(p.horas)) {
      assert.ok(dados.horas.includes(hora), `${nome}: ${hora}`);
      assert.ok(luzes.includes('on'), `${nome}: ${hora} sem luz acesa`);
      for (const l of luzes) assert.ok(l === 'on' || l === 'off', `${nome}: ${l}`);
    }
  }
});

test('ordem, grupos e marcas só apontam para pontos que existem', () => {
  assert.deepEqual([...dados.ordem].sort(), [...nomes].sort());
  const grupos = dados.grupos.map(g => g.id);
  for (const [nome, p] of Object.entries(dados.pontos)) {
    assert.ok(p.nome && grupos.includes(p.grupo), nome);
    for (const m of p.marcas) {
      assert.ok(dados.pontos[m.para], `${nome} -> ${m.para}`);
      assert.notEqual(m.para, nome);
      assert.ok(m.yaw >= -180 && m.yaw <= 180 && m.pitch >= -90 && m.pitch <= 90, `${nome} -> ${m.para}`);
    }
  }
});

test('só o apartamento tem luz interna e ponto na planta, e os pontos caem dentro da planta', () => {
  for (const [nome, p] of Object.entries(dados.pontos)) {
    const temOff = Object.values(p.horas).some(l => l.includes('off'));
    if (p.grupo !== 'apto') { assert.equal(temOff, false, nome); assert.equal(p.planta, undefined, nome); continue; }
    assert.ok(Array.isArray(p.planta), nome);
    for (const v of p.planta) assert.ok(v > 0.02 && v < 0.98, `${nome}: ${p.planta}`);
  }
  assert.ok(existsSync(join(raiz, 'planta.webp')));
});

test('a página carrega seus arquivos, não é indexada e avisa que a perspectiva é ilustrativa', () => {
  for (const arq of ['passeio.css', 'passeio.js', 'vendor/pannellum.js', 'vendor/pannellum.css', 'vendor/COPYING']) {
    assert.ok(existsSync(join(raiz, arq)), arq);
  }
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /Perspectiva ilustrativa/);
  assert.match(html, /href="\.\.\/"/);
  assert.match(html, /role="switch"/);
});
