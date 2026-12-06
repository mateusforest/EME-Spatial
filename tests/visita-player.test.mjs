// Partes puras do player (sem DOM na hora de importar).
import test from 'node:test';
import assert from 'node:assert/strict';
import { precisaHevc } from '../tools/visita-guiada/player/fala.js';
import { textoReais } from '../tools/visita-guiada/player/mesa-campos.js';

test('precisaHevc: Safari e todo navegador do iPhone/iPad; Chrome, Edge, Firefox e Android não', () => {
  const ua = {
    iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1',
    chromeIphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1',
    safariMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15',
    chromeMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
    firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
    android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  };
  assert.equal(precisaHevc(ua.iphone, 5), true);
  assert.equal(precisaHevc(ua.chromeIphone, 5), true);
  assert.equal(precisaHevc(ua.safariMac, 0), true);
  assert.equal(precisaHevc(ua.chromeMac, 5), true); // iPad com "site para computador": Macintosh + toque
  assert.equal(precisaHevc(ua.chromeMac, 0), false);
  for (const k of ['edge', 'firefox', 'android']) assert.equal(precisaHevc(ua[k], 0), false, k);
});

test('textoReais: inteiro sem centavos; com centavos, sempre duas casas', () => {
  assert.equal(textoReais(300000), '300.000');
  assert.equal(textoReais(300000.5), '300.000,50');
  assert.equal(textoReais(25000.05), '25.000,05');
  assert.equal(textoReais(0), '0');
});
