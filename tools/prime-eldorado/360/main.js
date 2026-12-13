// Visita 360° do decorado ILUSTRATIVO do Prime Eldorado: um panorama equirretangular por ambiente (renders do Blender,
// tools/prime-eldorado/blender/decorado.py). O centro de cada imagem olha para o sul (a varanda); a direita da imagem é o oeste.
import * as THREE from 'three';

// posição de cada ponto na planta (m) — a mesma do decorado.py — e para onde ele leva
const PONTOS = {
  estar:   { nome: 'Sala', pos: [2.4, 1.3], olhar: 0, vai: ['varanda', 'cozinha', 'casal', 'hall'] },
  varanda: { nome: 'Varanda', pos: [2.8, -0.65], olhar: 180, vai: ['estar'] },
  cozinha: { nome: 'Cozinha', pos: [1.5, 2.3], olhar: 150, vai: ['estar', 'hall'] },
  casal:   { nome: 'Quarto de casal', pos: [5.8, 0.75], olhar: 200, vai: ['estar'] },
  hall:    { nome: 'Corredor', pos: [3.65, 4.1], olhar: 0, vai: ['estar', 'quarto2', 'banho'] },
  quarto2: { nome: 'Quarto 2', pos: [1.55, 4.05], olhar: 180, vai: ['hall'] },
  banho:   { nome: 'Banheiro', pos: [4.9, 3.75], olhar: 90, vai: ['hall'] },
};
const ORDEM = ['estar', 'varanda', 'cozinha', 'casal', 'quarto2', 'banho', 'hall'];
const OLHO = 1.55;

const $ = id => document.getElementById(id);
const canvas = $('cena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
const geo = new THREE.SphereGeometry(50, 64, 40); geo.scale(-1, 1, 1);
const esfera = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true }));
scene.add(esfera);

// direção na tela de um ângulo α medido a partir do sul, girando para o oeste (u = 0,5 + α/2π na imagem)
const dirDe = (alfa, h, y) => { const u = 0.5 + alfa / (2 * Math.PI); return new THREE.Vector3(Math.cos(2 * Math.PI * u) * h, y, Math.sin(2 * Math.PI * u) * h); };
const alfaDe = (dx, dy) => Math.atan2(-dx, -dy);

let lon = 0, lat = -5, fov = 75, atual = null;
const loader = new THREE.TextureLoader();
const cache = {};
const textura = n => cache[n] ??= new Promise((ok, erro) => loader.load(`img/${n}.jpg`, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ok(t); }, undefined, erro));

function olharPara() {
  const phi = THREE.MathUtils.degToRad(90 - lat), alfa = THREE.MathUtils.degToRad(lon);
  const d = dirDe(alfa, Math.sin(phi), Math.cos(phi));
  camera.lookAt(d);
}

const botoes = {};
for (const n of ORDEM) {
  const b = document.createElement('button'); b.textContent = PONTOS[n].nome; b.onclick = () => ir(n);
  $('painel').append(b); botoes[n] = b;
}

let marcas = [];
async function ir(n) {
  if (n === atual) return;
  const t = await textura(n);
  const de = atual;
  esfera.material.opacity = 0;
  esfera.material.map = t; esfera.material.needsUpdate = true;
  // ao entrar vindo de outro ambiente, continua olhando no sentido em que andou
  if (de) { const [x0, y0] = PONTOS[de].pos, [x1, y1] = PONTOS[n].pos; lon = THREE.MathUtils.radToDeg(alfaDe(x1 - x0, y1 - y0)); }
  else lon = PONTOS[n].olhar;
  lat = -5; atual = n;
  for (const [k, b] of Object.entries(botoes)) b.setAttribute('aria-pressed', k === n);
  marcas.forEach(m => m.el.remove());
  marcas = PONTOS[n].vai.map(v => {
    const [x0, y0] = PONTOS[n].pos, [x1, y1] = PONTOS[v].pos, dx = x1 - x0, dy = y1 - y0;
    const el = document.createElement('button'); el.className = 'ponto';
    el.innerHTML = `<i></i><span>${PONTOS[v].nome}</span>`; el.onclick = () => ir(v);
    $('pontos').append(el);
    return { el, dir: dirDe(alfaDe(dx, dy), Math.hypot(dx, dy), -OLHO).normalize() };
  });
  history.replaceState(null, '', `#${n}`);
  PONTOS[n].vai.forEach(v => textura(v));      // já baixa os vizinhos
  $('carregando').classList.add('some');
}

// arrastar, roda e pinça
let arrasto = null; const toques = new Map();
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); toques.set(e.pointerId, [e.clientX, e.clientY]); arrasto = { x: e.clientX, y: e.clientY, lon, lat }; });
canvas.addEventListener('pointermove', e => {
  if (!toques.has(e.pointerId)) return;
  const ant = toques.get(e.pointerId); toques.set(e.pointerId, [e.clientX, e.clientY]);
  if (toques.size === 2) {
    const [a, b] = [...toques.values()]; const [o] = [...toques.entries()].filter(([k]) => k !== e.pointerId).map(([, v]) => v);
    const d1 = Math.hypot(a[0] - b[0], a[1] - b[1]), d0 = Math.hypot(ant[0] - o[0], ant[1] - o[1]);
    fov = THREE.MathUtils.clamp(fov * d0 / d1, 40, 95); return;
  }
  if (!arrasto) return;
  const k = fov / canvas.clientHeight;
  lon = arrasto.lon - (e.clientX - arrasto.x) * k; lat = THREE.MathUtils.clamp(arrasto.lat + (e.clientY - arrasto.y) * k, -80, 80);
});
const solta = e => { toques.delete(e.pointerId); arrasto = null; };
canvas.addEventListener('pointerup', solta); canvas.addEventListener('pointercancel', solta);
canvas.addEventListener('wheel', e => { e.preventDefault(); fov = THREE.MathUtils.clamp(fov + e.deltaY * 0.04, 40, 95); }, { passive: false });
addEventListener('keydown', e => {
  const passo = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
  if (passo && document.activeElement === document.body) { lon += passo[0]; lat = THREE.MathUtils.clamp(lat + passo[1], -80, 80); }
});

const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
let parado = 0, ultimo = performance.now(), tam = [0, 0];
canvas.addEventListener('pointerdown', () => { parado = 0; });
const v = new THREE.Vector3();
renderer.setAnimationLoop(agora => {
  const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
  const w = innerWidth, h = innerHeight;
  if (w !== tam[0] || h !== tam[1]) { tam = [w, h]; renderer.setSize(w, h, false); }
  camera.aspect = w / h; camera.fov = fov; camera.updateProjectionMatrix();
  if (esfera.material.opacity < 1) esfera.material.opacity = Math.min(1, esfera.material.opacity + dt * 3);
  parado += dt; if (!reduz && !arrasto && parado > 6) lon += dt * 2;   // gira devagar quando ninguém mexe
  olharPara();
  renderer.render(scene, camera);
  for (const m of marcas) {
    v.copy(m.dir).project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    m.el.hidden = !vis;
    if (vis) m.el.style.transform = `translate(${(v.x + 1) / 2 * w - 22}px, ${(1 - v.y) / 2 * h - 22}px)`;
  }
});

addEventListener('hashchange', () => { const n = location.hash.slice(1); if (PONTOS[n]) ir(n); });
const inicio = location.hash.slice(1);
ir(PONTOS[inicio] ? inicio : 'estar').catch(() => { $('carregando').textContent = 'Não foi possível abrir o decorado. Recarregue a página.'; });
