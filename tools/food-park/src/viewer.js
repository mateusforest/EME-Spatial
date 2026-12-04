// Visita 3D do food park de Vacaria: cinco containers marítimos em volta de uma praça com deck,
// pergolado e varal de luzes, terraço sobre o container dos idealizadores e luz do sol calculada para Vacaria, RS.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { sunPosition, localToUtcMs, sunTimes, compassName } from '../../bernardi-feliciano/src/solar.js';
import { LOT, CONTAINERS, dims, footprint, DECK, PERGOLA, TABLES, ROOF_TABLES, STAIR, KIDS, BIKES, TOTEM, ENTRY } from './site.js';

const LAT = -28.512, LON = -50.934; // Vacaria, RS
// Orientação ilustrativa até a escolha do terreno: a rua da frente fica ao norte.
const NORTH = new THREE.Vector3(0, 0, 1), EAST = new THREE.Vector3(-1, 0, 0);
const CENTER = new THREE.Vector3(0, 0, -14);
const BASE = 0.15; // containers apoiados em blocos de concreto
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

// folhagem: esfera irregular (ruído nos vértices), mais escura embaixo e mais clara em cima
function foliage(r, x, y, z, base, sx = 1, sy = 0.82, sz = 1, detail = 2) {
  const ico = new THREE.IcosahedronGeometry(r, detail); ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
  const g = mergeVertices(ico); ico.dispose();
  const p = g.attributes.position, v = new THREE.Vector3();
  const ph = rnd() * 10;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.16 * Math.sin(v.x * 3.1 + ph) * Math.cos(v.z * 2.7 - ph) + 0.08 * Math.sin(v.y * 5.3 + ph * 2);
    v.multiplyScalar(n); v.x *= sx; v.y *= sy; v.z *= sz; p.setXYZ(i, v.x + x, v.y + y, v.z + z);
  }
  g.computeVertexNormals();
  const c = new THREE.Color(base), out = new Float32Array(p.count * 3), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = (p.getY(i) - y) / (r * sy); // -1 embaixo, 1 em cima
    t.copy(c).multiplyScalar(0.62 + 0.3 * (k * 0.5 + 0.5) + (rnd() - 0.5) * 0.1);
    out[i * 3] = t.r; out[i * 3 + 1] = t.g; out[i * 3 + 2] = t.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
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
    lines.forEach(([txt, size, weight, color, y]) => { g.fillStyle = color === 'accent' ? accent : color || fg; g.font = `${weight || 800} ${size}px "Archivo", "Arial Narrow", Arial, sans-serif`; g.fillText(txt, w / 2, y * h); });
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

export function startViewer(canvas, { onReady, onPick, onSun, onHeading } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const DPR = devicePixelRatio || 1;
  const PR_HI = Math.min(DPR, coarse ? 1.6 : 1.75);
  renderer.setPixelRatio(PR_HI);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // a sombra só é refeita quando o sol muda
  canvas.dataset.renderer = 'webgl';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.3, 1900);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 4; controls.maxDistance = 260;
  // a rodinha do mouse só aproxima depois de clicar no 3D (ou em tela cheia), para não prender a rolagem da página
  const fullView = () => document.fullscreenElement === canvas.parentElement || !!canvas.closest('dialog[open]');
  controls.enableZoom = false;
  canvas.addEventListener('pointerdown', () => { controls.enableZoom = true; });
  canvas.addEventListener('pointerleave', () => { controls.enableZoom = fullView(); });
  scene.fog = new THREE.Fog(0xcfd8de, 120, 640);

  let composer = null, bloom = null;
  if (!coarse) {
    try {
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.4, 0.55, 0.92);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } catch (e) { console.warn('sem brilho', e); composer = null; }
  }

  const sky = new Sky(); sky.scale.setScalar(2500);
  sky.material.uniforms.turbidity.value = 2.6; sky.material.uniforms.rayleigh.value = 1.2;
  sky.material.uniforms.mieCoefficient.value = 0.005; sky.material.uniforms.mieDirectionalG.value = 0.82;
  scene.add(sky);
  const nightSky = new THREE.Color(0x0c1422);
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { map: { value: cloudTex() }, lit: { value: new THREE.Color(1, 1, 1) }, shade: { value: new THREE.Color(0.6, 0.63, 0.7) }, cover: { value: 0.52 } },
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
  clouds.position.set(0, 520, -14); clouds.renderOrder = -1; scene.add(clouds);
  const tmp = new THREE.Color();

  // horizonte distante: campos de cima da serra, mata com araucárias e um trecho de cidade, num anel a 450 m
  const horizon = (() => {
    const W = 2048, Hh = 256, data = new Uint8Array(W * Hh * 4);
    const wave = (x, parts) => parts.reduce((v, [k, a, ph]) => v + a * Math.sin(2 * Math.PI * k * x / W + ph), 0);
    const R = () => rnd() * Math.PI * 2;
    const far = [[2, 14, R()], [5, 9, R()], [11, 5, R()], [23, 2.5, R()]], mid = [[3, 9, R()], [7, 6, R()], [17, 3, R()], [41, 1.6, R()]];
    const crown = [[29, 2.2, R()], [61, 1.6, R()], [131, 1.1, R()], [263, 0.7, R()]];
    const kind = new Uint8Array(W * Hh);
    const put = (x, y, k) => { if (x >= 0 && x < W && y >= 0 && y < Hh) { const i = y * W + x; if (kind[i] === 0 || k > kind[i]) kind[i] = k; } };
    for (let x = 0; x < W; x++) {
      const hf = 112 + wave(x, far) * 2.4, hm = 70 + wave(x, mid) * 2, ht = 40 + wave(x, crown) * 2.2;
      for (let y = 0; y < hf; y++) put(x, y, 1);
      for (let y = 0; y < hm; y++) put(x, y, 2);
      for (let y = 0; y < ht; y++) put(x, y, 3);
    }
    for (let n = 0; n < 150; n++) {
      const x = (rnd() * W) | 0, base = 40 + wave(x, crown) * 2.2 - 4, h = 22 + rnd() * 40, cw = 8 + rnd() * 9;
      for (let y = 0; y < h; y++) put(x, (base + y) | 0, 3);
      for (let l = 0; l < 3; l++) { const yy = base + h - l * 2.2, ww = cw * (1 - l * 0.18); for (let i = -ww; i <= ww; i++) { const dy = Math.abs(i) / ww * 2.5; for (let t = 0; t < 2; t++) put((x + i) | 0, (yy - dy + t) | 0, 3); } }
    }
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const k = kind[y * W + x], i = (y * W + x) * 4; if (!k) continue;
      const haze = [0, 0.52, 0.36, 0.18, 0.45][k], shade = k === 4 ? 0.62 + 0.38 * rnd() : 0.42 + 0.3 * rnd() + 0.08 * Math.sin(x * 0.7 + y);
      data[i] = haze * 255; data[i + 1] = (k === 4 ? 0.5 + shade * 0.5 : shade * 0.5) * 255;
      data[i + 2] = k === 4 && rnd() < 0.09 ? 255 : 0; data[i + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, W, Hh); tex.wrapS = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
    const u = { map: { value: tex }, fogCol: { value: new THREE.Color() }, veg: { value: new THREE.Color(0.2, 0.27, 0.16) }, concrete: { value: new THREE.Color(0.62, 0.6, 0.57) }, lights: { value: 0 }, dim: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 fogCol; uniform vec3 veg; uniform vec3 concrete; uniform float lights; uniform float dim; varying vec2 vUv;
        void main(){ vec4 t = texture2D(map, vUv); if (t.a < 0.5) discard;
          vec3 base = t.g < 0.5 ? veg * (0.55 + t.g * 1.4) : concrete * (0.45 + (t.g - 0.5) * 1.1);
          vec3 col = mix(base, fogCol, t.r) * dim + vec3(1.0, 0.78, 0.48) * t.b * lights * 1.6;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(420, 420, 100, 192, 1, true), mat);
    ring.position.set(0, 100 / 2 - 6, -14); ring.renderOrder = -1; scene.add(ring);
    return {
      setLight(day, golden, night, dim) {
        u.dim.value = dim;
        u.fogCol.value.copy(scene.fog.color).multiplyScalar(0.14 + 0.86 * day * day);
        u.veg.value.setRGB(0.2, 0.27, 0.16).multiplyScalar(0.08 + 0.92 * day).lerp(tmp.setRGB(0.3, 0.24, 0.14), golden * 0.35);
        u.concrete.value.setRGB(0.62, 0.6, 0.57).multiplyScalar(0.12 + 0.88 * day);
        u.lights.value = night;
      },
    };
  })();

  const sun = new THREE.DirectionalLight(0xfff2de, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 2048 : 4096, coarse ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 10, far: 400 });
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
  sun.target.position.copy(CENTER);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xdfe8f2, 0x8a7864, 0.5);
  scene.add(hemi);
  // luz quente do varal sobre a praça, só à noite
  const plaza = new THREE.PointLight(0xffc27a, 0, 34, 1.4); plaza.position.set(0, 3.4, -13.4); scene.add(plaza);
  const terrace = new THREE.PointLight(0xffc27a, 0, 16, 1.6); terrace.position.set(0, 5.2, -25.6); scene.add(terrace);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null, envEl = 0, envAz = 0;

  // ---------------------------------------------------------------- materiais
  const vc = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...o });
  const solidMat = vc();
  const steelMat = vc({ roughness: 0.45, metalness: 0.6 });
  const tiled = (tex, o = {}) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, ...o });
  const corr = corrugationNormal(), rough = steelRough();
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc77a, emissiveIntensity: 0 });
  const glows = []; // materiais que acendem à noite: [material, intensidade máxima]
  const pools = [], poolMap = poolTex(); // manchas de luz no chão diante dos balcões

  const grassTex = canvasTex(1024, 1024, (g, s) => {
    g.fillStyle = '#5a7140'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) { const r = 60 + rnd() * 160, x = rnd() * s, y = rnd() * s, gr = g.createRadialGradient(x, y, 0, x, y, r); const c = rnd() > 0.5 ? '96,124,66' : '74,96,50'; gr.addColorStop(0, `rgba(${c},.35)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    const cols = ['#4a6332', '#5f7b42', '#6f8a4d', '#3f572b', '#7f9658', '#8f9a5e', '#55703a'];
    g.lineCap = 'round';
    for (let i = 0; i < 52000; i++) { const x = rnd() * s, y = rnd() * s, l = 3 + rnd() * 7, a = -Math.PI / 2 + (rnd() - 0.5) * 1.1; g.strokeStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = 0.45 + rnd() * 0.5; g.lineWidth = 0.8 + rnd() * 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.globalAlpha = 1;
  });
  const asphaltTex = canvasTex(512, 512, (g, s) => { g.fillStyle = '#3f4246'; g.fillRect(0, 0, s, s); speckle(g, s, s, 30000, 0.5, ['#35383c', '#4b4e52', '#2e3135', '#56595c']); });
  const paverTex = (base, line) => canvasTex(512, 512, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    const n = 8, w = s / n;
    for (let y = 0; y < n * 2; y++) for (let x = 0; x < n; x++) { const v = (rnd() - 0.5) * 16; g.fillStyle = `rgba(${128 + v},${126 + v},${122 + v},0.18)`; g.fillRect(x * w + (y % 2) * w / 2, y * w / 2, w, w / 2); }
    g.strokeStyle = line; g.lineWidth = 2;
    for (let y = 0; y <= n * 2; y++) { g.beginPath(); g.moveTo(0, y * w / 2); g.lineTo(s, y * w / 2); g.stroke(); for (let x = 0; x <= n; x++) { const xx = x * w + (y % 2) * w / 2; g.beginPath(); g.moveTo(xx, y * w / 2); g.lineTo(xx, (y + 1) * w / 2); g.stroke(); } }
    speckle(g, s, s, 9000, 0.25, ['#000', '#fff']);
  });
  const lotPaver = paverTex('#8f8b84', 'rgba(60,58,54,.55)'), walkPaver = paverTex('#b3afa7', 'rgba(90,86,80,.45)');
  const deckTex = canvasTex(512, 512, (g, s) => { const n = 22; for (let i = 0; i < n; i++) { const v = (rnd() - 0.5) * 30; g.fillStyle = `rgb(${150 + v},${104 + v * 0.8},${70 + v * 0.6})`; g.fillRect(0, i * s / n, s, s / n - 2); g.fillStyle = 'rgba(80,50,30,.35)'; for (let k = 0; k < 3; k++) g.fillRect(rnd() * s, i * s / n, 2, s / n - 2); g.fillStyle = '#4a3322'; g.fillRect(0, i * s / n + s / n - 2, s, 2); } speckle(g, s, s, 6000, 0.18, ['#3a2618', '#d8b48a']); });
  // chapa perfurada do guarda-corpo do terraço, como nas obras da De Container
  const perfTex = canvasTex(128, 128, (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); g.fillStyle = '#000'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 4.6, 0, Math.PI * 2); g.fill(); } }, false);

  // ---------------------------------------------------------------- terreno, rua e calçadas
  const world = new THREE.Group(); scene.add(world);
  const plane = (w, d, mat, x, y, z, tile) => {
    const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    if (tile) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile); }
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.receiveShadow = true; world.add(m); return m;
  };
  { const g = new THREE.CircleGeometry(400, 96).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 800 / 5, uv.getY(i) * 800 / 5);
    const m = new THREE.Mesh(g, tiled(grassTex)); m.position.set(0, -0.05, -14); m.receiveShadow = true; world.add(m); }
  plane(800, 9, tiled(asphaltTex, { roughness: 0.9 }), 0, 0.01, 7.3, 5);         // rua da frente
  plane(800, 2.8, tiled(walkPaver), 0, 0.12, 1.4, 2);                             // calçada do food park
  plane(800, 2.8, tiled(walkPaver), 0, 0.12, 13.2, 2);                            // calçada do outro lado
  plane(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0, tiled(lotPaver), 0, 0.06, (LOT.z0 + LOT.z1) / 2, 2.4);
  plane(KIDS[1] - KIDS[0], KIDS[3] - KIDS[2], tiled(grassTex), (KIDS[0] + KIDS[1]) / 2, 0.08, (KIDS[2] + KIDS[3]) / 2, 5);
  plane(4.6, 4.6, tiled(grassTex), 15.6, 0.08, -1.6 - 1.8, 5);
  const deck = plane(DECK[1] - DECK[0], DECK[3] - DECK[2], tiled(deckTex, { roughness: 0.78 }), (DECK[0] + DECK[1]) / 2, 0.2, (DECK[2] + DECK[3]) / 2, 3.2);
  void deck;

  const parts = [], steel = [];
  // meio-fio, vagas e faixa
  box(parts, -400, 400, 0, 0.15, 2.75, 2.9, '#c9c6bf'); box(parts, -400, 400, 0, 0.15, 11.7, 11.85, '#c9c6bf');
  for (let x = -30; x <= 30; x += 2.5) if (Math.abs(x) > 4) box(parts, x - 0.05, x + 0.05, 0.012, 0.02, 2.9, 7.6, '#e9e7e1');
  for (let x = -200; x < 200; x += 6) box(parts, x, x + 3, 0.012, 0.02, 7.95, 8.1, '#e6c35a');
  // borda do deck (degrau de 20 cm) e rampa de acesso na frente
  box(parts, DECK[0] - 0.05, DECK[1] + 0.05, 0, 0.19, DECK[2] - 0.05, DECK[3] + 0.05, '#5a4030');
  // muros laterais e de fundo em concreto claro; frente com cerca baixa de ripas e a entrada no meio
  box(parts, LOT.x0, LOT.x0 + 0.2, 0, 2.2, LOT.z0, LOT.z1, '#c9c5bd'); box(parts, LOT.x1 - 0.2, LOT.x1, 0, 2.2, LOT.z0, LOT.z1, '#c9c5bd');
  box(parts, LOT.x0, LOT.x1, 0, 2.2, LOT.z0, LOT.z0 + 0.2, '#c9c5bd');
  for (const [a, b] of [[LOT.x0, ENTRY[0]], [ENTRY[1], LOT.x1]]) {
    box(steel, a, b, 0.95, 1.0, -0.12, -0.04, '#2a2c2f');
    for (let x = a + 0.1; x < b - 0.05; x += 0.16) box(parts, x, x + 0.08, 0.12, 1.05, -0.1, -0.05, '#7a5a3e');
  }
  // floreiras de corten ao longo do deck, com capim e flores
  const planter = (x0, x1, z0, z1) => {
    box(steel, x0, x1, 0, 0.55, z0, z1, '#7c4a2a');
    box(parts, x0 + 0.05, x1 - 0.05, 0.5, 0.52, z0 + 0.05, z1 - 0.05, '#3e2f22');
    const along = x1 - x0 > z1 - z0, n = Math.floor((along ? x1 - x0 : z1 - z0) / 0.26);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, h = 0.22 + rnd() * 0.22; const cx = along ? x0 + (x1 - x0) * t : (x0 + x1) / 2, cz = along ? (z0 + z1) / 2 : z0 + (z1 - z0) * t;
      const col = ['#5d7a40', '#6f8a4d', '#7e8f52', '#8d9258'][(rnd() * 4) | 0];
      for (let k = 0; k < 13; k++) { const bh = h * (0.7 + rnd() * 0.7), bl = new THREE.ConeGeometry(0.03, bh, 3); bl.translate(0, bh / 2, 0); bl.rotateZ((rnd() - 0.5) * 0.9); bl.rotateY(rnd() * Math.PI * 2); bl.translate(cx + (rnd() - 0.5) * 0.1, 0.52, cz + (rnd() - 0.5) * 0.1); parts.push(paint(bl, col)); }
      if (rnd() < 0.22) { const fl = new THREE.IcosahedronGeometry(0.05, 0); fl.translate(cx, 0.52 + h * 1.05, cz); parts.push(paint(fl, ['#d9a63a', '#b8473a', '#efe6d2'][(rnd() * 3) | 0])); } }
  };
  planter(-11.6, -4, -4.6, -4.1); planter(4, 11.6, -4.6, -4.1);
  planter(-12.6, -12.1, -6, -3.4); planter(12.1, 12.6, -6, -3.4);
  planter(-12.6, -12.1, -23.6, -20.8); planter(12.1, 12.6, -23.6, -20.8);

  // ---------------------------------------------------------------- containers
  const bodies = [], pickables = [];
  const ctr = CONTAINERS.map(c => {
    const { L, W, H } = dims(c);
    const g = new THREE.Group(); g.position.set(c.x, 0, c.z);
    g.rotation.y = c.face === '+x' ? Math.PI / 2 : c.face === '-x' ? -Math.PI / 2 : 0;
    world.add(g);
    const mat = new THREE.MeshStandardMaterial({ color: c.cor, roughness: 0.55, metalness: 0.35, normalMap: corr, normalScale: new THREE.Vector2(1.6, 1.6), roughnessMap: rough, emissive: 0x000000 });
    const geo = meterUV(new THREE.BoxGeometry(L, H, W), L, H, W); geo.translate(0, BASE + H / 2, 0);
    const body = new THREE.Mesh(geo, mat); body.castShadow = body.receiveShadow = true; body.userData.id = c.id; g.add(body); bodies.push(body); pickables.push(body);
    // estrutura: longarinas, colunas de canto e peças de canto mais escuras
    const dark = '#' + _c.set(c.cor).multiplyScalar(0.62).getHexString(), fr = [];
    const y0 = BASE, y1 = BASE + H;
    for (const z of [-W / 2, W / 2]) { box(fr, -L / 2, L / 2, y0, y0 + 0.16, z - 0.03, z + 0.03, dark); box(fr, -L / 2, L / 2, y1 - 0.12, y1, z - 0.03, z + 0.03, dark); }
    for (const x of [-L / 2, L / 2]) for (const z of [-W / 2, W / 2]) { box(fr, x - 0.09 * Math.sign(x), x + 0.02 * Math.sign(x), y0, y1, z - 0.1 * Math.sign(z), z + 0.02 * Math.sign(z), dark); box(fr, x - 0.18 * Math.sign(x), x + 0.03 * Math.sign(x), y0, y0 + 0.12, z - 0.17 * Math.sign(z), z + 0.03 * Math.sign(z), '#3a3a3a'); box(fr, x - 0.18 * Math.sign(x), x + 0.03 * Math.sign(x), y1 - 0.12, y1, z - 0.17 * Math.sign(z), z + 0.03 * Math.sign(z), '#3a3a3a'); }
    // portas de carga na ponta de trás: barras de travamento
    for (const z of [-0.85, -0.35, 0.35, 0.85]) box(fr, -L / 2 - 0.05, -L / 2 - 0.02, y0 + 0.2, y1 - 0.15, z * W / 2.44 - 0.02, z * W / 2.44 + 0.02, '#8a8a88');
    box(fr, -L / 2 - 0.04, -L / 2 - 0.01, y0 + 0.15, y1 - 0.12, -0.01, 0.01, dark);
    // blocos de concreto embaixo
    for (const x of [-L / 2 + 0.3, 0, L / 2 - 0.3]) for (const z of [-W / 2 + 0.3, W / 2 - 0.3]) box(fr, x - 0.2, x + 0.2, 0, BASE, z - 0.2, z + 0.2, '#a9a59d');
    // balcão: abertura com fundo de cozinha iluminado, moldura, bancada de madeira e toldo da própria chapa aberto para cima
    const casa = c.papel === 'casa';
    const wL = casa ? 5.4 : 3.6, wx = casa ? -2.2 : 0.4, wy0 = BASE + 1.0, wy1 = BASE + 2.2, fz = W / 2;
    const kmat = new THREE.MeshStandardMaterial({ map: kitchenTex(c.cor), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0, roughness: 0.8 });
    kmat.emissiveMap = kmat.map; glows.push([kmat, 0.9]);
    const kitchen = new THREE.Mesh(new THREE.PlaneGeometry(wL, wy1 - wy0), kmat); kitchen.position.set(wx, (wy0 + wy1) / 2, fz + 0.012); g.add(kitchen);
    box(fr, wx - wL / 2 - 0.06, wx + wL / 2 + 0.06, wy1, wy1 + 0.06, fz, fz + 0.05, '#1f2022');
    box(fr, wx - wL / 2 - 0.06, wx - wL / 2, wy0, wy1, fz, fz + 0.05, '#1f2022'); box(fr, wx + wL / 2, wx + wL / 2 + 0.06, wy0, wy1, fz, fz + 0.05, '#1f2022');
    box(fr, wx - wL / 2 - 0.1, wx + wL / 2 + 0.1, wy0 - 0.05, wy0, fz, fz + 0.4, '#8a5a36');
    for (const k of [-0.4, 0, 0.4]) box(fr, wx + k * wL - 0.02, wx + k * wL + 0.02, wy0 - 0.4, wy0 - 0.05, fz + 0.02, fz + 0.32, '#1f2022');
    const awn = new THREE.BoxGeometry(wL + 0.1, 1.25, 0.035); meterUV(awn, wL + 0.1, 1.25, 0.035); awn.translate(0, -0.625, 0.02);
    const aw = new THREE.Mesh(awn, mat); aw.position.set(wx, wy1 + 0.06, fz + 0.03); aw.rotation.x = -1.82; aw.castShadow = aw.receiveShadow = true; aw.userData.id = c.id; g.add(aw); pickables.push(aw);
    // escoras do toldo e lâmpadas embaixo dele
    const tipY = wy1 + 0.06 - Math.cos(-1.82) * 1.25, tipZ = fz + 0.03 - Math.sin(-1.82) * 1.25;
    for (const x of [wx - wL / 2 + 0.1, wx + wL / 2 - 0.1]) { const s = new THREE.CylinderGeometry(0.018, 0.018, Math.hypot(tipZ - fz, tipY - (wy1 - 0.4)), 5); s.rotateX(Math.atan2(tipZ - fz, tipY - (wy1 - 0.4))); s.translate(x, (tipY + wy1 - 0.4) / 2, (tipZ + fz) / 2); fr.push(paint(s, '#1f2022')); }
    const lamps = []; for (let k = 0; k < (casa ? 5 : 3); k++) box(lamps, wx - wL / 2 + (k + 0.5) * wL / (casa ? 5 : 3) - 0.1, wx - wL / 2 + (k + 0.5) * wL / (casa ? 5 : 3) + 0.1, wy1 + 0.1, wy1 + 0.16, fz + 0.25, fz + 0.45, '#fff');
    g.add(new THREE.Mesh(merge(lamps), lampMat));
    // letreiro no alto da fachada
    const label = casa ? [['FOOD PARK VACARIA', 92, 800, '#fff', 0.55]] : [[`0${c.id}`, 120, 800, 'accent', 0.52]];
    const smat = new THREE.MeshStandardMaterial({ map: signTex(label, { w: casa ? 1536 : 512, h: 160, bg: '#161718' }), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
    smat.emissiveMap = smat.map; glows.push([smat, 0.75]);
    const sw = casa ? 4.8 : 1.6, sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 160 / (casa ? 1536 : 512)), smat);
    sign.position.set(casa ? 2.2 : wx, BASE + H - 0.32, fz + 0.035); g.add(sign);
    if (casa) {
      // portas dos sanitários e do depósito na parte direita
      for (const x of [2.1, 3.3, 5.0]) { box(fr, x - 0.46, x + 0.46, BASE + 0.05, BASE + 2.15, fz, fz + 0.04, '#3b3d40'); box(fr, x + 0.3, x + 0.34, BASE + 1.0, BASE + 1.15, fz + 0.04, fz + 0.08, '#c9c9c6'); }
    }
    const frame = new THREE.Mesh(merge(fr), steelMat); frame.castShadow = frame.receiveShadow = true; g.add(frame);
    const pmat = new THREE.MeshBasicMaterial({ map: poolMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }); pools.push(pmat);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(wL + 3, 4.2).rotateX(-Math.PI / 2), pmat); pool.position.set(wx, casa ? 0.215 : 0.09, fz + (casa ? 1.9 : 1.2)); g.add(pool);
    return { c, g, mat, body };
  });

  // terraço sobre o container 5: deck, guarda-corpo de chapa perfurada, mesas altas e escada metálica
  const C5 = CONTAINERS.find(c => c.papel === 'casa'), d5 = dims(C5), ROOF = BASE + d5.H;
  {
    const t = [], tsteel = [];
    const [x0, x1, z0, z1] = footprint(C5);
    box(t, x0 + 0.05, x1 - 0.05, ROOF, ROOF + 0.06, z0 + 0.05, z1 - 0.05, '#9a6a44');
    for (let x = x0 + 0.1; x < x1 - 0.1; x += 0.14) box(t, x, x + 0.01, ROOF + 0.06, ROOF + 0.061, z0 + 0.06, z1 - 0.06, '#5d3f28');
    for (const [rx, rz] of ROOF_TABLES.map(r => [r.x, C5.z])) {
      box(tsteel, rx - 0.04, rx + 0.04, ROOF, ROOF + 1.05, rz - 0.04, rz + 0.04, '#1f2022');
      box(t, rx - 0.7, rx + 0.7, ROOF + 1.05, ROOF + 1.1, rz - 0.32, rz + 0.32, '#8a5a36');
      for (const [sx, sz] of [[-0.45, -0.6], [0.45, -0.6], [-0.45, 0.6], [0.45, 0.6]]) { box(tsteel, rx + sx - 0.02, rx + sx + 0.02, ROOF, ROOF + 0.72, rz + sz - 0.02, rz + sz + 0.02, '#1f2022'); box(t, rx + sx - 0.17, rx + sx + 0.17, ROOF + 0.72, ROOF + 0.76, rz + sz - 0.17, rz + sz + 0.17, '#3b3d40'); }
    }
    const tm = new THREE.Mesh(merge(t), solidMat); tm.castShadow = tm.receiveShadow = true; world.add(tm);
    // escada: sobe em direção a +x até a ponta esquerda do terraço
    const [sx0, sx1, sz0, sz1] = STAIR, n = 15, rise = (ROOF + 0.06) / n, run = (sx1 - sx0) / n;
    for (let i = 0; i < n; i++) box(tsteel, sx0 + i * run, sx0 + (i + 1) * run + 0.02, (i + 1) * rise - 0.04, (i + 1) * rise, sz0 + 0.05, sz1 - 0.05, '#2a2c2f');
    for (const z of [sz0 + 0.02, sz1 - 0.02]) {
      const len = Math.hypot(sx1 - sx0, ROOF), s = new THREE.BoxGeometry(len, 0.22, 0.04); s.rotateZ(Math.atan2(ROOF, sx1 - sx0)); s.translate((sx0 + sx1) / 2, ROOF / 2, z); tsteel.push(paint(s, '#1f2022'));
      const h = new THREE.BoxGeometry(len, 0.04, 0.04); h.rotateZ(Math.atan2(ROOF, sx1 - sx0)); h.translate((sx0 + sx1) / 2, ROOF / 2 + 1.0, z); tsteel.push(paint(h, '#1f2022'));
      for (let k = 0; k <= 3; k++) { const px = sx0 + (sx1 - sx0) * k / 3, py = ROOF * k / 3; box(tsteel, px - 0.02, px + 0.02, py, py + 1.0, z - 0.02, z + 0.02, '#1f2022'); }
    }
    box(tsteel, sx0 - 0.04, sx0 + 0.04, 0, 0.12, sz0, sz1, '#1f2022');
    const sm = new THREE.Mesh(merge(tsteel), steelMat); sm.castShadow = sm.receiveShadow = true; world.add(sm);
    // guarda-corpo: chapa perfurada grafite com corrimão, aberto onde chega a escada
    const perf = new THREE.MeshStandardMaterial({ color: 0x232527, metalness: 0.5, roughness: 0.5, alphaMap: perfTex, alphaTest: 0.5, side: THREE.DoubleSide });
    const rails = [], railSteel = [], hh = 1.1;
    const panel = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), p = new THREE.PlaneGeometry(len, hh - 0.1), uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.12, uv.getY(i) * (hh - 0.1) / 0.12);
      p.rotateY(-Math.atan2(bz - az, bx - ax)); p.translate((ax + bx) / 2, ROOF + 0.06 + (hh - 0.1) / 2 + 0.04, (az + bz) / 2); rails.push(p);
      const top = new THREE.BoxGeometry(len, 0.05, 0.06); top.rotateY(-Math.atan2(bz - az, bx - ax)); top.translate((ax + bx) / 2, ROOF + 0.06 + hh, (az + bz) / 2); railSteel.push(paint(top, '#1f2022'));
    };
    const e = 0.04;
    panel(x0 + e, z1 - e, x1 - e, z1 - e); panel(x0 + e, z0 + e, x1 - e, z0 + e); panel(x1 - e, z0 + e, x1 - e, z1 - e);
    panel(x0 + e, z0 + e, x0 + e, sz0); panel(x0 + e, sz1, x0 + e, z1 - e);
    const rm = new THREE.Mesh(mergeGeometries(rails), perf); rm.castShadow = true; world.add(rm);
    world.add(new THREE.Mesh(merge(railSteel), steelMat));
  }

  // ---------------------------------------------------------------- pergolado, varal de luzes e mesas
  {
    const p = [], ps = [];
    const [px0, px1, pz0, pz1] = PERGOLA, PH = 3.3;
    const xs = [px0, px0 + (px1 - px0) / 4, (px0 + px1) / 2, px1 - (px1 - px0) / 4, px1], zs = [pz0, (pz0 + pz1) / 2, pz1];
    for (const x of xs) for (const z of zs) box(ps, x - 0.08, x + 0.08, 0.2, PH, z - 0.08, z + 0.08, '#232527');
    for (const z of zs) box(ps, px0 - 0.3, px1 + 0.3, PH - 0.22, PH, z - 0.06, z + 0.06, '#232527');
    for (const x of xs) box(ps, x - 0.05, x + 0.05, PH - 0.36, PH - 0.22, pz0 - 0.3, pz1 + 0.3, '#232527');
    for (let x = px0 - 0.2; x <= px1 + 0.2; x += 0.55) box(p, x - 0.03, x + 0.03, PH, PH + 0.12, pz0 - 0.4, pz1 + 0.4, '#6d4a30');
    const pm = new THREE.Mesh(merge(ps), steelMat); pm.castShadow = pm.receiveShadow = true; world.add(pm);
    const pw = new THREE.Mesh(merge(p), solidMat); pw.castShadow = pw.receiveShadow = true; world.add(pw);
    // cobertura translúcida de policarbonato sobre as ripas
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.22, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide });
    const cover = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0 + 0.8, pz1 - pz0 + 0.8).rotateX(-Math.PI / 2), roofMat); cover.position.set((px0 + px1) / 2, PH + 0.14, (pz0 + pz1) / 2); world.add(cover);
    // varal: fios em catenária de lado a lado, lâmpadas a cada 60 cm
    const bulbs = [], wire = [];
    const strands = 8;
    for (let s = 0; s < strands; s++) {
      const z = pz0 + 0.5 + s * (pz1 - pz0 - 1) / (strands - 1);
      const N = Math.round((px1 - px0) / 0.6);
      for (let i = 0; i <= N; i++) {
        const t = i / N, x = px0 + (px1 - px0) * t, y = PH - 0.3 - 0.55 * Math.sin(Math.PI * t) - 0.12 * Math.sin(Math.PI * ((t * 4) % 1));
        if (i < N) wire.push(new THREE.Vector3(x, y + 0.06, z), new THREE.Vector3(px0 + (px1 - px0) * (i + 1) / N, PH - 0.3 - 0.55 * Math.sin(Math.PI * (i + 1) / N) - 0.12 * Math.sin(Math.PI * (((i + 1) / N * 4) % 1)) + 0.06, z));
        if (i > 0 && i < N) bulbs.push([x, y, z]);
      }
    }
    world.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x1a1a1a })));
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc06a, emissiveIntensity: 0 }); glows.push([bulbMat, 2.6]);
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 10, 8), bulbMat, bulbs.length), m4 = new THREE.Matrix4();
    bulbs.forEach(([x, y, z], i) => bm.setMatrixAt(i, m4.makeTranslation(x, y, z))); world.add(bm);
    // mesas compartilhadas com bancos
    const tb = [], tl = [];
    for (const t of TABLES) {
      const y = 0.2;
      box(tb, t.x - t.L / 2, t.x + t.L / 2, y + 0.72, y + 0.76, t.z - t.W / 2, t.z + t.W / 2, '#9a6a44');
      for (const s of [-1, 1]) box(tb, t.x - t.L / 2 + 0.1, t.x + t.L / 2 - 0.1, y + 0.43, y + 0.47, t.z + s * (t.W / 2 + 0.3) - 0.16, t.z + s * (t.W / 2 + 0.3) + 0.16, '#9a6a44');
      for (const dx of [-t.L / 2 + 0.25, t.L / 2 - 0.25]) { box(tl, t.x + dx - 0.03, t.x + dx + 0.03, y, y + 0.72, t.z - t.W / 2 + 0.05, t.z + t.W / 2 - 0.05, '#1f2022'); box(tl, t.x + dx - 0.03, t.x + dx + 0.03, y + 0.02, y + 0.06, t.z - t.W / 2 - 0.45, t.z + t.W / 2 + 0.45, '#1f2022'); for (const s of [-1, 1]) box(tl, t.x + dx - 0.03, t.x + dx + 0.03, y, y + 0.43, t.z + s * (t.W / 2 + 0.3) - 0.03, t.z + s * (t.W / 2 + 0.3) + 0.03, '#1f2022'); }
    }
    const tm = new THREE.Mesh(merge(tb), solidMat); tm.castShadow = tm.receiveShadow = true; world.add(tm);
    const tlm = new THREE.Mesh(merge(tl), steelMat); tlm.castShadow = true; world.add(tlm);
  }

  // espaço kids, bicicletário e totem da entrada
  {
    const k = [], ks = [];
    const [kx0, kx1, kz0, kz1] = KIDS, kx = (kx0 + kx1) / 2, kz = (kz0 + kz1) / 2;
    box(k, kx0, kx1, 0.08, 0.2, kz0, kz0 + 0.12, '#5a4030'); box(k, kx0, kx1, 0.08, 0.2, kz1 - 0.12, kz1, '#5a4030');
    box(k, kx0, kx0 + 0.12, 0.08, 0.2, kz0, kz1, '#5a4030'); box(k, kx1 - 0.12, kx1, 0.08, 0.2, kz0, kz1, '#5a4030');
    // casinha com escorregador
    box(k, kx - 2.4, kx - 1.0, 0.08, 1.2, kz - 0.7, kz + 0.7, '#e3b23c'); box(k, kx - 2.5, kx - 0.9, 1.2, 1.3, kz - 0.8, kz + 0.8, '#f2efe8');
    const roof = new THREE.ConeGeometry(1.05, 0.8, 4); roof.rotateY(Math.PI / 4); roof.translate(kx - 1.7, 1.7, kz); k.push(paint(roof, '#b8392d'));
    const slide = new THREE.BoxGeometry(2.0, 0.05, 0.55); slide.rotateZ(-0.55); slide.translate(kx + 0.0, 0.68, kz); k.push(paint(slide, '#2f6fa8'));
    // balanço
    box(ks, kx + 1.4, kx + 1.48, 0.08, 2.2, kz - 1.2, kz - 1.12, '#1f2022'); box(ks, kx + 1.4, kx + 1.48, 0.08, 2.2, kz + 1.12, kz + 1.2, '#1f2022'); box(ks, kx + 1.4, kx + 1.48, 2.15, 2.23, kz - 1.2, kz + 1.2, '#1f2022');
    for (const z of [kz - 0.5, kz + 0.5]) { box(ks, kx + 1.43, kx + 1.45, 0.5, 2.15, z - 0.2, z - 0.18, '#777'); box(ks, kx + 1.43, kx + 1.45, 0.5, 2.15, z + 0.18, z + 0.2, '#777'); box(k, kx + 1.3, kx + 1.58, 0.46, 0.5, z - 0.22, z + 0.22, '#c33a2f'); }
    // bicicletário
    const [bx0, bx1, bz0] = BIKES;
    for (let x = bx0 + 0.4; x < bx1; x += 0.8) { const u = new THREE.TorusGeometry(0.38, 0.025, 6, 16, Math.PI); u.translate(x, 0.12, bz0 + 0.5); ks.push(paint(u, '#2a2c2f')); }
    const km = new THREE.Mesh(merge(k), solidMat); km.castShadow = km.receiveShadow = true; world.add(km);
    const ksm = new THREE.Mesh(merge(ks), steelMat); ksm.castShadow = true; world.add(ksm);
    // totem: chapa grafite com o nome e os cinco containers
    const tt = [];
    box(tt, TOTEM.x - 0.75, TOTEM.x + 0.75, 0, 3.4, TOTEM.z - 0.15, TOTEM.z + 0.15, '#1c1d1f');
    box(tt, TOTEM.x - 0.85, TOTEM.x + 0.85, 0, 0.12, TOTEM.z - 0.25, TOTEM.z + 0.25, '#8f8b84');
    const ttm = new THREE.Mesh(merge(tt), steelMat); ttm.castShadow = true; world.add(ttm);
    const face = signTex([['FOOD', 150, 800, '#fff', 0.2], ['PARK', 150, 800, '#fff', 0.37], ['VACARIA', 64, 700, 'accent', 0.5], ['01  02  03', 56, 700, '#d8d4cc', 0.72], ['04  05', 56, 700, '#d8d4cc', 0.82]], { w: 512, h: 1152, bg: '#1c1d1f' });
    const fmat = new THREE.MeshStandardMaterial({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0, roughness: 0.6 }); glows.push([fmat, 0.7]);
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.15), fmat); fm.position.set(TOTEM.x, 1.75, TOTEM.z + 0.155); world.add(fm);
    const back = fm.clone(); back.rotation.y = Math.PI; back.position.z = TOTEM.z - 0.155; world.add(back);
  }

  const site = new THREE.Mesh(merge(parts), solidMat); site.castShadow = site.receiveShadow = true; world.add(site);
  const steelMesh = new THREE.Mesh(merge(steel), steelMat); steelMesh.castShadow = steelMesh.receiveShadow = true; world.add(steelMesh);

  // postes de luz na calçada
  {
    const pl = [], lamps = [];
    for (let x = -40; x <= 40; x += 20) {
      box(pl, x - 0.07, x + 0.07, 0, 6.5, 2.4, 2.54, '#4b5058'); box(pl, x - 0.05, x + 0.05, 6.4, 6.5, 2.45, 4.0, '#4b5058');
      box(lamps, x - 0.22, x + 0.22, 6.3, 6.38, 3.6, 4.1, '#fff');
    }
    const m = new THREE.Mesh(merge(pl), steelMat); m.castShadow = true; world.add(m);
    world.add(new THREE.Mesh(merge(lamps), lampMat));
  }

  // vegetação
  {
    const leaves = [], trunks = [];
    const tree = (x, z, s) => {
      const tr = new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 2.6 * s, 6); tr.translate(x, 1.3 * s, z); trunks.push(paint(tr, '#5b4636'));
      const greens = ['#56763d', '#628346', '#4b6a37', '#6d8a4b'];
      for (let k = 0; k < 9; k++) {
        const r = (0.65 + rnd() * 0.55) * s, a = rnd() * Math.PI * 2, d = rnd() * 1.1 * s;
        leaves.push(foliage(r, x + Math.cos(a) * d, (3.1 + rnd() * 1.3) * s, z + Math.sin(a) * d, greens[(rnd() * 4) | 0]));
      }
    };
    // araucária: tronco reto e galhos em taça no alto
    const araucaria = (x, z, s) => {
      const tr = new THREE.CylinderGeometry(0.14 * s, 0.26 * s, 12 * s, 7); tr.translate(x, 6 * s, z); trunks.push(paint(tr, '#5f4a3a'));
      // galhos quase horizontais que sobem na ponta, formando a copa chata em taça
      for (let l = 0; l < 4; l++) for (let k = 0; k < 9; k++) {
        const len = (4.2 - l * 0.7) * s, a = k / 9 * Math.PI * 2 + l * 0.35, y = (9.2 + l * 0.75) * s;
        const b = new THREE.BoxGeometry(len, 0.22 * s, 0.3 * s); b.translate(len / 2, 0, 0); b.rotateZ(0.1 + l * 0.05); b.rotateY(a); b.translate(x, y, z); trunks.push(paint(b, '#4e3d30'));
        leaves.push(foliage(0.85 * s, x + Math.cos(a) * len * 0.9, y + len * 0.16 + 0.3 * s, z - Math.sin(a) * len * 0.9, l % 2 ? '#3d5a30' : '#33502a', 1.6, 0.5, 1.6, 1));
      }
    };
    tree(-16.4, -28.2, 1.2); tree(16.2, -28.4, 1.3); tree(-16.6, -22, 1); tree(16.5, -21.5, 1.1);
    tree(-14, 13.5, 1.1); tree(24, 13.5, 1.2); tree(-30, 13.5, 1);
    for (let i = 0; i < 7; i++) tree(-60 + i * 8 + rnd() * 3, 18 + rnd() * 6, 1 + rnd() * 0.5);
    for (let i = 0; i < 7; i++) tree(26 + i * 7 + rnd() * 3, 18 + rnd() * 6, 1 + rnd() * 0.5);
    for (let i = 0; i < 6; i++) tree(-26 - rnd() * 10, -4 - i * 7, 1.1 + rnd() * 0.5);
    for (let i = 0; i < 6; i++) tree(26 + rnd() * 10, -4 - i * 7, 1.1 + rnd() * 0.5);
    araucaria(-22, -36, 1); araucaria(-10, -40, 1.15); araucaria(14, -39, 1.05); araucaria(30, -30, 0.95); araucaria(-34, -18, 1.1);
    const leafMesh = new THREE.Mesh(merge(leaves), vc({ roughness: 0.9 })); leafMesh.castShadow = true; leafMesh.receiveShadow = true; world.add(leafMesh);
    const trunkMesh = new THREE.Mesh(merge(trunks), solidMat); trunkMesh.castShadow = true; world.add(trunkMesh);
  }

  // contorno do container escolhido, no chão
  const pickMat = new THREE.MeshBasicMaterial({ color: 0xf2b45a, transparent: true, opacity: 0.95, depthWrite: false });
  const outline = new THREE.Group(); outline.visible = false; world.add(outline);
  function setOutline(id) {
    for (const ch of [...outline.children]) { outline.remove(ch); ch.geometry.dispose(); }
    const c = CONTAINERS.find(x => x.id === id); if (!c) { outline.visible = false; return; }
    const [x0, x1, z0, z1] = footprint(c), m = 0.35, t = 0.14, l = [];
    box(l, x0 - m, x1 + m, 0.07, 0.09, z0 - m, z0 - m + t, '#fff'); box(l, x0 - m, x1 + m, 0.07, 0.09, z1 + m - t, z1 + m, '#fff');
    box(l, x0 - m, x0 - m + t, 0.07, 0.09, z0 - m, z1 + m, '#fff'); box(l, x1 + m - t, x1 + m, 0.07, 0.09, z0 - m, z1 + m, '#fff');
    outline.add(new THREE.Mesh(merge(l), pickMat)); outline.visible = true;
  }

  // ---------------------------------------------------------------- sol
  let month = 12, day = 21, hour = 19.25;
  const sunDir = new THREE.Vector3(), warm = new THREE.Color();
  function applySun() {
    buildPath();
    const { azimuth, elevation } = sunPosition(localToUtcMs(2026, month, day, hour), LAT, LON);
    const az = azimuth * Math.PI / 180, el = elevation * Math.PI / 180;
    sunDir.copy(NORTH).multiplyScalar(Math.cos(el) * Math.cos(az)).addScaledVector(EAST, Math.cos(el) * Math.sin(az)).add(new THREE.Vector3(0, Math.sin(el), 0)).normalize();
    sky.material.uniforms.sunPosition.value.copy(sunDir);
    const S = THREE.MathUtils.smoothstep;
    sky.visible = elevation > -7; scene.background = nightSky;
    const day_ = S(elevation, -4, 8), night = 1 - S(elevation, -3, 16), golden = S(elevation, -2, 3) * (1 - S(elevation, 6, 22)), dark = 1 - S(elevation, 2, 14);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 200);
    sun.intensity = 2.7 * S(elevation, -1, 7) * (0.8 + 0.2 * S(elevation, 7, 50));
    kelvin(1850 + 3900 * S(elevation, -1, 38), sun.color);
    hemi.groundColor.setRGB(0.54, 0.47, 0.39).multiplyScalar(0.35 + 0.65 * day_);
    if (bloom) bloom.strength = 0.38 * night + 0.1 * golden;
    hemi.intensity = 0.55 + 0.2 * day_; hemi.color.setRGB(0.55, 0.65, 0.9).lerp(tmp.setRGB(0.98, 0.96, 0.92), day_);
    renderer.toneMappingExposure = 0.86 - 0.04 * day_;
    lampMat.emissiveIntensity = 2.4 * dark;
    for (const [m, k] of glows) m.emissiveIntensity = k * (0.12 + 0.88 * dark);
    for (const m of pools) m.opacity = 0.95 * dark;
    plaza.intensity = 90 * dark; terrace.intensity = 18 * dark;
    horizon.setLight(day_, golden, 1 - S(elevation, -3, 8), 0.22 + 0.78 * S(elevation, -1, 9));
    const u = clouds.material.uniforms;
    warm.setRGB(1, 0.72, 0.52);
    u.lit.value.setRGB(0.95, 0.96, 0.98).lerp(warm, golden).multiplyScalar(0.12 + 0.88 * day_);
    u.shade.value.setRGB(0.6, 0.63, 0.7).lerp(tmp.setRGB(0.55, 0.45, 0.5), golden).multiplyScalar(0.1 + 0.9 * day_);
    scene.fog.color.setRGB(0.8, 0.84, 0.87).lerp(tmp.setRGB(0.92, 0.8, 0.7), golden * 0.6).multiplyScalar(0.1 + 0.9 * day_ * day_).lerp(nightSky, 1 - S(elevation, -8, 0));
    if (!envRT || Math.abs(elevation - envEl) > 1.5 || Math.abs(azimuth - envAz) > 5) { envEl = elevation; envAz = azimuth;
      if (envRT) envRT.dispose();
      const envScene = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(100);
      for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) s2.material.uniforms[k].value = sky.material.uniforms[k].value;
      s2.material.uniforms.sunPosition.value.copy(sunDir); envScene.add(s2);
      const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4c5544 })); ground.position.y = -1; envScene.add(ground);
      envRT = pmrem.fromScene(envScene); scene.environment = envRT.texture; }
    scene.environmentIntensity = 0.16 + 0.14 * day_;
    renderer.shadowMap.needsUpdate = true;
    placeSunMarker();
    onSun?.({ azimuth, elevation, name: compassName(azimuth), ...times });
    invalidate();
  }

  // trajetória do sol no dia escolhido
  const pathGroup = new THREE.Group(); pathGroup.visible = false; scene.add(pathGroup);
  const R = 70;
  const dirAt = h => { const p = sunPosition(localToUtcMs(2026, month, day, h), LAT, LON), a = p.azimuth * Math.PI / 180, e = p.elevation * Math.PI / 180;
    return new THREE.Vector3().copy(NORTH).multiplyScalar(Math.cos(e) * Math.cos(a)).addScaledVector(EAST, Math.cos(e) * Math.sin(a)).add(new THREE.Vector3(0, Math.sin(e), 0)); };
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffc966, fog: false });
  const marker = new THREE.Mesh(new THREE.SphereGeometry(2, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1c2, fog: false })); pathGroup.add(marker);
  let times = {}, pathKey = '';
  function buildPath() {
    const key = month + '-' + day; if (key === pathKey) return; pathKey = key;
    times = sunTimes(2026, month, day);
    for (const c of [...pathGroup.children]) if (c !== marker) { pathGroup.remove(c); c.geometry.dispose(); }
    if (times.sunrise == null) return;
    const pts = [];
    for (let h = times.sunrise - 0.1; h <= times.sunset + 0.1; h += 0.05) pts.push(dirAt(h).multiplyScalar(R).add(CENTER));
    pathGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.4, 6), dotMat));
    const ground = []; for (let k = 0; k <= 64; k++) { const t = k / 64 * Math.PI * 2; ground.push(new THREE.Vector3(CENTER.x + Math.cos(t) * R, 0.3, CENTER.z + Math.sin(t) * R)); }
    pathGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ground), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })));
    for (let h = Math.ceil(times.sunrise); h <= times.sunset; h++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), dotMat); d.position.copy(dirAt(h).multiplyScalar(R).add(CENTER)); pathGroup.add(d); }
  }
  function placeSunMarker() { marker.position.copy(sunDir).multiplyScalar(R).add(CENTER); marker.visible = sunDir.y > -0.02; }

  // ---------------------------------------------------------------- vistas
  let mode = 'geral';
  const VIEWS = {
    geral: [[17, 7.5, 11], [-1, 1.2, -14]],
    aerea: [[0, 58, 16], [0, 0, -14]],
    praca: [[7.5, 2.1, -3.4], [-3, 1.8, -19]],
    terraco: [[-4.2, ROOF + 1.75, -26.5], [2, 1.8, -8]],
    rua: [[-6, 1.7, 9.5], [1, 2, -14]],
  };
  const faceDir = c => c.face === '+x' ? [1, 0] : c.face === '-x' ? [-1, 0] : [0, 1];
  function containerView(id) {
    const c = CONTAINERS.find(x => x.id === id), [fx, fz] = faceDir(c), k = camera.aspect < 0.8 ? (c.papel === 'casa' ? 1.7 : 1.35) : 1, side = c.face === '+z' ? [1, 0] : [0, 1];
    const d = (c.papel === 'casa' ? 13 : 10) * k;
    const y = c.papel === 'casa' ? 7.5 : 2.4;
    return [[c.x + fx * d + side[0] * 3 * k, y, c.z + fz * d + side[1] * 2.4 * k], [c.x + fx * 1.2, c.papel === 'casa' ? 2.4 : 1.5, c.z + fz * 1.2]];
  }
  let anim = null;
  function fly([p, t], done) {
    const from = { p: camera.position.clone(), t: controls.target.clone() }, to = { p: new THREE.Vector3(...p), t: new THREE.Vector3(...t) };
    if (reduce) { camera.position.copy(to.p); controls.target.copy(to.t); if (walk.on) camera.lookAt(to.t); else controls.update(); invalidate(); done?.(); return; }
    anim = { from, to, t0: performance.now(), d: 1400, done };
    kick();
  }

  // escolher um container tocando nele
  let selected = 0;
  function select(id) {
    selected = id;
    ctr.forEach(({ c, mat }) => { mat.emissive.set(c.id === id ? 0x3a2a10 : 0x000000); });
    setOutline(id); invalidate();
  }
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (walk.on || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    if (hit) { select(hit.object.userData.id); onPick?.(hit.object.userData.id); }
  });
  // cursor de mão sobre os containers
  canvas.addEventListener('pointermove', e => {
    if (walk.on || e.buttons) return;
    const r = canvas.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    canvas.style.cursor = ray.intersectObjects(pickables, false).length ? 'pointer' : '';
  });

  // ---------------------------------------------------------------- caminhada pela praça
  const EYE = 1.65, clamp = THREE.MathUtils.clamp;
  const BLOCKS = CONTAINERS.map(footprint);
  BLOCKS.push(STAIR, [BIKES[0], BIKES[1], BIKES[2], BIKES[2] + 1], [TOTEM.x - 0.85, TOTEM.x + 0.85, TOTEM.z - 0.25, TOTEM.z + 0.25]);
  for (const t of TABLES) BLOCKS.push([t.x - t.L / 2, t.x + t.L / 2, t.z - t.W / 2 - 0.46, t.z + t.W / 2 + 0.46]);
  BLOCKS.push([KIDS[0] + 2.2 - 2.4 + 1.3, KIDS[0] + 2.2 + 1.6, -4.1, -2.3]);
  // floreiras
  BLOCKS.push([-11.6, -4, -4.6, -4.1], [4, 11.6, -4.6, -4.1], [-12.6, -12.1, -6, -3.4], [12.1, 12.6, -6, -3.4], [-12.6, -12.1, -23.6, -20.8], [12.1, 12.6, -23.6, -20.8]);
  // cerca da frente, com a entrada aberta
  BLOCKS.push([LOT.x0, ENTRY[0], -0.14, 0], [ENTRY[1], LOT.x1, -0.14, 0]);
  const AREA = { x0: LOT.x0 + 0.5, x1: LOT.x1 - 0.5, z0: LOT.z0 + 0.5, z1: 2.5 };
  const walk = { on: false, yaw: 0, pitch: -0.04, keys: new Set(), goal: null, last: 0, drag: null };
  function collide(p) {
    p.x = clamp(p.x, AREA.x0, AREA.x1); p.z = clamp(p.z, AREA.z0, AREA.z1);
    const r = 0.25;
    for (const [x0, x1, z0, z1] of BLOCKS) {
      const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; continue; }
      const o = [[x0 - r - p.x, 0], [x1 + r - p.x, 0], [0, z0 - r - p.z], [0, z1 + r - p.z]].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
      p.x += o[0]; p.z += o[1];
    }
  }
  // no deck o olho sobe os 20 cm do piso
  const eyeAt = p => EYE + (p.x > DECK[0] && p.x < DECK[1] && p.z > DECK[2] && p.z < DECK[3] ? 0.2 : 0.06);
  const look = new THREE.Vector3();
  function applyLook() {
    camera.position.y = eyeAt(camera.position);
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
    const speed = k.has('shift') ? 6 : 3;
    if (mx || mz) { walk.goal = null; const l = Math.hypot(mx, mz); camera.position.x += mx / l * speed * dt; camera.position.z += mz / l * speed * dt; }
    else if (walk.goal) {
      const dx = walk.goal.x - camera.position.x, dz = walk.goal.z - camera.position.z, d = Math.hypot(dx, dz);
      if (d < 0.12) walk.goal = null;
      else {
        const st = Math.min(d, 3.4 * dt); camera.position.x += dx / d * st; camera.position.z += dz / d * st;
        const want = Math.atan2(dx, -dz); let dy = want - walk.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); walk.yaw += dy * Math.min(1, dt * 3);
        const bx = camera.position.x, bz = camera.position.z; collide(camera.position);
        if (Math.hypot(camera.position.x - bx, camera.position.z - bz) > st * 0.6) walk.goal = null;
      }
    }
    const moved = !!(mx || mz || walk.goal || turned);
    if (moved) { collide(camera.position); applyLook(); }
    return moved;
  }
  const groundP = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2), hitP = new THREE.Vector3(), rc = new THREE.Raycaster(), np = new THREE.Vector2();
  canvas.addEventListener('pointerdown', e => { if (!walk.on) return; walk.drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture?.(e.pointerId); });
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
    if (rc.ray.intersectPlane(groundP, hitP) && hitP.distanceTo(camera.position) < 60) { walk.goal = hitP.clone(); collide(walk.goal); kick(); }
  });
  const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
  addEventListener('keydown', e => {
    if (!walk.on || typing(e)) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { walk.keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); kick(); }
  });
  addEventListener('keyup', e => walk.keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => walk.keys.clear());

  // ---------------------------------------------------------------- laço de desenho sob demanda
  let need = true, raf = 0, lastMove = -1e9, hq = false;
  function invalidate() { need = true; if (!raf) raf = requestAnimationFrame(loop); }
  function kick() { lastMove = performance.now(); invalidate(); }
  const fwd = new THREE.Vector3();
  function emitHeading() { camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() > 1e-6) onHeading?.(Math.atan2(fwd.dot(EAST), fwd.dot(NORTH)) * 180 / Math.PI); }
  controls.addEventListener('change', () => { kick(); emitHeading(); });
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = walk.on ? 62 : w < 640 ? 55 : 42; camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(PR_HI); composer.setSize(w, h); }
    hq = false; invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  function draw() { if (composer && bloom && bloom.strength > 0.03) composer.render(); else renderer.render(scene, camera); hq = true; }
  let first = true;
  function loop(now) {
    raf = 0;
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
      if (active || need) draw();
      need = false;
      raf = requestAnimationFrame(loop);
    } else if (need || !hq) { draw(); need = false; }
    if (first) { first = false; onReady?.(); }
  }

  camera.position.set(...VIEWS.geral[0]); controls.target.set(...VIEWS.geral[1]);
  resize(); applySun(); controls.update(); controls.dispatchEvent({ type: 'change' });

  function leaveWalk() {
    walk.on = false; walk.goal = null; controls.enabled = true;
    camera.getWorldDirection(fwd); controls.target.copy(camera.position).addScaledVector(fwd, 12); camera.near = 0.3; resize();
  }
  return {
    setView(v) {
      const wasWalking = walk.on;
      mode = v;
      if (wasWalking && v !== 'caminhar') leaveWalk();
      if (v === 'caminhar') {
        // começa na calçada, diante da entrada
        controls.enabled = false; walk.yaw = 0; walk.pitch = 0.02;
        const start = [0, EYE + 0.06, 1.8], ahead = [0, EYE, -8];
        fly([start, ahead], () => { walk.on = true; camera.near = 0.1; resize(); applyLook(); invalidate(); });
        return;
      }
      fly(VIEWS[v]);
    },
    showContainer(id) {
      if (walk.on) leaveWalk();
      mode = 'container'; select(id); fly(containerView(id));
    },
    select,
    goto(p, t) { if (walk.on) leaveWalk(); fly([p, t]); },
    setTime(m, d, h) { month = m; day = d; hour = h; applySun(); kick(); },
    setSunPath(on) { pathGroup.visible = on; if (on) fly([[0, 70, -150], [0, 20, -14]]); invalidate(); },
    // quadro em alta para a capa e a imagem de compartilhar
    snapshot(w = 1600, h = 900) {
      const ow = canvas.clientWidth, oh = canvas.clientHeight;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      if (composer) { composer.setPixelRatio(1); composer.setSize(w, h); }
      draw();
      const url = canvas.toDataURL('image/png');
      renderer.setPixelRatio(PR_HI); renderer.setSize(ow, oh, false); resize();
      return url;
    },
    get mode() { return mode; },
  };
}
