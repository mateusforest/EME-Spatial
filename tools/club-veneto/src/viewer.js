// Visita 3D do Residencial Club Vêneto: duas torres montadas a partir da planta do pavimento tipo,
// clube de lazer na esquina e garagens cobertas, com a luz do sol calculada para Vacaria, RS.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sunPosition, localToUtcMs, sunTimes, compassName } from '../../bernardi-feliciano/src/solar.js';
import { PLAN, FOOT, UNITS, TIPOS, PE_DIREITO, inside, centroid, ESTOQUE } from './site.js';

import { lounge, palmCrown, poolMaps } from './pool.js';
import { decoratedLiving, livingView } from './decorated-living.js';
import { furnishUnit } from './furniture.js';

const LAT = -28.512, LON = -50.934; // Vacaria, RS
const FLOORS = 11;                  // térreo + 10 pavimentos, conforme as perspectivas
const H = PE_DIREITO;
const PW = PLAN.width, PD = PLAN.depth; // 21,52 m (fundo do terreno) × 18,93 m (frente para a rua)
// Implantação aproximada pelas perspectivas. O terreno é desenhado com a esquina em x = 0 e depois
// espelhado (mundo x = LOT_W - x), para o clube ficar na esquina da direita de quem olha da rua, como nas imagens.
// O Bloco A é montado espelhado para que, depois do espelho do terreno, fique igual à planta.
const LOT_W = 88;
const TOWER_A = { x: 24, z: -4, mirror: true }, TOWER_B = { x: 63, z: -4, mirror: false };
// Orientação ilustrativa até a confirmação do endereço: a rua da frente fica ao norte do terreno.
const NORTH = new THREE.Vector3(0, 0, 1), EAST = new THREE.Vector3(-1, 0, 0);
const coarse = matchMedia('(pointer:coarse)').matches || Math.max(screen.width, screen.height) < 900;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// planta (px fundo, py frente) → coordenadas do terreno (antes do espelho)
const toLot = (T, px, py, y = 0) => new THREE.Vector3(T.x + (T.mirror ? PD - py : py), y, T.z - px);
const toScene = v => new THREE.Vector3(LOT_W - v.x, v.y, v.z);

let seed = 11;
const rnd = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;

// ---------------------------------------------------------------- construção por caixas coloridas
const _c = new THREE.Color();
function paint(g, color, k = 1) {
  _c.set(color).multiplyScalar(k);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function box(list, x0, x1, y0, y1, z0, z1, color) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0) || 0.01, Math.abs(y1 - y0) || 0.01, Math.abs(z1 - z0) || 0.01);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  list.push(paint(g, color)); return g;
}
const merge = list => { const g = mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x)); list.forEach(x => x.dispose()); return g; };
// caixa em coordenadas da planta (px0..px1 × py0..py1), local à torre
function pbox(list, T, px0, px1, py0, py1, y0, y1, color) {
  const a = toLot(T, px0, py0), b = toLot(T, px1, py1);
  return box(list, Math.min(a.x, b.x) - T.x, Math.max(a.x, b.x) - T.x, y0, y1, Math.min(a.z, b.z) - T.z, Math.max(a.z, b.z) - T.z, color);
}

// janelas da planta presas à aresta mais próxima do contorno
// Limites dos painéis verticais voltados para a rua.
const SINGLE_END = 7.2, PAIR_START = 9.6;
const EDGES = FOOT.flatMap((a, i) => {
  const b = FOOT[(i + 1) % FOOT.length];
  if (a[0] !== 0 || b[0] !== 0) return [[a, b]];
  const cuts = [a[1], SINGLE_END, PAIR_START, b[1]].sort((u, v) => u - v);
  return cuts.slice(1).map((end, j) => [[0, cuts[j]], [0, end]]);
});
const WIN = (() => {
  const out = EDGES.map(() => []);
  for (const [x, y, dir, w, h, sill] of PLAN.windows) {
    let best = -1, bd = 1.3;
    EDGES.forEach(([a, b], i) => {
      const horiz = a[1] === b[1];
      if ((dir === 'h') !== horiz) return;
      const d = horiz ? Math.abs(y - a[1]) : Math.abs(x - a[0]);
      const along = horiz ? x : y, lo = Math.min(horiz ? a[0] : a[1], horiz ? b[0] : b[1]), hi = Math.max(horiz ? a[0] : a[1], horiz ? b[0] : b[1]);
      if (along < lo - 0.2 || along > hi + 0.2) return;
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0) out[best].push({ c: dir === 'h' ? x : y, w, h, sill });
  }
  return out;
})();
// cores da fachada conforme as perspectivas: cinza claro, com faixas grafite nos cantos e no eixo central
const LIGHT = '#d6d2c9', GRAPH = '#716b64', FRAME = '#b9bab6';
const isDark = ([a, b]) => {
  const xs = [a[0], b[0]], ys = [a[1], b[1]], horiz = a[1] === b[1];
  if (!horiz && a[0] === 0) return Math.max(...ys) <= SINGLE_END || Math.min(...ys) >= PAIR_START;
  if (horiz && Math.min(...xs) >= 10.79 && Math.max(...xs) <= 13.21) return true;                          // saliência central das laterais
  if (!horiz && (a[0] === 10.8 || a[0] === 13.2)) return true;
  if (horiz && Math.max(...xs) <= 1.63) return true;                                                        // cantos da frente
  if (!horiz && a[0] === 1.62) return false;
  if (Math.min(...xs) >= 17.09) return true;                                                                // cantos do fundo
  return false;
};

// fachada e laje de um pavimento; vidros à parte (um por janela, para acender em intensidades diferentes)
// door: trecho [py0, py1] da fachada da frente (x = 0) aberto como porta, para o térreo
const DOOR = [7.75, 11.05];
function floorGeometry(T, door = null, upperLobby = false) {
  const solid = [], glass = [], t = 0.2;
  const outline = upperLobby ? FOOT.flatMap(([x, y], i) => {
    if (x !== 0 || FOOT[(i + 1) % FOOT.length][0] !== 0) return [[x, y]];
    return [[x, y], [0, door[1]], [4.3, door[1]], [4.3, door[0]], [0, door[0]]];
  }) : FOOT;
  const shape = new THREE.Shape(outline.map(([px, py]) => {
    const v = toLot(T, px, py);
    return new THREE.Vector2(v.x - T.x, T.z - v.z);
  }));
  const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
  slab.rotateX(-Math.PI / 2); slab.translate(0, -0.11, 0);
  solid.push(paint(slab, '#b9b7b2'));
  EDGES.forEach(([a, b], i) => {
    const horiz = a[1] === b[1], s0 = horiz ? a[0] : a[1], s1 = horiz ? b[0] : b[1];
    const lo = Math.min(s0, s1), hi = Math.max(s0, s1), fixed = horiz ? a[1] : a[0];
    const mid = horiz ? [(lo + hi) / 2, fixed] : [fixed, (lo + hi) / 2];
    const sign = inside(FOOT, mid[0] + (horiz ? 0 : 0.1), mid[1] + (horiz ? 0.1 : 0)) ? 1 : -1; // +1: dentro fica no sentido positivo
    const dark = isDark([a, b]);
    const color = !horiz && fixed === 0 && hi <= SINGLE_END ? '#39404d' : dark ? GRAPH : LIGHT;
    // pedaço da parede (u ao longo da aresta, n perpendicular: 0 = face externa, positivo = para dentro)
    const part = (u0, u1, n0, n1, y0, y1, col) => {
      if (u1 - u0 < 0.004 || y1 - y0 < 0.004) return;
      const f0 = fixed + sign * n0, f1 = fixed + sign * n1;
      if (horiz) pbox(solid, T, u0, u1, Math.min(f0, f1), Math.max(f0, f1), y0, y1, col);
      else pbox(solid, T, Math.min(f0, f1), Math.max(f0, f1), u0, u1, y0, y1, col);
    };
    const pane = (u0, u1, n, y0, y1) => {
      const f = fixed + sign * n;
      if (horiz) pbox(glass, T, u0, u1, f - 0.01, f + 0.01, y0, y1, '#ffffff');
      else pbox(glass, T, f - 0.01, f + 0.01, u0, u1, y0, y1, '#ffffff');
    };
    let cur = lo;
    let ws = WIN[i].map(w => ({ ...w, a: Math.max(lo, w.c - w.w / 2), b: Math.min(hi, w.c + w.w / 2) }));
    const front = !horiz && a[0] === 0;
    if (door && front && lo < door[1] && hi > door[0]) { ws = ws.filter(w => w.b < door[0] - 0.1 || w.a > door[1] + 0.1); ws.push({ a: Math.max(lo, door[0]), b: Math.min(hi, door[1]), sill: 0.11, h: 2.6, w: door[1] - door[0], door: true }); }
    ws.sort((p, q) => p.a - q.a);
    for (const w of ws) {
      const top = Math.min(H - 0.2, w.sill + w.h);
      if (w.door) { part(cur, w.a, 0, t, 0.11, H - 0.11, color); if (upperLobby) part(w.a, w.b, 0, t, top, H - 0.11, color); cur = w.b; continue; }
      part(cur, w.a, 0, t, 0.11, H - 0.11, color);
      part(w.a, w.b, 0, t, 0.11, w.sill, color);
      part(w.a, w.b, 0, t, top, H - 0.11, color);
      // caixilho de alumínio escuro, de correr, com o vidro recuado
      const fr = 0.05, n = 0.12;
      part(w.a, w.b, n - 0.03, n + 0.03, w.sill, w.sill + fr, FRAME);
      part(w.a, w.b, n - 0.03, n + 0.03, top - fr, top, FRAME);
      part(w.a, w.a + fr, n - 0.03, n + 0.03, w.sill, top, FRAME);
      part(w.b - fr, w.b, n - 0.03, n + 0.03, w.sill, top, FRAME);
      if (w.w >= 1) part((w.a + w.b) / 2 - 0.025, (w.a + w.b) / 2 + 0.025, n - 0.03, n + 0.03, w.sill, top, FRAME);
      pane(w.a + fr, w.b - fr, n + 0.02, w.sill + fr, top - fr);
      // peitoril de pedra
      part(w.a - 0.045, w.b + 0.045, -0.085, n, w.sill - 0.055, w.sill, '#c4c1b9');
      cur = w.b;
    }
    part(cur, hi, 0, t, 0.11, H - 0.11, color);
    if (upperLobby && front) {
      part(lo, Math.min(hi, door[0]), -0.025, 0, -0.11, 0.11, color);
      part(Math.max(lo, door[1]), hi, -0.025, 0, -0.11, 0.11, color);
    } else {
      part(lo, hi, -0.025, 0, -0.11, 0.11, color);
      // Pingadeira com face inferior em sombra nas faixas da frente.
      if (front && dark) part(lo, hi, -0.075, -0.025, -0.09, -0.035, '#585651');
    }
    // Um quadro em relevo envolve o par de janelas de cada andar.
    if (front && lo >= PAIR_START && !door) {
      part(lo, hi, -0.36, 0, -0.11, 0.13, '#393b40');
      part(lo, lo + 0.12, -0.19, 0, 0.12, H - 0.09, GRAPH);
      part(hi - 0.12, hi, -0.19, 0, 0.12, H - 0.09, GRAPH);
    }
    if (!horiz && fixed === 1.62 && hi <= 3.33) part(lo, hi, -0.24, 0, -0.09, 0.1, '#837d75');
    if (horiz && !dark && hi - lo > 3) {
      for (const level of [1.04, 2.13]) part(lo, hi, -0.095, 0, level, level + 0.055, '#797974');
    }
  });
  return { solid: merge(solid), glass: merge(glass) };
}

// interior de um pavimento: paredes da planta
const perimeter = ([x0, y0, x1, y1]) => { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = 0.32;
  return !inside(FOOT, cx - d, cy) || !inside(FOOT, cx + d, cy) || !inside(FOOT, cx, cy - d) || !inside(FOOT, cx, cy + d); };
const INNER = PLAN.walls.filter(r => !perimeter(r));
// térreo: o apartamento final 7 vira a portaria, aberta para o hall
const LOBBY = r => { const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; return cx < 7.45 && cy > 7.25 && cy < 11.7; };
const GROUND = INNER.filter(r => !LOBBY(r));
function interiorGeometry(T, walls = INNER, top = 2.4) {
  const list = [];
  for (const [x0, y0, x1, y1] of walls) pbox(list, T, x0, x1, y0, y1, 0.11, top, '#f1efea');
  return merge(list);
}

// ---------------------------------------------------------------- texturas desenhadas no navegador
function canvasTex(size, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const speckle = (g, s, n, a, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = a * (0.4 + rnd() * 0.6); const r = 0.6 + rnd() * 2.2; g.fillRect(rnd() * s, rnd() * s, r, r); } g.globalAlpha = 1; };
// ruído periódico para as nuvens
function cloudTex() {
  const S = 256, data = new Uint8Array(S * S * 4);
  const hash = (x, y, p) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; let h = x * 374761393 + y * 668265263 + p * 982451653; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi, p), b = hash(xi + 1, yi, p), c = hash(xi, yi + 1, p), d = hash(xi + 1, yi + 1, p);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0, amp = 0.5, f = 4;
    for (let o = 0; o < 5; o++) { v += amp * noise(x / S * f, y / S * f, f); amp *= 0.5; f *= 2; }
    const i = (y * S + x) * 4; data[i] = data[i + 1] = data[i + 2] = Math.min(255, v * 255); data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// cor da luz por temperatura de cor (aproximação de Tanner Helland), em sRGB
function kelvin(k, out) {
  const t = k / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = v => Math.min(255, Math.max(0, v)) / 255;
  return out.setRGB(c(r), c(g), c(b), THREE.SRGBColorSpace);
}

export function startViewer(canvas, { onReady, onUnit, onSun, onHeading, onGarage } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const DPR = devicePixelRatio || 1;
  const PR_HI = Math.min(DPR, coarse ? 1.6 : 1.75);
  let pr = PR_HI;
  renderer.setPixelRatio(pr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // a sombra só é refeita quando o sol ou o andar aberto mudam
  canvas.dataset.renderer = 'webgl';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 1, 1900);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 8; controls.maxDistance = 520;
  // a rodinha do mouse só aproxima depois de clicar no 3D (ou em tela cheia), para não prender a rolagem da página
  const fullView = () => document.fullscreenElement === canvas.closest('.viewer') || !!canvas.closest('dialog[open]');
  controls.enableZoom = false;
  canvas.addEventListener('pointerdown', () => { controls.enableZoom = true; });
  canvas.addEventListener('pointerleave', () => { controls.enableZoom = fullView(); });
  scene.fog = new THREE.Fog(0xcfd8de, 130, 720);

  const sky = new Sky(); sky.scale.setScalar(2500);
  const atmosphere = sky.material.uniforms;
  atmosphere.turbidity.value = 2.1; atmosphere.rayleigh.value = 1.15;
  atmosphere.mieCoefficient.value = 0.003; atmosphere.mieDirectionalG.value = 0.8;
  atmosphere.cloudCoverage.value = 0; // a camada de nuvens já é desenhada separadamente
  const nightSky = new THREE.Color(0x25344b);
  // O céu físico perde radiância após o poente. Mistura contínua com o azul da noite.
  sky.material.fragmentShader = sky.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', `
    vec3 night = mix(vec3(0.039,0.060,0.092),vec3(0.009,0.017,0.035),smoothstep(0.0,0.62,direction.y));
    float daylight = smoothstep(-0.15,0.065,vSunDirection.y);
    gl_FragColor = vec4(mix(night, texColor * 0.78, daylight),1.0);`);
  scene.add(sky);
  // nuvens: camada alta que acompanha a cor do céu
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { map: { value: cloudTex() }, lit: { value: new THREE.Color(1, 1, 1) }, shade: { value: new THREE.Color(0.6, 0.63, 0.7) }, cover: { value: 0.5 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv * 2.2; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 lit; uniform vec3 shade; uniform float cover; varying vec2 vUv; varying vec3 vW;
      void main(){ float n = texture2D(map, vUv).r * 0.7 + texture2D(map, vUv * 3.1 + 0.37).r * 0.3;
        float a = smoothstep(cover, cover + 0.28, n); float d = length(vW.xz - cameraPosition.xz);
        a *= 1.0 - smoothstep(700.0, 1250.0, d);
        vec3 col = mix(lit, shade, smoothstep(cover + 0.1, cover + 0.5, n));
        gl_FragColor = vec4(col, a * 0.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  clouds.position.set(44, 520, -20); clouds.renderOrder = -1; scene.add(clouds);

  // horizonte distante: campos de cima da serra, mata com araucárias e um trecho de cidade ao longe,
  // pintado uma vez num anel a 600 m. Um só objeto no lugar das casas do entorno; a névoa dá a distância.
  const horizon = (() => {
    const W = 2048, Hh = 256, data = new Uint8Array(W * Hh * 4);
    const wave = (x, parts) => parts.reduce((v, [k, a, ph]) => v + a * Math.sin(2 * Math.PI * k * x / W + ph), 0);
    const R = () => rnd() * Math.PI * 2;
    const far = [[2, 14, R()], [5, 9, R()], [11, 5, R()], [23, 2.5, R()]], mid = [[3, 9, R()], [7, 6, R()], [17, 3, R()], [41, 1.6, R()]];
    const crown = [[29, 2.2, R()], [61, 1.6, R()], [131, 1.1, R()], [263, 0.7, R()]];
    const top = new Float32Array(W), kind = new Uint8Array(W * Hh); // 0 vazio, 1 serra, 2 colinas, 3 mata, 4 cidade
    const put = (x, y, k) => { if (x >= 0 && x < W && y >= 0 && y < Hh) { const i = y * W + x; if (kind[i] === 0 || k > kind[i]) kind[i] = k; } };
    for (let x = 0; x < W; x++) {
      const hf = 112 + wave(x, far) * 2.4, hm = 70 + wave(x, mid) * 2, ht = 40 + wave(x, crown) * 2.2;
      for (let y = 0; y < hf; y++) put(x, y, 1);
      for (let y = 0; y < hm; y++) put(x, y, 2);
      for (let y = 0; y < ht; y++) put(x, y, 3);
    }
    // cidade ao longe em dois trechos do horizonte
    for (const [c, span] of [[W * 0.18, 260], [W * 0.63, 170]]) {
      let x = c - span / 2;
      while (x < c + span / 2) { const w = 5 + (rnd() * 11 | 0), h = 52 + rnd() * rnd() * 60 + 24 * Math.cos((x - c) / span * Math.PI); for (let i = 0; i < w; i++) for (let y = 0; y < h; y++) put((x + i) | 0, y | 0, 4); x += w + (rnd() * 3 | 0); }
    }
    // araucárias: tronco fino e copa em taça, acima da mata
    for (let n = 0; n < 150; n++) {
      const x = (rnd() * W) | 0, base = 40 + wave(x, crown) * 2.2 - 4, h = 22 + rnd() * 40, cw = 8 + rnd() * 9;
      for (let y = 0; y < h; y++) put(x, (base + y) | 0, 3);
      for (let l = 0; l < 3; l++) { const yy = base + h - l * 2.2, ww = cw * (1 - l * 0.18); for (let i = -ww; i <= ww; i++) { const dy = Math.abs(i) / ww * 2.5; for (let t = 0; t < 2; t++) put((x + i) | 0, (yy - dy + t) | 0, 3); } }
    }
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const k = kind[y * W + x], i = (y * W + x) * 4; if (!k) continue;
      const haze = [0, 0.66, 0.42, 0.2, 0.5][k], shade = k === 4 ? 0.62 + 0.38 * rnd() : 0.42 + 0.3 * rnd() + 0.08 * Math.sin(x * 0.7 + y);
      data[i] = haze * 255; data[i + 1] = (k === 4 ? 0.5 + shade * 0.5 : shade * 0.5) * 255;
      data[i + 2] = k === 4 && rnd() < 0.09 ? 255 : 0; data[i + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, W, Hh); tex.wrapS = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
    const u = { map: { value: tex }, fogCol: { value: new THREE.Color() }, veg: { value: new THREE.Color(0.2, 0.27, 0.16) }, concrete: { value: new THREE.Color(0.62, 0.6, 0.57) }, lights: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 fogCol; uniform vec3 veg; uniform vec3 concrete; uniform float lights; varying vec2 vUv;
        void main(){ vec4 t = texture2D(map, vUv); if (t.a < 0.5) discard;
          vec3 base = t.g < 0.5 ? veg * (0.55 + t.g * 1.4) : concrete * (0.45 + (t.g - 0.5) * 1.1);
          vec3 col = mix(base, fogCol, t.r) + vec3(0.86, 0.60, 0.34) * t.b * lights * 0.37;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(450, 450, 110, 192, 1, true), mat);
    ring.position.set(44, 110 / 2 - 6, -22); ring.renderOrder = -1; scene.add(ring);
    return {
      setLight(day, golden, night) {
        u.fogCol.value.copy(scene.fog.color);
        u.veg.value.setRGB(0.2, 0.27, 0.16).multiplyScalar(0.035 + 0.965 * day).lerp(tmp.setRGB(0.3, 0.24, 0.14), golden * 0.35);
        u.concrete.value.setRGB(0.62, 0.6, 0.57).multiplyScalar(0.045 + 0.955 * day);
        u.lights.value = night;
      },
    };
  })();

  const sun = new THREE.DirectionalLight(0xfff2de, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 2048 : 4096, coarse ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -66, right: 66, top: 66, bottom: -66, near: 10, far: 420 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  sun.target.position.set(44, 0, -22);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xdfe8f2, 0x8a7864, 0.5);
  scene.add(hemi);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let environmentTimer;
  let envRT = null, envEl = 0, envAz = 0;

  // ---------------------------------------------------------------- materiais
  const vc = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...o });
  const solidMat = vc();
  const plaster = canvasTex(128, (ctx, size) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 3700; i++) {
      const shade = 217 + (i % 35);
      ctx.fillStyle = 'rgb(' + shade + ',' + shade + ',' + shade + ')';
      ctx.fillRect((i * 37 + Math.floor(i / size) * 19) % size, (i * 61 + Math.floor(i / size) * 7) % size, 1, 1);
    }
  });
  const facadeMat = vc({ map: plaster });
  const metalMat = vc({ roughness: 0.32, metalness: 0.55 });
  // vidro: a cor do vértice diz o quanto aquela janela acende à noite
  const glazing = canvasTex(128, (ctx, size) => {
    const sky = ctx.createLinearGradient(0, 0, size * 0.4, size);
    sky.addColorStop(0, '#677b8a'); sky.addColorStop(0.58, '#a2adb0'); sky.addColorStop(1, '#626864');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size * 0.29; x += 3) {
      ctx.fillStyle = x % 2 ? '#c4c1b5' : '#dfd9cc';
      ctx.fillRect(x, 0, 3, size);
    }
  });
  const glassMat = new THREE.MeshStandardMaterial({ map: glazing, emissiveMap: glazing, color: 0xffffff, roughness: 0.16, metalness: 0.32, emissive: 0xffd49a, emissiveIntensity: 0, vertexColors: true });
  glassMat.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;');
  };
  const lobbyMat = new THREE.MeshStandardMaterial({ color: 0x3a3226, roughness: 0.1, metalness: 0.3, emissive: 0xffd9a8, emissiveIntensity: 0.9 });
  const entryGlass = new THREE.MeshPhysicalMaterial({ color: 0xd4dde0, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.23, depthWrite: false, envMapIntensity: 1.6 });
  const ceilMat = new THREE.MeshBasicMaterial({ color: 0xfff1da });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffe2a8, emissiveIntensity: 0 });
  const tiled = (tex, o = {}) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, ...o });
  // grama: manchas grandes de tom, depois milhares de folhinhas em tons de verde e palha
  const grassTex = canvasTex(1024, (g, s) => {
    g.fillStyle = '#5a7140'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) { const r = 60 + rnd() * 160, x = rnd() * s, y = rnd() * s, gr = g.createRadialGradient(x, y, 0, x, y, r); const c = rnd() > 0.5 ? '96,124,66' : '74,96,50'; gr.addColorStop(0, `rgba(${c},.35)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    const cols = ['#4a6332', '#5f7b42', '#6f8a4d', '#3f572b', '#7f9658', '#8f9a5e', '#55703a'];
    g.lineCap = 'round';
    for (let i = 0; i < 52000; i++) { const x = rnd() * s, y = rnd() * s, l = 3 + rnd() * 7, a = -Math.PI / 2 + (rnd() - 0.5) * 1.1; g.strokeStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = 0.45 + rnd() * 0.5; g.lineWidth = 0.8 + rnd() * 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.globalAlpha = 1;
  });
  const asphaltTex = canvasTex(512, (g, s) => { g.fillStyle = '#3f4246'; g.fillRect(0, 0, s, s); speckle(g, s, 30000, 0.5, ['#35383c', '#4b4e52', '#2e3135', '#56595c']); });
  const paverTex = (base, line) => canvasTex(512, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    const n = 8, w = s / n;
    for (let y = 0; y < n * 2; y++) for (let x = 0; x < n; x++) { const v = (rnd() - 0.5) * 16; g.fillStyle = `rgba(${128 + v},${126 + v},${122 + v},0.18)`; g.fillRect(x * w + (y % 2) * w / 2, y * w / 2, w, w / 2); }
    g.strokeStyle = line; g.lineWidth = 2;
    for (let y = 0; y <= n * 2; y++) { g.beginPath(); g.moveTo(0, y * w / 2); g.lineTo(s, y * w / 2); g.stroke(); for (let x = 0; x <= n; x++) { const xx = x * w + (y % 2) * w / 2; g.beginPath(); g.moveTo(xx, y * w / 2); g.lineTo(xx, (y + 1) * w / 2); g.stroke(); } }
    speckle(g, s, 9000, 0.25, ['#000', '#fff']);
  });
  const lotPaver = paverTex('#8f8b84', 'rgba(60,58,54,.55)'), walkPaver = paverTex('#b3afa7', 'rgba(90,86,80,.45)');
  const deckTex = canvasTex(256, (g, s) => { for (let i = 0; i < 16; i++) { const v = (rnd() - 0.5) * 30; g.fillStyle = `rgb(${138 + v},${98 + v * 0.8},${68 + v * 0.6})`; g.fillRect(0, i * s / 16, s, s / 16 - 2); g.fillStyle = '#4a3322'; g.fillRect(0, i * s / 16 + s / 16 - 2, s, 2); } });

  // ---------------------------------------------------------------- terreno (desenhado com a esquina em x = 0 e espelhado)
  const world = new THREE.Group(); world.scale.x = -1; world.position.x = LOT_W; scene.add(world);
  const plane = (w, d, mat, x, y, z, tile) => {
    const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    if (tile) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile); }
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.receiveShadow = true; world.add(m); return m;
  };
  { const g = new THREE.CircleGeometry(440, 96).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 880 / 5, uv.getY(i) * 880 / 5);
    const m = new THREE.Mesh(g, tiled(grassTex)); m.position.set(LOT_W - 44, -0.05, -22); m.receiveShadow = true; world.add(m); }
  plane(860, 10, tiled(asphaltTex, { roughness: 0.9 }), 44, 0.01, 7.5, 5);            // rua da frente
  plane(10, 860, tiled(asphaltTex, { roughness: 0.9 }), -7.5, 0.01, -22, 5);           // rua lateral
  plane(860, 2.6, tiled(walkPaver), 44, 0.12, 1.3, 2);                               // calçadas
  plane(2.6, 860, tiled(walkPaver), -1.3, 0.12, -22, 2);
  plane(860, 2.6, tiled(walkPaver), 44, 0.12, 13.7, 2);
  plane(88, 50, tiled(lotPaver), 44, 0.06, -25, 2.4);                                  // piso intertravado interno
  const parts = [], metal = [];
  // meio-fio e faixas
  box(parts, -386, 474, 0, 0.15, 2.55, 2.7, '#c9c6bf'); box(parts, -386, 474, 0, 0.15, 12.3, 12.45, '#c9c6bf');
  box(parts, -2.7, -2.55, 0, 0.15, -450, 2.6, '#c9c6bf');
  for (let x = -200; x < 300; x += 6) box(parts, x, x + 3, 0.012, 0.02, 7.42, 7.58, '#e6c35a');
  for (let z = -300; z < 0; z += 6) box(parts, -7.58, -7.42, 0.012, 0.02, z, z + 3, '#e6c35a');
  // canteiro com capim ornamental na rua lateral
  for (let z = -60; z < -2; z += 0.9) { const h = 0.5 + rnd() * 0.4; box(parts, -12.9 + rnd() * 0.2, -12.2, 0, h, z, z + 0.7, rnd() > 0.5 ? '#7d8f56' : '#9aa46a'); }
  // muros: frente escura com portões brancos de lâminas, laterais e fundos em concreto
  const gates = [[27, 31.2], [31.55, 34.35], [35, 37.6], [44.5, 50.5], [55.5, 61.5], [72.5, 73.9]];
  let wallStart = 0;
  for (const [left, right] of gates) {
    box(parts, wallStart, left, 0, 2.45, -0.25, 0, '#646069');
    box(parts, left, right, 2.19, 2.45, -0.25, 0, '#726d6a');
    if (left !== 35) {
      for (let y = 0.09; y < 2.17; y += 0.13) box(parts, left, right, y, y + 0.075, -0.13, -0.06, '#e4e0d9');
      for (const post of [left, right - 0.06]) box(parts, post, post + 0.06, 0.06, 2.18, -0.14, -0.05, '#d6d1c9');
    }
    wallStart = right;
  }
  box(parts, wallStart, 88, 0, 2.45, -0.25, 0, '#646069');
  box(parts, 0, 0.25, 0, 2.6, -50, 0, '#c2bfb9'); box(parts, 87.75, 88, 0, 2.6, -50, 0, '#c2bfb9'); box(parts, 0, 88, 0, 2.6, -49.75, -50, '#c2bfb9');
  box(parts, 22.4, 26.95, 0, 2.42, 0, 0.09, '#e6e1d7');
  const signature = new THREE.TextureLoader().load('/assets/club-veneto/logo-club-veneto.png', () => invalidate());
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 0.865), new THREE.MeshBasicMaterial({ map: signature, transparent: true, side: THREE.DoubleSide }));
  plaque.position.set(24.65, 1.15, 0.11); plaque.scale.x = -1; world.add(plaque);
  // clube na esquina: salão em dois pavimentos, terraço, escada e lâminas brancas
  box(parts, 2, 16, 0, 3.4, -11, -3, '#4a4f57');
  box(parts, 2, 10, 3.4, 6.6, -11, -3, '#b9b6b0');
  box(parts, 1.6, 16.4, 6.6, 6.9, -11.4, -2.6, '#eeeeea');
  box(parts, 10, 16, 3.3, 3.5, -11.2, -2.8, '#eeeeea');
  for (let x = 10.2; x < 15.9; x += 0.12) box(parts, x, x + 0.03, 3.5, 4.5, -2.85, -2.8, '#d9d9d6');
  box(parts, 12.2, 13.6, 0, 6.6, -3.1, -2.6, '#f2f1ee'); box(parts, 13.9, 14.3, 0, 6.6, -3.1, -2.6, '#f2f1ee'); box(parts, 14.6, 15, 0, 6.6, -3.1, -2.6, '#f2f1ee');
  for (let i = 0; i < 16; i++) box(parts, 16.1, 17.3, i * 0.21, i * 0.21 + 0.06, -11 + i * 0.28, -10.7 + i * 0.28, '#d8d6d0');
  const clubGlass = [];
  box(clubGlass, 3, 11.5, 0.2, 3.1, -11.05, -11.01, '#fff'); box(clubGlass, 3, 9, 3.7, 6.3, -11.05, -11.01, '#fff');
  box(clubGlass, 3.5, 9.5, 0.4, 2.6, -2.99, -2.95, '#fff'); box(clubGlass, 4, 9, 3.8, 6.2, -2.99, -2.95, '#fff');
  // deck, piscina, cerca viva, quadra de areia e gramado
  plane(15.5, 10.5, tiled(deckTex, { roughness: 0.8 }), 9.25, 0.18, -17.75, 2.4);
  box(parts, 1.5, 17, 0, 0.17, -23, -12.5, '#6c4c34');
  // Margem modular de pedra e lâmina de água ligeiramente rebaixada.
  for (let i=0;i<18;i++) {
    const x=3.1+i*.6;
    for (const z of [-20.30,-15.0]) box(parts,x+.008,x+.592,.18,.30,z,z+.30,'#d7d3c8');
  }
  for (let i=0;i<10;i++) for(const x of [3.1,13.6]) {
    const z=-20+i*.5; box(parts,x,x+.30,.18,.30,z+.007,z+.493,'#d7d3c8');
  }
  const water = new THREE.MeshPhysicalMaterial({...poolMaps(canvasTex),roughness:.23,metalness:.08,clearcoat:.38,clearcoatRoughness:.24,normalScale:new THREE.Vector2(.22,.22)});
  plane(10.2,5,water,8.5,.24,-17.5,2.7);
  box(parts, 17.1, 17.9, .10, .37, -23, -12.5, '#756450');
  box(parts, 1.5, 8.5, 0, 0.08, -40, -24, '#6f8f4f');
  box(parts, 9.2, 17.2, 0, 0.1, -40.5, -24.5, '#d9c7a1');
  for (const z of [-24.5, -32.5, -40.5]) box(parts, 9.2, 17.2, 0.1, 0.12, z - 0.05, z + 0.05, '#ffffff');
  box(parts, 13.15, 13.25, 0.1, 0.12, -40.5, -24.5, '#ffffff');
  box(parts, 9.2, 17.2, 0.9, 0.95, -32.55, -32.45, '#f2f2f2'); box(parts, 9.15, 9.25, 0, 1, -32.55, -32.45, '#777'); box(parts, 17.15, 17.25, 0, 1, -32.55, -32.45, '#777');
  for (const [x, z, c] of [[3, -27, '#c33a2f'], [5.5, -30, '#2f63b8'], [3.5, -34, '#e6c13a'], [6, -36.5, '#c33a2f']]) box(parts, x, x + 1.3, 0, 0.5, z, z + 0.6, c);
  for(const x of [4.0,5.34,6.68,8.02]) lounge(x,-13.57,(g,c)=>parts.push(paint(g,c)));
  // Banco comprido que acompanha a passarela na imagem do deck.
  for(const z of [-21.63,-21.43,-21.23]) box(parts,6.7,11.4,.55,.61,z,z+.18,'#b88459');
  for(const x of [7.0,9.05,11.05]) box(metal,x,x+.07,.18,.55,-21.67,-21.02,'#aba9a1');
  // garagens cobertas com telhas metálicas escuras
  const carport = (x0, x1, z0, z1) => {
    box(metal, x0, x1, 2.55, 2.62, z0, z1, '#4a5563');
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const n = Math.ceil((along ? x1 - x0 : z1 - z0) / 5);
    // Marcação transversal acompanha o sentido de cada fileira coberta.
    const bays=Math.round((along?x1-x0:z1-z0)/2.5);
    for(let i=0;i<=bays;i++){
      const t=i/bays, x=x0+(x1-x0)*t, z=z0+(z1-z0)*t;
      if(along)box(parts,x-.032,x+.032,.071,.075,z0+.12,z1-.12,'#ddd7c6');
      else box(parts,x0+.12,x1-.12,.071,.075,z-.032,z+.032,'#ddd7c6');
    }
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      if (along) box(metal, x0 + (x1 - x0) * k - 0.06, x0 + (x1 - x0) * k + 0.06, 0, 2.55, (z0 + z1) / 2 - 0.06, (z0 + z1) / 2 + 0.06, '#5d636b');
      else box(metal, (x0 + x1) / 2 - 0.06, (x0 + x1) / 2 + 0.06, 0, 2.55, z0 + (z1 - z0) * k - 0.06, z0 + (z1 - z0) * k + 0.06, '#5d636b');
    }
  };
  carport(44, 48.6, -40, -5); carport(50.7, 55.3, -40, -5); carport(57.4, 62, -40, -5);
  carport(20, 87.5, -49.5, -44.5); carport(20, 42.5, -42, -37.5); carport(63.5, 87.5, -42, -37.5);
  carport(82.5, 87.5, -36, -4);
  // postes de luz na rua da frente
  const lamps = [];
  for (let x = -20; x < 120; x += 22) {
    box(metal, x - 0.08, x + 0.08, 0, 7, 2.95, 3.11, '#4b5058'); box(metal, x - 0.05, x + 0.05, 6.9, 7, 3.0, 4.6, '#4b5058');
    box(lamps, x - 0.25, x + 0.25, 6.75, 6.85, 4.2, 4.8, '#fff');
  }
  // arandelas do clube e da portaria
  for (const x of [4, 8, 12]) box(lamps, x, x + 0.15, 2.4, 2.7, -2.98, -2.9, '#fff');
  const site = new THREE.Mesh(merge(parts), solidMat); site.castShadow = site.receiveShadow = true; world.add(site);
  const metalMesh = new THREE.Mesh(merge(metal), metalMat); metalMesh.castShadow = metalMesh.receiveShadow = true; world.add(metalMesh);
  const lampMesh = new THREE.Mesh(merge(lamps), lampMat); world.add(lampMesh);
  const clubGlassMesh = new THREE.Mesh(merge(clubGlass), lobbyMat); world.add(clubGlassMesh);
  // vegetação: árvores de copa irregular, palmeiras junto à piscina
  const leaves = [], trunks = [];
  const tree = (x, z, s) => {
    const tr = new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 2.6 * s, 6); tr.translate(x, 1.3 * s, z); trunks.push(paint(tr, '#5b4636'));
    const greens = ['#4b6a37', '#58793f', '#3f5c2f', '#668546'];
    for (let k=0;k<9;k++) {
      const angle=k*2.4+rnd()*.32, reach=(.55+rnd()*.76)*s;
      const fork=new THREE.Vector3(x,1.85*s,z);
      const crown=new THREE.Vector3(x+Math.cos(angle)*reach,(3+rnd()*1.1)*s,z+Math.sin(angle)*reach);
      const axis=crown.clone().sub(fork);
      const branch=new THREE.CylinderGeometry(.046*s,.095*s,axis.length(),6);
      branch.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize()));
      branch.translate((fork.x+crown.x)/2,(fork.y+crown.y)/2,(fork.z+crown.z)/2); trunks.push(paint(branch,'#695942'));
      for(let j=0;j<3;j++) {
        const tuft=new THREE.IcosahedronGeometry((.49+rnd()*.38)*s,1);
        tuft.scale(1,.82,.92); tuft.rotateY(rnd()*6);
        tuft.translate(crown.x+(rnd()-.5)*s,crown.y+(rnd()-.5)*s,crown.z+(rnd()-.5)*s);
        leaves.push(paint(tuft,greens[(rnd()*4)|0]));
      }
    }
  };
  const palm = (x,z,s) => palmCrown(x,z,s,(g,c)=>leaves.push(paint(g,c)),(g,c)=>trunks.push(paint(g,c)),rnd);
  for(let i=0;i<115;i++) {
    const bush=new THREE.IcosahedronGeometry(.27+rnd()*.11,1);
    bush.scale(.88,1.12,.88); bush.rotateY(rnd()*3); bush.translate(17.5+(rnd()-.5)*.43,.64+rnd()*.35,-22.78+i*.087);
    leaves.push(paint(bush,i%2?'#4b6943':'#567347'));
  }
  for (let i = 0; i < 9; i++) tree(-16 - rnd() * 14, 4 - i * 14, 1 + rnd() * 0.6);
  for (let i = 0; i < 14; i++) tree(-30 + i * 9 + rnd() * 3, 17 + rnd() * 4, 1 + rnd() * 0.5);
  for (let i = 0; i < 8; i++) tree(94 + rnd() * 16, -6 - i * 9, 1.1 + rnd() * 0.6);
  tree(15.5, -36, 1.1); tree(2.5, -38, 0.9);
  palm(2.3, -13.3, 1); palm(16.2, -22, 1.1); palm(7.5, -23.2, 0.9); palm(16.5, -6, 0.8);
  const leafMesh = new THREE.Mesh(merge(leaves), vc({ roughness: 0.95, side: THREE.DoubleSide })); leafMesh.castShadow = true; leafMesh.receiveShadow = true; world.add(leafMesh);
  const trunkMesh = new THREE.Mesh(merge(trunks), solidMat); trunkMesh.castShadow = true; world.add(trunkMesh);
  // tufos de grama só perto do projeto: gramado do clube e faixa de grama do outro lado da rua
  {
    const blade = new THREE.BufferGeometry(), pos = [], col = [];
    for (let b = 0; b < 3; b++) { const a = b / 3 * Math.PI, c = Math.cos(a) * 0.035, sn = Math.sin(a) * 0.035, lean = (b - 1) * 0.05;
      pos.push(-c, 0, -sn, c, 0, sn, lean, 1, lean * 0.5); col.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.92, 0.95, 0.85); }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); blade.computeVertexNormals();
    const areas = [[1.6, 8.4, -39.9, -24.1, 0.08, 55], [-40, 130, 15.2, 24, 0, 9], [-24, -13.2, -60, 12, 0, 9]];
    const total = areas.reduce((n, [x0, x1, z0, z1, , d]) => n + Math.round((x1 - x0) * (z1 - z0) * d), 0);
    const tufts = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }), total);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), cc = new THREE.Color();
    const greens = ['#5c7a3e', '#6d8a49', '#4f6a35', '#7c9452', '#8a9a5a'];
    let i = 0;
    for (const [x0, x1, z0, z1, y, d] of areas) for (let k = Math.round((x1 - x0) * (z1 - z0) * d); k > 0; k--) {
      const h = 0.12 + rnd() * 0.22; v.set(x0 + rnd() * (x1 - x0), y, z0 + rnd() * (z1 - z0));
      q.setFromEuler(e.set((rnd() - 0.5) * 0.3, rnd() * Math.PI, (rnd() - 0.5) * 0.3)); sc.set(1 + rnd(), h, 1 + rnd());
      tufts.setMatrixAt(i, m4.compose(v, q, sc)); tufts.setColorAt(i, cc.set(greens[(rnd() * greens.length) | 0])); i++;
    }
    tufts.receiveShadow = true; world.add(tufts);
  }

  // ---------------------------------------------------------------- torres
  const towers = [TOWER_A, TOWER_B].map(T => {
    const { solid, glass } = floorGeometry(T), ground = floorGeometry(T, DOOR), mezzanine = floorGeometry(T, DOOR, true);
    const g = new THREE.Group(); g.position.set(T.x, 0, T.z); world.add(g);
    const s = new THREE.InstancedMesh(solid, facadeMat, FLOORS - 2);
    for (let i = 2; i < FLOORS; i++) s.setMatrixAt(i - 2, new THREE.Matrix4().makeTranslation(0, i * H, 0));
    s.castShadow = s.receiveShadow = true; g.add(s);
    const first = new THREE.Mesh(mezzanine.solid, facadeMat);
    first.position.y = H; first.castShadow = first.receiveShadow = true; g.add(first);
    const g0 = new THREE.Mesh(ground.solid, facadeMat); g0.castShadow = g0.receiveShadow = true; g.add(g0);
    // térreo por dentro: portaria e hall abertos, paredes dos apartamentos e luz de teto
    const inner = new THREE.Mesh(interiorGeometry(T, GROUND, H - 0.11), solidMat); inner.castShadow = inner.receiveShadow = true; g.add(inner);
    const ceil = []; for (const [px, py] of [[2.2, 9.45], [5, 9.45], [9, 9.45], [12.5, 9.45]]) pbox(ceil, T, px - 0.5, px + 0.5, py - 0.5, py + 0.5, H - 0.14, H - 0.12, '#ffffff');
    g.add(new THREE.Mesh(merge(ceil), ceilMat));
    const pl = new THREE.PointLight(0xffe6c4, 14, 16, 1.6); const lp = toLot(T, 6.5, 9.45, H - 0.5); pl.position.set(lp.x - T.x, lp.y, lp.z - T.z); g.add(pl);
    // vidros por andar: cada janela acende numa intensidade e num tom
    const per = 36;
    const floors = [];
    for (let f = 0; f < FLOORS; f++) {
      const geo = (f === 0 ? ground.glass : f === 1 ? mezzanine.glass : glass).clone(), col = geo.attributes.color, nWin = geo.attributes.position.count / per;
      for (let w = 0; w < nWin; w++) {
        const r = rnd(), k = r < 0.42 ? 0.025 : 0.32 + rnd() * 0.85, cool = rnd() < 0.25;
        for (let v = 0; v < per; v++) col.setXYZ(w * per + v, k * (cool ? 0.82 : 1), k * (cool ? 0.9 : 0.86), k * (cool ? 1.05 : 0.68));
      }
      const m = new THREE.Mesh(geo, glassMat); m.position.y = f * H; g.add(m); floors.push(m);
    }
    // cobertura: laje, platibanda e casa de máquinas sobre o núcleo
    const roof = [];
    const shape = new THREE.Shape(FOOT.map(([px, py]) => { const v = toLot(T, px, py); return new THREE.Vector2(v.x - T.x, -(v.z - T.z)); }));
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false }); slab.rotateX(-Math.PI / 2); slab.translate(0, FLOORS * H - 0.11, 0); roof.push(paint(slab, '#8d8b86'));
    EDGES.forEach(([a, b]) => {
      const dark = isDark([a, b]);
      const single = a[0] === 0 && b[0] === 0 && Math.max(a[1], b[1]) <= SINGLE_END;
      const col = single ? '#39404d' : dark ? GRAPH : LIGHT, top = FLOORS * H + (dark ? 1.05 : 0.55);
      if (a[1] === b[1]) pbox(roof, T, Math.min(a[0], b[0]), Math.max(a[0], b[0]), a[1] - 0.1, a[1] + 0.1, FLOORS * H - 0.11, top, col);
      else pbox(roof, T, a[0] - 0.1, a[0] + 0.1, Math.min(a[1], b[1]), Math.max(a[1], b[1]), FLOORS * H - 0.11, top, col);
    });
    pbox(roof, T, 14.7, 21.5, 7.05, 11.88, FLOORS * H, FLOORS * H + 3.4, GRAPH);
    pbox(roof, T, 15.5, 18, 8, 11, FLOORS * H + 3.4, FLOORS * H + 4.6, '#d6d4cf');
    // entrada: portal branco e vidro em pé-direito duplo na frente, no eixo do hall
    pbox(roof, T, -1.2, -0.1, 7.2, 11.6, 0, 0.14, '#e9e8e4');
    pbox(roof, T, -0.46, 0.05, 3.33, 12.85, 5.37, 5.57, '#eee9df');
    pbox(roof, T, -0.35, 0.05, 11.05, 11.78, 0, 5.38, '#f2eee6');
    for (const py of [11.88, 12.29, 12.70]) pbox(roof, T, -0.38, 0.05, py, py + 0.28, 0, 5.38, '#f4f0e8');
    const lobbyBox = (px0, px1, py0, py1, y0, y1, color) => pbox(roof, T, px0, px1, py0, py1, y0, y1, color);
    lobbyBox(3.8, 4.05, 7.72, 11.1, 0, 5.37, '#ac8a69');
    lobbyBox(1.95, 2.6, 9.75, 10.98, 0.12, 1.03, '#8c674f');
    lobbyBox(0.78, 1.52, 7.82, 8.58, 0.18, 0.63, '#d2c4ad');
    lobbyBox(1.41, 1.55, 7.82, 8.58, 0.63, 1.04, '#c8b8a1');
    for (const py of [7.75, 8.64, 9.55, 10.98]) lobbyBox(-0.15, -0.10, py, py + 0.035, py === 9.55 ? 2.73 : 0.14, 5.36, '#594f47');
    for (const y of [2.72, 4.08]) lobbyBox(-0.16, -0.10, 7.75, 11.05, y, y + 0.035, '#594f47');
    const pendant = [];
    const fixture = toLot(T, 1.8, 9.42);
    for (const tilt of [-0.39, 0.12, 0.43]) {
      const rod = new THREE.BoxGeometry(1.38, 0.045, 0.045);
      rod.rotateZ(tilt); rod.rotateY(tilt * 0.7);
      rod.translate(fixture.x - T.x, 3.67 + tilt * 0.28, fixture.z - T.z);
      pendant.push(paint(rod, '#fff3d6'));
    }
    for (let py = 7.85; py < 11; py += 0.22) lobbyBox(3.75, 3.81, py, py + 0.045, 0.13, 2.8, '#947354');
    lobbyBox(1.9, 2.65, 9.67, 11.02, 1.03, 1.12, '#ded0bc');
    g.add(new THREE.Mesh(merge(pendant), ceilMat));
    const rm = new THREE.Mesh(merge(roof), solidMat); rm.castShadow = rm.receiveShadow = true; g.add(rm);
    // portas de vidro da portaria, abertas para os lados
    const lobby = []; pbox(lobby, T, -0.12, -0.08, 7.7, 8.35, 0.12, 2.7, '#ffffff'); pbox(lobby, T, -0.12, -0.08, 10.45, 11.1, 0.12, 2.7, '#ffffff'); pbox(lobby, T, -0.12, -0.08, 7.7, 11.1, 2.75, 5.3, '#ffffff');
    g.add(new THREE.Mesh(merge(lobby), entryGlass));
    return { T, g, s, floors, rm };
  });

  // pavimento aberto (Bloco A): paredes internas e pisos dos apartamentos, para escolher um apartamento
  const A = towers[0];
  const cutaway = new THREE.Group();
  A.g.add(cutaway);
  cutaway.visible = false;
  const details = [];
  const localPoint = ([px, py]) => {
    const v = toLot(TOWER_A, px, py);
    return new THREE.Vector2(v.x - TOWER_A.x, TOWER_A.z - v.z);
  };
  const base = new THREE.ExtrudeGeometry(new THREE.Shape(FOOT.map(localPoint)), {depth: 0.2, bevelEnabled: false});
  base.rotateX(-Math.PI / 2); base.translate(0, -0.09, 0);
  details.push(paint(base, '#aea697'));
  for (const [x0,y0,x1,y1] of PLAN.walls) pbox(details, TOWER_A,x0,x1,y0,y1,0.11,2.30,'#d1c7b7');
  const towerOrigin = new THREE.Vector3(TOWER_A.x, 0, TOWER_A.z);
  for (const u of UNITS) {
    furnishUnit(u, (...args) => pbox(details, TOWER_A, ...args));
    decoratedLiving(u.final, (x,y) => toLot(TOWER_A,x,y).sub(towerOrigin), (geo,col) => details.push(paint(geo,col)));
  }
  const decor = new THREE.Mesh(merge(details), solidMat);
  decor.castShadow = decor.receiveShadow = true; cutaway.add(decor);

  const unitMeshes = [], labels = [];
  for (const u of UNITS) {
    const pts = u.poly.map(localPoint), type = TIPOS[u.tipo];
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts)); geo.rotateX(-Math.PI/2);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color:type.cor, roughness:1, side:THREE.DoubleSide}));
    m.userData.final = u.final; m.position.y = 0.14; m.receiveShadow = true; cutaway.add(m); unitMeshes.push(m);
    const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(v => new THREE.Vector3(v.x,0.17,-v.y))), new THREE.LineBasicMaterial({color:'#403e38'}));
    cutaway.add(outline);

    const card = document.createElement('canvas'); card.width = 256; card.height = 120;
    const ctx = card.getContext('2d'), tex = new THREE.CanvasTexture(card);
    tex.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, depthTest:false, depthWrite:false, toneMapped:false}));
    badge.userData.final = u.final;
    const c = localPoint(centroid(u.poly));
    badge.position.set(c.x,2.45,-c.y); badge.scale.set(2.85,1.34,1); badge.renderOrder = 5;
    cutaway.add(badge);
    labels.push({badge, draw(active) {
      ctx.clearRect(0,0,256,120);
      ctx.fillStyle = active ? '#fbf1de' : '#272c2f';
      ctx.beginPath(); ctx.roundRect(3,3,250,114,22); ctx.fill();
      ctx.strokeStyle = type.cor; ctx.lineWidth = 7; ctx.stroke();
      ctx.fillStyle = active ? '#272c2f' : '#ffffff'; ctx.textAlign = 'center';
      ctx.font = 'bold 48px sans-serif'; ctx.fillText('Apto ' + floor + u.final,128,54);
      ctx.font = '36px sans-serif'; ctx.fillText(ESTOQUE.unidades[String(floor)+u.final],128,99); tex.needsUpdate = true;
    }});
  }

  // ---------------------------------------------------------------- sol
  let month = 12, day = 21, hour = 18.5;
  const sunDir = new THREE.Vector3(), warm = new THREE.Color(), tmp = new THREE.Color();
  function applySun() {
    if (!apartment) buildPath();
    const { azimuth, elevation } = sunPosition(localToUtcMs(2026, month, day, hour), LAT, LON);
    const az = azimuth * Math.PI / 180, el = elevation * Math.PI / 180;
    sunDir.copy(NORTH).multiplyScalar(Math.cos(el) * Math.cos(az)).addScaledVector(EAST, Math.cos(el) * Math.sin(az)).add(new THREE.Vector3(0, Math.sin(el), 0)).normalize();
    if (apartment) {
      apartment.solar(sunDir,elevation);
      onSun?.({azimuth,elevation,name:compassName(azimuth)});
      return;
    }
    sky.material.uniforms.sunPosition.value.copy(sunDir);
    const S = THREE.MathUtils.smoothstep;
    scene.background = nightSky;
    const day_ = S(elevation, -4, 8), night = 1 - S(elevation, -3, 16), golden = S(elevation, -2, 3) * (1 - S(elevation, 6, 22));
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 220);
    // luz direta: avermelhada e fraca perto do horizonte (mais atmosfera no caminho), branca e forte com o sol alto
    sun.intensity = 1.72 * S(elevation, -1, 7) * (0.8 + 0.2 * S(elevation, 7, 50));
    kelvin(1850 + 3900 * S(elevation, -1, 38), sun.color);
    hemi.groundColor.setRGB(0.54, 0.47, 0.39).multiplyScalar(0.35 + 0.65 * day_);
    hemi.intensity = 0.52 + 0.43 * day_; hemi.color.setRGB(0.47, 0.59, 0.78).lerp(tmp.setRGB(0.84, 0.90, 0.98), day_);
    renderer.toneMappingExposure = 0.84 + 0.05 * day_;
    glassMat.emissiveIntensity = 0.62 * night;
    lampMat.emissiveIntensity = 2.2 * (1 - S(elevation, -2, 6));
    lobbyMat.emissiveIntensity = 0.35 + 0.75 * night;
    // nuvens: brancas de dia, douradas no fim de tarde, escuras à noite
    const u = clouds.material.uniforms;
    warm.setRGB(1, 0.72, 0.52);
    u.lit.value.setRGB(0.95, 0.96, 0.98).lerp(warm, golden).multiplyScalar(0.12 + 0.88 * day_);
    u.shade.value.setRGB(0.6, 0.63, 0.7).lerp(tmp.setRGB(0.55, 0.45, 0.5), golden).multiplyScalar(0.1 + 0.9 * day_);
    scene.fog.color.setRGB(0.55, 0.66, 0.73).lerp(tmp.setRGB(0.92, 0.8, 0.7), golden * 0.6).multiplyScalar(0.12 + 0.88 * day_).lerp(nightSky, 1 - S(elevation, -8, 0));
    horizon.setLight(day_, golden, 1 - S(elevation, -3, 8));
    clearTimeout(environmentTimer);
    if (!envRT || Math.abs(elevation-envEl)>1.5 || Math.abs(azimuth-envAz)>5){
      const refreshEnvironment=()=>{
        if(apartment)return;
        envEl=elevation;envAz=azimuth;
        if (envRT) envRT.dispose();
        const envScene = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(100);
        for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) s2.material.uniforms[k].value = sky.material.uniforms[k].value;
        s2.material.uniforms.cloudCoverage.value = 0;
        s2.material.uniforms.showSunDisc.value = 0; // a luz direcional já representa o disco solar
        s2.material.uniforms.sunPosition.value.copy(sunDir); envScene.add(s2);
        const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4c5544 })); ground.position.y = -1; envScene.add(ground);
        envRT = pmrem.fromScene(envScene); scene.environment = envRT.texture;
        ground.geometry.dispose();ground.material.dispose();s2.geometry.dispose();s2.material.dispose();
        invalidate();
      };
      if(!envRT)refreshEnvironment();
      else environmentTimer=setTimeout(refreshEnvironment,160);
    }
    scene.environmentIntensity = 0.10 + 0.09 * day_;
    renderer.shadowMap.needsUpdate = true;
    placeSunMarker();
    onSun?.({ azimuth, elevation, name: compassName(azimuth), ...times });
    invalidate();
  }

  // trajetória do sol no dia escolhido: arco em volta do terreno, com um ponto a cada hora
  const pathGroup = new THREE.Group(); pathGroup.visible = false; scene.add(pathGroup);
  const CENTER = new THREE.Vector3(44, 0, -22), R = 125;
  const dirAt = h => { const p = sunPosition(localToUtcMs(2026, month, day, h), LAT, LON), a = p.azimuth * Math.PI / 180, e = p.elevation * Math.PI / 180;
    return new THREE.Vector3().copy(NORTH).multiplyScalar(Math.cos(e) * Math.cos(a)).addScaledVector(EAST, Math.cos(e) * Math.sin(a)).add(new THREE.Vector3(0, Math.sin(e), 0)); };
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffc966, fog: false });
  const marker = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1c2, fog: false })); pathGroup.add(marker);
  let times = {}, pathKey = '';
  function buildPath() {
    const key = month + '-' + day; if (key === pathKey) return; pathKey = key;
    times = sunTimes(2026, month, day);
    for (const c of [...pathGroup.children]) if (c !== marker) { pathGroup.remove(c); c.geometry.dispose(); }
    if (times.sunrise == null) return;
    const pts = [];
    for (let h = times.sunrise - 0.1; h <= times.sunset + 0.1; h += 0.05) pts.push(dirAt(h).multiplyScalar(R).add(CENTER));
    pathGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.7, 6), dotMat));
    const ground = []; for (let k = 0; k <= 64; k++) { const t = k / 64 * Math.PI * 2; ground.push(new THREE.Vector3(CENTER.x + Math.cos(t) * R, 0.3, CENTER.z + Math.sin(t) * R)); }
    pathGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ground), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })));
    for (let h = Math.ceil(times.sunrise); h <= times.sunset; h++) { const d = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 8), dotMat); d.position.copy(dirAt(h).multiplyScalar(R).add(CENTER)); pathGroup.add(d); }
  }
  function placeSunMarker() { marker.position.copy(sunDir).multiplyScalar(R).add(CENTER); marker.visible = sunDir.y > -0.02; }

  // ---------------------------------------------------------------- vistas (coordenadas da cena, já espelhadas)
  let floor = 3, selected = 0, mode = 'geral';
  const VIEWS = {
    geral: [[84, 15, 44], [40, 15, -20]],
    aerea: [[44, 110, 62], [44, 0, -24]],
    frente: [[54.5, 2.1, 14.4], [54.5, 3.65, -4]],
    entre: [[35, 3.2, 26], [35, 9, -30]],
    lazer: [[90, 7.8, -27.5], [78.5, 0.9, -17.3]],
  };
  function floorView() {
    const c = toScene(toLot(TOWER_A, PW / 2, PD / 2, floor * H));
    const k = camera.aspect < 0.8 ? 1.8 : 1;
    return [[c.x + 8 * k, c.y + 39 * k, c.z + 15 * k], [c.x, c.y, c.z]];
  }
  function apartmentView() {
    return livingView(selected, (x,y) => toScene(toLot(TOWER_A,x,y,floor*H+0.62)), camera.aspect, camera.fov);
  }
  function focusUnit(final) {
    if (mode !== 'andar') return;
    selected = final;
    paintUnits();
    fly(selected ? apartmentView() : floorView());
  }
  let anim = null;
  function fly([p, t], done) {
    const from = { p: camera.position.clone(), t: controls.target.clone() }, to = { p: new THREE.Vector3(...p), t: new THREE.Vector3(...t) };
    if (reduce) { camera.position.copy(to.p); controls.target.copy(to.t); if (walk.on) camera.lookAt(to.t); else controls.update(); invalidate(); done?.(); return; }
    anim = { from, to, t0: performance.now(), d: 1400, done };
    kick();
  }
  function showFloor(on) {
    A.s.count = on ? floor - 2 : FLOORS - 2;
    A.floors.forEach((m, i) => { m.visible = !on || i < floor; });
    A.rm.visible = !on;
    cutaway.visible = on; cutaway.position.y = floor * H;
    if (on) paintUnits();
    renderer.shadowMap.needsUpdate = true;
  }
  function paintUnits() {
    unitMeshes.forEach((m, i) => {
      const active = m.userData.final === selected;
      m.material.color.set(TIPOS[UNITS[i].tipo].cor).multiplyScalar(selected && !active ? 0.64 : 1);
      m.material.emissive.copy(m.material.color);
      m.material.emissiveIntensity = active ? 0.32 : 0.13;
      labels[i].badge.visible = !selected;
      labels[i].draw(active);
    });
    invalidate();
  }

  // escolher apartamento tocando no piso
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (mode !== 'andar' || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = (!selected && ray.intersectObjects(labels.map(l => l.badge), false)[0]) || ray.intersectObjects(unitMeshes, false)[0];
    if (hit) { focusUnit(hit.object.userData.final); onUnit?.(selected); }
  });

  // ---------------------------------------------------------------- caminhada pelo condomínio
  // Áreas bloqueadas (coordenadas do terreno antes do espelho): torres com a portaria, salão, piscina e cerca viva.
  const EYE = 1.65, clamp = THREE.MathUtils.clamp;
  const BLOCKS = [[1.6, 16.4, -11.4, -2.6], [3.1, 13.9, -20.3, -14.7], [17.1, 17.9, -23, -12.5]]
    .map(([x0, x1, z0, z1]) => [LOT_W - x1, LOT_W - x0, z0, z1]);
  // torres: fachada com a porta da portaria, paredes do térreo e o núcleo de escada e elevador
  const planBox = (T, x0, y0, x1, y1) => { const a = toScene(toLot(T, x0, y0)), b = toScene(toLot(T, x1, y1)); return [Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)]; };
  for (const T of [TOWER_A, TOWER_B]) {
    for (const [a, b] of EDGES) {
      const horiz = a[1] === b[1], lo = Math.min(horiz ? a[0] : a[1], horiz ? b[0] : b[1]), hi = Math.max(horiz ? a[0] : a[1], horiz ? b[0] : b[1]), f = horiz ? a[1] : a[0];
      const segs = !horiz && f === 0 ? [[lo, Math.min(hi, DOOR[0])], [Math.max(lo, DOOR[1]), hi]] : [[lo, hi]];
      for (const [u0, u1] of segs) if (u1 > u0) BLOCKS.push(horiz ? planBox(T, u0, f - 0.12, u1, f + 0.12) : planBox(T, f - 0.12, u0, f + 0.12, u1));
    }
    for (const r of GROUND) BLOCKS.push(planBox(T, r[0], r[1], r[2], r[3]));
    BLOCKS.push(planBox(T, 14.7, 7.05, 21.52, 11.88));
    BLOCKS.push(planBox(T, -0.45, 7.4, 0.05, 7.7), planBox(T, -0.45, 11.1, 0.05, 12.4), planBox(T, -1.1, 6.4, -0.3, 7.0), planBox(T, -1.1, 12.6, -0.3, 13.2));
  }
  const AREA = { x0: 0.7, x1: LOT_W - 0.7, z0: -49.3, z1: -0.7 };
  const walk = { on: false, yaw: 0, pitch: -0.04, keys: new Set(), goal: null, last: 0, drag: null };
  const bayCanvas=document.createElement('canvas');
  bayCanvas.width=256;bayCanvas.height=480;
  const bayTexture=new THREE.CanvasTexture(bayCanvas);
  bayTexture.colorSpace=THREE.SRGBColorSpace;
  const bayMarker=new THREE.Mesh(new THREE.PlaneGeometry(2.38,4.38).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:bayTexture,transparent:true,depthWrite:false}));
  bayMarker.visible=false;scene.add(bayMarker);
  function markDemoBay(number){
    // As duas fileiras ladeiam o mesmo corredor, com 14 módulos de 2,50 m cada.
    const right=number<=14, centerX=LOT_W-(right?46.3:53), z=-6.25-((number-1)%14)*2.5;
    const ctx=bayCanvas.getContext('2d');
    ctx.clearRect(0,0,256,480);ctx.fillStyle='rgba(75,155,128,.40)';ctx.fillRect(0,0,256,480);
    ctx.strokeStyle='#c8f3d7';ctx.lineWidth=5;ctx.strokeRect(5,5,246,470);
    ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='bold 96px sans-serif';
    ctx.fillText(String(number).padStart(2,'0'),128,220);
    ctx.font='bold 19px sans-serif';ctx.fillText('DEMONSTRATIVA',128,252);
    bayTexture.needsUpdate=true;bayMarker.position.set(centerX,.084,z);
    bayMarker.rotation.y=right?-Math.PI/2:Math.PI/2;bayMarker.visible=true;
    return new THREE.Vector3(right?LOT_W-48.45:LOT_W-50.85,EYE,z);
  }
  let garageRoute=null;
  function cancelGuide(){
    if(garageRoute){garageRoute=null;walk.goal=null;onGarage?.('manual');}
  }
  function nextGaragePoint(){
    if(!garageRoute)return;
    walk.goal=garageRoute.shift();
    if(!walk.goal){
      garageRoute=null;walk.yaw=-bayMarker.rotation.y;walk.pitch=-.53;
      applyLook();invalidate();onGarage?.('arrived');
    }
  }
  function collide(p) {
    p.x = clamp(p.x, AREA.x0, AREA.x1); p.z = clamp(p.z, AREA.z0, AREA.z1);
    const r = 0.22;
    for (const [x0, x1, z0, z1] of BLOCKS) {
      const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; continue; }
      const o = [[x0 - r - p.x, 0], [x1 + r - p.x, 0], [0, z0 - r - p.z], [0, z1 + r - p.z]].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
      p.x += o[0]; p.z += o[1];
    }
  }
  const look = new THREE.Vector3();
  function applyLook() {
    camera.position.y = EYE;
    look.set(Math.sin(walk.yaw) * Math.cos(walk.pitch), Math.sin(walk.pitch), -Math.cos(walk.yaw) * Math.cos(walk.pitch)).add(camera.position);
    camera.lookAt(look); emitHeading();
  }
  function walkStep(now) {
    const dt = Math.min(0.05, (now - (walk.last || now)) / 1000); walk.last = now;
    const k = walk.keys, fx = Math.sin(walk.yaw), fz = -Math.cos(walk.yaw);
    let mx = 0, mz = 0, turned = false;
    if (k.has('w') || k.has('arrowup')) { mx += fx; mz += fz; }
    if (k.has('s') || k.has('arrowdown')) { mx -= fx; mz -= fz; }
    if (k.has('a')) { mx += fz; mz -= fx; }
    if (k.has('d')) { mx -= fz; mz += fx; }
    if (k.has('arrowleft')) { walk.yaw -= 2.2 * dt; turned = true; }
    if (k.has('arrowright')) { walk.yaw += 2.2 * dt; turned = true; }
    const speed = k.has('shift') ? 8 : 4;
    if (mx || mz) { walk.goal = null; const l = Math.hypot(mx, mz); camera.position.x += mx / l * speed * dt; camera.position.z += mz / l * speed * dt; }
    else if (walk.goal) {
      const dx = walk.goal.x - camera.position.x, dz = walk.goal.z - camera.position.z, d = Math.hypot(dx, dz);
      if (d < 0.12) {walk.goal=null;nextGaragePoint();}
      else {
        const st = Math.min(d, 4.5 * dt); camera.position.x += dx / d * st; camera.position.z += dz / d * st;
        const want = Math.atan2(dx, -dz); let dy = want - walk.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); walk.yaw += dy * Math.min(1, dt * 3);
        const bx = camera.position.x, bz = camera.position.z; collide(camera.position);
        if (Math.hypot(camera.position.x - bx, camera.position.z - bz) > st * 0.6) { cancelGuide();walk.goal=null; } // encostou numa parede
      }
    }
    const moved = !!(mx || mz || walk.goal || turned);
    if (moved) { collide(camera.position); applyLook(); }
    return moved;
  }
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3(), rc = new THREE.Raycaster(), np = new THREE.Vector2();
  canvas.addEventListener('pointerdown', e => { if (!walk.on) return; cancelGuide();walk.drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!walk.on || !walk.drag) return;
    const dx = e.clientX - walk.drag.x, dy = e.clientY - walk.drag.y; walk.drag.x = e.clientX; walk.drag.y = e.clientY; walk.drag.moved += Math.abs(dx) + Math.abs(dy);
    walk.yaw -= dx * 0.0042; walk.pitch = clamp(walk.pitch + dy * 0.0035, -1.1, 0.9); applyLook(); kick();
  });
  canvas.addEventListener('pointerup', e => {
    if (!walk.on || !walk.drag) return;
    const tap = walk.drag.moved < 6; walk.drag = null;
    if (!tap) return;
    const r = canvas.getBoundingClientRect(); np.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    rc.setFromCamera(np, camera);
    if (rc.ray.intersectPlane(ground, hitP) && hitP.distanceTo(camera.position) < 120) { walk.goal = hitP.clone(); collide(walk.goal); kick(); }
  });
  const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
  addEventListener('keydown', e => {
    if (apartment || !walk.on || typing(e) || document.querySelector('dialog[open]:not(.viewer-shell)')) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { cancelGuide();walk.keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); kick(); }
  });
  addEventListener('keyup', e => walk.keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => walk.keys.clear());

  // ---------------------------------------------------------------- laço de desenho sob demanda, com qualidade adaptativa
  let apartment = null;
  let need = true, raf = 0, lastMove = -1e9, hq = false;
  function invalidate() { need = true; if (!raf) raf = requestAnimationFrame(loop); }
  function kick() { lastMove = performance.now(); invalidate(); }   // mudança contínua: desenha rápido e refina ao parar
  const fwd = new THREE.Vector3();
  function emitHeading() { camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() > 1e-6) onHeading?.(Math.atan2(fwd.dot(EAST), fwd.dot(NORTH)) * 180 / Math.PI); }
  controls.addEventListener('change', () => { kick(); emitHeading(); });
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = walk.on ? 62 : w < 640 ? 55 : 42; camera.updateProjectionMatrix();
    hq = false; invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  const setPR = p => { if (p !== pr) { pr = p; renderer.setPixelRatio(p); } };
  function drawFull() { setPR(PR_HI); renderer.render(scene, camera); hq = true; }
  const drawFast = drawFull;
  const draw = drawFull;
  let first = true;
  function loop(now) {
    raf = 0;
    if (apartment) { apartment.draw(renderer); return; }
    let active = false;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.d), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      camera.position.lerpVectors(anim.from.p, anim.to.p, e); controls.target.lerpVectors(anim.from.t, anim.to.t, e);
      if (walk.on) camera.lookAt(controls.target); else controls.update();
      if (k >= 1) { const done = anim.done; anim = null; done?.(); }
      active = true;
    } else if (walk.on) active = walkStep(now);
    else active = controls.update();
    if (active) lastMove = now;
    if (active || now - lastMove < 140) {
      if (active || need) drawFast();
      need = false;
      raf = requestAnimationFrame(loop);
    } else if (need || !hq) { drawFull(); need = false; }
    if (first) { first = false; onReady?.(); }
  }

  camera.position.set(...VIEWS.geral[0]); controls.target.set(...VIEWS.geral[1]);
  resize(); applySun(); controls.update(); controls.dispatchEvent({ type: 'change' });

  return {
    enterModel(factory, surface) {
      apartment?.dispose(); apartment=null;
      apartment = factory({
        LatheGeometry:THREE.LatheGeometry, Mesh:THREE.Mesh, PlaneGeometry:THREE.PlaneGeometry, CircleGeometry:THREE.CircleGeometry, Reflector,
        OrbitControls, lounge, palmCrown, poolMaps, canvasTex, mergeGeometries, DoubleSide:THREE.DoubleSide,
        Fog:THREE.Fog, Float32BufferAttribute:THREE.Float32BufferAttribute, Scene: THREE.Scene, PerspectiveCamera: THREE.PerspectiveCamera, Color: THREE.Color,
        Object3D: THREE.Object3D, BoxGeometry: THREE.BoxGeometry, CylinderGeometry: THREE.CylinderGeometry,
        SphereGeometry: THREE.SphereGeometry, MeshStandardMaterial: THREE.MeshStandardMaterial, InstancedMesh: THREE.InstancedMesh,
        HemisphereLight: THREE.HemisphereLight, DirectionalLight: THREE.DirectionalLight, PointLight: THREE.PointLight,
        CubeCamera: THREE.CubeCamera, WebGLCubeRenderTarget: THREE.WebGLCubeRenderTarget, Raycaster: THREE.Raycaster, Vector2: THREE.Vector2,
        Euler: THREE.Euler, MathUtils: THREE.MathUtils, CanvasTexture: THREE.CanvasTexture,
        EquirectangularReflectionMapping: THREE.EquirectangularReflectionMapping, RepeatWrapping: THREE.RepeatWrapping, RoundedBoxGeometry
      },surface,invalidate,{units:UNITS,windows:PLAN.windows});
      applySun();
      walk.keys.clear(); walk.goal = null;
      controls.enabled = false; invalidate();
    },
    modelRoom(i) { apartment?.room(i); },
    exitModel() {
      if (!apartment) return;
      apartment.dispose(); apartment = null; controls.enabled = !walk.on; applySun();
      renderer.shadowMap.needsUpdate = true; kick();
    },
    setView(v, bayNumber=0) {
      garageRoute=null;bayMarker.visible=false;walk.goal=null;walk.keys.clear();
      const wasWalking = walk.on;
      selected = 0;
      mode = v;
      showFloor(v === 'andar');
      if (wasWalking && v !== 'caminhar') {
        walk.on = false; walk.goal = null; controls.enabled = true;
        camera.getWorldDirection(fwd); controls.target.copy(camera.position).addScaledVector(fwd, 20); camera.near = 1; resize();
      }
      if (v === 'caminhar') {
        // começa no portão de pedestres, diante da portaria do Bloco A
        controls.enabled = false; walk.yaw = 0; walk.pitch = 0.04;
        const door = toScene(toLot(TOWER_A, -3, (DOOR[0] + DOOR[1]) / 2)), start = [door.x, EYE, -0.9], ahead = [start[0] + Math.sin(walk.yaw) * 10, EYE, start[2] - Math.cos(walk.yaw) * 10];
        fly([start, ahead], () => {
          walk.on=true;camera.near=.15;resize();
          if(bayNumber){
            const bay=markDemoBay(bayNumber);
            // Do acesso do bloco à faixa de circulação entre as duas primeiras coberturas.
            garageRoute=[new THREE.Vector3(LOT_W-49.65,EYE,-1.35),new THREE.Vector3(LOT_W-49.65,EYE,bay.z),bay];
            if(reduce){
              camera.position.copy(bay);garageRoute.length=0;
            }
            nextGaragePoint();
          }
          applyLook();invalidate();
        });
        return;
      }
      if (v === 'andar') { fly(floorView()); } else fly(VIEWS[v]);
    },
    setFloor(f) { floor = f; if (mode === 'andar') { showFloor(true); fly(selected ? apartmentView() : floorView()); } },
    selectUnit: focusUnit,
    setTime(m, d, h) { month = m; day = d; hour = h; applySun(); kick(); },
    // medição: desenha n quadros com a câmera girando e devolve o tempo médio por quadro (ms)
    bench(n = 60) {
      const gl = renderer.getContext(), px = new Uint8Array(4), t0 = performance.now(), base = controls.getAzimuthalAngle();
      for (let i = 0; i < n; i++) { camera.position.sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.01).add(controls.target); camera.lookAt(controls.target); drawFull(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      const ms = (performance.now() - t0) / n; return { ms: +ms.toFixed(2), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, px: [renderer.domElement.width, renderer.domElement.height] };
    },
    setSunPath(on) { pathGroup.visible = on; if (on && mode !== 'andar') fly([[44, 120, -330], [44, 45, -22]]); invalidate(); },
  };
}
