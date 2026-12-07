// Planta em 3D: a planta humanizada vira o piso e as paredes sobem dela, como uma maquete.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const A = '/assets/residencial-atlantico/planta3d';
const S = 0.01;          // 1 px da planta = 1 cm de cena
const ALTURA = 0.62;     // altura das paredes da maquete (corte baixo, para ver dentro)
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ambientes do Final 01, em px da planta recortada (o Final 02 é o espelho)
const AMBIENTES = [
  { id: 'sacada', nome: 'Sacada com churrasqueira', x: 90, y: 70 },
  { id: 'living', nome: 'Living', x: 290, y: 225 },
  { id: 'jantar', nome: 'Jantar', x: 140, y: 230 },
  { id: 'cozinha', nome: 'Cozinha', x: 130, y: 340 },
  { id: 'suite1', nome: 'Suíte 1', x: 140, y: 700 },
  { id: 'suite2', nome: 'Suíte 2', x: 110, y: 840 },
  { id: 'suite3', nome: 'Suíte 3', x: 320, y: 940 },
];

const palco = document.getElementById('palco');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
palco.appendChild(renderer.domElement);

const cena = new THREE.Scene();
cena.background = new THREE.Color('#0b151b');
cena.fog = new THREE.Fog('#0b151b', 14, 30);
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 80);

cena.add(new THREE.HemisphereLight('#f4ead9', '#1b2a33', 0.9));
const sol = new THREE.DirectionalLight('#ffe2b8', 2.4); // fim de tarde, vindo do mar (leste, topo da planta)
sol.position.set(3.5, 7, -6);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 25 });
sol.shadow.bias = -0.0004;
sol.shadow.radius = 4;
cena.add(sol);

const maquete = new THREE.Group();
cena.add(maquete);
const paredes = new THREE.Group();
maquete.add(paredes);

const controles = new OrbitControls(camera, renderer.domElement);
Object.assign(controles, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 3, maxDistance: 26, maxPolarAngle: 1.25, minPolarAngle: 0.05 });

let dados, metadeW = 0, metadeH = 0, espelho = 1;
const rotulos = [];

function mundo(px, py) { return new THREE.Vector3((px - metadeW) * S * espelho, 0, (py - metadeH) * S); }

async function montar() {
  dados = await (await fetch(`${A}/final01.json`)).json();
  metadeW = dados.largura / 2; metadeH = dados.altura / 2;
  const tex = await new THREE.TextureLoader().loadAsync(`${A}/final01-piso.webp`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const w = dados.largura * S, h = dados.altura * S;
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true;
  maquete.add(piso);
  const laje = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.18, h + 0.3), new THREE.MeshStandardMaterial({ color: '#e9e2d6', roughness: 0.95 }));
  laje.position.y = -0.091; laje.receiveShadow = true;
  maquete.add(laje);
  const mat = new THREE.MeshStandardMaterial({ color: '#f3efe8', roughness: 0.9 });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  for (const [x, y, rw, rh] of dados.paredes) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(rw * S, ALTURA, rh * S);
    m.position.set((x + rw / 2 - metadeW) * S, 0, (y + rh / 2 - metadeH) * S);
    m.castShadow = m.receiveShadow = true;
    paredes.add(m);
  }
  criarRotulos();
}

function criarRotulos() {
  const camada = document.getElementById('rotulos');
  const lista = document.getElementById('ambientes');
  for (const a of AMBIENTES) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'rotulo'; el.textContent = a.nome;
    el.addEventListener('click', () => irPara(a));
    camada.appendChild(el);
    rotulos.push({ a, el });
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = a.nome;
    b.addEventListener('click', () => irPara(a));
    li.appendChild(b); lista.appendChild(li);
  }
}

// voo de câmera: interpola posição e alvo
let voo = null;
function voar(pos, alvo, ms = 1100) {
  if (reduz) { camera.position.copy(pos); controles.target.copy(alvo); return; }
  voo = { de: camera.position.clone(), alvoDe: controles.target.clone(), pos, alvo, t0: performance.now(), ms };
}
function irPara(a) {
  const p = mundo(a.x, a.y);
  voar(new THREE.Vector3(p.x + 1.6 * espelho, 3.4, p.z + 2.6), p);
}
// tela larga: a maquete deitada (comprimento na horizontal), vista de lado; celular em pé: vista de frente
function visaoGeral() {
  const largo = palco.clientWidth / palco.clientHeight > 1;
  const alvo = new THREE.Vector3(0, 0, largo ? 0.4 : -0.25);
  voar(largo ? new THREE.Vector3(11 * espelho, 12, 2.2) : new THREE.Vector3(2.4 * espelho, 15, 12.2), alvo);
}

// entrada: começa como a planta vista de cima e as paredes sobem enquanto a câmera inclina
let subida = reduz ? 1 : 0, t0 = 0;
function entrada() {
  const d = dados.altura * S;
  camera.position.set(0.001, d * 1.55, 0.002);
  controles.target.set(0, 0, 0);
  if (reduz) { visaoGeral(); return; }
  t0 = performance.now();
  setTimeout(visaoGeral, 500);
}

function espelhar(final, mover = true) {
  espelho = final === '02' ? -1 : 1;
  maquete.scale.x = espelho;
  document.querySelectorAll('[data-final]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.final === final)));
  document.getElementById('titulo-final').textContent = `Final ${final}`;
  if (mover) visaoGeral();
}
document.querySelectorAll('[data-final]').forEach((b) => b.addEventListener('click', () => espelhar(b.dataset.final)));
document.getElementById('btn-geral').addEventListener('click', visaoGeral);
if (new URLSearchParams(location.search).get('final') === '02') espelhar('02', false);

const ease = (t) => 1 - Math.pow(1 - t, 3);
const v = new THREE.Vector3();
function quadro(agora) {
  if (subida < 1) {
    subida = Math.min(1, (agora - t0) / 1800);
    paredes.scale.y = Math.max(0.001, ease(subida));
  }
  if (voo) {
    const k = ease(Math.min(1, (agora - voo.t0) / voo.ms));
    camera.position.lerpVectors(voo.de, voo.pos, k);
    controles.target.lerpVectors(voo.alvoDe, voo.alvo, k);
    if (k >= 1) voo = null;
  }
  controles.update();
  renderer.render(cena, camera);
  const r = renderer.domElement.getBoundingClientRect();
  for (const { a, el } of rotulos) {
    v.copy(mundo(a.x, a.y)); v.y = ALTURA * 0.9;
    v.project(camera);
    const vis = v.z < 1 && subida >= 1;
    el.style.opacity = vis ? '1' : '0';
    el.style.transform = `translate(${(v.x * 0.5 + 0.5) * r.width}px, ${(-v.y * 0.5 + 0.5) * r.height}px) translate(-50%, -50%)`;
  }
  requestAnimationFrame(quadro);
}

function ajustar() {
  const w = palco.clientWidth, h = palco.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w < 600 ? 48 : 38;
  camera.updateProjectionMatrix();
}
addEventListener('resize', ajustar);

ajustar();
montar().then(() => { entrada(); document.getElementById('carregando').hidden = true; requestAnimationFrame(quadro); });
