// Monte seu container: um módulo da De Container em 3D, com tamanho, uso, cor, deck com pergolado e terraço.
// Tudo é desenhado aqui (sem modelos baixados), num estúdio de maquete: fundo liso, base de concreto e luz suave.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = 0.15; // apoiado em blocos de concreto
const coarse = matchMedia('(pointer:coarse)').matches || Math.max(screen.width, screen.height) < 900;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 7;
const rnd = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;

// ---------------------------------------------------------------- caixas coloridas mescladas
const _c = new THREE.Color();
function paint(g, color) {
  _c.set(color);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function box(list, x0, x1, y0, y1, z0, z1, color) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  list.push(paint(g, color)); return g;
}
const merge = list => { const g = mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x)); list.forEach(x => x.dispose()); return g; };

// ---------------------------------------------------------------- texturas desenhadas no navegador
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const speckle = (g, w, h, n, a, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = a * (0.4 + rnd() * 0.6); const r = 0.6 + rnd() * 2.2; g.fillRect(rnd() * w, rnd() * h, r, r); } g.globalAlpha = 1; };
function kelvin(k, out) {
  const t = k / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = v => Math.min(255, Math.max(0, v)) / 255;
  return out.setRGB(c(r), c(g), c(b), THREE.SRGBColorSpace);
}

// chapa ondulada do container: um gomo trapezoidal a cada 28 cm, como nas paredes dos containers marítimos
const PITCH = 0.28;
function corrugationNormal() {
  return canvasTex(128, 4, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let x = 0; x < w; x++) {
      const u = x / w; // perfil: plano, rampa, plano, rampa
      const s = u < 0.3 ? 0 : u < 0.4 ? 1 : u < 0.8 ? 0 : u < 0.9 ? -1 : 0;
      const nx = s * 0.75, nz = Math.sqrt(1 - nx * nx);
      for (let y = 0; y < h; y++) { const i = (y * w + x) * 4; img.data[i] = 128 + nx * 127; img.data[i + 1] = 128; img.data[i + 2] = nz * 255; img.data[i + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
  }, false);
}
// sujeira leve e marcas de uso por cima da cor do container
function steelRough() {
  return canvasTex(256, 256, (g, s) => {
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, s, s);
    speckle(g, s, s, 9000, 0.5, ['#7a7a7a', '#b8b8b8', '#8a8a8a']);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? 200 : 90},${rnd() > 0.5 ? 200 : 90},${rnd() > 0.5 ? 200 : 90},.12)`; g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 6, 20 + rnd() * 80); }
  }, false);
}
// UV de uma caixa em metros: u corre na horizontal de cada face, em gomos
function meterUV(geo, sx, sy, sz) {
  const uv = geo.attributes.uv;
  const faces = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * faces[f][0] / PITCH, uv.getY(i) * faces[f][1] / PITCH); }
  return geo;
}

// mancha de luz quente no chão, somada à cena (sem custo de luz real)
function poolTex() {
  return canvasTex(128, 128, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,190,110,1)'); gr.addColorStop(0.45, 'rgba(255,170,90,.45)'); gr.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
}

// placa pintada (letreiro): texto sobre fundo, também usada como emissivo à noite
function signTex(lines, { bg = '#1c1d1f', fg = '#fff', accent = '#f2b45a', w = 1024, h = 192 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([txt, size, weight, color, y]) => { g.fillStyle = color === 'accent' ? accent : color || fg; g.font = `600 ${size}px "Jost", "Century Gothic", Arial, sans-serif`; g.fillText(txt, w / 2, y * h); });
  });
}
// fundo da cozinha visto pelo balcão: parede clara, prateleiras, cardápio e coifa
function kitchenTex(color) {
  return canvasTex(512, 192, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#f6e3c2'); grd.addColorStop(1, '#b89a74');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = color; g.fillRect(0, 0, w, 16);
    g.fillStyle = '#26282b'; g.fillRect(w * 0.08, 28, w * 0.34, 70); g.fillRect(w * 0.58, 28, w * 0.34, 70);
    g.fillStyle = '#e9e2d4'; for (let i = 0; i < 5; i++) { g.fillRect(w * 0.1, 38 + i * 12, w * 0.22 - (i % 2) * 30, 4); g.fillRect(w * 0.6, 38 + i * 12, w * 0.2 + (i % 3) * 12, 4); }
    g.fillStyle = '#8f8a82'; g.fillRect(0, 120, w, 8); g.fillRect(0, 150, w, 6);
    for (let i = 0; i < 14; i++) { g.fillStyle = ['#c0392b', '#e0b04a', '#e8e4da', '#6b8f4e'][i % 4]; g.fillRect(12 + i * 36, 102, 18, 18); }
    g.fillStyle = '#5a5650'; g.fillRect(0, h - 26, w, 26);
  });
}

// interior visto pelo vidro (acende à noite): parede clara, piso de madeira, sofá, quadro, luminária e planta
function interiorTex() {
  return canvasTex(512, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#f7e6c8'); grd.addColorStop(0.75, '#d9b98d'); grd.addColorStop(1, '#8a6442');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a5434'; g.fillRect(0, h * 0.8, w, h * 0.2);
    g.fillStyle = '#5d6b5a'; g.fillRect(w * 0.14, h * 0.56, w * 0.36, h * 0.2); g.fillRect(w * 0.12, h * 0.48, w * 0.06, h * 0.28); g.fillRect(w * 0.46, h * 0.48, w * 0.06, h * 0.28);
    g.fillStyle = '#2c2d30'; g.fillRect(w * 0.22, h * 0.2, w * 0.2, h * 0.18); g.fillStyle = '#c9a36a'; g.fillRect(w * 0.235, h * 0.23, w * 0.17, h * 0.12);
    g.fillStyle = '#fff4d6'; g.beginPath(); g.arc(w * 0.7, h * 0.22, 16, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2c2d30'; g.fillRect(w * 0.7 - 1, 0, 2, h * 0.16);
    g.fillStyle = '#4f6a3f'; g.beginPath(); g.ellipse(w * 0.86, h * 0.58, 26, 40, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#6b4a30'; g.fillRect(w * 0.84, h * 0.66, 22, 30);
  });
}
export const SIZES = { 20: { L: 6.058, W: 2.438, H: 2.591 }, 40: { L: 12.192, W: 2.438, H: 2.591 } };
const W = 2.438, H = 2.591;
// luz: dia com o sol à frente e à esquerda, fim de tarde com o sol baixo, noite com o interior aceso
// luz de estúdio: dia neutro, fim de tarde com luz baixa e quente, noite com o interior aceso
const LIGHTS = {
  dia: { el: 46, az: -34, k: 5600, sun: 2.3, env: 0.75, fill: 0.3, lamp: 0, bg: 0xe9e8e4 },
  tarde: { el: 27, az: -58, k: 3200, sun: 2.2, env: 0.45, fill: 0.2, lamp: 0.32, bg: 0xebe3d8 },
  noite: { el: 40, az: -30, k: 9000, sun: 0.1, env: 0.07, fill: 0.05, lamp: 1, bg: 0x15171a },
};

export function startConfigurator(canvas, { onReady } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const PR = Math.min(devicePixelRatio || 1, coarse ? 1.6 : 1.75);
  renderer.setPixelRatio(PR);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  canvas.dataset.renderer = 'webgl';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.2, 1600);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 4.5; controls.maxDistance = 46;
  // a rodinha só aproxima depois de tocar no 3D, para não prender a rolagem da página
  controls.enableZoom = false;
  canvas.addEventListener('pointerdown', () => { controls.enableZoom = true; });
  canvas.addEventListener('pointerleave', () => { controls.enableZoom = false; });
  // estúdio de maquete: fundo liso, da mesma cor do painel da página, sem céu nem paisagem
  scene.background = new THREE.Color(LIGHTS.dia.bg);

  const sun = new THREE.DirectionalLight(0xfff4e6, 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 2048 : 4096, coarse ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 5, far: 200 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; sun.shadow.blurSamples = 16;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd9d6cf, 0.3); scene.add(hemi);
  const porch = new THREE.PointLight(0xffc27a, 0, 14, 1.5); scene.add(porch);
  const roofLamp = new THREE.PointLight(0xffc27a, 0, 9, 1.6); scene.add(roofLamp);
  // reflexos de estúdio: luz difusa e uniforme no aço e no vidro
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // ---------------------------------------------------------------- materiais e texturas
  const vc = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...o });
  const solidMat = vc(), steelMat = vc({ roughness: 0.45, metalness: 0.6 });
  const tiled = (tex, o = {}) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, ...o });
  const corr = corrugationNormal(), rough = steelRough();
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc77a, emissiveIntensity: 0 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x26333b, roughness: 0.06, metalness: 0.85, emissive: 0xffffff, emissiveMap: interiorTex(), emissiveIntensity: 0.05 });
  const kitchenMat = new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.1 });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false });
  const polyMat = new THREE.MeshStandardMaterial({ color: 0xe8ecef, transparent: true, opacity: 0.28, roughness: 0.2, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  const concreteTex = canvasTex(512, 512, (g, s) => { g.fillStyle = '#dddbd6'; g.fillRect(0, 0, s, s); speckle(g, s, s, 26000, 0.3, ['#d3d1cb', '#e5e3de', '#cdcbc5', '#e9e7e2']); });
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  const deckTex = canvasTex(512, 512, (g, s) => { const n = 22; for (let i = 0; i < n; i++) { const v = (rnd() - 0.5) * 30; g.fillStyle = `rgb(${150 + v},${104 + v * 0.8},${70 + v * 0.6})`; g.fillRect(0, i * s / n, s, s / n - 2); g.fillStyle = 'rgba(80,50,30,.35)'; for (let k = 0; k < 3; k++) g.fillRect(rnd() * s, i * s / n, 2, s / n - 2); g.fillStyle = '#4a3322'; g.fillRect(0, i * s / n + s / n - 2, s, 2); } speckle(g, s, s, 6000, 0.18, ['#3a2618', '#d8b48a']); });
  const deckMat = tiled(deckTex, { roughness: 0.78 });
  // chapa perfurada do guarda-corpo, como nas obras da De Container
  const perfTex = canvasTex(128, 128, (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); g.fillStyle = '#000'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 4.6, 0, Math.PI * 2); g.fill(); } }, false);
  // de longe a chapa perfurada parece um véu escuro; de perto aparecem os furos
  const perfMat = new THREE.MeshStandardMaterial({ color: 0x2e3034, metalness: 0.5, roughness: 0.5, alphaMap: perfTex, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide });

  // ---------------------------------------------------------------- piso do estúdio e base da maquete
  // o piso só mostra a sombra, então some no fundo; a base é uma laje clara sob o módulo
  const floorMat = new THREE.ShadowMaterial({ opacity: 0.28 });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), floorMat); m.position.y = -0.1; m.receiveShadow = true; scene.add(m); }
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.92 }));
  pad.position.y = -0.05; pad.castShadow = pad.receiveShadow = true; scene.add(pad);
  // sombra de contato sob o módulo, para ele assentar na base
  const aoTex = canvasTex(256, 256, (g, s) => { g.fillStyle = 'rgba(0,0,0,.045)'; for (let i = 0; i < 26; i++) { const m = 6 + i * 3.4; g.fillRect(m, m, s - 2 * m, s - 2 * m); } });
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, opacity: 0.5, toneMapped: false }));
  ao.renderOrder = 1; scene.add(ao);

  // ---------------------------------------------------------------- o módulo
  let mod = null, modMats = [], cfg = null, light = 'dia', L = SIZES[20].L;
  function clearMod() {
    if (!mod) return; scene.remove(mod);
    mod.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    for (const m of modMats) { m.map?.dispose(); m.dispose(); } modMats = [];
  }
  function build(c) {
    clearMod(); cfg = { ...c };
    L = SIZES[c.tam].L;
    const g = new THREE.Group(); mod = g; scene.add(g);
    const y0 = BASE, y1 = BASE + H, fz = W / 2, big = c.tam === 40;
    const bodyMat = new THREE.MeshStandardMaterial({ color: c.cor, roughness: 0.5, metalness: 0.3, normalMap: corr, normalScale: new THREE.Vector2(1.5, 1.5), roughnessMap: rough }); modMats.push({ dispose: () => bodyMat.dispose() });
    const geo = meterUV(new THREE.BoxGeometry(L, H, W), L, H, W); geo.translate(0, y0 + H / 2, 0);
    const body = new THREE.Mesh(geo, bodyMat); body.castShadow = body.receiveShadow = true; g.add(body);
    const col = new THREE.Color(c.cor), lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
    const dark = '#' + col.clone().multiplyScalar(lum > 0.45 ? 0.84 : 0.62).getHexString(), fr = [], parts = [], glass = [], lamps = [], leaves = [], ink = '#1f2022';
    // estrutura: longarinas, colunas de canto e peças de canto
    for (const z of [-fz, fz]) { box(fr, -L / 2, L / 2, y0, y0 + 0.16, z - 0.03, z + 0.03, dark); box(fr, -L / 2, L / 2, y1 - 0.12, y1, z - 0.03, z + 0.03, dark); }
    for (const x of [-L / 2, L / 2]) for (const z of [-fz, fz]) { const sx = Math.sign(x), sz = Math.sign(z);
      box(fr, x - 0.09 * sx, x + 0.02 * sx, y0, y1, z - 0.1 * sz, z + 0.02 * sz, dark);
      box(fr, x - 0.18 * sx, x + 0.03 * sx, y0, y0 + 0.12, z - 0.17 * sz, z + 0.03 * sz, '#3a3a3a'); box(fr, x - 0.18 * sx, x + 0.03 * sx, y1 - 0.12, y1, z - 0.17 * sz, z + 0.03 * sz, '#3a3a3a'); }
    // portas de carga originais na ponta de trás, com as barras de travamento
    for (const z of [-0.85, -0.35, 0.35, 0.85]) box(fr, -L / 2 - 0.05, -L / 2 - 0.02, y0 + 0.2, y1 - 0.15, z * W / 2.44 - 0.02, z * W / 2.44 + 0.02, '#8a8a88');
    box(fr, -L / 2 - 0.04, -L / 2 - 0.01, y0 + 0.15, y1 - 0.12, -0.01, 0.01, dark);
    const nb = big ? 4 : 3;
    for (let i = 0; i < nb; i++) { const x = -L / 2 + 0.3 + i * (L - 0.6) / (nb - 1); for (const z of [-fz + 0.3, fz - 0.3]) box(parts, x - 0.2, x + 0.2, 0, BASE, z - 0.2, z + 0.2, '#a9a59d'); }

    // aberturas: vidro escuro com caixilho preto, na fachada (+z) ou na ponta (+x)
    const opening = (x, w, a, b, face = 'front', mull = 0) => {
      const t = 0.06, d = 0.06, h = b - a, p = new THREE.PlaneGeometry(w, h);
      if (face === 'front') {
        p.translate(x, y0 + a + h / 2, fz + 0.012); glass.push(p);
        box(fr, x - w / 2 - t, x + w / 2 + t, y0 + b, y0 + b + t, fz, fz + d, ink); box(fr, x - w / 2 - t, x + w / 2 + t, y0 + a - t, y0 + a, fz, fz + d, ink);
        box(fr, x - w / 2 - t, x - w / 2, y0 + a, y0 + b, fz, fz + d, ink); box(fr, x + w / 2, x + w / 2 + t, y0 + a, y0 + b, fz, fz + d, ink);
        for (let k = 1; k <= mull; k++) { const mx = x - w / 2 + k * w / (mull + 1); box(fr, mx - 0.025, mx + 0.025, y0 + a, y0 + b, fz, fz + d, ink); }
      } else {
        p.rotateY(Math.PI / 2); p.translate(L / 2 + 0.012, y0 + a + h / 2, x); glass.push(p);
        const X0 = L / 2, X1 = L / 2 + d;
        box(fr, X0, X1, y0 + b, y0 + b + t, x - w / 2 - t, x + w / 2 + t, ink); box(fr, X0, X1, y0 + a - t, y0 + a, x - w / 2 - t, x + w / 2 + t, ink);
        box(fr, X0, X1, y0 + a, y0 + b, x - w / 2 - t, x - w / 2, ink); box(fr, X0, X1, y0 + a, y0 + b, x + w / 2, x + w / 2 + t, ink);
        for (let k = 1; k <= mull; k++) { const mz = x - w / 2 + k * w / (mull + 1); box(fr, X0, X1, y0 + a, y0 + b, mz - 0.025, mz + 0.025, ink); }
      }
    };
    const sconce = x => { box(fr, x - 0.06, x + 0.06, y0 + 2.28, y0 + 2.44, fz, fz + 0.1, ink); box(lamps, x - 0.045, x + 0.045, y0 + 2.2, y0 + 2.28, fz + 0.02, fz + 0.09, '#fff'); };
    const pool = (x, w, z, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), poolMat); m.position.set(x, c.deck ? BASE + 0.07 : 0.03, z); g.add(m); };
    const plateMat = (lines, w, h) => { const m = new THREE.MeshStandardMaterial({ map: signTex(lines, { w, h, bg: '#161718' }), roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 }); m.emissiveMap = m.map; modMats.push(m); g.userData.plate = m; return m; };
    let doorX = 0;
    if (c.uso === 'casa') {
      doorX = big ? 0.9 : L / 2 - 1.35;
      opening(doorX, big ? 2.4 : 1.9, 0.05, 2.2, 'front', 1);
      if (big) { opening(-3.6, 1.7, 0.95, 2.1, 'front', 1); opening(4.35, 1.6, 0.95, 2.1, 'front', 1); }
      else opening(-L / 2 + 1.5, 1.4, 0.95, 2.1, 'front', 1);
      opening(0, W - 0.55, 0.05, 2.25, 'end', 1);
      sconce(doorX - (big ? 1.45 : 1.2)); if (big) sconce(doorX + 1.45);
      pool(doorX, 4.2, fz + 1.6, 3.4);
    } else if (c.uso === 'escritorio') {
      doorX = big ? 0.4 : L / 2 - 0.95;
      opening(doorX, 1.0, 0.05, 2.2, 'front', 0); box(fr, doorX + 0.32, doorX + 0.36, y0 + 0.8, y0 + 1.4, fz + 0.06, fz + 0.1, '#c9c9c6');
      if (big) { opening(-3.4, 4.4, 1.05, 2.1, 'front', 3); opening(3.45, 3.4, 1.05, 2.1, 'front', 2); }
      else opening(-0.75, 3.1, 1.05, 2.1, 'front', 2);
      sconce(doorX - 0.85);
      // placa da sala ao lado da porta e condensadora do ar-condicionado na ponta
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), plateMat([['SALA 01', 120, 800, '#fff', 0.55]], 512, 192)); plate.position.set(big ? doorX + 0.95 : doorX - 1.95, y0 + 1.55, fz + 0.03); if (!big) plate.position.set(-L / 2 + 0.55, y0 + 1.55, fz + 0.03); g.add(plate);
      box(parts, L / 2 + 0.25, L / 2 + 1.05, 0.05, 0.62, -0.5, 0.05, '#d7d6d2'); box(fr, L / 2 + 0.2, L / 2 + 1.1, 0, 0.06, -0.55, 0.1, '#8a8a88');
      { const fan = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20); fan.rotateX(Math.PI / 2); fan.translate(L / 2 + 0.65, 0.34, 0.06); parts.push(paint(fan, '#3a3b3e')); }
      pool(doorX, 3.2, fz + 1.4, 3);
    } else {
      // loja: balcão com fundo de cozinha, bancada e toldo da própria chapa
      const wL = big ? 5.4 : 3.6, wx = big ? -2.4 : -0.55, wy0 = y0 + 1.0, wy1 = y0 + 2.2;
      const kt = kitchenTex(c.cor); kitchenMat.map?.dispose(); kitchenMat.map = kt; kitchenMat.emissiveMap = kt; kitchenMat.needsUpdate = true;
      const kitchen = new THREE.Mesh(new THREE.PlaneGeometry(wL, wy1 - wy0), kitchenMat); kitchen.position.set(wx, (wy0 + wy1) / 2, fz + 0.012); g.add(kitchen);
      box(fr, wx - wL / 2 - 0.06, wx + wL / 2 + 0.06, wy1, wy1 + 0.06, fz, fz + 0.05, ink);
      box(fr, wx - wL / 2 - 0.06, wx - wL / 2, wy0, wy1, fz, fz + 0.05, ink); box(fr, wx + wL / 2, wx + wL / 2 + 0.06, wy0, wy1, fz, fz + 0.05, ink);
      box(parts, wx - wL / 2 - 0.1, wx + wL / 2 + 0.1, wy0 - 0.05, wy0, fz, fz + 0.4, '#8a5a36');
      for (const k of [-0.4, 0, 0.4]) box(fr, wx + k * wL - 0.02, wx + k * wL + 0.02, wy0 - 0.4, wy0 - 0.05, fz + 0.02, fz + 0.32, ink);
      const awn = new THREE.BoxGeometry(wL + 0.1, 1.25, 0.035); meterUV(awn, wL + 0.1, 1.25, 0.035); awn.translate(0, -0.625, 0.02);
      const aw = new THREE.Mesh(awn, bodyMat); aw.position.set(wx, wy1 + 0.06, fz + 0.03); aw.rotation.x = -1.82; aw.castShadow = aw.receiveShadow = true; g.add(aw);
      const tipY = wy1 + 0.06 - Math.cos(-1.82) * 1.25, tipZ = fz + 0.03 - Math.sin(-1.82) * 1.25;
      for (const x of [wx - wL / 2 + 0.1, wx + wL / 2 - 0.1]) { const s = new THREE.CylinderGeometry(0.018, 0.018, Math.hypot(tipZ - fz, tipY - (wy1 - 0.4)), 5); s.rotateX(Math.atan2(tipZ - fz, tipY - (wy1 - 0.4))); s.translate(x, (tipY + wy1 - 0.4) / 2, (tipZ + fz) / 2); fr.push(paint(s, ink)); }
      const n = big ? 5 : 3; for (let k = 0; k < n; k++) { const lx = wx - wL / 2 + (k + 0.5) * wL / n; box(lamps, lx - 0.1, lx + 0.1, wy1 + 0.1, wy1 + 0.16, fz + 0.25, fz + 0.45, '#fff'); }
      const sw = Math.min(3.2, wL), sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 160 / 1024), plateMat([['SUA MARCA AQUI', 96, 800, 'accent', 0.55]], 1024, 160));
      sign.position.set(wx, y0 + H - 0.24, fz + 0.035); g.add(sign);
      if (big) { doorX = L / 2 - 1.3; opening(doorX, 1.0, 0.05, 2.2, 'front', 0); sconce(doorX + 0.85); } else doorX = wx;
      pool(wx, wL + 2.6, fz + 1.4, 3.6);
    }

    // deck de madeira na frente, com pergolado de aço e cobertura de policarbonato
    if (c.deck) {
      const D = 2.7, top = BASE + 0.06, x0 = -L / 2 - 0.3, x1 = L / 2 + 0.3, z1 = fz + D;
      const dp = new THREE.PlaneGeometry(x1 - x0, D).rotateX(-Math.PI / 2), uv = dp.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 3.2, uv.getY(i) * D / 3.2);
      const dm = new THREE.Mesh(dp, deckMat); dm.position.set((x0 + x1) / 2, top, fz + D / 2); dm.receiveShadow = true; g.add(dm);
      box(parts, x0 - 0.03, x1 + 0.03, 0, top - 0.004, fz - 0.05, z1 + 0.03, '#5a4030');
      const ph = y1 + 0.02, posts = big ? 4 : 2;
      for (let k = 0; k < posts; k++) { const px = x0 + 0.12 + k * (x1 - x0 - 0.24) / (posts - 1); box(fr, px - 0.05, px + 0.05, top, ph, z1 - 0.2, z1 - 0.1, ink); }
      box(fr, x0, x1, ph - 0.2, ph, z1 - 0.22, z1 - 0.08, ink); box(fr, x0, x1, ph - 0.2, ph, fz + 0.03, fz + 0.12, ink);
      for (let x = x0 + 0.1; x < x1; x += 0.42) box(fr, x - 0.025, x + 0.025, ph, ph + 0.1, fz + 0.03, z1 - 0.05, ink);
      const pc = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, D - 0.05).rotateX(-Math.PI / 2), polyMat); pc.position.set((x0 + x1) / 2, ph + 0.105, fz + D / 2); g.add(pc);
      const nL = big ? 4 : 2; for (let k = 0; k < nL; k++) { const lx = x0 + (k + 0.5) * (x1 - x0) / nL, s = new THREE.SphereGeometry(0.07, 12, 8); s.translate(lx, ph - 0.55, fz + D / 2); lamps.push(paint(s, '#fff')); box(fr, lx - 0.006, lx + 0.006, ph - 0.5, ph - 0.2, fz + D / 2 - 0.006, fz + D / 2 + 0.006, ink); }
      porch.position.set(0, ph - 0.7, fz + D / 2);
      // floreiras de corten nas pontas do deck
      const planter = (px0, px1, pz0, pz1) => {
        box(fr, px0, px1, top, top + 0.5, pz0, pz1, '#7c4a2a');
        const n = Math.max(2, Math.floor((pz1 - pz0) / 0.24));
        for (let i = 0; i < n; i++) { const cz = pz0 + (i + 0.5) * (pz1 - pz0) / n, cx = (px0 + px1) / 2, hh = 0.25 + rnd() * 0.25, colr = ['#5d7a40', '#6f8a4d', '#7e8f52'][(rnd() * 3) | 0];
          for (let k = 0; k < 12; k++) { const bh = hh * (0.7 + rnd() * 0.7), bl = new THREE.ConeGeometry(0.03, bh, 3); bl.translate(0, bh / 2, 0); bl.rotateZ((rnd() - 0.5) * 0.9); bl.rotateY(rnd() * 6.28); bl.translate(cx + (rnd() - 0.5) * 0.1, top + 0.48, cz + (rnd() - 0.5) * 0.1); parts.push(paint(bl, colr)); } }
      };
      planter(x0 + 0.05, x0 + 0.5, fz + 0.4, z1 - 0.5); planter(x1 - 0.5, x1 - 0.05, fz + 0.4, z1 - 0.5);
      // móveis do deck conforme o uso
      const chair = (x, z, r) => { const p = []; box(p, -0.3, 0.3, 0.38, 0.44, -0.3, 0.3, '#8a5a36'); box(p, -0.3, 0.3, 0.44, 0.9, -0.32, -0.26, '#8a5a36'); for (const [a, b] of [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]]) box(p, a - 0.02, a + 0.02, 0, 0.38, b - 0.02, b + 0.02, ink);
        const m = merge(p); m.rotateY(r); m.translate(x, top, z); parts.push(m); };
      const table = (x, z, hgt, rr) => { box(parts, x - rr, x + rr, top + hgt - 0.04, top + hgt, z - rr, z + rr, '#8a5a36'); box(fr, x - 0.03, x + 0.03, top, top + hgt - 0.04, z - 0.03, z + 0.03, ink); box(fr, x - 0.22, x + 0.22, top, top + 0.02, z - 0.22, z + 0.22, ink); };
      const zc = fz + D / 2 + 0.1;
      if (c.uso === 'casa') { const tx = big ? -2.2 : -1.0; table(tx, zc, 0.45, 0.3); chair(tx - 0.8, zc, Math.PI / 2 + 0.5); chair(tx + 0.8, zc, -Math.PI / 2 - 0.5); }
      else if (c.uso === 'loja') { for (const tx of big ? [-3.6, -1.2, 2.4] : [-1.4, 0.9]) { table(tx, zc + 0.2, 1.05, 0.3); for (const s of [-0.5, 0.5]) { box(fr, tx + s - 0.02, tx + s + 0.02, top, top + 0.72, zc + 0.2 - 0.02, zc + 0.2 + 0.02, ink); box(parts, tx + s - 0.17, tx + s + 0.17, top + 0.72, top + 0.76, zc + 0.03, zc + 0.37, '#3b3d40'); } } }
      else { const bx = big ? -3.2 : -0.9; box(parts, bx - 0.8, bx + 0.8, top + 0.42, top + 0.46, zc - 0.2, zc + 0.2, '#8a5a36'); for (const s of [-0.7, 0.7]) box(fr, bx + s - 0.03, bx + s + 0.03, top, top + 0.42, zc - 0.18, zc + 0.18, ink); }
    } else porch.position.set(doorX, y1 + 0.2, fz + 1.4);

    // terraço no teto: piso de madeira, guarda-corpo de chapa perfurada e escada metálica atrás
    if (c.terraco) {
      const t = [], R = y1 + 0.06;
      box(t, -L / 2 + 0.05, L / 2 - 0.05, y1, R, -fz + 0.05, fz - 0.05, '#9a6a44');
      for (let x = -L / 2 + 0.12; x < L / 2 - 0.1; x += 0.14) box(t, x, x + 0.01, R, R + 0.001, -fz + 0.06, fz - 0.06, '#5d3f28');
      // escada: sobe ao longo da face de trás até um patamar na ponta -x
      const n = 15, rise = R / n, run = 0.26, z0 = -fz - 1.0, z1 = -fz - 0.1, xTop = -L / 2 + 1.0, xBot = xTop + n * run;
      box(fr, -L / 2, xTop, R - 0.06, R, z0, -fz, '#2a2c2f');
      for (const px of [-L / 2 + 0.06, xTop - 0.06]) box(fr, px - 0.05, px + 0.05, 0, R - 0.06, z0 + 0.01, z0 + 0.11, ink);
      for (let i = 0; i < n; i++) { const yy = R - (i + 1) * rise; box(fr, xTop + i * run - 0.02, xTop + (i + 1) * run, yy - 0.04, yy, z0 + 0.05, z1 - 0.05, '#2a2c2f'); }
      const len = Math.hypot(xBot - xTop, R), ang = Math.atan2(R, xBot - xTop);
      for (const z of [z0 + 0.02, z1 - 0.02]) {
        const s = new THREE.BoxGeometry(len, 0.22, 0.04); s.rotateZ(-ang); s.translate((xTop + xBot) / 2, R / 2, z); fr.push(paint(s, ink));
        if (z < -fz - 0.5) { const hr = new THREE.BoxGeometry(len, 0.04, 0.04); hr.rotateZ(-ang); hr.translate((xTop + xBot) / 2, R / 2 + 1.0, z); fr.push(paint(hr, ink));
          for (let k = 0; k <= 3; k++) { const px = xTop + (xBot - xTop) * k / 3, py = R - R * k / 3; box(fr, px - 0.02, px + 0.02, py, py + 1.0, z - 0.02, z + 0.02, ink); } }
      }
      // guarda-corpo: aberto onde a escada chega
      const rails = [], hh = 1.1;
      const panel = (ax, az, bx, bz) => {
        const ln = Math.hypot(bx - ax, bz - az), p = new THREE.PlaneGeometry(ln, hh - 0.1), uv = p.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ln / 0.12, uv.getY(i) * (hh - 0.1) / 0.12);
        p.rotateY(-Math.atan2(bz - az, bx - ax)); p.translate((ax + bx) / 2, R + (hh - 0.1) / 2 + 0.04, (az + bz) / 2); rails.push(p);
        const tp = new THREE.BoxGeometry(ln, 0.05, 0.06); tp.rotateY(-Math.atan2(bz - az, bx - ax)); tp.translate((ax + bx) / 2, R + hh, (az + bz) / 2); fr.push(paint(tp, ink));
      };
      const e = 0.04;
      panel(-L / 2 + e, fz - e, L / 2 - e, fz - e); panel(L / 2 - e, -fz + e, L / 2 - e, fz - e); panel(-L / 2 + e, -fz + e, -L / 2 + e, fz - e);
      panel(xTop, -fz + e, L / 2 - e, -fz + e);
      panel(-L / 2 + e, z0 + e, xTop - e, z0 + e); panel(-L / 2 + e, z0 + e, -L / 2 + e, -fz);
      const rm = new THREE.Mesh(mergeGeometries(rails), perfMat); rm.castShadow = true; g.add(rm);
      // mesa, bancos e vasos no terraço
      const tx = big ? 2.2 : 0.6;
      box(t, tx - 0.5, tx + 0.5, R + 0.72, R + 0.76, -0.32, 0.32, '#8a5a36'); box(fr, tx - 0.03, tx + 0.03, R, R + 0.72, -0.03, 0.03, ink);
      for (const s of [-0.62, 0.62]) { box(t, tx - 0.45, tx + 0.45, R + 0.44, R + 0.48, s - 0.14, s + 0.14, '#8a5a36'); box(fr, tx - 0.4, tx - 0.36, R, R + 0.44, s - 0.02, s + 0.02, ink); box(fr, tx + 0.36, tx + 0.4, R, R + 0.44, s - 0.02, s + 0.02, ink); }
      for (const vx of big ? [-3.8, -1.0, 4.6] : [-1.6, 2.3]) { box(fr, vx - 0.22, vx + 0.22, R, R + 0.45, fz - 0.72, fz - 0.32, '#7c4a2a'); for (let k = 0; k < 26; k++) { const bh = 0.3 + rnd() * 0.35, bl = new THREE.ConeGeometry(0.028, bh, 3); bl.translate(0, bh / 2, 0); bl.rotateZ((rnd() - 0.5) * 1.0); bl.rotateY(rnd() * 6.28); bl.translate(vx + (rnd() - 0.5) * 0.28, R + 0.43, fz - 0.52 + (rnd() - 0.5) * 0.26); parts.push(paint(bl, ['#5d7a40', '#6f8a4d', '#7e8f52'][(rnd() * 3) | 0])); } }
      const tm = new THREE.Mesh(merge(t), solidMat); tm.castShadow = tm.receiveShadow = true; g.add(tm);
      roofLamp.position.set(tx, R + 2.0, 0);
    }

    const fm = new THREE.Mesh(merge(fr), steelMat); fm.castShadow = fm.receiveShadow = true; g.add(fm);
    if (parts.length) { const pm = new THREE.Mesh(merge(parts), solidMat); pm.castShadow = pm.receiveShadow = true; g.add(pm); }
    if (glass.length) g.add(new THREE.Mesh(merge(glass), glassMat));
    if (lamps.length) g.add(new THREE.Mesh(merge(lamps), lampMat));
    if (leaves.length) { const lm = new THREE.Mesh(merge(leaves), solidMat); lm.castShadow = true; g.add(lm); }
    // base de concreto em volta do módulo
    const px = L + 4.4, pz = W + (c.deck ? 7.4 : 5.2) + (c.terraco ? 1.2 : 0);
    pad.scale.set(px, 1, pz); pad.position.z = (c.deck ? 1.1 : 0) - (c.terraco ? 0.6 : 0); concreteTex.repeat.set(px / 3, pz / 3);
    ao.scale.set(L + 1.5, 1, W + 1.5 + (c.deck ? 2.7 : 0)); ao.position.set(0, 0.004, c.deck ? 1.35 : 0);
    sun.target.position.set(0, 0, 0.8);
    applyLight();
  }

  // ---------------------------------------------------------------- luz
  const sunDir = new THREE.Vector3();
  function applyLight() {
    const q = LIGHTS[light], e = q.el * Math.PI / 180, a = q.az * Math.PI / 180;
    sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize();
    scene.background.setHex(q.bg);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 80);
    sun.intensity = q.sun; kelvin(q.k, sun.color);
    hemi.intensity = q.fill; scene.environmentIntensity = q.env;
    const lit = Math.min(1, q.sun / 2);
    floorMat.opacity = 0.22 * lit; ao.material.opacity = 0.18 + 0.32 * lit;
    renderer.toneMappingExposure = 1;
    const dark = q.lamp;
    glassMat.emissiveIntensity = 0.05 + 1.05 * dark; kitchenMat.emissiveIntensity = 0.1 + 0.8 * dark;
    lampMat.emissiveIntensity = 2.6 * dark; poolMat.opacity = 0.9 * dark;
    if (mod?.userData.plate) mod.userData.plate.emissiveIntensity = 0.7 * dark;
    porch.intensity = 26 * dark; roofLamp.intensity = cfg?.terraco ? 8 * dark : 0;
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }

  // ---------------------------------------------------------------- câmera
  const frame = () => {
    const k = canvas.clientWidth < canvas.clientHeight ? 1.22 : 1, d = (L * 0.7 + 7.4) * k, zc = cfg?.deck ? 1.5 : 0.4;
    return [[d * 0.62, 2.8 + (cfg?.terraco ? 1.4 : 0.6), d * 0.86 + zc], [0, 1.3 + (cfg?.terraco ? 0.45 : 0), zc]];
  };
  let anim = null;
  function fly([p, t], dur = 900) {
    const to = { p: new THREE.Vector3(...p), t: new THREE.Vector3(...t) };
    if (reduce || dur < 5) { anim = null; camera.position.copy(to.p); controls.target.copy(to.t); controls.update(); invalidate(); return; }
    anim = { from: { p: camera.position.clone(), t: controls.target.clone() }, to, t0: performance.now(), d: dur }; invalidate();
  }

  // ---------------------------------------------------------------- desenho sob demanda
  let need = true, raf = 0, lastMove = -1e9, hq = false, first = true;
  function invalidate() { need = true; if (!raf) raf = requestAnimationFrame(loop); }
  controls.addEventListener('change', () => { lastMove = performance.now(); invalidate(); });
  controls.addEventListener('start', () => { anim = null; });
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 50 : 38; camera.updateProjectionMatrix();
    hq = false; invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  const draw = () => { renderer.render(scene, camera); hq = true; };
  function loop(now) {
    raf = 0; let active = false;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.d), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      camera.position.lerpVectors(anim.from.p, anim.to.p, e); controls.target.lerpVectors(anim.from.t, anim.to.t, e); controls.update();
      if (k >= 1) anim = null; active = true;
    } else active = controls.update();
    if (active) lastMove = now;
    if (active || now - lastMove < 140) { if (active || need) draw(); need = false; raf = requestAnimationFrame(loop); }
    else if (need || !hq) { draw(); need = false; }
    if (first) { first = false; onReady?.(); }
  }

  return {
    set(c) {
      const firstTime = !cfg, moved = !firstTime && (cfg.tam !== c.tam || cfg.terraco !== c.terraco || cfg.deck !== c.deck);
      build(c);
      if (firstTime) { resize(); fly(frame(), 1); } else if (moved) fly(frame());
      invalidate();
    },
    setLight(name) { light = name; applyLight(); },
    reset() { fly(frame()); },
    goto(p, t) { fly([p, t], 1); },
    snapshot(w = 1600, h = 900) {
      const ow = canvas.clientWidth, oh = canvas.clientHeight;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      draw(); const url = canvas.toDataURL('image/png');
      renderer.setPixelRatio(PR); renderer.setSize(ow, oh, false); resize();
      return url;
    },
  };
}
