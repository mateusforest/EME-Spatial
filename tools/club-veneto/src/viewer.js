// Visita 3D do Residencial Club Vêneto: duas torres montadas a partir da planta do pavimento tipo,
// clube de lazer na esquina e garagens cobertas, com a luz do sol calculada para Vacaria, RS.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sunPosition, localToUtcMs } from '../../bernardi-feliciano/src/solar.js';
import { PLAN, FOOT, UNITS, TIPOS, PE_DIREITO, inside } from './site.js';

const LAT = -28.512, LON = -50.934; // Vacaria, RS
const FLOORS = 11;                  // térreo + 10 pavimentos, conforme as perspectivas
const H = PE_DIREITO;
const PW = PLAN.width, PD = PLAN.depth; // 21,52 m (fundo do terreno) × 18,93 m (frente para a rua)
// Implantação aproximada pelas perspectivas: frente para a rua em z = 0, terreno para -z, esquina em x = 0.
const TOWER_A = { x: 24, z: -4, mirror: false }, TOWER_B = { x: 63, z: -4, mirror: true };
// Orientação ilustrativa até a confirmação do endereço: a rua da frente fica ao norte do terreno.
const NORTH = new THREE.Vector3(0, 0, 1), EAST = new THREE.Vector3(-1, 0, 0);
const coarse = matchMedia('(pointer:coarse)').matches || Math.max(screen.width, screen.height) < 900;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// planta (px fundo, py frente) → mundo
const toWorld = (T, px, py, y = 0) => new THREE.Vector3(T.x + (T.mirror ? PD - py : py), y, T.z - px);

// ---------------------------------------------------------------- construção por caixas coloridas
const _c = new THREE.Color();
function box(list, x0, x1, y0, y1, z0, z1, color) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0) || 0.01, Math.abs(y1 - y0) || 0.01, Math.abs(z1 - z0) || 0.01);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  paint(g, color); list.push(g);
}
function paint(g, color) {
  _c.set(color).convertSRGBToLinear();
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.index) return g;
  return g;
}
const merge = list => { const g = mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x)); list.forEach(x => x.dispose()); return g; };

// caixa em coordenadas da planta (px0..px1 × py0..py1) para uma torre
function pbox(list, T, px0, px1, py0, py1, y0, y1, color) {
  const a = toWorld(T, px0, py0), b = toWorld(T, px1, py1);
  box(list, Math.min(a.x, b.x) - T.x, Math.max(a.x, b.x) - T.x, y0, y1, Math.min(a.z, b.z) - T.z, Math.max(a.z, b.z) - T.z, color);
}

// janelas da planta presas à aresta mais próxima do contorno
const EDGES = FOOT.map((p, i) => [p, FOOT[(i + 1) % FOOT.length]]);
function edgeWindows() {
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
}
const WIN = edgeWindows();
const edgeColor = ([a, b]) => {
  const xs = [a[0], b[0]], ys = [a[1], b[1]];
  if (Math.min(...ys) >= 7 - 0.01 && Math.max(...ys) <= 11.9 && a[0] === 0) return '#2a3140';       // frente, eixo da entrada
  if (ys.every(v => v >= 10.79 && v <= 13.21) || (ys[0] === ys[1] && Math.min(...xs) >= 10.79 && Math.max(...xs) <= 13.21)) return '#2a3140';
  if (Math.min(...xs) >= 1.61 && Math.max(...xs) <= 1.63 || (ys[0] === ys[1] && Math.max(...xs) <= 1.63)) return '#cfcdc8';
  if (Math.min(...xs) >= 17.09) return '#6b7079';
  if (a[0] === 0) return '#7c8189';
  return '#d6d4cf';
};

// um pavimento completo (fachada, laje e vidros) em coordenadas locais da torre
function floorGeometry(T) {
  const solid = [], glass = [], t = 0.2;
  // laje com friso escuro
  const shape = new THREE.Shape(FOOT.map(([px, py]) => { const v = toWorld(T, px, py); return new THREE.Vector2(v.x - T.x, -(v.z - T.z)); }));
  const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
  slab.rotateX(-Math.PI / 2); slab.translate(0, -0.11, 0);
  solid.push(paint(slab, '#3b414b'));
  EDGES.forEach(([a, b], i) => {
    const horiz = a[1] === b[1], s0 = horiz ? a[0] : a[1], s1 = horiz ? b[0] : b[1];
    const lo = Math.min(s0, s1), hi = Math.max(s0, s1), fixed = horiz ? a[1] : a[0];
    // lado de dentro
    const mid = horiz ? [(lo + hi) / 2, fixed] : [fixed, (lo + hi) / 2];
    const n = horiz ? [0, 1] : [1, 0];
    const sign = inside(FOOT, mid[0] + n[0] * 0.1, mid[1] + n[1] * 0.1) ? 1 : -1;
    const f0 = fixed, f1 = fixed + sign * t;
    const color = edgeColor([a, b]);
    const piece = (u0, u1, y0, y1, col = color) => {
      if (u1 - u0 < 0.005 || y1 - y0 < 0.005) return;
      if (horiz) pbox(solid, T, u0, u1, Math.min(f0, f1), Math.max(f0, f1), y0, y1, col);
      else pbox(solid, T, Math.min(f0, f1), Math.max(f0, f1), u0, u1, y0, y1, col);
    };
    let cur = lo;
    const ws = WIN[i].map(w => ({ ...w, a: Math.max(lo, w.c - w.w / 2), b: Math.min(hi, w.c + w.w / 2) })).sort((p, q) => p.a - q.a);
    for (const w of ws) {
      piece(cur, w.a, 0.11, H - 0.11);
      piece(w.a, w.b, 0.11, w.sill);
      piece(w.a, w.b, Math.min(H - 0.11, w.sill + w.h), H - 0.11);
      // moldura branca e vidro recuado
      const fm = fixed - sign * 0.04;
      const top = Math.min(H - 0.2, w.sill + w.h);
      if (horiz) { pbox(solid, T, w.a - 0.06, w.b + 0.06, Math.min(fixed, fm), Math.max(fixed, fm), w.sill - 0.06, w.sill, '#eeeeea'); }
      else { pbox(solid, T, Math.min(fixed, fm), Math.max(fixed, fm), w.a - 0.06, w.b + 0.06, w.sill - 0.06, w.sill, '#eeeeea'); }
      const gf = fixed + sign * 0.09;
      if (horiz) pbox(glass, T, w.a, w.b, gf - 0.01, gf + 0.01, w.sill, top, '#ffffff');
      else pbox(glass, T, gf - 0.01, gf + 0.01, w.a, w.b, w.sill, top, '#ffffff');
      cur = w.b;
    }
    piece(cur, hi, 0.11, H - 0.11);
  });
  return { solid: merge(solid), glass: merge(glass) };
}

// interior de um pavimento: paredes da planta e piso de cada apartamento
function interiorGeometry(T) {
  const list = [];
  for (const [x0, y0, x1, y1] of PLAN.walls) pbox(list, T, x0, x1, y0, y1, 0.11, 2.4, '#f1efea');
  return merge(list);
}

export function startViewer(canvas, { onReady, onUnit } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  canvas.dataset.renderer = 'webgl';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 3000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 8; controls.maxDistance = 420;
  controls.target.set(44, 10, -20);
  scene.fog = new THREE.Fog(0xcfd8de, 260, 1100);

  const sky = new Sky(); sky.scale.setScalar(2500);
  sky.material.uniforms.turbidity.value = 3; sky.material.uniforms.rayleigh.value = 1.6;
  sky.material.uniforms.mieCoefficient.value = 0.004; sky.material.uniforms.mieDirectionalG.value = 0.8;
  scene.add(sky);
  const sun = new THREE.DirectionalLight(0xfff2de, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 2048 : 4096, coarse ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 400 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  sun.target.position.set(44, 0, -22);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xdfe8f2, 0x8a7f70, 0.5);
  scene.add(hemi);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  const vc = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, ...o });
  const solidMat = vc();
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x17202a, roughness: 0.06, metalness: 0.7, emissive: 0xffd49a, emissiveIntensity: 0 });
  const lobbyMat = new THREE.MeshStandardMaterial({ color: 0x3a3226, roughness: 0.1, metalness: 0.3, emissive: 0xffd9a8, emissiveIntensity: 0.9 });
  const plain = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });

  // ---------------------------------------------------------------- terreno, ruas e entorno
  const world = new THREE.Group(); scene.add(world);
  const add = (geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; world.add(m); return m; };
  const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  add(flat(1400, 1400), plain(0x66744f), 40, -0.05, -20, { cast: false });
  add(flat(1400, 10), plain(0x3d4147, { roughness: 0.95 }), 40, 0.01, 7.5, { cast: false });       // rua da frente
  add(flat(10, 1400), plain(0x3d4147, { roughness: 0.95 }), -7.5, 0.01, -20, { cast: false });      // rua lateral
  add(flat(1400, 0.15), plain(0xe8c766), 40, 0.02, 7.5, { cast: false });
  add(flat(0.15, 1400), plain(0xe8c766), -7.5, 0.02, -20, { cast: false });
  add(flat(1400, 2.5), plain(0x9d9a94), 40, 0.04, 1.25, { cast: false });                          // calçadas
  add(flat(2.5, 1400), plain(0x9d9a94), -1.25, 0.04, -20, { cast: false });
  add(flat(88, 50), plain(0x8c8983), 44, 0.03, -25, { cast: false });                              // pavimento interno
  const parts = [];
  // muros: frente escura com portões brancos, laterais e fundos em concreto
  box(parts, 0, 88, 0, 2.2, -0.25, 0, '#2c3340');
  box(parts, 0, 0.25, 0, 2.6, -50, 0, '#bdbab4'); box(parts, 87.75, 88, 0, 2.6, -50, 0, '#bdbab4'); box(parts, 0, 88, 0, 2.6, -50, -49.75, '#bdbab4');
  for (const [x, w] of [[44.5, 6], [55.5, 6], [33.5, 1.4], [72.5, 1.4]]) box(parts, x, x + w, 0.1, 2.1, -0.32, -0.27, '#f1f1ee');
  box(parts, 18, 21.5, 0, 2.6, -0.4, 0, '#f2f1ee'); // placa com o nome
  // clube na esquina: salão em dois pavimentos com terraço e escada
  box(parts, 2, 16, 0, 3.4, -11, -3, '#3a414c');
  box(parts, 2, 10, 3.4, 6.6, -11, -3, '#c9c7c2');
  box(parts, 1.6, 16.4, 6.6, 6.9, -11.4, -2.6, '#eeeeea');
  box(parts, 10, 16, 3.3, 3.5, -11.2, -2.8, '#eeeeea');
  box(parts, 12.2, 13.6, 0, 6.6, -3.1, -2.6, '#f2f1ee'); box(parts, 13.9, 14.3, 0, 6.6, -3.1, -2.6, '#f2f1ee'); box(parts, 14.6, 15, 0, 6.6, -3.1, -2.6, '#f2f1ee');
  for (let i = 0; i < 16; i++) box(parts, 16.1, 17.3, i * 0.21, i * 0.21 + 0.06, -11 + i * 0.28, -10.7 + i * 0.28, '#d8d6d0');
  // deck, piscina, quadra de areia e gramado
  box(parts, 1.5, 17, 0, 0.18, -23, -12.5, '#8a6446');
  box(parts, 3.1, 13.9, 0, 0.24, -20.3, -14.7, '#e4e1da'); box(parts, 3.4, 13.6, 0.24, 0.25, -20, -15, '#2fb0c6');
  box(parts, 1.5, 8.5, 0, 0.08, -40, -24, '#6f8f4f');
  box(parts, 9.2, 17.2, 0, 0.1, -40.5, -24.5, '#d9c7a1');
  for (const z of [-24.5, -32.5, -40.5]) box(parts, 9.2, 17.2, 0.1, 0.12, z - 0.05, z + 0.05, '#ffffff');
  box(parts, 13.15, 13.25, 0.1, 0.12, -40.5, -24.5, '#ffffff');
  for (const [x, z, c] of [[3, -27, '#c33a2f'], [5.5, -30, '#2f63b8'], [3.5, -34, '#e6c13a'], [6, -36.5, '#c33a2f']]) box(parts, x, x + 1.3, 0, 0.5, z, z + 0.6, c);
  // espreguiçadeiras
  for (let i = 0; i < 4; i++) box(parts, 4 + i * 1.6, 4.8 + i * 1.6, 0.18, 0.45, -14.4, -12.8, '#f4f2ee');
  // garagens cobertas: entre as torres e ao fundo do terreno
  const carport = (x0, x1, z0, z1) => {
    box(parts, x0, x1, 2.55, 2.65, z0, z1, '#c7cbcf');
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const n = Math.ceil((along ? x1 - x0 : z1 - z0) / 5);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      if (along) box(parts, x0 + (x1 - x0) * k - 0.06, x0 + (x1 - x0) * k + 0.06, 0, 2.55, (z0 + z1) / 2 - 0.06, (z0 + z1) / 2 + 0.06, '#5a5f66');
      else box(parts, (x0 + x1) / 2 - 0.06, (x0 + x1) / 2 + 0.06, 0, 2.55, z0 + (z1 - z0) * k - 0.06, z0 + (z1 - z0) * k + 0.06, '#5a5f66');
    }
  };
  carport(44, 48.6, -40, -5); carport(50.7, 55.3, -40, -5); carport(57.4, 62, -40, -5);
  carport(20, 87.5, -49.5, -44.5); carport(20, 42.5, -42, -37.5); carport(63.5, 87.5, -42, -37.5);
  carport(82.5, 87.5, -36, -4);
  // carros
  const carColors = ['#c62f2f', '#f2f2f2', '#1f2a36', '#9aa0a6', '#f2f2f2', '#c62f2f'];
  [[45.3, -12], [52, -18], [58.6, -9], [45.3, -30], [58.6, -26], [30, -47], [70, -47], [84, -20]].forEach(([x, z], i) => {
    const c = carColors[i % carColors.length], rot = x > 80 || z < -40;
    if (rot) { box(parts, x - 2.1, x + 2.1, 0.25, 1.05, z - 0.9, z + 0.9, c); box(parts, x - 1.2, x + 1, 1.05, 1.5, z - 0.8, z + 0.8, '#26303a'); }
    else { box(parts, x - 0.9, x + 0.9, 0.25, 1.05, z - 2.1, z + 2.1, c); box(parts, x - 0.8, x + 0.8, 1.05, 1.5, z - 1.2, z + 1, '#26303a'); }
  });
  // vizinhança simplificada
  let seed = 11; const rnd = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const blocks = [[-60, -20, 18, 30], [-60, 30, 20, 16], [-34, 22, 16, 12], [10, 22, 22, 14], [40, 24, 26, 16], [80, 22, 18, 12], [110, -10, 18, 24], [104, -60, 26, 18], [60, -72, 30, 18], [20, -70, 24, 16], [-34, -64, 18, 22], [-30, -28, 14, 16]];
  for (const [x, z, w, d] of blocks) { const h = 3 + rnd() * 9; const g = rnd() > 0.5 ? '#c9c6c0' : '#b5b2ad'; box(parts, x - w / 2, x + w / 2, 0, h, z - d / 2, z + d / 2, g); }
  const site = new THREE.Mesh(merge(parts), solidMat); site.castShadow = site.receiveShadow = true; world.add(site);
  // árvores
  const trees = [];
  const tree = (x, z, s) => {
    const tr = new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 2.4 * s, 6); tr.translate(x, 1.2 * s, z); trees.push(paint(tr, '#5b4636'));
    const cr = new THREE.IcosahedronGeometry(1.7 * s, 1); cr.scale(1, 0.85, 1); cr.translate(x, 3.1 * s, z); trees.push(paint(cr, rnd() > 0.5 ? '#4c6a3a' : '#5a7a44'));
  };
  for (let i = 0; i < 9; i++) tree(-14 - rnd() * 14, 4 - i * 14, 1 + rnd() * 0.6);
  for (let i = 0; i < 11; i++) tree(-6 + i * 10 + rnd() * 3, 15 + rnd() * 4, 1 + rnd() * 0.5);
  for (let i = 0; i < 8; i++) tree(92 + rnd() * 16, -6 - i * 9, 1.1 + rnd() * 0.6);
  tree(15.5, -36, 1.1); tree(2.5, -38, 0.9); tree(16, -14, 0.8);
  const treeMesh = new THREE.Mesh(merge(trees), vc({ roughness: 1 })); treeMesh.castShadow = true; world.add(treeMesh);

  // ---------------------------------------------------------------- torres
  const towers = [TOWER_A, TOWER_B].map(T => {
    const { solid, glass } = floorGeometry(T);
    const g = new THREE.Group(); g.position.set(T.x, 0, T.z); world.add(g);
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, FLOORS); for (let i = 0; i < FLOORS; i++) m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, i * H, 0)); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const s = mk(solid, solidMat), gl = mk(glass, glassMat);
    gl.castShadow = false;
    // cobertura: laje, platibanda e casa de máquinas sobre o núcleo
    const roof = [];
    const shape = new THREE.Shape(FOOT.map(([px, py]) => { const v = toWorld(T, px, py); return new THREE.Vector2(v.x - T.x, -(v.z - T.z)); }));
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false }); slab.rotateX(-Math.PI / 2); slab.translate(0, FLOORS * H - 0.11, 0); roof.push(paint(slab, '#3b414b'));
    EDGES.forEach(([a, b]) => { const horiz = a[1] === b[1]; if (horiz) pbox(roof, T, Math.min(a[0], b[0]), Math.max(a[0], b[0]), a[1] - 0.1, a[1] + 0.1, FLOORS * H, FLOORS * H + 1.1, '#d6d4cf'); else pbox(roof, T, a[0] - 0.1, a[0] + 0.1, Math.min(a[1], b[1]), Math.max(a[1], b[1]), FLOORS * H, FLOORS * H + 1.1, '#d6d4cf'); });
    pbox(roof, T, 14.7, 21.5, 7.05, 11.88, FLOORS * H, FLOORS * H + 3.2, '#2a3140');
    // entrada: portal branco e vidro em pé-direito duplo na frente, no eixo do hall
    pbox(roof, T, -0.5, -0.1, 7.6, 11.4, 0, 0.12, '#e9e8e4');
    pbox(roof, T, -0.45, 0.05, 7.4, 7.7, 0, 5.4, '#f2f1ee'); pbox(roof, T, -0.45, 0.05, 11.1, 11.4, 0, 5.4, '#f2f1ee'); pbox(roof, T, -0.45, 0.05, 7.4, 11.4, 5.3, 5.6, '#f2f1ee');
    for (const py of [11.6, 11.9, 12.2]) pbox(roof, T, -0.35, 0.05, py, py + 0.16, 0, 5.6, '#f4f3f0');
    const rm = new THREE.Mesh(merge(roof), solidMat); rm.castShadow = rm.receiveShadow = true; g.add(rm);
    const lobby = []; pbox(lobby, T, -0.12, -0.08, 7.7, 11.1, 0.1, 5.3, '#ffffff');
    const lm = new THREE.Mesh(merge(lobby), lobbyMat); g.add(lm);
    return { T, g, s, gl, rm };
  });

  // pavimento aberto (Bloco A): paredes internas e pisos dos apartamentos, para escolher um apartamento
  const A = towers[0];
  const interior = new THREE.Mesh(interiorGeometry(TOWER_A), solidMat); interior.castShadow = interior.receiveShadow = true; interior.visible = false; A.g.add(interior);
  const unitMeshes = UNITS.map(u => {
    const shape = new THREE.Shape(u.poly.map(([px, py]) => { const v = toWorld(TOWER_A, px, py); return new THREE.Vector2(v.x - TOWER_A.x, -(v.z - TOWER_A.z)); }));
    const geo = new THREE.ShapeGeometry(shape); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: TIPOS[u.tipo].cor, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.userData.final = u.final; m.visible = false; m.receiveShadow = true; A.g.add(m); return m;
  });

  // ---------------------------------------------------------------- sol
  let month = 12, day = 21, hour = 18.5;
  const sunDir = new THREE.Vector3();
  function applySun() {
    const { azimuth, elevation } = sunPosition(localToUtcMs(2026, month, day, hour), LAT, LON);
    const az = azimuth * Math.PI / 180, el = elevation * Math.PI / 180;
    sunDir.copy(NORTH).multiplyScalar(Math.cos(el) * Math.cos(az)).addScaledVector(EAST, Math.cos(el) * Math.sin(az)).add(new THREE.Vector3(0, Math.sin(el), 0)).normalize();
    sky.material.uniforms.sunPosition.value.copy(sunDir);
    const day_ = THREE.MathUtils.smoothstep(elevation, -4, 8), night = 1 - THREE.MathUtils.smoothstep(elevation, -3, 16);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 200);
    sun.intensity = 2.3 * THREE.MathUtils.smoothstep(elevation, -1, 10);
    sun.color.setHSL(0.09, 0.6, 0.6 + 0.3 * THREE.MathUtils.smoothstep(elevation, 0, 30));
    hemi.intensity = 0.08 + 0.42 * day_;
    renderer.toneMappingExposure = 0.85 + 0.05 * day_;
    glassMat.emissiveIntensity = 1.5 * night;
    scene.fog.color.setRGB(0.81 * day_ + 0.06, 0.85 * day_ + 0.07, 0.87 * day_ + 0.1);
    if (envRT) envRT.dispose();
    const envScene = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(100);
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) s2.material.uniforms[k].value = sky.material.uniforms[k].value;
    s2.material.uniforms.sunPosition.value.copy(sunDir); envScene.add(s2);
    envRT = pmrem.fromScene(envScene); scene.environment = envRT.texture; scene.environmentIntensity = 0.12 + 0.33 * day_;
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }

  // ---------------------------------------------------------------- vistas
  let floor = 3, selected = 0, mode = 'geral';
  const VIEWS = {
    geral: [[-30, 16, 34], [42, 13, -20]],
    aerea: [[44, 110, 62], [44, 0, -24]],
    frente: [[33.5, 3.5, 20], [33.5, 9, -6]],
    entre: [[53, 3.2, 26], [53, 9, -30]],
    lazer: [[-14, 17, -48], [10, 1, -19]],
  };
  function floorView() {
    const y = floor * H, c = toWorld(TOWER_A, PW / 2, PD / 2, y);
    const k = camera.aspect < 0.8 ? 1.8 : 1;
    return [[c.x - 8 * k, y + 30 * k, c.z + 22 * k], [c.x, y, c.z]];
  }
  let anim = null;
  function fly([p, t]) {
    const from = { p: camera.position.clone(), t: controls.target.clone() }, to = { p: new THREE.Vector3(...p), t: new THREE.Vector3(...t) };
    if (reduce) { camera.position.copy(to.p); controls.target.copy(to.t); invalidate(); return; }
    anim = { from, to, t0: performance.now(), d: 1400 };
    invalidate();
  }
  function showFloor(on) {
    A.s.count = on ? floor + 1 : FLOORS; A.gl.count = on ? floor + 1 : FLOORS;
    A.rm.visible = !on;
    interior.visible = on; interior.position.y = floor * H;
    unitMeshes.forEach(m => { m.visible = on; m.position.y = floor * H + 0.12; });
    A.s.instanceMatrix.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }
  function paintUnits() {
    unitMeshes.forEach(m => { const on = m.userData.final === selected; m.material.opacity = on ? 0.9 : 0.45; m.material.emissive.set(on ? TIPOS[UNITS[m.userData.final - 1].tipo].cor : 0x000000); m.material.emissiveIntensity = on ? 0.35 : 0; });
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
    const hit = ray.intersectObjects(unitMeshes, false)[0];
    if (hit) { selected = hit.object.userData.final; paintUnits(); onUnit?.(selected); }
  });

  // ---------------------------------------------------------------- laço de desenho sob demanda
  let need = true, raf = 0;
  function invalidate() { need = true; if (!raf) raf = requestAnimationFrame(loop); }
  controls.addEventListener('change', invalidate);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < 640 ? 55 : 42; camera.updateProjectionMatrix(); invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  let first = true;
  function loop(now) {
    raf = 0;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.d), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      camera.position.lerpVectors(anim.from.p, anim.to.p, e); controls.target.lerpVectors(anim.from.t, anim.to.t, e);
      if (k >= 1) anim = null;
      need = true;
    }
    const moving = controls.update();
    if (need || moving) { renderer.render(scene, camera); need = false; if (first) { first = false; onReady?.(); } }
    if (anim || moving) raf = requestAnimationFrame(loop);
  }

  camera.position.set(...VIEWS.geral[0]); controls.target.set(...VIEWS.geral[1]);
  resize(); applySun();

  return {
    setView(v) {
      mode = v;
      showFloor(v === 'andar');
      if (v === 'andar') { paintUnits(); fly(floorView()); } else fly(VIEWS[v]);
    },
    setFloor(f) { floor = f; if (mode === 'andar') { showFloor(true); fly(floorView()); } },
    selectUnit(final) {
      selected = final;
      if (mode !== 'andar') return;
      paintUnits();
    },
    setTime(m, d, h) { month = m; day = d; hour = h; applySun(); },
  };
}
