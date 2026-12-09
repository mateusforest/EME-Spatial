// Cenário Apartamento do palco 3D do Residencial Atlântico: dados no referencial local e navegação.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EIXO_X, lajeLocal, PONTOS, pontoPor, daPraVoar } from '../tools/residencial-atlantico/palco/apartamento/pontos.js';
import { plateHalf } from '../tools/residencial-atlantico/src/tower.js';

test('laje do Final 01 fica do lado de cá do eixo e chega à borda da laje', () => {
  const laje = lajeLocal();
  assert.ok(laje.length > 10);
  for (const [x] of laje) assert.ok(x <= EIXO_X + 1e-6, `x ${x} passa do eixo ${EIXO_X}`);
  const maisLonge = Math.max(...plateHalf().map(([x]) => x));
  assert.ok(Math.abs(Math.min(...laje.map(([x]) => x)) - (EIXO_X - maisLonge)) < 1e-9);
});

test('pontos de caminhada em metros, dentro do apartamento', () => {
  assert.equal(PONTOS.length, 7);
  const living = PONTOS.find((p) => p.id === 'living');
  assert.ok(Math.abs(living.x - 285 / 46.2) < 1e-9);
  assert.ok(Math.abs(living.z - 318 / 46.2) < 1e-9);
  for (const p of PONTOS) assert.ok(p.x > 0 && p.x < EIXO_X && p.z > 0 && p.z < 1100 / 46.2, p.id);
  for (const p of PONTOS) assert.equal(typeof p.yaw, 'number');
});

test('ambiente desconhecido cai no living', () => {
  assert.equal(pontoPor('xyz').id, 'living');
  assert.equal(pontoPor('cozinha').id, 'cozinha');
});

import { arrastar, interpolar, PITCH_MAX } from '../tools/residencial-atlantico/palco/apartamento/olhar.js';

test('arrastar gira a cabeça e trava o pitch em ±60°', () => {
  assert.equal(PITCH_MAX, Math.PI / 3);
  assert.equal(arrastar({ yaw: 0, pitch: 0 }, 0, -10000).pitch, -Math.PI / 3);
  assert.equal(arrastar({ yaw: 0, pitch: 0 }, 0, 10000).pitch, Math.PI / 3);
  const r = arrastar({ yaw: 1, pitch: 0 }, 100, 0);
  assert.ok(r.yaw > 1, 'arrastar o mundo para a direita gira a vista para a esquerda (yaw aumenta), como no Street View');
});

test('interpolar vai pelo menor ângulo e chega exatamente ao destino', () => {
  const meio = interpolar({ x: 0, z: 0, yaw: 3.0 }, { x: 2, z: 4, yaw: -3.0 }, 0.5);
  assert.ok(Math.abs(Math.abs(meio.yaw) - Math.PI) < 0.3, `yaw ${meio.yaw} deveria passar perto de ±π`);
  assert.ok(Math.abs(meio.x - 1) < 1e-9 && Math.abs(meio.z - 2) < 1e-9);
  const fim = interpolar({ x: 0, z: 0, yaw: 3.0 }, { x: 2, z: 4, yaw: -3.0 }, 1);
  assert.deepEqual([fim.x, fim.z], [2, 4]);
  assert.ok(Math.abs(Math.atan2(Math.sin(fim.yaw - -3.0), Math.cos(fim.yaw - -3.0))) < 1e-9);
  assert.deepEqual(interpolar({ x: 1, z: 1, yaw: 0 }, { x: 5, z: 5, yaw: 1 }, 0), { x: 1, z: 1, yaw: 0 });
});

test('voa só dentro da área social aberta; entre cômodos fechados, corta', () => {
  assert.equal(daPraVoar('living', 'jantar'), true);
  assert.equal(daPraVoar('sacada', 'cozinha'), true);
  assert.equal(daPraVoar('cozinha', 'suite1'), false);
  assert.equal(daPraVoar('suite1', 'suite2'), false);
  assert.equal(daPraVoar('suite2', 'suite2'), true);
});
