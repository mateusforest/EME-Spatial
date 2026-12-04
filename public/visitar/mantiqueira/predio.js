// Mantiqueira em 3D: pavimentos montados sobre as plantas humanizadas, escolha de andar e apartamento,
// planta, entrada no apartamento e sol real de Torres (RS).
import * as THREE from 'three';
import { OrbitControls } from './vendor/three/addons/OrbitControls.js';
import { Sky } from './vendor/three/addons/Sky.js';

const $ = id => document.getElementById(id);
const D = await (await fetch('predio/predio.json')).json();
const LAT = -29.335, LON = -49.727;               // Prainha, Torres
const NORTE = new THREE.Vector2(D.norte[0], D.norte[1]).normalize();      // (x, z)
const LESTE = new THREE.Vector2(-NORTE.y, NORTE.x);                      // 90° à direita do norte, visto de cima
const NOMES = { subsolo: 'Meio-subsolo', terreo: 'Térreo', p2: '2º pavimento', p3: '3º pavimento', p4: '4º pavimento', cobertura: 'Cobertura' };
const SUB = { subsolo: 'Garagem · 15 vagas', terreo: 'Lazer · 101', p2: '201 · 202 · 203', p3: '301 · 302 · 303', p4: '301 · 402 · 403', cobertura: 'Terraços 402 · 403' };

// ---------------------------------------------------------------- cena
const host = $('cena');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
host.appendChild(renderer.domElement);
const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.4, 4000);
camera.position.set(46, 30, 58);
const controles = new OrbitControls(camera, renderer.domElement);
controles.target.set(0, 7, 0);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.maxPolarAngle = Math.PI * 0.495;
controles.minDistance = 6; controles.maxDistance = 160;

const ceu = new Sky();
ceu.scale.setScalar(5000);
Object.assign(ceu.material.uniforms.turbidity, { value: 5.5 });
ceu.material.uniforms.rayleigh.value = 2.2;
ceu.material.uniforms.mieCoefficient.value = 0.004;
ceu.material.uniforms.mieDirectionalG.value = 0.82;
cena.add(ceu);
const pmrem = new THREE.PMREMGenerator(renderer);
const cenaCeu = new THREE.Scene();
const ceuEnv = new Sky(); ceuEnv.scale.setScalar(1000); cenaCeu.add(ceuEnv);
let envRT = null;

const sol = new THREE.DirectionalLight(0xfff1dc, 4.5);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
Object.assign(sol.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 220 });
sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.035;
cena.add(sol, sol.target);
const ceuLuz = new THREE.HemisphereLight(0xdfe8f2, 0x8d8473, 0.55);
cena.add(ceuLuz);

// ---------------------------------------------------------------- chão, ruas e vizinhos
const lote = D.pavimentos.find(p => p.chave === 'terreo').lajes[0].ext;
const bx = { x0: Math.min(...lote.map(p => p[0])), x1: Math.max(...lote.map(p => p[0])), z0: Math.min(...lote.map(p => p[1])), z1: Math.max(...lote.map(p => p[1])) };
const matChao = new THREE.MeshStandardMaterial({ color: 0xcfc8b9, roughness: 1 });
const chao = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), matChao);
chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao);
const matRua = new THREE.MeshStandardMaterial({ color: 0x4a4b4d, roughness: 0.95 });
const matCalcada = new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: 0.95 });
function placa(x0, z0, x1, z1, y, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; cena.add(m); return m;
}
placa(-260, bx.z1 + 0.6, 260, bx.z1 + 10.5, 0.02, matRua);           // Rua Sirilo Sartori
placa(bx.x1 + 0.6, -260, bx.x1 + 10.5, bx.z1 + 10.5, 0.021, matRua);  // Rua Marechal Deodoro
placa(-260, bx.z1 + 10.5, 260, bx.z1 + 13.5, 0.03, matCalcada);
placa(bx.x1 + 10.5, -260, bx.x1 + 13.5, bx.z1 + 13.5, 0.031, matCalcada);
const matViz = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.9 });
const matTelha = new THREE.MeshStandardMaterial({ color: 0xb08a74, roughness: 0.9 });
function vizinho(x0, z0, x1, z1, h, telha) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), matViz);
  m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; cena.add(m);
  if (telha) { const g = new THREE.ConeGeometry(1, 2.2, 4); g.rotateY(Math.PI / 4);
    const t = new THREE.Mesh(g, matTelha); t.scale.set((x1 - x0 + 0.6) / 1.4142, 1, (z1 - z0 + 0.6) / 1.4142);
    t.position.set((x0 + x1) / 2, h + 1.1, (z0 + z1) / 2); t.castShadow = true; cena.add(t); }
}
vizinho(bx.x0 - 13, bx.z0 + 2, bx.x0 - 1.5, bx.z1 - 1, 6.2, true);
vizinho(bx.x0 - 26, bx.z0 + 4, bx.x0 - 15, bx.z1 - 2, 4.2, true);
vizinho(bx.x0 + 2, bx.z0 - 16, bx.x0 + 16, bx.z0 - 2, 6.5, true);
vizinho(bx.x0 + 18, bx.z0 - 14, bx.x1 - 2, bx.z0 - 3, 9.5, false);
vizinho(bx.x1 + 14.5, bx.z0 + 1, bx.x1 + 28, bx.z1 - 4, 6, true);

// ---------------------------------------------------------------- prédio
const carregador = new THREE.TextureLoader();
const matLaje = new THREE.MeshStandardMaterial({ color: 0xf1eee8, roughness: 0.82 });
const matParede = new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: 0.78 });
const matTopo = new THREE.MeshStandardMaterial({ color: 0x3a3936, roughness: 0.7 });
const matVidro = new THREE.MeshStandardMaterial({ color: 0x9fb3bd, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
function forma(ext, furos = []) {
  const s = new THREE.Shape(ext.map(([x, z]) => new THREE.Vector2(x, z)));
  for (const f of furos) s.holes.push(new THREE.Path(f.map(([x, z]) => new THREE.Vector2(x, z))));
  return s;
}
function extrudar(formas, prof) {        // forma no plano XZ, extrudada para baixo (y de 0 a -prof)
  const g = new THREE.ExtrudeGeometry(formas, { depth: prof, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(Math.PI / 2);
  return g;
}
function corrimao(ext, y, h) {           // fita de vidro na borda da laje
  const pos = [];
  for (let i = 0; i < ext.length; i++) {
    const [ax, az] = ext[i], [bx2, bz] = ext[(i + 1) % ext.length];
    if (Math.hypot(bx2 - ax, bz - az) < 0.4) continue;
    pos.push(ax, y, az, bx2, y, bz, bx2, y + h, bz, ax, y, az, bx2, y + h, bz, ax, y + h, az);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, matVidro);
}

const pavs = [];
const fila = [];
D.pavimentos.forEach((p, i) => {
  const g = new THREE.Group(); g.name = p.chave;
  const prox = D.pavimentos[i + 1];
  const pe = prox ? prox.cota - p.cota - 0.3 : 2.7;
  const hPar = p.chave === 'cobertura' ? 2.6 : Math.min(pe, 3.0);
  // planta humanizada como piso
  const [[ax, az], [bx2, bz]] = p.ret;
  const tex = carregador.load(p.textura, t => { fila.push(p.chave); atualizaCarga(); });
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(bx2 - ax, bz - az),
    new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.88 }));
  piso.rotation.x = -Math.PI / 2; piso.position.set((ax + bx2) / 2, 0.03, (az + bz) / 2); piso.receiveShadow = true;
  g.add(piso);
  // laje
  const prof = p.chave === 'terreo' ? p.cota : 0.3;
  const laje = new THREE.Mesh(extrudar(p.lajes.map(l => forma(l.ext)), prof), matLaje);
  laje.castShadow = laje.receiveShadow = true; g.add(laje);
  // paredes da planta
  const fs = p.paredes.map(w => forma(w.ext, w.furos));
  if (fs.length) {
    const pg = extrudar(fs, hPar); pg.translate(0, hPar, 0);
    const par = new THREE.Mesh(pg, [matTopo, matParede]);
    par.castShadow = par.receiveShadow = true; g.add(par); g.userData_paredes = par;
  }
  if (['p2', 'p3', 'p4', 'cobertura'].includes(p.chave)) for (const l of p.lajes) g.add(corrimao(l.ext, 0.0, 1.05));
  g.position.y = p.cota;
  g.userData = { p, base: p.cota, alvo: p.cota, hPar, piso, paredes: g.userData_paredes, corte: 1, corteAlvo: 1 };
  cena.add(g); pavs.push(g);
});
const porChave = k => pavs.find(g => g.name === k);

// ---------------------------------------------------------------- unidades
const unidades = {};
for (const u of D.unidades) (unidades[u.codigo] ||= { codigo: u.codigo, partes: [] }).partes.push(u), u.info && (unidades[u.codigo].info = u.info);
const matUni = new THREE.MeshBasicMaterial({ color: 0xc8a96b, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide });
const overlays = [];
for (const u of D.unidades) {
  const g = new THREE.ShapeGeometry(forma(u.poli)); g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, matUni.clone()); m.position.y = 0.06; m.renderOrder = 3;
  m.userData = { codigo: u.codigo, pav: u.pav };
  const borda = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(u.poli.map(([x, z]) => new THREE.Vector3(x, 0.08, z))),
    new THREE.LineBasicMaterial({ color: 0xc8a96b, transparent: true, opacity: 0 }));
  m.add(borda); m.userData.borda = borda;
  const c = centro(u.poli); m.userData.centro = new THREE.Vector3(c[0], 0, c[1]);
  porChave(u.pav).add(m); overlays.push(m);
}
function centro(poli) {   // centróide da área
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < poli.length; i++) { const [x0, z0] = poli[i], [x1, z1] = poli[(i + 1) % poli.length]; const f = x0 * z1 - x1 * z0; a += f; cx += (x0 + x1) * f; cz += (z0 + z1) * f; }
  a /= 2; return [cx / (6 * a), cz / (6 * a)];
}

// ---------------------------------------------------------------- rótulos
const camadaRot = $('rotulos');
const rotulos = [];
function rotulo(html, alvo3d, classe, aoClicar) {
  const el = document.createElement(aoClicar ? 'button' : 'div');
  el.className = 'rotulo ' + (classe || ''); el.innerHTML = html; el.style.display = 'none';
  if (aoClicar) { el.type = 'button'; el.style.font = 'inherit'; el.style.color = 'inherit'; el.addEventListener('click', aoClicar); }
  camadaRot.appendChild(el);
  const r = { el, alvo3d, visivel: false }; rotulos.push(r); return r;
}
const rotUni = {}, rotLazer = [];
for (const m of overlays) {
  const info = unidades[m.userData.codigo].info;
  const r = rotulo(`<b>${m.userData.codigo}</b>${info ? info.suites + ' suítes' : ''}`, () => m.localToWorld(m.userData.centro.clone().setY(0.4)), '', () => escolherUnidade(m.userData.codigo, m.userData.pav));
  (rotUni[m.userData.pav] ||= []).push(r); m.userData.rot = r;
}
for (const l of D.lazer) {
  const v = new THREE.Vector3(l.p[0], 1.6, l.p[1]);
  rotLazer.push(rotulo(l.nome, () => porChave('terreo').localToWorld(v.clone().setY(0.6)), 'lazer'));
}
const tmp = new THREE.Vector3();
function posicionarRotulos() {
  const w = innerWidth, h = innerHeight;
  for (const r of rotulos) {
    if (!r.visivel) { if (r.el.style.display !== 'none') r.el.style.display = 'none'; continue; }
    tmp.copy(r.alvo3d()).project(camera);
    const fora = tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05;
    r.el.style.display = fora ? 'none' : '';
    if (!fora) r.el.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px, ${(-tmp.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
  }
}
for (const r of rotulos) { r.el.style.left = '0'; r.el.style.top = '0'; }

// ---------------------------------------------------------------- sol
function posSol(dataUTC) {
  const rad = Math.PI / 180, d = (dataUTC - Date.UTC(2000, 0, 1, 12)) / 864e5;
  const g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, e = (23.439 - 0.00000036 * d) * rad;
  const RA = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const GMST = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
  const H = (GMST * 15 + LON) * rad - RA, la = LAT * rad;
  const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { az: (az + 2 * Math.PI) % (2 * Math.PI), el };
}
const dirSol = new THREE.Vector3();
let envPendente = true, envEspera = 0;
function aplicarSol() {
  const hora = +$('s-range').value, sel = $('s-data').value, hoje = new Date();
  const [a, m, d] = sel === 'verao' ? [hoje.getFullYear(), 11, 21] : sel === 'inverno' ? [hoje.getFullYear(), 5, 21] : [hoje.getFullYear(), hoje.getMonth(), hoje.getDate()];
  const hh = Math.floor(hora), mm = Math.round((hora - hh) * 60);
  const { az, el } = posSol(Date.UTC(a, m, d, hh + 3, mm));          // Brasília = UTC-3
  const h = new THREE.Vector2().addScaledVector(NORTE, Math.cos(az)).addScaledVector(LESTE, Math.sin(az)).multiplyScalar(Math.cos(el));
  dirSol.set(h.x, Math.sin(el), h.y).normalize();
  ceu.material.uniforms.sunPosition.value.copy(dirSol);
  ceuEnv.material.uniforms.sunPosition.value.copy(dirSol);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) ceuEnv.material.uniforms[k].value = ceu.material.uniforms[k].value;
  const alto = Math.max(0, Math.sin(el));
  sol.intensity = 4.6 * THREE.MathUtils.smoothstep(alto, 0.0, 0.18);
  sol.color.setHSL(0.09, 0.85, THREE.MathUtils.lerp(0.62, 0.93, THREE.MathUtils.smoothstep(alto, 0.05, 0.5)));
  ceuLuz.intensity = THREE.MathUtils.lerp(0.12, 0.6, THREE.MathUtils.smoothstep(Math.sin(el), -0.1, 0.3));
  renderer.toneMappingExposure = THREE.MathUtils.lerp(0.7, 0.42, THREE.MathUtils.smoothstep(alto, 0.0, 0.4));
  $('s-hora').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const graus = Math.round(el * 180 / Math.PI);
  const rumo = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(az / (Math.PI / 4)) % 8];
  $('s-info').textContent = graus > 0 ? `sol a ${graus}° · ${rumo}` : 'sol abaixo do horizonte';
  envPendente = true;
}
function posicionarLuz() {
  sol.target.position.copy(controles.target).setY(Math.max(0, controles.target.y - 2));
  sol.position.copy(sol.target.position).addScaledVector(dirSol, 120);
}
$('s-range').addEventListener('input', aplicarSol);
$('s-data').addEventListener('change', aplicarSol);
let animandoDia = false;
$('b-dia').addEventListener('click', () => {
  animandoDia = !animandoDia; $('b-dia').setAttribute('aria-pressed', animandoDia);
  $('b-dia').textContent = animandoDia ? 'Parar o dia' : 'Animar o dia';
  if (animandoDia && +$('s-range').value > 19) $('s-range').value = 6;
});

// ---------------------------------------------------------------- câmera
let voo = null;
function voar(pos, alvo, dur = 1.6) {
  voo = { t: 0, dur, p0: camera.position.clone(), a0: controles.target.clone(), p1: pos.clone(), a1: alvo.clone() };
  controles.enabled = false;
}
const suave = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// ---------------------------------------------------------------- estados
let estado = { modo: 'geral', andar: null, unidade: null, lazer: false };
const lista = $('lista-andares');
const ordem = [...pavs].reverse();
for (const g of ordem) {
  const k = g.name;
  const b = document.createElement('div');
  b.className = 'andar'; b.tabIndex = 0; b.setAttribute('role', 'button'); b.dataset.k = k;
  const cods = [...new Set(D.unidades.filter(u => u.pav === k).map(u => u.codigo))];
  b.innerHTML = `<div class="nome"><span>${NOMES[k]}</span><small>${k === 'terreo' ? 'lazer' : cods.length ? cods.length + ' apto' + (cods.length > 1 ? 's' : '') : ''}</small></div>` +
    (cods.length ? `<div class="chips">${cods.map(c => `<button class="chip" data-c="${c}">${c}</button>`).join('')}</div>` : '');
  b.addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) { e.stopPropagation(); escolherUnidade(c.dataset.c, k); } else escolherAndar(k); });
  b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === b) { e.preventDefault(); escolherAndar(k); } });
  lista.appendChild(b);
}
function marcarLista() {
  for (const b of lista.children) b.setAttribute('aria-current', String(b.dataset.k === estado.andar));
  for (const c of lista.querySelectorAll('.chip')) c.setAttribute('aria-pressed', String(c.dataset.c === estado.unidade && c.closest('.andar').dataset.k === estado.andar));
  $('b-lazer').setAttribute('aria-pressed', String(estado.lazer));
}
function titulo(num, h1, p) { $('t-num').textContent = num; $('t-h1').textContent = h1; $('t-p').textContent = p; }

function mostrarAndares(k) {           // levanta e esconde os pavimentos acima do escolhido
  const i = k ? pavs.findIndex(g => g.name === k) : pavs.length;
  pavs.forEach((g, j) => {
    g.userData.alvo = j > i ? g.userData.base + 40 + (j - i) * 6 : g.userData.base;
    if (j <= i) g.visible = true;
  });
  chao.visible = k !== 'subsolo';
  cortar(k && estado.modo !== 'dentro' ? k : null);
}
function cortar(k) {                    // paredes do andar aberto cortadas a 1,3 m, como maquete
  for (const g of pavs) g.userData.corteAlvo = g.name === k ? 1.3 / g.userData.hPar : 1;
}
function realcarUnidades(k, cod) {
  for (const m of overlays) {
    const doAndar = m.userData.pav === k, esta = m.userData.codigo === cod;
    m.material.opacity = doAndar ? (esta ? 0.32 : 0.1) : 0;
    m.userData.borda.material.opacity = doAndar ? (esta ? 1 : 0.65) : 0;
    m.userData.rot.visivel = doAndar && estado.modo !== 'dentro';
    m.userData.rot.el.classList.toggle('ativo', esta);
  }
  for (const r of rotLazer) r.visivel = k === 'terreo' && estado.modo !== 'dentro';
}
function vistaAndar(k, extra = {}) {
  const g = porChave(k), y = g.userData.base;
  const c = new THREE.Vector3(0, y, 1.5);
  if (extra.lazer) return voar(new THREE.Vector3(-4, y + 36, 17), new THREE.Vector3(-9, y, -3.5), 1.8);
  voar(new THREE.Vector3(c.x + 8, y + 50, c.z + 30), c, 1.6);
}
function escolherAndar(k, opts = {}) {
  sairDeDentro(false);
  estado = { modo: 'andar', andar: k, unidade: null, lazer: !!opts.lazer };
  mostrarAndares(k); realcarUnidades(k, null); fecharFicha(); marcarLista();
  const cods = [...new Set(D.unidades.filter(u => u.pav === k).map(u => u.codigo))];
  if (opts.lazer) titulo('Térreo · área comum', 'Lazer e sol', 'Piscina, espaço piscina com pergolado, gourmet, academia, academia externa e espaço kids. Mude a hora para ver o sol e as sombras.');
  else if (k === 'terreo') titulo('Térreo', 'Lazer e o 101', 'A área comum do prédio e o apartamento 101, com garden privativo. Clique no 101 para ver.');
  else if (k === 'subsolo') titulo('Meio-subsolo', 'Garagem', 'Vagas, escada e elevador que sobem direto aos andares.');
  else titulo(NOMES[k], cods.length ? 'Apartamentos ' + cods.join(' · ') : NOMES[k], 'Clique num apartamento para ver a planta e entrar.');
  $('tira-lazer').classList.toggle('aberta', !!opts.lazer && miniaturas($('tira-lazer'), ['piscina', 'gourmet']) > 0);
  vistaAndar(k, opts);
}
function visaoGeral() {
  sairDeDentro(false);
  estado = { modo: 'geral', andar: null, unidade: null, lazer: false };
  mostrarAndares(null); realcarUnidades(null, null); fecharFicha(); marcarLista(); $('tira-lazer').classList.remove('aberta');
  titulo('Prainha · Torres · RS', 'O prédio', 'Escolha um andar para ver as plantas e entrar nos apartamentos. Arraste para girar.');
  voar(new THREE.Vector3(46, 30, 58), new THREE.Vector3(0, 7, 0), 1.8);
}
function escolherUnidade(cod, pav) {
  const u = unidades[cod]; if (!u) return;
  pav ||= u.partes[0].pav;
  if (estado.andar !== pav || estado.modo === 'dentro') { sairDeDentro(false); mostrarAndares(pav); }
  estado = { modo: 'unidade', andar: pav, unidade: cod, lazer: false };
  cortar(pav); realcarUnidades(pav, cod); marcarLista();
  const parte = u.partes.find(p => p.pav === pav);
  const m = overlays.find(o => o.userData.codigo === cod && o.userData.pav === pav);
  const c = m.userData.centro.clone(); c.y = porChave(pav).userData.base;
  voar(new THREE.Vector3(c.x + 5, c.y + 27, c.z + 21), c, 1.4);
  const i = u.info;
  $('f-rot').textContent = `${NOMES[pav]}${u.partes.length > 1 ? ' · duplex' : ''}`;
  $('f-cod').textContent = cod; $('f-tipo').textContent = i.tipo; $('f-area').textContent = i.area;
  $('f-suites').textContent = i.suites; $('f-extra').textContent = i.extra;
  const outro = u.partes.find(p => p.pav !== pav);
  $('f-outro').style.display = outro ? '' : 'none';
  if (outro) { $('f-outro').textContent = (pavs.findIndex(g => g.name === outro.pav) > pavs.findIndex(g => g.name === pav) ? 'Piso de cima' : 'Piso de baixo'); $('f-outro').onclick = () => escolherUnidade(cod, outro.pav); }
  $('f-voltar').classList.toggle('largo', !outro);
  miniaturas($('f-amb'), AMB[cod] || []);
  $('ficha').classList.add('aberta'); $('tira-lazer').classList.remove('aberta');
  titulo(NOMES[pav], 'Apartamento ' + cod, i.extra);
}
function fecharFicha() { $('ficha').classList.remove('aberta'); }

// renders novos (midia/novas), feitos a partir deste modelo
const FOTOS = {
  piscina: 'Piscina do térreo', gourmet: 'Espaço gourmet', living302: 'Living com sacada', suite201: 'Suíte',
  cobertura403: 'Piscina privativa na cobertura', terraco301: 'Terraço com piscina do 301',
};
const AMB = { '101': ['living302', 'suite201'], '201': ['living302', 'suite201'], '202': ['living302', 'suite201'], '203': ['living302', 'suite201'],
  '301': ['terraco301', 'living302', 'suite201'], '302': ['living302', 'suite201'], '303': ['living302', 'suite201'],
  '402': ['cobertura403', 'living302', 'suite201'], '403': ['cobertura403', 'living302', 'suite201'] };
const existe = {};
await Promise.all(Object.keys(FOTOS).map(k => fetch(`midia/novas/${k}.jpg`, { method: 'HEAD' }).then(r => existe[k] = r.ok).catch(() => {})));
function verFoto(k) {
  $('p-img').src = `midia/novas/${k}.jpg`; $('p-img').alt = FOTOS[k];
  $('p-cap').textContent = FOTOS[k] + ' · imagem ilustrativa criada a partir das plantas.';
  $('planta').classList.add('aberta'); $('p-fechar').focus();
}
function miniaturas(el, lista) {
  el.innerHTML = '';
  for (const k of lista.filter(k => existe[k])) {
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<img src="midia/novas/${k}.jpg" alt=""><span>${FOTOS[k]}</span>`;
    b.onclick = () => verFoto(k); el.appendChild(b);
  }
  return el.children.length;
}

// ---------------------------------------------------------------- casa de bonecas
// "Entrar" recorta o apartamento do andar (planos de corte na caixa dele), põe a planta nítida no piso,
// levanta as paredes inteiras sem teto e pousa a câmera de cima, de lado. Os ambientes ganham nome e área.
const DENTRO = await (await fetch('predio/dentro.json')).json();
renderer.localClippingEnabled = true;
const ALT_CASA = 2.35;                         // altura das paredes na casa de bonecas (m)
let casa = null;
const matMaquete = new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.95 });
function fotoDoAmbiente(cod, nome) {
  if (/Living|Sala/.test(nome)) return 'living302';
  if (/Suíte/.test(nome)) return 'suite201';
  if (cod === '301' && /Terraço|Deck|Gourmet/.test(nome)) return 'terraco301';
  if (/^40/.test(cod) && /Terraço|Piscina|Gourmet/.test(nome)) return 'cobertura403';
  return null;
}
function entrar() {
  const { unidade: cod, andar: pav } = estado; if (!cod) return;
  const info = DENTRO[`${cod}-${pav}`]; if (!info) return;
  if (casa) desmontarCasa();
  const g = porChave(pav);
  estado.modo = 'dentro';
  const [[x0, z0], [x1, z1]] = info.ret;
  const planos = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -x0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), x1),
                  new THREE.Plane(new THREE.Vector3(0, 0, 1), -z0), new THREE.Plane(new THREE.Vector3(0, 0, -1), z1)];
  const trocas = [];
  const recortar = mat => { const c = mat.clone(); c.clippingPlanes = planos; c.clipShadows = true;
    if (mat === matLaje || mat === matParede || mat === matTopo) c.side = THREE.DoubleSide; return c; };
  g.traverse(o => {
    if (!o.isMesh || overlays.includes(o)) return;
    trocas.push([o, o.material]);
    o.material = Array.isArray(o.material) ? o.material.map(recortar) : recortar(o.material);
  });
  // os andares de baixo viram maquete branca, para o apartamento se destacar
  const iPav = pavs.indexOf(g);
  pavs.forEach((b, j) => { if (j < iPav) b.traverse(o => {
    if (!o.isMesh || overlays.includes(o) || o.material === matVidro) return;
    trocas.push([o, o.material]);
    o.material = Array.isArray(o.material) ? o.material.map(() => matMaquete) : matMaquete;
  }); });
  document.body.classList.add('em-casa');
  // planta nítida do apartamento sobre o piso
  const tex = carregador.load(info.img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.85 }));
  decal.rotation.x = -Math.PI / 2; decal.position.set((x0 + x1) / 2, 0.05, (z0 + z1) / 2); decal.receiveShadow = true;
  g.add(decal);
  g.userData.corteAlvo = ALT_CASA / g.userData.hPar;
  // nomes dos ambientes
  const rots = info.ambientes.map(a => {
    const foto = fotoDoAmbiente(cod, a.nome);
    const tem = foto && existe[foto];
    const r = rotulo(`${a.nome}${a.area ? `<small>${a.area}</small>` : ''}`, () => new THREE.Vector3(a.p[0], g.position.y + 0.25, a.p[1]),
      'amb' + (a.menor ? ' menor' : '') + (tem ? ' com-foto' : ''), tem ? () => verFoto(foto) : null);
    r.el.style.left = '0'; r.el.style.top = '0'; r.visivel = true; return r;
  });
  casa = { g, trocas, decal, rots };
  realcarUnidades(pav, cod);
  for (const o of overlays) { o.material.opacity = 0; o.userData.borda.material.opacity = 0; }
  fecharFicha(); $('tira-lazer').classList.remove('aberta');
  // câmera: de cima e de lado, pelo lado da rua
  const c = new THREE.Vector3((x0 + x1) / 2, g.userData.base + 0.6, (z0 + z1) / 2);
  const diag = Math.hypot(x1 - x0, z1 - z0);
  const dist = Math.max(18, diag * 1.75), el = 55 * Math.PI / 180;
  const lado = new THREE.Vector3(0.38, 0, 1).normalize();
  const pos = c.clone().addScaledVector(lado, dist * Math.cos(el)).setY(c.y + dist * Math.sin(el));
  controles.minDistance = 5; controles.maxDistance = 45; controles.maxPolarAngle = Math.PI * 0.44;
  voar(pos, c, 1.8);
  const u = unidades[cod], outro = u.partes.find(p => p.pav !== pav);
  $('d-outro').style.display = outro ? '' : 'none';
  if (outro) $('d-outro').textContent = pavs.findIndex(x => x.name === outro.pav) > pavs.findIndex(x => x.name === pav) ? 'Piso de cima' : 'Piso de baixo';
  $('d-txt').textContent = `Apartamento ${cod}${outro ? ' · ' + NOMES[pav] : ''} · arraste para girar`;
  $('dentro').classList.add('aberta');
  titulo(NOMES[pav], 'Apartamento ' + cod, `${u.info.area} · ${u.info.suites} suítes. Toque num ambiente com foto para ver a imagem.`);
}
function desmontarCasa() {
  for (const [o, m] of casa.trocas) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(x => x !== matMaquete && x.dispose()); o.material = m; }
  document.body.classList.remove('em-casa');
  casa.decal.parent.remove(casa.decal); casa.decal.geometry.dispose(); casa.decal.material.map?.dispose(); casa.decal.material.dispose();
  for (const r of casa.rots) { r.el.remove(); rotulos.splice(rotulos.indexOf(r), 1); }
  casa.g.userData.corteAlvo = 1;
  casa = null;
}
function sairDeDentro(voltar = true) {
  if (estado.modo !== 'dentro') return;
  $('dentro').classList.remove('aberta');
  if (casa) desmontarCasa();
  controles.minDistance = 6; controles.maxDistance = 160; controles.maxPolarAngle = Math.PI * 0.495;
  if (voltar) escolherUnidade(estado.unidade, estado.andar);
}
$('f-entrar').onclick = entrar;
$('d-sair').onclick = () => sairDeDentro(true);
$('d-planta').onclick = () => $('f-planta').click();
$('d-outro').onclick = () => {
  const cod = estado.unidade, outro = unidades[cod].partes.find(p => p.pav !== estado.andar);
  sairDeDentro(false); escolherUnidade(cod, outro.pav); entrar();
};
$('f-voltar').onclick = () => escolherAndar(estado.andar);
$('b-geral').onclick = visaoGeral;
$('b-lazer').onclick = () => {
  escolherAndar('terreo', { lazer: true });
  if (+$('s-range').value < 7 || +$('s-range').value > 18.5) { $('s-range').value = 16; aplicarSol(); }
};
$('f-planta').onclick = () => {
  const { unidade: cod, andar: pav } = estado;
  $('p-img').src = `predio/unidades/${cod}-${pav}.webp`;
  $('p-img').alt = `Planta do apartamento ${cod}`;
  $('p-cap').textContent = `Apartamento ${cod} · ${NOMES[pav]} · ${unidades[cod].info.area}. Planta humanizada ilustrativa.`;
  $('planta').classList.add('aberta'); $('p-fechar').focus();
};
$('p-fechar').onclick = () => $('planta').classList.remove('aberta');
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('planta').classList.contains('aberta')) return $('planta').classList.remove('aberta');
  if (estado.modo === 'dentro') return sairDeDentro(true);
  if (estado.modo === 'unidade') return escolherAndar(estado.andar);
  if (estado.modo === 'andar') return visaoGeral();
});

// clique e passagem do mouse sobre as unidades
const ray = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
let sobre = null, baixo = null;
function pegar(e) {
  ponteiro.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ponteiro, camera);
  const ativos = overlays.filter(o => o.userData.pav === estado.andar);
  return ativos.length ? ray.intersectObjects(ativos, false)[0]?.object : null;
}
renderer.domElement.addEventListener('pointermove', e => {
  if (estado.modo === 'dentro' || !estado.andar) return;
  const o = pegar(e);
  if (o !== sobre) {
    if (sobre && sobre.userData.codigo !== estado.unidade) sobre.material.opacity = 0.1;
    sobre = o;
    if (o && o.userData.codigo !== estado.unidade) o.material.opacity = 0.22;
    renderer.domElement.style.cursor = o ? 'pointer' : '';
  }
});
renderer.domElement.addEventListener('pointerdown', e => { baixo = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!baixo || Math.hypot(e.clientX - baixo[0], e.clientY - baixo[1]) > 6 || estado.modo === 'dentro') return;
  if (!estado.andar) {           // na visão geral, clicar no prédio abre o andar mais próximo do ponto
    ponteiro.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ponteiro, camera);
    const hit = ray.intersectObjects(pavs, true)[0];
    if (hit) { let g = hit.object; while (g.parent && !pavs.includes(g)) g = g.parent; if (pavs.includes(g)) escolherAndar(g.name); }
    return;
  }
  const o = pegar(e); if (o) escolherUnidade(o.userData.codigo, o.userData.pav);
});

// ---------------------------------------------------------------- carga e laço
function atualizaCarga() {
  $('carga-txt').textContent = `Montando o prédio · ${fila.length} de ${D.pavimentos.length}`;
  if (fila.length === D.pavimentos.length) setTimeout(() => $('carga').classList.add('fora'), 250);
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const relogio = new THREE.Clock();
function laco() {
  const dt = Math.min(relogio.getDelta(), 0.05);
  if (animandoDia) {
    let h = +$('s-range').value + dt * 0.9;
    if (h > 19.6) { h = 19.6; animandoDia = false; $('b-dia').textContent = 'Animar o dia'; $('b-dia').setAttribute('aria-pressed', 'false'); }
    $('s-range').value = h; aplicarSol();
  }
  for (const g of pavs) {
    const d = g.userData.alvo - g.position.y;
    if (Math.abs(d) > 0.01) g.position.y += d * Math.min(1, dt * 4.2);
    else g.position.y = g.userData.alvo;
    if (g.userData.alvo > g.userData.base + 1 && g.position.y > g.userData.base + 30) g.visible = false;
    const pw = g.userData.paredes;
    if (pw) { g.userData.corte += (g.userData.corteAlvo - g.userData.corte) * Math.min(1, dt * 5); pw.scale.y = g.userData.corte; }
  }
  if (voo) {
    voo.t = Math.min(1, voo.t + dt / voo.dur);
    const k = suave(voo.t);
    camera.position.lerpVectors(voo.p0, voo.p1, k);
    controles.target.lerpVectors(voo.a0, voo.a1, k);
    if (voo.t >= 1) { voo = null; controles.enabled = true; }
  }
  controles.update();
  posicionarLuz();
  envEspera -= dt;
  if (envPendente && envEspera <= 0) {
    envPendente = false; envEspera = 0.35;
    envRT?.dispose(); envRT = pmrem.fromScene(cenaCeu, 0, 0.1, 2000);
    cena.environment = envRT.texture; cena.environmentIntensity = 0.3;
  }
  renderer.render(cena, camera);
  posicionarRotulos();
  requestAnimationFrame(laco);
}
aplicarSol();
marcarLista();
laco();
const q = new URLSearchParams(location.search);
if (q.get('lazer')) $('b-lazer').click();
else if (q.get('apto')) escolherUnidade(q.get('apto'));
else if (q.get('andar')) escolherAndar(q.get('andar'));

// apoio para tirar vistas do modelo (base dos renders): predio.html?limpo=1
window.__predio = {
  posar(p, a, { hora = null, fov = 38, data = null } = {}) {
    voo = null; controles.minDistance = 0.01; controles.maxDistance = 500; controles.maxPolarAngle = Math.PI;
    camera.position.set(...p); controles.target.set(...a); camera.fov = fov; camera.near = 0.05; camera.updateProjectionMatrix();
    if (data) $('s-data').value = data;
    if (hora != null) $('s-range').value = hora;
    aplicarSol(); controles.update();
  },
  pronto: () => fila.length === D.pavimentos.length,
  voando: () => !!voo || pavs.some(g => Math.abs(g.position.y - g.userData.alvo) > 0.05),
  entrarEm: (c, p) => { escolherUnidade(c, p); entrar(); },
  info: () => ({ planos: casa ? casa.trocas.map(([o]) => (Array.isArray(o.material) ? o.material : [o.material]).map(m => (m.clippingPlanes || []).length).join('/')).join(' ') : '', estado, cam: camera.position.toArray().map(v => +v.toFixed(2)), alvo: controles.target.toArray().map(v => +v.toFixed(2)), casa: !!casa, clip: renderer.localClippingEnabled, ys: pavs.map(g => [g.name, +g.position.y.toFixed(1), g.visible]) }),
};
if (q.get('limpo')) document.body.classList.add('limpo');
