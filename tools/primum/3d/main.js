// Visita 3D do Primum Residencial (Benetton, Cocal do Sul/SC).
// Duas torres (blocos A e B) de térreo em pilotis + 9 andares, 8 apartamentos por andar, lado a lado na frente do
// lote; playground e estar entre elas; estacionamento nos fundos; portaria na rua lateral.
// Fonte: implantação (planta de cobertura), planta tipo e perspectivas da Benetton. Medidas APROXIMADAS, lidas nas
// imagens; posição de cada final e número de andares ainda a confirmar. Eixos: +x = leste (rua lateral),
// +z = frente (jardim e avenida), -z = fundos (estacionamento). Metros.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const coarse = matchMedia('(pointer: coarse)').matches;
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- medidas ----------
const W = 38, D = 16.5, H_T = 3.4, H_AND = 2.9, N_AND = 9; // térreo em pilotis + 9 andares
const H_TORRE = H_T + N_AND * H_AND;
const UNI_X = [-14.75, -6.25, 6.25, 14.75]; // centro de cada apartamento, de oeste para leste
// finais na frente e nos fundos, de oeste para leste: cantos = Tipo 2 (com suíte, finais 2, 3, 6, 7), meio = Tipo 1
const FINAIS = { frente: [2, 1, 4, 3], fundos: [7, 8, 5, 6] };
export const TORRES = { A: { x: -29, z: 14 }, B: { x: 29, z: 14 } };

// ---------- cena ----------
const canvas = document.getElementById('cena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfd8de, 260, 1500);
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 6000);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.07, maxPolarAngle: Math.PI * 0.48, minDistance: 12, maxDistance: 380, autoRotate: !reduz, autoRotateSpeed: 0.35 });

const sky = new Sky(); sky.scale.setScalar(4000); scene.add(sky);
const U = sky.material.uniforms; U.turbidity.value = 3; U.rayleigh.value = 1.4; U.mieCoefficient.value = 0.003; U.mieDirectionalG.value = 0.8;
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 700 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xdfeaff, 0x5f6a48, 0.7); scene.add(hemi);
const pmrem = new THREE.PMREMGenerator(renderer);

// ---------- materiais (cores tiradas das perspectivas) ----------
const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const vidro = () => new THREE.MeshPhysicalMaterial({ color: 0x2a3644, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.3, emissive: 0xffc98a, emissiveIntensity: 0 });
const M = {
  lilas: std(0xc3bdcc, 0.75), grafite: std(0x2b3340, 0.7), madeira: std(0x7f4b27, 0.7), laranja: std(0xb46a35, 0.65),
  branco: std(0xf1f0ec, 0.55), base: std(0x3a4049, 0.8), pilar: std(0x4a515b, 0.75),
  vidro: vidro(), vidroAceso: vidro(),
  grama: std(0x5e7a3b, 0.95), mata: std(0x3c5a2c, 0.95), asfalto: std(0x3a3d41, 0.9), paver: std(0x9a958c, 0.9), faixa: std(0xf2f2f2, 0.6),
  areia: std(0xc9b48e, 0.95), folha: std(0x3d6a32, 0.9), florida: std(0x8a5aa6, 0.9), tronco: std(0x6a5440, 0.9),
  poste: new THREE.MeshBasicMaterial({ color: 0xffe2b8 }),
  marca: new THREE.MeshBasicMaterial({ color: 0xd4e24a }),
  realce: new THREE.LineBasicMaterial({ color: 0xe6f25a, depthTest: false, transparent: true }),
  realcePlaca: new THREE.MeshBasicMaterial({ color: 0xd4e24a, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
  play: [std(0xc0392b, 0.8), std(0xf1c40f, 0.8), std(0x2e86de, 0.8), std(0x27ae60, 0.8)],
};

// ---------- utilidades ----------
const caixa = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
function malha(geos, mat, { sombra = true, recebe = true } = {}) {
  const m = new THREE.Mesh(mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g), false), mat);
  m.castShadow = sombra; m.receiveShadow = recebe; return m;
}
function rand(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rand(17);

// ---------- torre ----------
// fachada como nas perspectivas: panos lilás, recuo grafite com a sacada (painel de madeira alaranjada) em cada
// apartamento, faixa de madeira nos cantos, núcleo grafite no meio subindo acima da cobertura com o "B" da Benetton,
// platibanda grafite e térreo em pilotis com a garagem por baixo
function torre(nome, { x, z }) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'bloco-' + nome;
  const L = [], GR = [], MA = [], LA = [], BR = [], VI = [], AC = [], BA = [], PI = [];
  const h = N_AND * H_AND;
  L.push(caixa(W, h, D, 0, H_T + h / 2, 0));
  GR.push(caixa(4.4, h + 3.2, D + 0.3, 0, H_T + (h + 3.2) / 2, 0)); // núcleo de escada e elevadores
  GR.push(caixa(W + 0.5, 1.0, D + 0.5, 0, H_TORRE + 0.5, 0)); // platibanda
  // térreo: volume recuado (garagem, hall, salão no bloco B) e pilares na borda
  BA.push(caixa(W - 3, H_T, D - 3, 0, H_T / 2, 0));
  for (const px of [-18.5, -12.4, -6.2, 6.2, 12.4, 18.5]) for (const pz of [-D / 2 + 0.4, D / 2 - 0.4]) PI.push(caixa(0.6, H_T, 0.6, px, H_T / 2, pz));
  GR.push(caixa(W + 0.2, 0.5, D + 0.2, 0, H_T - 0.25, 0)); // laje de transição
  for (const lado of [1, -1]) {
    const fz = lado * (D / 2);
    for (let i = 0; i < 4; i++) {
      const ux = UNI_X[i], paraNucleo = ux > 0 ? -1 : 1, canto = i === 0 || i === 3;
      const sx = ux + paraNucleo * 1.6; // sacada deslocada para o lado do núcleo
      GR.push(caixa(3.0, h, 0.5, sx, H_T + h / 2, fz - lado * 0.2)); // recuo grafite (desenhado como faixa)
      if (canto) MA.push(caixa(3.2, h, 0.16, ux - paraNucleo * 2.6, H_T + h / 2, fz + lado * 0.07)); // faixa de madeira no canto
      for (let a = 0; a < N_AND; a++) {
        const y = H_T + a * H_AND;
        LA.push(caixa(2.8, 1.05, 0.12, sx, y + 0.55, fz + lado * 0.75)); // guarda-corpo de madeira alaranjada
        BR.push(caixa(2.9, 0.16, 1.3, sx, y + 0.04, fz + lado * 0.6)); // laje da sacada
        (R() < 0.55 ? AC : VI).push(caixa(1.6, 2.1, 0.08, sx, y + 1.15, fz + lado * 0.06)); // porta da sacada
        const jx = ux - paraNucleo * (canto ? 2.6 : 1.6);
        (R() < 0.5 ? AC : VI).push(caixa(1.4, 1.15, 0.08, jx, y + 1.5, fz + lado * (canto ? 0.18 : 0.06)));
        BR.push(caixa(1.55, 0.1, 0.14, jx, y + 0.9, fz + lado * (canto ? 0.2 : 0.08))); // peitoril branco
      }
    }
  }
  // laterais: faixa de madeira no meio com janelas, como na perspectiva vertical
  for (const lado of [1, -1]) {
    const fx = lado * (W / 2);
    MA.push(caixa(0.16, h, 5.2, fx + lado * 0.07, H_T + h / 2, 0));
    for (let a = 0; a < N_AND; a++) for (const wz of [-1.3, 1.3, -6, 6]) (R() < 0.45 ? AC : VI).push(caixa(0.08, 1.1, 1.2, fx + lado * (Math.abs(wz) < 2 ? 0.16 : 0.02), H_T + a * H_AND + 1.5, wz));
  }
  g.add(malha(L, M.lilas), malha(GR, M.grafite), malha(MA, M.madeira), malha(LA, M.laranja), malha(BR, M.branco),
    malha(BA, M.base), malha(PI, M.pilar), malha(VI, M.vidro, { sombra: false }), malha(AC, M.vidroAceso, { sombra: false }));
  // o "B" verde-limão no alto do núcleo, frente e fundos
  for (const lado of [1, -1]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), M.marca);
    b.position.set(0, H_TORRE + 1.6, lado * (D / 2 + 0.17)); if (lado < 0) b.rotation.y = Math.PI; g.add(b);
  }
  return g;
}

// ---------- implantação ----------
function terreno() {
  const g = new THREE.Group();
  const grama = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), M.mata); grama.receiveShadow = true; g.add(grama);
  const asf = [], pav = [], gr = [], fx = [];
  // lote: estacionamento nos fundos (asfalto), faixa de jardim na frente, calçadas
  asf.push(caixa(124, 0.06, 46, 0, 0.03, -21));
  pav.push(caixa(124, 0.07, 20, 0, 0.035, 12));
  gr.push(caixa(124, 0.08, 6, 0, 0.04, 25));
  pav.push(caixa(140, 0.1, 3, 0, 0.05, 29.5), caixa(3, 0.1, 110, 63.5, 0.05, -10));
  // ruas: avenida na frente e rua lateral a leste, com faixa tracejada
  asf.push(caixa(220, 0.05, 10, 0, 0.02, 36), caixa(10, 0.05, 160, 70, 0.02, -10));
  for (let i = -10; i <= 10; i++) fx.push(caixa(4, 0.02, 0.2, i * 10, 0.05, 36));
  for (let i = -8; i <= 6; i++) fx.push(caixa(0.2, 0.02, 4, 70, 0.05, i * 10));
  // vagas: quatro fileiras como na planta de cobertura
  for (const zv of [-38, -27, -16, -5]) for (let i = 0; i < 26; i++) fx.push(caixa(0.12, 0.02, 4.6, -56 + i * 4.4, 0.07, zv));
  // canteiros floridos entre as fileiras do meio
  for (let i = 0; i < 12; i++) gr.push(caixa(6, 0.3, 1.6, -52 + i * 9.4, 0.15, -21.5));
  g.add(malha(asf, M.asfalto, { sombra: false }), malha(pav, M.paver, { sombra: false }), malha(gr, M.grama, { sombra: false }), malha(fx, M.faixa, { sombra: false }));
  // muro baixo grafite na frente e portaria na esquina, como na perspectiva
  g.add(malha([caixa(110, 1.2, 0.3, -6, 0.6, 28), caixa(0.3, 1.2, 70, 62, 0.6, -6)], M.grafite));
  g.add(malha([caixa(9, 3.4, 6, 57, 1.7, 23), caixa(10, 0.4, 7, 57, 3.6, 23)], M.grafite), malha([caixa(6, 2.2, 0.1, 57, 1.5, 26.05)], M.laranja));
  // playground e estar entre as torres
  g.add(malha([caixa(12, 0.1, 10, 3, 0.06, 14)], M.areia, { sombra: false }));
  const pl = [[0, 2.2, 0], [3, 1.6, 1], [5.5, 2.2, 2], [2, 1.2, 3]];
  pl.forEach(([dx, hh, k]) => g.add(malha([caixa(1.8, hh, 1.8, dx + 0.5, hh / 2, 14)], M.play[k])));
  g.add(malha([new THREE.ConeGeometry(1.5, 1.4, 4).rotateY(Math.PI / 4).translate(0.5, 2.9, 14), new THREE.ConeGeometry(1.5, 1.4, 4).rotateY(Math.PI / 4).translate(6, 2.9, 14)], M.play[3]));
  g.add(malha([caixa(6, 0.1, 8, -6, 0.06, 14)], M.paver, { sombra: false }));
  return g;
}

function vegetacao() {
  const g = new THREE.Group();
  const m = new THREE.Matrix4(), c = new THREE.Color();
  const pts = [];
  // mata em volta do lote (aparece em todas as perspectivas e na foto aérea)
  for (let i = 0; i < 900 && pts.length < 260; i++) {
    const x = (R() - 0.5) * 420, z = (R() - 0.5) * 380;
    const noLote = x > -66 && x < 76 && z > -48 && z < 42;
    const frenteLivre = z > 28 && z < 75 && x > -140 && x < 130, lateralLivre = x > 62 && x < 110 && z > -60 && z < 75;
    if (!noLote && !frenteLivre && !lateralLivre) pts.push([x, z, 1.4 + R() * 0.9]);
  }
  // árvores do jardim da frente e do canteiro central
  for (let i = 0; i < 14; i++) { const x = -58 + i * 8.6; if (Math.abs(x) > 10) pts.push([x, 25, 0.8 + R() * 0.3]); } // vão na frente do playground
  for (let i = 0; i < 12; i++) pts.push([-52 + i * 9.4, -21.5, 0.75]);
  const geoT = new THREE.CylinderGeometry(0.18, 0.28, 3, 6).translate(0, 1.5, 0), geoF = new THREE.IcosahedronGeometry(2.4, 1).translate(0, 4.6, 0);
  const tr = new THREE.InstancedMesh(geoT, M.tronco, pts.length), fo = new THREE.InstancedMesh(geoF, M.folha, pts.length);
  pts.forEach(([x, z, s], i) => {
    m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s * (0.9 + R() * 0.3), s)); tr.setMatrixAt(i, m); fo.setMatrixAt(i, m);
    // ipês roxos no canteiro do estacionamento e no jardim, como nas perspectivas
    fo.setColorAt(i, Math.abs(z + 21.5) < 0.1 || (z === 25 && i % 2) ? c.set(0x8c5bb0) : c.setHSL(0.26 + R() * 0.06, 0.4, 0.22 + R() * 0.1));
  });
  for (const o of [tr, fo]) { o.castShadow = true; o.receiveShadow = true; g.add(o); }
  // palmeiras na frente das torres
  const palm = [[-46, 21.5], [-36, 21.5], [-22, 21.5], [-12, 21.5], [12, 21.5], [22, 21.5], [36, 21.5], [46, 21.5], [60, 18], [60, 6]];
  const partes = [new THREE.CylinderGeometry(0.14, 0.22, 5.5, 6).translate(0, 2.75, 0)];
  for (let k = 0; k < 8; k++) { const f = new THREE.ConeGeometry(0.45, 3.2, 4).rotateZ(Math.PI / 2 + 0.35).translate(1.6, 5.2, 0).scale(1, 1, 0.35); f.rotateY(k * Math.PI / 4); partes.push(f); }
  const palmaG = mergeGeometries(partes.map(x => x.index ? x.toNonIndexed() : x).map(x => { for (const a of Object.keys(x.attributes)) if (!['position', 'normal'].includes(a)) x.deleteAttribute(a); return x; }));
  const pm = new THREE.InstancedMesh(palmaG, M.folha, palm.length);
  palm.forEach(([x, z], i) => { m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6), new THREE.Vector3(1, 1, 1)); pm.setMatrixAt(i, m); });
  pm.castShadow = true; g.add(pm);
  // sombra de contato sob as torres
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const cx = sc.getContext('2d');
  const gr = cx.createRadialGradient(32, 32, 8, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const sm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false });
  for (const t of Object.values(TORRES)) { const p = new THREE.Mesh(new THREE.PlaneGeometry(W + 12, D + 12).rotateX(-Math.PI / 2), sm); p.position.set(t.x, 0.09, t.z); g.add(p); }
  // carros nas vagas (alguns lugares vazios)
  const vagas = []; for (const zv of [-35.5, -29.5, -13.5, -7.5]) for (let i = 0; i < 25; i++) if (R() < 0.45) vagas.push([-53.8 + i * 4.4, zv]);
  const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.4, 4.3).translate(0, 0.75, 0), std(0xffffff, 0.3, { metalness: 0.5 }), vagas.length);
  vagas.forEach(([x, z], i) => { m.makeTranslation(x, 0, z); cm.setMatrixAt(i, m); cm.setColorAt(i, c.set([0xf2f2f2, 0xc8c8c8, 0x30343a, 0x8c1f1f, 0x46566b][Math.floor(R() * 5)])); });
  cm.castShadow = true; g.add(cm);
  // postes do estacionamento
  const postes = []; for (let i = 0; i < 9; i++) postes.push([-52 + i * 13, -21.5]);
  g.add(malha(postes.map(([x, z]) => caixa(0.15, 6, 0.15, x, 3, z)), M.grafite), malha(postes.map(([x, z]) => caixa(0.5, 0.25, 0.5, x, 6, z)), M.poste, { sombra: false }));
  // a cidade ao fundo, baixa, só para dar escala (como na foto aérea)
  const ent = []; for (let i = 0; i < 160; i++) { const a = R() * Math.PI * 2, r = 230 + R() * 420, x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 0 && Math.abs(x) < 200) continue; const hh = 3 + R() * (R() < 0.08 ? 18 : 5); ent.push(caixa(8 + R() * 10, hh, 8 + R() * 10, x, hh / 2, z)); }
  g.add(malha(ent, std(0xd8d0c2, 0.9)));
  return g;
}

for (const [nome, t] of Object.entries(TORRES)) scene.add(torre(nome, t));
scene.add(terreno(), vegetacao());

// ---------- realce da unidade ----------
const realce = new THREE.Group(); realce.visible = false; realce.renderOrder = 10; scene.add(realce);
const placa = new THREE.Mesh(new THREE.PlaneGeometry(8.2, H_AND - 0.2), M.realcePlaca); placa.renderOrder = 9;
const borda = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(8.2, H_AND - 0.2)), M.realce); borda.renderOrder = 11;
const anel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.8, 0.02, D + 0.8)), new THREE.LineBasicMaterial({ color: 0xe6f25a, transparent: true, opacity: 0.7 }));
realce.add(placa, borda, anel);
const etiqueta = document.getElementById('etiqueta');
let unidade = null;
export function mostrarUnidade(bloco, andar, final) {
  const t = TORRES[bloco], frente = FINAIS.frente.includes(final), lista = frente ? FINAIS.frente : FINAIS.fundos;
  const ux = UNI_X[lista.indexOf(final)], lado = frente ? 1 : -1, y = H_T + (andar - 1) * H_AND + H_AND / 2;
  const p = new THREE.Vector3(t.x + ux, y, t.z + lado * (D / 2 + 1.45));
  placa.position.copy(p); borda.position.copy(p); placa.rotation.y = borda.rotation.y = frente ? 0 : Math.PI;
  anel.position.set(t.x, H_T + (andar - 1) * H_AND + 0.05, t.z);
  realce.visible = true;
  unidade = { p, texto: `Bloco ${bloco} · ${andar}º andar · Apto ${andar}0${final}` };
  etiqueta.textContent = unidade.texto;
  voar(p.clone().add(new THREE.Vector3(ux * 0.5, 0, lado * 40)).setY(Math.max(5, y + 5)), p.clone(), 2.2);
}
export function limparUnidade() { realce.visible = false; unidade = null; etiqueta.hidden = true; }

// ---------- sol e hora ----------
// Cocal do Sul fica a 28,6° S: o sol nasce a leste (+x), passa pelo norte (-z) e se põe a oeste
let hora = 17;
export function setHora(hh) {
  hora = hh;
  const k = (hh - 5.8) / 13.4, alt = Math.sin(Math.PI * Math.min(1.08, Math.max(-0.08, k))) * 64 * Math.PI / 180, az = Math.PI * k;
  const dir = new THREE.Vector3(Math.cos(az), Math.sin(alt), -0.55).normalize();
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
  M.vidroAceso.emissiveIntensity = 1.1 * luz;
  M.poste.color.setRGB(1, 0.85, 0.6).multiplyScalar(0.5 + 3 * noite);
  envSujo = true;
}
let envSujo = true;
function refazEnv() { const rt = pmrem.fromScene(sky.visible ? (() => { const s = new THREE.Scene(); const k = new Sky(); k.scale.setScalar(100); for (const n of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) k.material.uniforms[n].value = U[n].value; k.material.uniforms.sunPosition.value.copy(U.sunPosition.value); s.add(k); return s; })() : new THREE.Scene(), 0, 0.1, 1000); if (scene.environment) scene.environment.dispose(); scene.environment = rt.texture; envSujo = false; }

// ---------- câmera ----------
export const VISTAS = {
  portaria: { pos: [86, 2.4, 48], alvo: [30, 16, 12] },
  kids: { pos: [-3, 6, 34], alvo: [3, 3, 12] },
  frente: { pos: [-20, 14, 118], alvo: [0, 15, 10] },
  aerea: { pos: [-120, 110, 150], alvo: [0, 6, 0] },
};
let voo = null;
function voar(pos, alvo, dur = 2.4) { voo = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone ? pos : new THREE.Vector3(...pos), t1: alvo.clone ? alvo : new THREE.Vector3(...alvo), k: 0, dur: reduz ? 0.01 : dur }; controls.autoRotate = false; }
export function irVista(n) { const v = VISTAS[n]; limparUnidade(); voar(v.pos, v.alvo); }
canvas.addEventListener('pointerdown', () => { controls.autoRotate = false; voo = null; });

// ---------- laço ----------
function tamanho() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(tamanho).observe(canvas); tamanho();
// entrada: a câmera desce do alto até a vista aérea
const q = new URLSearchParams(location.search), temUnidade = q.has('bloco');
controls.target.set(...VISTAS.aerea.alvo);
camera.position.set(...(reduz || temUnidade ? VISTAS.aerea.pos : [-480, 420, 620]));
if (!reduz && !temUnidade) { voar(VISTAS.aerea.pos, VISTAS.aerea.alvo, 3.6); voo.depois = () => { controls.autoRotate = true; }; }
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
  if (unidade) {
    M.realcePlaca.opacity = reduz ? 0.36 : 0.28 + 0.16 * Math.sin(agora / 260);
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
const rotHora = hh => `${String(Math.floor(hh)).padStart(2, '0')}h${String(Math.round((hh % 1) * 60)).padStart(2, '0')}`;
$('hora').addEventListener('input', e => { setHora(+e.target.value); $('horaTxt').textContent = rotHora(+e.target.value); });
$('horaTxt').textContent = rotHora(hora);
$('achar').addEventListener('submit', e => { e.preventDefault(); for (const o of document.querySelectorAll('[data-vista]')) o.setAttribute('aria-pressed', false); mostrarUnidade($('fTorre').value, +$('fAndar').value, +$('fFinal').value); });
// unidade pela URL: ?bloco=B&andar=5&final=2 (o link que o corretor manda para o cliente)
if (temUnidade) pendente = () => { $('fTorre').value = q.get('bloco').toUpperCase() === 'A' ? 'A' : 'B'; $('fAndar').value = q.get('andar') || 5; $('fFinal').value = q.get('final') || 1; $('achar').requestSubmit(); };
$('carregando').hidden = true;
