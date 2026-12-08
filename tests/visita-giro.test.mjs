import test from 'node:test';
import assert from 'node:assert/strict';
import {
  limitesGiro, posInicial, arrastar, reajustar, ancoraNaTela, escolherTransicao, ESPERA_MAX_MS,
  limitesDaCena, retanguloCena, retanguloPassagem, usarMiolo,
} from '../tools/visita-guiada/core/giro.mjs';

const perto = (a, b) => Math.abs(a - b) < 0.01;
const cel = { imgW: 1920, imgH: 1080, telaW: 375, telaH: 812 };

test('limites no celular, largo', () => {
  const l = limitesGiro({ ...cel, modo: 'largo' });
  assert.ok(perto(l.escala, 0.7519));
  assert.ok(perto(l.maxX, 534.28));
  assert.ok(perto(l.maxY, 0));
});

test('limites no desktop, largo e zoom', () => {
  const d = { imgW: 1920, imgH: 1080, telaW: 1280, telaH: 720 };
  assert.equal(limitesGiro({ ...d, modo: 'largo' }).maxX, 0);
  const z = limitesGiro({ ...d, modo: 'zoom' });
  assert.ok(perto(z.escala, 0.8333));
  assert.ok(perto(z.maxX, 160));
  assert.ok(perto(z.maxY, 90));
  assert.equal(limitesGiro({ imgW: 3840, imgH: 1080, telaW: 1280, telaH: 720, modo: 'largo' }).maxX, 640);
});

test('arrastar limita nos dois eixos', () => {
  const lim = limitesGiro({ ...cel, modo: 'largo' });
  assert.equal(arrastar({ x: 0, y: 0 }, -9999, 0, lim).x, -lim.maxX);
  assert.equal(arrastar({ x: 0, y: 0 }, 9999, 0, lim).x, lim.maxX);
  assert.equal(arrastar({ x: 0, y: 0 }, 0, 500, lim).y, lim.maxY);
});

test('reajustar traz a posição para dentro dos novos limites', () => {
  const lim = limitesGiro({ imgW: 1920, imgH: 1080, telaW: 1280, telaH: 720, modo: 'zoom' });
  assert.equal(reajustar({ x: 500, y: 0 }, lim).x, 160);
  assert.equal(reajustar({ x: -500, y: 999 }, lim).x, -160);
  assert.equal(reajustar({ x: -500, y: 999 }, lim).y, 90);
});

test('posInicial centraliza o foco, limitado', () => {
  const lim = limitesGiro({ ...cel, modo: 'largo' });
  assert.equal(posInicial(0.5, lim, cel).x, 0);
  assert.equal(posInicial(0.5, lim, cel).y, 0);
  assert.equal(posInicial(0, lim, cel).x, lim.maxX);
  assert.equal(posInicial(1, lim, cel).x, -lim.maxX);
  const p = posInicial(0.6, lim, cel);
  assert.ok(perto(p.x, -0.1 * 1920 * lim.escala));
});

test('âncora no centro fica visível', () => {
  const lim = limitesGiro({ ...cel, modo: 'largo' });
  const a = ancoraNaTela({ x: 0.5, y: 0.9, altura: 0.5 }, { x: 0, y: 0 }, lim, cel);
  assert.equal(a.left, cel.telaW / 2);
  assert.equal(a.visivel, true);
  assert.equal(a.lado, null);
  assert.ok(perto(a.altura, 0.5 * 1080 * lim.escala));
  assert.ok(perto(a.top, cel.telaH / 2 - 1080 * lim.escala / 2 + 0.9 * 1080 * lim.escala));
});

test('âncora fora da tela no celular depois de arrastar', () => {
  const lim = limitesGiro({ ...cel, modo: 'largo' });
  const pos = arrastar({ x: 0, y: 0 }, -9999, 0, lim);
  const e = ancoraNaTela({ x: 0.1, y: 0.9, altura: 0.5 }, pos, lim, cel);
  assert.equal(e.visivel, false);
  assert.equal(e.lado, 'esquerda');
  const pd = arrastar({ x: 0, y: 0 }, 9999, 0, lim);
  const d = ancoraNaTela({ x: 0.9, y: 0.9, altura: 0.5 }, pd, lim, cel);
  assert.equal(d.visivel, false);
  assert.equal(d.lado, 'direita');
});

test('escolherTransicao', () => {
  assert.equal(ESPERA_MAX_MS, 4000);
  assert.equal(escolherTransicao({ temPassagem: false }), 'esmaecer');
  assert.equal(escolherTransicao({ reduzirMovimento: true }), 'esmaecer');
  assert.equal(escolherTransicao({ temPassagem: true, pronta: false, esperouMs: 3999 }), 'esperar');
  assert.equal(escolherTransicao({ temPassagem: true, pronta: false, esperouMs: 4000 }), 'esmaecer');
  assert.equal(escolherTransicao({ temPassagem: true, pronta: true }), 'passagem');
});

// Revisão final: passagem com erro, tamanho da passagem pela proporção do vídeo e quando usar o "-m" do celular.

test('escolherTransicao: passagem com erro vira esmaecimento na hora, sem esperar 4 s', () => {
  assert.equal(escolherTransicao({ temPassagem: true, pronta: false, esperouMs: 0, falhou: true }), 'esmaecer');
  assert.equal(escolherTransicao({ temPassagem: true, pronta: false, esperouMs: 0, falhou: false }), 'esperar');
});

const cena169 = { w: 1920, h: 1080, giro: 'zoom', foco: 0.5 };
const quadro = (cena, telaW, telaH) => {
  const lim = limitesDaCena(cena, telaW, telaH);
  const dims = { imgW: cena.w, imgH: cena.h, telaW, telaH };
  return { lim, dims, pos: posInicial(cena.foco, lim, dims) };
};

test('limitesDaCena: "zoom" só quando o "largo" deixa girar menos de 80 px', () => {
  assert.equal(limitesDaCena(cena169, 375, 812).escala, limitesGiro({ imgW: 1920, imgH: 1080, telaW: 375, telaH: 812, modo: 'largo' }).escala);
  assert.ok(perto(limitesDaCena(cena169, 1280, 800).escala, 1.25 * 800 / 1080));
  assert.equal(limitesDaCena({ ...cena169, giro: 'largo' }, 1280, 800).escala, 800 / 1080);
});

test('retanguloPassagem: vídeo 16:9 numa cena 16:9 fica exatamente no retângulo da cena', () => {
  for (const [w, h] of [[375, 812], [1280, 800], [1024, 768]]) {
    const { lim, dims, pos } = quadro(cena169, w, h);
    assert.deepEqual(retanguloPassagem({ w: 1920, h: 1080 }, dims, lim, pos), retanguloCena(dims, lim, pos));
  }
});

test('retanguloPassagem: numa cena mais larga, o vídeo mantém a proporção e fica no meio da cena', () => {
  const larga = { w: 3840, h: 1080, giro: 'zoom', foco: 0.5 };
  const { lim, dims } = quadro(larga, 1280, 800);
  const pos = { x: -120, y: 0 };
  const v = retanguloPassagem({ w: 1920, h: 1080 }, dims, lim, pos);
  const c = retanguloCena(dims, lim, pos);
  assert.ok(perto((v.width - 1) / (v.height - 1), 1920 / 1080));
  assert.equal(v.height, c.height);
  assert.ok(perto(v.left + v.width / 2, c.left + c.width / 2));
  assert.ok(perto(v.left + v.width / 2, 1280 / 2 + pos.x));
  assert.deepEqual(retanguloPassagem({ w: 0, h: 0 }, dims, lim, pos), c); // sem metadados ainda: o retângulo da cena
});

// Pulo de zoom no corte do último quadro da passagem para a cena (0 = sem pulo).
function pulo(telaW, telaH) {
  const { lim, dims, pos } = quadro(cena169, telaW, telaH);
  if (usarMiolo(cena169, lim, telaW)) return Math.max(telaW / 720, telaH / 1080) / lim.escala - 1; // -m 720×1080 em cover
  const v = retanguloPassagem({ w: 1920, h: 1080 }, dims, lim, pos);
  const c = retanguloCena(dims, lim, pos);
  return Math.max(Math.abs(v.width / c.width - 1), Math.abs(v.left - c.left), Math.abs(v.top - c.top));
}

test('usarMiolo: o -m só quando a tela mostra no máximo o miolo da cena; sem pulo nos quatro tamanhos', () => {
  const { lim } = quadro(cena169, 375, 812);
  assert.equal(usarMiolo(cena169, lim, 375), true);
  for (const [w, h] of [[768, 1024], [800, 820], [1280, 800]]) assert.equal(usarMiolo(cena169, quadro(cena169, w, h).lim, w), false, `${w}×${h}`);
  for (const [w, h] of [[375, 812], [768, 1024], [800, 820], [1280, 800]]) assert.ok(Math.abs(pulo(w, h)) < 1e-9, `${w}×${h}: ${pulo(w, h)}`);
  // o que o -m em cover daria a 768×1024 e 800×820 (a regra antiga, tela em pé): 12,5% e 46%
  const antigo = (w, h) => Math.max(w / 720, h / 1080) / quadro(cena169, w, h).lim.escala - 1;
  assert.ok(perto(antigo(768, 1024), 0.125));
  assert.ok(antigo(800, 820) > 0.46);
});

// Filme da parada (video_cena).
import { filmeEmPe, filmeDaFala } from '../tools/visita-guiada/core/giro.mjs';

test('filmeEmPe: celular e tablet em pé sim; quadrado, deitado e medida zero não', () => {
  assert.equal(filmeEmPe(375, 812), true);
  assert.equal(filmeEmPe(768, 1024), true);
  assert.equal(filmeEmPe(800, 1000), true);
  assert.equal(filmeEmPe(900, 1000), false);
  assert.equal(filmeEmPe(1280, 720), false);
  assert.equal(filmeEmPe(812, 375), false);
  assert.equal(filmeEmPe(0, 0), false);
});

test('filmeDaFala: em pé usa o video_cena_celular cobrindo a tela; sem ele, ou deitado, o video_cena', () => {
  const f = { video_cena: 'filme/a.mp4', video_cena_celular: 'filme/a-m.mp4' };
  assert.deepEqual(filmeDaFala(f, true), { src: 'filme/a-m.mp4', cobrir: true });
  assert.deepEqual(filmeDaFala(f, false), { src: 'filme/a.mp4', cobrir: false });
  assert.deepEqual(filmeDaFala({ video_cena: 'filme/a.mp4' }, true), { src: 'filme/a.mp4', cobrir: false });
  assert.equal(filmeDaFala({ texto: 'só texto' }, true), null);
  assert.equal(filmeDaFala(undefined, true), null);
});

import { passoDoFilme, trechoBaixado, ESPERAS_FILME, SALTO_FILME_S } from '../tools/visita-guiada/core/giro.mjs';

test('passoDoFilme: perto da voz anda no passo normal', () => {
  assert.equal(passoDoFilme(0), 1);
  assert.equal(passoDoFilme(0.03), 1);
  assert.equal(passoDoFilme(-0.1), 1); // dentro da folga, não mexe no passo
});

test('passoDoFilme: fora da folga, freia se está adiantado e acelera se está atrasado', () => {
  assert.equal(passoDoFilme(0.2), 0.94);
  assert.equal(passoDoFilme(-0.2), 1.06);
});

test('passoDoFilme: depois que começou a acertar, só volta ao normal bem perto (não fica trocando)', () => {
  assert.equal(passoDoFilme(0.1, 0.94), 0.94);
  assert.equal(passoDoFilme(-0.08, 1.06), 1.06);
  assert.equal(passoDoFilme(0.03, 0.94), 1);
  assert.equal(passoDoFilme(-0.03, 1.06), 1);
});

test('trechoBaixado: só quando uma faixa cobre o trecho inteiro', () => {
  assert.equal(trechoBaixado([[0, 10]], 4, 5), true);
  assert.equal(trechoBaixado([[0, 4.5]], 4, 5), false);
  assert.equal(trechoBaixado([[0, 2], [6, 9]], 4, 5), false);
  assert.equal(trechoBaixado([[0, 2], [3.98, 9]], 4, 5), true); // o navegador arredonda o começo da faixa
  assert.equal(trechoBaixado([], 0, 1), false);
});

test('limites da espera pelo filme: poucas esperas por fala e salto só quando está longe', () => {
  assert.ok(ESPERAS_FILME >= 2 && ESPERAS_FILME <= 4);
  assert.ok(SALTO_FILME_S >= 0.5);
});

import { COLCHAO_S, COLCHAO_MS, ESPERA_MAX_MS as ESPERA_DA_VOZ_MS } from '../tools/visita-guiada/core/giro.mjs';

test('folga depois do engasgo: cabe dentro da espera máxima da voz', () => {
  assert.ok(COLCHAO_S >= 1);
  assert.ok(COLCHAO_MS < ESPERA_DA_VOZ_MS); // senão a voz desistiria do filme antes de ele tentar voltar
});
