// Visita 3D do Village Prime Eldorado (Canopus, São Luís/MA).
// Cinco torres de térreo + 9 andares, lazer no miolo e portaria na frente.
// Implantação, número de apartamentos por andar e medidas são ILUSTRATIVOS: vieram das perspectivas do anúncio,
// não de planta. Norte = -z; a portaria fica ao sul (+z). Medidas em metros.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const coarse = matchMedia('(pointer: coarse)').matches;
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- medidas da torre ----------
const W = 24, D = 13, H_AND = 2.9, N_AND = 10; // térreo (0) + 9 andares
const H_TORRE = N_AND * H_AND;
// 8 apartamentos por andar: finais 1–4 na fachada da frente (+z local), 5–8 nos fundos, da esquerda para a direita
const UNI_X = [-9.5, -4.5, 4.5, 9.5];
export const TORRES = [
  { n: 1, x: -46, z: -34 }, { n: 2, x: 0, z: -40 }, { n: 3, x: 46, z: -34 },
  { n: 4, x: -52, z: 14 }, { n: 5, x: 52, z: 14 },
];

// ---------- cena ----------
const canvas = document.getElementById('cena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfd8de, 260, 1400);
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 6000);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.07, maxPolarAngle: Math.PI * 0.48, minDistance: 15, maxDistance: 420, autoRotate: !reduz, autoRotateSpeed: 0.35 });
controls.target.set(0, 8, 0);

const sky = new Sky(); sky.scale.setScalar(4000); scene.add(sky);
const U = sky.material.uniforms; U.turbidity.value = 3; U.rayleigh.value = 1.3; U.mieCoefficient.value = 0.003; U.mieDirectionalG.value = 0.8;
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 700 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xdfeaff, 0x6d6a55, 0.7); scene.add(hemi);
const pmrem = new THREE.PMREMGenerator(renderer);

// ---------- materiais ----------
const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  creme: std(0xeee6d8, 0.75), cinza: std(0x8b8f92, 0.7), cinzaEsc: std(0x5d6164, 0.7), branco: std(0xf4f2ee, 0.55),
  vidro: new THREE.MeshPhysicalMaterial({ color: 0x2c3b45, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.3, emissive: 0xffc98a, emissiveIntensity: 0 }),
  vidroAceso: new THREE.MeshPhysicalMaterial({ color: 0x2c3b45, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.3, emissive: 0xffc98a, emissiveIntensity: 0 }),
  grama: std(0x5f7a3c, 0.95), asfalto: std(0x2f3133, 0.9), calcada: std(0xb9b3a8, 0.9), deck: std(0x9c7a58, 0.8),
  agua: new THREE.MeshPhysicalMaterial({ color: 0x35b6cf, roughness: 0.05, emissive: 0x33d0e8, emissiveIntensity: 0 }),
  campo: std(0x4f8a3a, 0.95), madeira: std(0x7a5636, 0.8), marrom: std(0x6e5a48, 0.7),
  folha: std(0x3f6b33, 0.9), tronco: std(0x6a5440, 0.9), pele: std(0x4c5b3a, 0.9),
  poste: new THREE.MeshBasicMaterial({ color: 0xffe2b8 }),
  ouro: new THREE.LineBasicMaterial({ color: 0xffcf86, depthTest: false, transparent: true }),
  ouroPlaca: new THREE.MeshBasicMaterial({ color: 0xffc574, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
  playA: std(0x9e3b33, 0.9), playB: std(0x3d7d47, 0.9),
};

// ---------- utilidades ----------
const caixa = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
function malha(geos, mat, { sombra = true, recebe = true } = {}) {
  const m = new THREE.Mesh(mergeGeometries(geos.map(g => { g.deleteAttribute && g.index && null; return g.index ? g.toNonIndexed() : g; }), false), mat);
  m.castShadow = sombra; m.receiveShadow = recebe; return m;
}
function rand(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rand(11);

// ---------- torre ----------
// fachada como nas perspectivas: panos creme, faixas cinza verticais entre os apartamentos, núcleo cinza escuro no
// meio, sacadas pequenas com guarda-corpo branco e caixa d'água em cima
function torre({ n, x, z }) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'torre-' + n;
  const creme = [], cinza = [], cinzaEsc = [], branco = [], vidro = [], aceso = [];
  creme.push(caixa(W, H_TORRE, D, 0, H_TORRE / 2, 0));
  cinzaEsc.push(caixa(4.2, H_TORRE + 2.2, D + 0.3, 0, (H_TORRE + 2.2) / 2, 0)); // núcleo das escadas e elevadores
  for (const fx of [-7, 7, -12, 12]) cinza.push(caixa(1.1, H_TORRE + 0.6, D + 0.25, fx * (Math.abs(fx) === 12 ? 0.995 : 1), (H_TORRE + 0.6) / 2, 0));
  branco.push(caixa(W + 0.4, 0.9, D + 0.4, 0, H_TORRE + 0.45, 0)); // platibanda
  branco.push(caixa(6, 3, 5, 0, H_TORRE + 3.6, 0)); // caixa d'água
  // como nas perspectivas: uma coluna cinza atrás de cada pilha de sacadas, faixa branca de laje em cada andar e
  // um rodapé escuro no térreo
  for (const lado of [1, -1]) {
    const fz = lado * (D / 2);
    for (const ux of UNI_X) cinza.push(caixa(3.0, H_TORRE - H_AND + 0.2, 0.1, ux + (ux > 0 ? -1.1 : 1.1), (H_TORRE + H_AND) / 2, fz + lado * 0.06));
    for (let a = 1; a <= N_AND; a++) branco.push(caixa(W + 0.12, 0.2, 0.1, 0, a * H_AND - 0.05, fz + lado * 0.1));
    cinzaEsc.push(caixa(W + 0.1, 0.7, 0.12, 0, 0.35, fz + lado * 0.05));
  }
  for (let a = 0; a < N_AND; a++) {
    const y = a * H_AND;
    for (const lado of [1, -1]) for (const ux of UNI_X) {
      const fz = lado * (D / 2);
      // sacada: laje fina saindo da fachada e guarda-corpo branco
      const bx = ux + (ux > 0 ? -1.1 : 1.1);
      if (a > 0) {
        branco.push(caixa(2.6, 0.14, 1.2, bx, y + 0.07, fz + lado * 0.6));
        branco.push(caixa(2.6, 1.0, 0.06, bx, y + 0.6, fz + lado * 1.18));
      }
      // porta da sacada e janela do quarto
      const acende = R() < 0.6 ? aceso : vidro;
      acende.push(caixa(1.6, 2.2, 0.08, bx, y + 1.15, fz + lado * 0.14));
      acende.push(caixa(1.3, 1.1, 0.08, ux + (ux > 0 ? 1.5 : -1.5), y + 1.5, fz + lado * 0.14));
      // laje marcada na fachada
      cinza.push(caixa(4.6, 0.12, 0.06, ux, y + H_AND - 0.06, fz + lado * 0.04));
    }
    // janelas das laterais
    for (const lado of [1, -1]) for (const wz of [-3, 3]) (R() < 0.5 ? aceso : vidro).push(caixa(0.08, 1.1, 1.3, lado * (W / 2 + 0.02), y + 1.5, wz));
  }
  g.add(malha(creme, M.creme), malha(cinza, M.cinza), malha(cinzaEsc, M.cinzaEsc), malha(branco, M.branco), malha(vidro, M.vidro, { sombra: false }), malha(aceso, M.vidroAceso, { sombra: false }));
  return g;
}

// ---------- implantação ----------
function chao() {
  const grupo = new THREE.Group();
  const grama = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), M.grama); grama.receiveShadow = true; grupo.add(grama);
  const asf = [], calc = [];
  // anel viário interno e acesso pela portaria
  const anel = [[0, 66, 170, 9], [0, -66, 170, 9], [-80, 0, 9, 141], [80, 0, 9, 141], [0, 82, 9, 30]];
  for (const [x, z, w, d] of anel) asf.push(caixa(w, 0.06, d, x, 0.03, z));
  // vagas de garagem ao longo do anel
  for (const [x0, z0, dx, dz, n] of [[-72, 56, 6, 0, 24], [-72, -56, 6, 0, 24], [-70, -50, 0, 5, 20], [70, -50, 0, 5, 20]])
    for (let i = 0; i < n; i++) asf.push(caixa(dx ? 2.5 : 5, 0.05, dz ? 2.5 : 5, x0 + i * dx, 0.035, z0 + i * dz));
  calc.push(caixa(176, 0.1, 2.5, 0, 0.05, 72), caixa(176, 0.1, 2.5, 0, 0.05, -72));
  // muro do condomínio
  const muro = [caixa(180, 2.4, 0.3, -0, 1.2, 76.5).translate(0, 0, 0)];
  muro.push(caixa(0.3, 2.4, 153, -89.8, 1.2, 0), caixa(0.3, 2.4, 153, 89.8, 1.2, 0), caixa(180, 2.4, 0.3, 0, 1.2, -76.5));
  grupo.add(malha(asf, M.asfalto, { sombra: false }), malha(calc, M.calcada, { sombra: false }), malha(muro, M.branco));
  return grupo;
}

function lazer() {
  const g = new THREE.Group();
  // piscina adulto e infantil com deck
  g.add(malha([caixa(22, 0.2, 14, -8, 0.1, 22)], M.deck, { sombra: false }));
  g.add(malha([caixa(14, 0.22, 7, -10, 0.12, 21), caixa(4, 0.22, 4, 2, 0.12, 21)], M.agua, { sombra: false }));
  // salão de festas, academia e spa: bloco térreo branco com caixa d'água cilíndrica (como na perspectiva)
  const salao = [caixa(20, 4, 10, 18, 2, 24), caixa(10, 4, 8, 32, 2, 10)];
  g.add(malha(salao, M.branco));
  const tanque = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 5, 24).translate(14, 6.5, 26), M.branco); tanque.castShadow = true; g.add(tanque);
  const vid = []; for (let i = 0; i < 5; i++) vid.push(caixa(2, 2, 0.08, 10 + i * 4, 2, 18.95)); g.add(malha(vid, M.vidroAceso, { sombra: false }));
  // campo gramado com alambrado
  g.add(malha([caixa(34, 0.06, 20, 0, 0.04, -8)], M.campo, { sombra: false }));
  const linhas = []; for (const [w, d, x, z] of [[34, 0.15, 0, 2], [34, 0.15, 0, -18], [0.15, 20, 17, -8], [0.15, 20, -17, -8], [0.15, 20, 0, -8]]) linhas.push(caixa(w, 0.02, d, x, 0.08, z));
  g.add(malha(linhas, M.branco, { sombra: false }));
  const alamb = new THREE.Mesh(new THREE.BoxGeometry(36, 5, 22).translate(0, 2.5, -8), new THREE.MeshBasicMaterial({ color: 0x2f4a3a, wireframe: true, transparent: true, opacity: 0.35 })); g.add(alamb);
  // playground emborrachado e calistenia
  const pa = [], pb = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) ((i + j) % 2 ? pa : pb).push(caixa(3, 0.08, 3, -36 + i * 3, 0.05, 40 + j * 3));
  g.add(malha(pa, M.playA, { sombra: false }), malha(pb, M.playB, { sombra: false }));
  g.add(malha([caixa(0.2, 3, 0.2, -31, 1.5, 41), caixa(0.2, 3, 0.2, -31, 1.5, 44), caixa(2.4, 0.3, 3.4, -31, 3.1, 42.5), caixa(1.2, 0.1, 4, -29, 1.4, 42.5).rotateZ(0)], M.madeira));
  g.add(malha([caixa(12, 0.06, 8, 36, 0.04, 40)], M.cinzaEsc, { sombra: false }));
  g.add(malha([caixa(0.1, 2.4, 0.1, 33, 1.2, 40), caixa(0.1, 2.4, 0.1, 37, 1.2, 40), caixa(4, 0.08, 0.08, 35, 2.4, 40)], M.cinzaEsc));
  // portaria: pórtico marrom e guarita envidraçada, como na perspectiva
  g.add(malha([caixa(1.4, 6, 1.4, -8, 3, 77), caixa(1.4, 6, 1.4, 8, 3, 77), caixa(19, 1.6, 1.6, 0, 6.2, 77)], M.marrom));
  g.add(malha([caixa(6, 4, 5, 14, 2, 80)], M.marrom), malha([caixa(5.2, 3.2, 0.08, 14, 2.1, 82.55)], M.vidroAceso, { sombra: false }));
  return g;
}

function arvores() {
  const g = new THREE.Group();
  const pts = [];
  const livre = (x, z) => !TORRES.some(t => Math.abs(x - t.x) < W / 2 + 4 && Math.abs(z - t.z) < D / 2 + 4) && !(Math.abs(x) < 20 && z > -20 && z < 4) && !(x > -21 && x < 40 && z > 6 && z < 32);
  for (let i = 0; i < 160 && pts.length < 70; i++) { const x = (R() - 0.5) * 165, z = (R() - 0.5) * 140; if (livre(x, z) && Math.abs(Math.abs(z) - 66) > 7 && Math.abs(Math.abs(x) - 80) > 7) pts.push([x, z]); }
  for (let i = 0; i < 26; i++) pts.push([-88 + i * 7 + (R() - 0.5) * 2, 92 + R() * 8]); // rua da frente
  const geoT = new THREE.CylinderGeometry(0.18, 0.28, 3, 6).translate(0, 1.5, 0), geoF = new THREE.IcosahedronGeometry(2.4, 1).translate(0, 4.6, 0);
  const tr = new THREE.InstancedMesh(geoT, M.tronco, pts.length), fo = new THREE.InstancedMesh(geoF, M.folha, pts.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  pts.forEach(([x, z], i) => { const s = 0.8 + R() * 0.6; m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); tr.setMatrixAt(i, m); fo.setMatrixAt(i, m); fo.setColorAt(i, c.setHSL(0.27 + R() * 0.05, 0.38, 0.26 + R() * 0.08)); });
  for (const o of [tr, fo]) { o.castShadow = true; o.receiveShadow = true; g.add(o); }
  // coqueiros (aparecem em todas as perspectivas): na portaria, em volta da piscina e na rua da frente
  const coq = [[-13, 74], [13, 74], [-20, 70], [20, 70], [-22, 14], [6, 30], [-26, 28], [26, 4], [-70, 70], [70, 70], [-6, 96], [6, 96], [-40, 96], [40, 96]];
  const palma = [new THREE.CylinderGeometry(0.16, 0.26, 8, 6).translate(0, 4, 0)];
  for (let k = 0; k < 8; k++) { const f = new THREE.ConeGeometry(0.5, 3.6, 4).rotateZ(Math.PI / 2 + 0.35).translate(1.8, 7.6, 0).scale(1, 1, 0.35); f.rotateY(k * Math.PI / 4); palma.push(f); }
  const palmaG = mergeGeometries(palma.map(x => x.index ? x.toNonIndexed() : x).map(x => { for (const a of Object.keys(x.attributes)) if (!['position', 'normal'].includes(a)) x.deleteAttribute(a); return x; }));
  const pm = new THREE.InstancedMesh(palmaG, M.folha, coq.length);
  coq.forEach(([x, z], i) => { const s = 0.85 + R() * 0.3; m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6), new THREE.Vector3(s, s, s)); pm.setMatrixAt(i, m); });
  pm.castShadow = true; g.add(pm);
  // sombra de contato sob cada torre: o chão escurece junto à base
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const cx = sc.getContext('2d');
  const gr = cx.createRadialGradient(32, 32, 8, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const st = new THREE.CanvasTexture(sc), sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false });
  for (const t of TORRES) { const p = new THREE.Mesh(new THREE.PlaneGeometry(W + 12, D + 12).rotateX(-Math.PI / 2), sm); p.position.set(t.x, 0.07, t.z); g.add(p); }
  // carros estacionados
  const carros = []; for (let i = 0; i < 46; i++) { const lado = i % 2 ? 1 : -1; carros.push(caixa(4.3, 1.4, 1.9, -70 + (i >> 1) * 6.1, 0.75, lado * 56)); }
  const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(0xffffff, 0.3, { metalness: 0.5 }), carros.length);
  carros.forEach((g0, i) => { g0.computeBoundingBox(); const b = g0.boundingBox, ctr = new THREE.Vector3(), sz = new THREE.Vector3(); b.getCenter(ctr); b.getSize(sz); if (R() < 0.35) { cm.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); return; } m.compose(ctr, new THREE.Quaternion(), sz); cm.setMatrixAt(i, m); cm.setColorAt(i, c.set([0xf2f2f2, 0xc8c8c8, 0x30343a, 0x8c1f1f, 0x46566b][Math.floor(R() * 5)])); });
  cm.castShadow = true; g.add(cm);
  // postes de luz do anel
  const postes = []; for (let i = 0; i < 12; i++) { postes.push([-75 + i * 13.6, 61]); postes.push([-75 + i * 13.6, -61]); }
  const lp = postes.map(([x, z]) => caixa(0.5, 0.25, 0.5, x, 6, z));
  g.add(malha(postes.map(([x, z]) => caixa(0.15, 6, 0.15, x, 3, z)), M.cinzaEsc), malha(lp, M.poste, { sombra: false }));
  // entorno: quadras baixas em volta do condomínio, só para dar escala
  const ent = []; for (let i = 0; i < 90; i++) { const a = R() * Math.PI * 2, r = 140 + R() * 300, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 70 && Math.abs(x) < 120 && r < 170) continue; const h = 3 + R() * (R() < 0.12 ? 22 : 6); ent.push(caixa(8 + R() * 10, h, 8 + R() * 10, x, h / 2, z)); }
  g.add(malha(ent, std(0xd8d0c2, 0.9)));
  return g;
}

const torres = TORRES.map(torre); torres.forEach(t => scene.add(t));
scene.add(chao(), lazer(), arvores());

// ---------- realce da unidade ----------
const realce = new THREE.Group(); realce.visible = false; realce.renderOrder = 10; scene.add(realce);
const placa = new THREE.Mesh(new THREE.PlaneGeometry(4.6, H_AND - 0.2), M.ouroPlaca); placa.renderOrder = 9;
const borda = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(4.6, H_AND - 0.2)), M.ouro); borda.renderOrder = 11;
const andarAnel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.6, 0.02, D + 0.6)), new THREE.LineBasicMaterial({ color: 0xffcf86, transparent: true, opacity: 0.7 }));
realce.add(placa, borda, andarAnel);
const etiqueta = document.getElementById('etiqueta');
let unidade = null;
export function mostrarUnidade(nTorre, andar, final) {
  const t = TORRES[nTorre - 1], frente = final <= 4, ux = UNI_X[(final - 1) % 4] * (frente ? 1 : -1), lado = frente ? 1 : -1;
  const y = andar * H_AND + H_AND / 2;
  const p = new THREE.Vector3(t.x + ux, y, t.z + lado * (D / 2 + 1.35));
  placa.position.copy(p); borda.position.copy(p); placa.rotation.y = borda.rotation.y = frente ? 0 : Math.PI;
  andarAnel.position.set(t.x, andar * H_AND + 0.05, t.z);
  realce.visible = true;
  unidade = { p, texto: `Torre ${nTorre} · ${andar === 0 ? 'Térreo' : andar + 'º andar'} · Apto ${andar === 0 ? 'T0' + final : andar * 100 + final}` };
  etiqueta.textContent = unidade.texto;
  const fora = new THREE.Vector3(0, 0, lado * 38).add(new THREE.Vector3(ux * 0.6, 0, 0));
  voar(p.clone().add(fora).setY(Math.max(4, y + 6)), p.clone(), 2.2);
}
export function limparUnidade() { realce.visible = false; unidade = null; etiqueta.hidden = true; }

// ---------- sol e hora ----------
// São Luís fica quase no Equador: o sol nasce a leste (+x), passa quase a pino e se põe a oeste por volta das 18h
let hora = 16.5;
export function setHora(h) {
  hora = h;
  const k = (h - 6) / 12, alt = Math.sin(Math.PI * k) * 78 * Math.PI / 180, az = Math.PI * k;
  const dir = new THREE.Vector3(Math.cos(az), Math.sin(alt), -0.18).normalize();
  U.sunPosition.value.copy(dir);
  const noite = THREE.MathUtils.smoothstep(-dir.y, -0.02, 0.12), baixo = 1 - THREE.MathUtils.smoothstep(dir.y, 0.05, 0.35);
  sun.position.copy(dir.y > 0 ? dir : new THREE.Vector3(-0.3, 0.6, 0.4)).multiplyScalar(300);
  sun.color.setRGB(1, 0.94 - baixo * 0.25, 0.86 - baixo * 0.42).lerp(new THREE.Color(0x9fb4d6), noite);
  sun.intensity = THREE.MathUtils.lerp(3.2, 0.25, noite) * (1 - baixo * 0.3);
  hemi.intensity = THREE.MathUtils.lerp(0.75, 0.22, noite);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(0.42 + baixo * 0.25, 0.9, noite);
  scene.fog.color.setRGB(0.8, 0.85, 0.88).lerp(new THREE.Color(0xe4b996), baixo * 0.6).lerp(new THREE.Color(0x0d1620), noite);
  sky.visible = noite < 0.98; scene.background = new THREE.Color(0x0b1420);
  const luz = Math.max(noite, baixo * 0.4);
  M.vidroAceso.emissiveIntensity = 1.1 * luz; M.agua.emissiveIntensity = 0.7 * noite;
  M.poste.color.setRGB(1, 0.85, 0.6).multiplyScalar(0.5 + 3 * noite);
  envSujo = true;
}
let envSujo = true;
function refazEnv() { const rt = pmrem.fromScene(sky.visible ? (() => { const s = new THREE.Scene(); const k = new Sky(); k.scale.setScalar(100); for (const n of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) k.material.uniforms[n].value = U[n].value; k.material.uniforms.sunPosition.value.copy(U.sunPosition.value); s.add(k); return s; })() : new THREE.Scene(), 0, 0.1, 1000); if (scene.environment) scene.environment.dispose(); scene.environment = rt.texture; envSujo = false; }

// ---------- câmera ----------
export const VISTAS = {
  portaria: { pos: [-6, 2.6, 118], alvo: [0, 13, 0] },
  aerea: { pos: [150, 120, 165], alvo: [0, 4, 0] },
  lazer: { pos: [-40, 16, 70], alvo: [0, 2, 12] },
  torres: { pos: [95, 22, -5], alvo: [0, 14, -30] },
};
let voo = null;
function voar(pos, alvo, dur = 2.4) { voo = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone ? pos : new THREE.Vector3(...pos), t1: alvo.clone ? alvo : new THREE.Vector3(...alvo), k: 0, dur: reduz ? 0.01 : dur }; controls.autoRotate = false; }
export function irVista(n) { const v = VISTAS[n]; limparUnidade(); voar(v.pos, v.alvo); }
canvas.addEventListener('pointerdown', () => { controls.autoRotate = false; voo = null; });

// ---------- laço ----------
function tamanho() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(tamanho).observe(canvas); tamanho();
// entrada: a câmera desce do alto, de longe, até a vista aérea (como a chegada pelo céu do Atlântico)
const temUnidade = new URLSearchParams(location.search).has('torre');
camera.position.set(...(reduz || temUnidade ? VISTAS.aerea.pos : [520, 420, 640])); controls.target.set(...VISTAS.aerea.alvo);
if (!reduz && !temUnidade) { voar(VISTAS.aerea.pos, VISTAS.aerea.alvo, 3.6); controls.autoRotate = !reduz; voo.depois = () => { controls.autoRotate = true; }; }
setHora(hora);
const v = new THREE.Vector3();
let ultimo = performance.now(), quadros = 0, pendente = null;
renderer.setAnimationLoop(agora => {
  const dt = Math.max(0, Math.min(0.05, (agora - ultimo) / 1000)); ultimo = agora; quadros++;
  if (pendente && quadros > 3) { const f = pendente; pendente = null; f(); }
  if (envSujo) refazEnv();
  if (voo) {
    voo.k = Math.min(1, voo.k + Math.min(0.3, (agora - (voo.ult ?? agora)) / 1000 || dt) / voo.dur); voo.ult = agora; const e = voo.k < 0.5 ? 4 * voo.k ** 3 : 1 - (-2 * voo.k + 2) ** 3 / 2;
    camera.position.lerpVectors(voo.p0, voo.p1, e); controls.target.lerpVectors(voo.t0, voo.t1, e); camera.lookAt(controls.target);
    if (voo.k >= 1) { const d = voo.depois; voo = null; d && d(); }
  } else controls.update();
  if (unidade) M.ouroPlaca.opacity = 0.28 + 0.16 * Math.sin(agora / 260);
  if (unidade) { // etiqueta presa à unidade
    v.copy(unidade.p).setY(unidade.p.y + 2.2).project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    etiqueta.hidden = !vis;
    if (vis) etiqueta.style.transform = `translate(${(v.x * 0.5 + 0.5) * canvas.clientWidth}px, ${(-v.y * 0.5 + 0.5) * canvas.clientHeight}px) translate(-50%, -100%)`;
  }
  renderer.render(scene, camera);
});

// ---------- interface ----------
const $ = id => document.getElementById(id);
for (const b of document.querySelectorAll('[data-vista]')) b.addEventListener('click', () => { irVista(b.dataset.vista); for (const o of document.querySelectorAll('[data-vista]')) o.setAttribute('aria-pressed', o === b); });
const rotHora = h => `${String(Math.floor(h)).padStart(2, '0')}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
$('hora').addEventListener('input', e => { setHora(+e.target.value); $('horaTxt').textContent = rotHora(+e.target.value); });
$('horaTxt').textContent = rotHora(hora);
$('achar').addEventListener('submit', e => { e.preventDefault(); for (const o of document.querySelectorAll('[data-vista]')) o.setAttribute('aria-pressed', false); mostrarUnidade(+$('fTorre').value, +$('fAndar').value, +$('fFinal').value); });
// unidade pela URL: ?torre=3&andar=5&final=2 (o link que o corretor manda para o cliente)
const q = new URLSearchParams(location.search);
// a unidade do link só depois que a cena já desenhou alguns quadros (antes disso o voo começava fora de hora)
const quandoPronto = fn => { pendente = fn; };
if (q.has('torre')) quandoPronto(() => { $('fTorre').value = q.get('torre'); $('fAndar').value = q.get('andar') || 5; $('fFinal').value = q.get('final') || 1; $('achar').requestSubmit(); });
$('carregando').hidden = true;
