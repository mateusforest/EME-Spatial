// Visualizador 3D do Residencial Atlântico: torre, praia e mar de Balneário Rincão.
// O mar fica a leste (direção -z). O sol nasce sobre o mar, de frente para as sacadas.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { buildTower, makeMaterials, floorHighlight, floorY, floorH, N_TIPO, Y_TOPO, mulberry, plateHalf } from './tower.js';
import { construirInterior, PX, RECORTE } from '../planta3d/interior.js';
import { descartar } from '../palco/descartar.js';
import { makeCity, QUADRA } from './entorno.js';

const coarse = matchMedia('(pointer: coarse)').matches;
const SHORE = -96; // linha d'água média (z)
const shoreZ = x => SHORE + 3.2 * Math.sin(x * 0.021) + 1.4 * Math.sin(x * 0.067 + 1.3);
const SEA_Y = -0.75; // nível médio do mar em relação à avenida
// praia em rampa da avenida (z = -18) até a água, e mais funda depois da linha d'água
// duna com restinga logo depois do calçadão (de z = -18 a -46), ondulada, até 1,5 m acima da rampa
function duna(x, z) {
  if (z > -18 || z < -46) return 0;
  const t = (-18 - z) / 28;
  return Math.sin(Math.PI * t) * (0.75 + 0.45 * Math.sin(x * 0.09 + z * 0.21) + 0.3 * Math.sin(x * 0.23 - z * 0.37 + 1.7));
}
function beachHeight(x, z) {
  if (z >= -18) return -0.02;
  const sz = shoreZ(x);
  if (z >= sz) return -0.02 + (SEA_Y + 0.02) * Math.pow((-18 - z) / (-18 - sz), 1.15) + duna(x, z);
  return SEA_Y - 0.06 * (sz - z) - 0.002 * (sz - z) ** 2;
}
function beachGeometry([sx, sz] = [700, 90]) {
  const g = new THREE.PlaneGeometry(7000, 200, sx, sz).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 100 - 17; p.setZ(i, z); p.setY(i, beachHeight(x, z)); }
  g.computeVertexNormals(); return g;
}

// momentos do dia: direção do sol (x = norte negativo, -z = leste/mar), cor, força, luzes
const D = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
export const MOMENTS = {
  amanhecer: { label: 'Amanhecer', sun: D(-24, 5), color: 0xffb27a, power: 2.6, hemi: 0.55, lights: 0.18, exposure: 0.7, turbidity: 3.2, rayleigh: 1.6, fog: 0xe9c6a9, env: 0.75 },
  tarde: { label: 'Tarde', sun: D(-125, 34), color: 0xfff0dc, power: 2.8, hemi: 0.55, lights: 0, exposure: 0.3, turbidity: 2.4, rayleigh: 1.0, fog: 0xb9cad6, env: 0.24 },
  entardecer: { label: 'Entardecer', sun: D(-150, 2.2), color: 0xff8d55, power: 2.0, hemi: 0.42, lights: 0.7, exposure: 0.78, turbidity: 6, rayleigh: 1.3, fog: 0xb59a8e, env: 0.8 },
  noite: { label: 'Noite', sun: D(-150, -16), color: 0x9fb4d6, power: 0.32, hemi: 0.34, lights: 1, exposure: 1.0, turbidity: 2, rayleigh: 1, fog: 0x0c1520, night: true, env: 0.7 },
};

// mistura os momentos pela altura do sol: noite abaixo de −7°, dourado perto do horizonte, dia claro acima de 13°
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new Map();
// Exposição pela altura do sol, medida na Planta vista de cima e no Prédio (brilho médio da tela a cada 0,2 h, com a
// exposição forçada em seis valores): sobe aos poucos enquanto o sol desce de 22° a 5°, como uma câmera que compensa a
// tarde, e só no crepúsculo a cena escurece. Com a exposição fixa do dia até 13° e um salto depois, o chão perdia
// metade do brilho às 17h e clareava de novo ao pôr do sol
const EXPO = [[-7, 1.0], [-4.6, 0.88], [-2.5, 0.82], [0, 0.82], [3, 0.85], [5, 0.84], [8, 0.66], [10, 0.55], [12, 0.47], [16, 0.38], [22, 0.3]];
function expoDoSol(altura) {
  if (altura <= EXPO[0][0]) return EXPO[0][1];
  for (let i = 1; i < EXPO.length; i++) if (altura <= EXPO[i][0]) { const [a0, e0] = EXPO[i - 1], [a1, e1] = EXPO[i]; return e0 + (e1 - e0) * (altura - a0) / (a1 - a0); }
  return EXPO[EXPO.length - 1][1];
}
export function momentoDoSol(altura, manha) {
  const N = MOMENTS.noite, A = manha ? MOMENTS.amanhecer : MOMENTS.entardecer, T = MOMENTS.tarde;
  const liso = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  // o dia claro vale a partir de 13° de sol (eram 20°) e o dourado fica para os últimos 3° a 13°: com a mistura
  // antiga, a 10° a luz do céu já pesava três vezes mais que a do sol e as sombras compridas mal apareciam
  const [a, b, k] = altura < 1 ? [N, A, liso((altura + 7) / 8)] : [A, T, liso((altura - 3) / 10)];
  const r = {};
  for (const p of ['power', 'hemi', 'lights', 'turbidity', 'rayleigh']) r[p] = a[p] + (b[p] - a[p]) * k;
  // o peso do céu no reflexo só sobe quando o céu de fato escurece (abaixo de 6°); a exposição vem da tabela medida
  const ke = altura < 1 ? k : liso((altura - 1) / 5);
  r.env = a.env + (b.env - a.env) * ke;
  r.exposure = expoDoSol(altura);
  r.night = (a.night ? 1 : 0) * (1 - k) + (b.night ? 1 : 0) * k;
  r.color = new THREE.Color(a.color).lerp(new THREE.Color(b.color), k);
  // O caminho da luz na atmosfera ainda aquece a incidência nas primeiras horas.
  if (altura > 0) r.color.lerp(new THREE.Color(0xffcb98), 0.48 * (1 - liso((altura - 6) / 30)));
  r.fog = new THREE.Color(a.fog).lerp(new THREE.Color(b.fog), k);
  return r;
}

export const VIEWS = {
  praia: { label: 'Da praia', pos: [39, 3.5, -65], target: [0, 23.7, 6] },
  mar: { label: 'Do mar', pos: [26, 22, -250], target: [0, 22, 0] },
  aerea: { label: 'Aérea', pos: [150, 150, -170], target: [0, 12, 8] },
  acesso: { label: 'Entrada', pos: [-9, 7, -32], target: [0, 4.3, 0] },
  fachada: { label: 'Fachada', pos: [-30, 4, -34], target: [0, 26, 2] },
};

// A sombra do sol some aos poucos perto da borda do mapa de sombra. O mapa cobre um quadrado em volta da torre;
// sem isto, com o sol baixo, as sombras compridas das casas terminavam numa linha reta no chão (dentro do quadrado
// há sombra, fora não), e a saída antiga, apagar toda a sombra abaixo de 17° de sol, tirava as sombras longas do
// fim da tarde justo quando elas mais aparecem.
{
  const antes = 'return mix( 1.0, shadow, shadowIntensity );';
  const depois = 'return mix( 1.0, shadow, shadowIntensity * ( 1.0 - smoothstep( 0.36, 0.5, max( abs( shadowCoord.x - 0.5 ), abs( shadowCoord.y - 0.5 ) ) ) ) );';
  if (THREE.ShaderChunk.shadowmap_pars_fragment.includes(antes)) THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll(antes, depois);
}

export function startViewer(canvas, { onReady, onFloor, onMode, quality, planUrl = '/assets/residencial-atlantico/planta-corte.webp', interiorUrl = '/assets/residencial-atlantico/planta3d/final01.json', cutAt = 1.45, cidade = true, orlaLocal = false, alcanceSombra = 150, sombra = 4096, bloom: comBloom = true, mar = null, praia = null, prMax = null } = {}) {
  const film = quality === 'film';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: film });
  const PR = film ? 1 : Math.min(devicePixelRatio || 1, prMax ?? (coarse ? 1.6 : 1.8));
  renderer.setPixelRatio(PR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.2, 45000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.maxPolarAngle = Math.PI * 0.65; controls.minDistance = 12; controls.maxDistance = 650;
  controls.enableZoom = false; // a rodinha só aproxima depois de clicar no 3D, para não prender a rolagem da página
  const aoTocar = () => { if (mode === 'orbit') controls.enableZoom = true; stopTour(); };
  const aoSair = () => { controls.enableZoom = !!document.fullscreenElement && mode === 'orbit'; };
  canvas.addEventListener('pointerdown', aoTocar);
  canvas.addEventListener('pointerleave', aoSair);
  scene.fog = new THREE.Fog(0xcad8e0, 900, 26000); // névoa longa: o mar chega até o horizonte, sem faixa clara no fundo

  let composer = null, bloom = null;
  if (comBloom && (!coarse || film)) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.3, 0.38, 2.4); composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // ---------- céu ----------
  const sky = new Sky(); sky.scale.setScalar(5000); scene.add(sky);
  const U = sky.material.uniforms; U.mieCoefficient.value = 0.0016; U.mieDirectionalG.value = 0.78; U.cloudScale.value = 0.00085; U.cloudCoverage.value = 0.53; U.cloudDensity.value = 0.67; U.cloudElevation.value = 0.55; U.showSunDisc.value = 0.045; // disco do sol visível, sem estourar o brilho
  // O mesmo céu linear alimenta a câmera e o mapa de reflexão dos vidros.
  // Na luz rasante, a névoa espalha o dourado em torno do azimute solar.
  const radianciaDoCeu = sky.material.fragmentShader.replace(
    'gl_FragColor = vec4( texColor, 1.0 );',
    `float entardecer = (1.0 - smoothstep(0.08, 0.28, vSunDirection.y))
        * smoothstep(0.05, 0.6, vSunDirection.z);
      float horizontal = dot(normalize(direction.xz + 0.00001), normalize(vSunDirection.xz + 0.00001));
      float ladoDoSol = smoothstep(-0.20, 0.75, horizontal);
      float altura = max(direction.y, 0.0);
      float nevoa = exp(-altura * 6.4);
      float luminancia = dot(texColor, vec3(0.2126,0.7152,0.0722));
      vec3 zenite = mix(vec3(luminancia) * vec3(1.02,0.97,0.95),texColor,0.34 + 0.26*smoothstep(0.08,0.55,altura));
      vec3 poente = zenite * (0.92 + ladoDoSol * 0.16);
      poente += vec3(2.20,1.14,0.36) * nevoa * (0.12 + 1.3 * ladoDoSol);
      // O halo se estreita perto da linha do horizonte, do lado do poente.
      poente += vec3(7.2,3.7,0.85) * pow(ladoDoSol,3.5) * exp(-altura*15.0);
      poente += vec3(1.0,0.57,0.24) * ladoDoSol * exp(-altura*2.8) * 0.25;
      texColor = mix(texColor, poente, entardecer);
      gl_FragColor = vec4(texColor, 1.0);`
  );
  U.uExpo = { value: 0.3 };
  sky.material.fragmentShader = radianciaDoCeu.replace('uniform float showSunDisc;', 'uniform float showSunDisc; uniform float uExpo;')
    .replace('gl_FragColor = vec4(texColor, 1.0);', 'texColor /= 1.0 + max(0.0, dot(texColor, vec3(0.2126,0.7152,0.0722)) * uExpo - 0.3) * 0.6; gl_FragColor = vec4(texColor, 1.0);');
  // crepúsculo e noite: o shader do Sky apaga com o sol 2° abaixo do horizonte. Esta cúpula, calculada pela altura do
  // sol, cobre o Sky aos poucos (de +4,5° a 0°) e escurece sem degraus até a noite fechada (−14°)
  const ceu = makeCeuCrepusculo(); scene.add(ceu);
  const stars = makeStars(); scene.add(stars);
  // lua sobre o mar (crescente alta a leste): dá a trilha prateada na água, sem ela o mar de noite era um vão preto
  const lua = new THREE.Group();
  { // disco nítido e um halo em degradê (círculos chapados viravam anéis)
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(0.25, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const halo = new THREE.CanvasTexture(c); halo.colorSpace = THREE.SRGBColorSpace;
    const base = { color: 0xf3efe2, transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false };
    lua.add(new THREE.Mesh(new THREE.CircleGeometry(34, 48), new THREE.MeshBasicMaterial({ ...base, userData: { o: 1 } })));
    lua.add(new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshBasicMaterial({ ...base, map: halo, userData: { o: 1 } })));
  }
  lua.position.copy(LUA).multiplyScalar(3900); lua.lookAt(0, 0, 0); scene.add(lua);

  // ---------- luzes ----------
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : sombra, coarse ? 1024 : sombra);
  // quadrado de 300 m em volta da torre (eram 190): os prédios vizinhos também projetam sombra; a borda some aos poucos
  const SOMBRA_MEIA = alcanceSombra;
  Object.assign(sun.shadow.camera, { left: -SOMBRA_MEIA, right: SOMBRA_MEIA, top: SOMBRA_MEIA, bottom: -SOMBRA_MEIA, near: 10, far: 700 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  if (alcanceSombra < 30) sun.shadow.normalBias = 0.008;
  sun.shadow.radius = 2.2; // penumbra de uns 30 cm: a sombra dos balanços das sacadas deixa de parecer serrilhado
  scene.add(sun, sun.target); sun.target.position.set(0, 0, -10);
  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x8a7b66, 0.6); scene.add(hemi);
  const pmrem = new THREE.PMREMGenerator(renderer);

  // ---------- torre ----------
  const M = makeMaterials();
  const { root: tower, floors } = buildTower(M);
  scene.add(tower);
  const hl = floorHighlight(M); scene.add(hl);

  // ---------- corte: a torre aberta num andar, com a planta humanizada da SNG no piso ----------
  // o plano corta tudo acima do peitoril; a planta do final 01 vai em x < 0 e, espelhada, vira o final 02 em x > 0
  renderer.localClippingEnabled = true;
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 9999);
  for (const m of Object.values(M)) if (m && m.isMaterial) m.clippingPlanes = [cutPlane];
  const planTex = planUrl ? new THREE.TextureLoader().load(planUrl) : new THREE.Texture(); planTex.colorSpace = THREE.SRGBColorSpace; planTex.anisotropy = 8;
  const planMat = new THREE.MeshBasicMaterial({ map: planTex, side: THREE.DoubleSide, toneMapped: false });
  const plan = new THREE.Group(); plan.visible = false; scene.add(plan);
  // lados[final]: o piso com a planta e o interior em volume de cada apartamento (01 em x < 0)
  const lados = { '01': { piso: null, interior: null }, '02': { piso: null, interior: null } };
  for (const sgn of [-1, 1]) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(plateHalf().map(([x, z]) => new THREE.Vector2(x * sgn, z)))).rotateX(Math.PI / 2);
    const P = g.attributes.position, uv = g.attributes.uv;
    // a planta (951 x 1653 px): eixo do prédio em x = 758 px, frente da sacada em y = 300 px, 46,2 px por metro
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); uv.setXY(i, (758 - Math.abs(x) * 46.2) / 951, 1 - (300 + z * 46.2) / 1653); }
    const piso = new THREE.Mesh(g, planMat); lados[sgn < 0 ? '01' : '02'].piso = piso; plan.add(piso);
  }
  // paredes e móveis em volume sobre a planta, nos dois apartamentos do andar (o final 02 é o espelho)
  const interiorPronto = film || !interiorUrl ? Promise.resolve(null) : fetch(interiorUrl).then(r => r.json()).then(dados => {
    const x0 = (RECORTE[0] - 758) / PX, z0 = (RECORTE[1] - 300) / PX;
    for (const sgn of [1, -1]) {
      const g = construirInterior(dados, { altura: 2.75, clip: [cutPlane], sombras: !coarse });
      g.scale.x = sgn; g.position.set(x0 * sgn, -0.04, z0); plan.add(g); lados[sgn > 0 ? '01' : '02'].interior = g;
    }
    renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true;
    return dados;
  }).catch(() => null);
  let cutN = null;
  function showCut(n) {
    stopTour(); leaveBalcony();
    const y = floorY(n); cutN = n; cutPlane.constant = y + cutAt; plan.position.y = y + 0.05; plan.visible = n <= N_TIPO; // as coberturas têm outra planta
    renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true;
    // do lado da cidade, olhando a planta com o mar ao fundo
    flyTo([-15, y + 25, 41], [0, y, 8], 2.4);
    onMode && onMode('cut', { n });
  }
  function clearCut() { if (cutN === null) return; cutN = null; cutPlane.constant = 9999; plan.visible = false; renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true; if (mode === 'orbit') onMode && onMode('orbit'); }

  // ---------- chão, areia, avenida ----------
  const gm = groundMaterial();
  const town = new THREE.Mesh(new THREE.PlaneGeometry(7000, 3600).rotateX(-Math.PI / 2), gm);
  town.position.set(0, -0.08, -17 + 1800); town.receiveShadow = true; scene.add(town);
  const beach = new THREE.Mesh(beachGeometry(praia || undefined), gm); beach.receiveShadow = true; scene.add(beach);
  const ave = makeAvenue(); scene.add(ave.group);
  // sem cidade (perfil leve): um substituto vazio, para o resto do código não precisar perguntar
  const city = cidade ? makeCity({ leve: coarse && !film, alturaDuna: beachHeight }) : { mesh: new THREE.Group(), setNight() {}, update() {} }; if (cidade) scene.add(city.mesh);
  // ---------- mar ----------
  const sea = makeSea(mar ?? (coarse && !film ? 220 : 420)); scene.add(sea.mesh, sea.longe);

  // ---------- estado ----------
  let mode = 'orbit', moment = 'amanhecer', night = 0, clock = 0, tour = null, filmT = null;
  const cur = { sun: MOMENTS.amanhecer.sun.clone(), color: new THREE.Color(), power: 0, hemi: 0, lights: 0, exposure: 0.6, turbidity: 3, rayleigh: 1.5, fog: new THREE.Color(), night: 0, env: 0.7 };
  let from = null, to = null, mt = 1;
 function setMoment(name, instant = false) { moment = name; irMomento(MOMENTS[name], instant); }
  // sol de verdade (palco/sol.js): direção pela data e hora, cor e luzes misturadas pelos momentos conforme a altura
  function setSol({ dir, altura, manha }, instant = true) { moment = 'sol'; irMomento({ ...momentoDoSol(altura, manha), sun: new THREE.Vector3(...dir) }, instant); }
  function irMomento(m, instant) {
    from = { sun: cur.sun.clone(), color: cur.color.clone(), power: cur.power, hemi: cur.hemi, lights: cur.lights, exposure: cur.exposure, turbidity: cur.turbidity, rayleigh: cur.rayleigh, fog: cur.fog.clone(), night: cur.night, env: cur.env };
    to = { sun: m.sun.clone(), color: new THREE.Color(m.color), power: m.power, hemi: m.hemi, lights: m.lights, exposure: m.exposure, turbidity: m.turbidity, rayleigh: m.rayleigh, fog: new THREE.Color(m.fog), night: typeof m.night === 'number' ? m.night : (m.night ? 1 : 0), env: m.env };
    mt = instant ? 1 : 0; if (instant) applyMoment(1);
    envDirty = true; renderer.shadowMap.needsUpdate = true;
  }
  let envDirty = true, ultimoEnv = -1, envFino = false;
  if (Q.has('depurar')) window.__v = { renderer, scene, cur }; // para calibrar a luz: ler e forçar exposição e peso do céu
  function applyMoment(k) {
    const e = k * k * (3 - 2 * k);
    cur.sun.copy(from.sun).lerp(to.sun, e).normalize(); cur.color.copy(from.color).lerp(to.color, e);
    for (const p of ['power', 'hemi', 'lights', 'exposure', 'turbidity', 'rayleigh', 'night', 'env']) cur[p] = from[p] + (to[p] - from[p]) * e;
    cur.fog.copy(from.fog).lerp(to.fog, e);
    U.sunPosition.value.copy(cur.sun); U.turbidity.value = cur.turbidity; U.rayleigh.value = cur.rayleigh;
    // de noite a luz direcional passa a vir da lua: a areia e a espuma aparecem prateadas em vez de sumir no preto
    sun.position.copy(cur.sun).lerp(LUA, cur.night).normalize().multiplyScalar(400).add(sun.target.position);
    // abaixo do horizonte, a "luz do sol" vira a luz difusa do céu que sobra (ou a lua)
    sun.color.copy(cur.color).lerp(LUAR, cur.night * 0.6); sun.intensity = cur.power + cur.night * 0.55; // luar: a areia clara aparece de noite
    // sol baixo: a sombra da torre se estende por centenas de metros praia e mar adentro. O fundo da câmera de sombra
    // acompanha (senão a sombra termina numa linha reta no mar) e, rente ao horizonte, ela some aos poucos
    const se = Math.max(0.02, cur.sun.y), far = Math.min(8000, 420 + 110 / se);
    if (Math.abs(sun.shadow.camera.far - far) > 1) { sun.shadow.camera.far = far; sun.shadow.camera.updateProjectionMatrix(); }
    // a folga de profundidade é em metros, não em fração do alcance (que vai de 700 m a 8 km): 5 cm mais o que um
    // texel do mapa varre no chão com a luz rasante (texel / tangente da altura). Fixa em fração, ela virava metros
    // de folga com o sol baixo e a sombra descolava da base; pequena demais, o chão sombreava a si mesmo em listras
    const luzY = Math.max(0.02, (sun.position.y - sun.target.position.y) / 400), texel = 2 * SOMBRA_MEIA / sun.shadow.mapSize.x;
    const folga = alcanceSombra < 30 ? 0.009 : 0.05;
    sun.shadow.bias = -(folga + Math.min(4, 0.5 * texel * Math.sqrt(1 - luzY * luzY) / luzY)) / (far - sun.shadow.camera.near);
    // a sombra vale até o sol encostar no horizonte (some entre 3° e 0,5°, quando a luz direta já é quase nenhuma)
    sun.shadow.intensity = Math.max(THREE.MathUtils.smoothstep(cur.sun.y, 0.01, 0.055), cur.night * 0.55);
    hemi.intensity = cur.hemi; hemi.color.setRGB(0.75, 0.85, 1).lerp(new THREE.Color(0x6f86b8), cur.night);
    const rasante = (1 - THREE.MathUtils.smoothstep(cur.sun.y, 0.08, 0.28)) *
      THREE.MathUtils.smoothstep(cur.sun.z, 0.05, 0.6) * (1 - cur.night);
    hemi.color.lerp(new THREE.Color(0xffdeb9), rasante * 0.64);
    for (const vidro of [M.glass, M.glassLit, M.glassWarm]) vidro.envMapIntensity = 2.3 + 1.7 * rasante;
    renderer.toneMappingExposure = cur.exposure; U.uExpo.value = cur.exposure; scene.environmentIntensity = cur.env;
    scene.fog.color.copy(cur.fog);
    ceu.material.uniforms.uSol.value.copy(cur.sun);
    sky.visible = cur.sun.y > -0.01; stars.material.opacity = Math.max(0, cur.night * 1.2 - 0.2); for (const m of lua.children) m.material.opacity = m.material.userData.o * Math.max(0, cur.night * 1.3 - 0.3); lua.visible = cur.night > 0.25;
    const L = cur.lights;
    M.stone.userData.intensidadeFita.value = 0.09 + 0.68 * THREE.MathUtils.smoothstep(12 - THREE.MathUtils.radToDeg(Math.asin(cur.sun.y)), 0, 12);
    M.glassLit.emissiveIntensity = 0.14 * L; M.glassWarm.emissiveIntensity = 0.19 * L; M.glass.emissiveIntensity = 0.0;
    M.soffit.emissiveIntensity = 0.55 * L; M.pool.emissiveIntensity = 0.9 * L;
    M.led.color.setRGB(1, 0.86, 0.66).multiplyScalar(0.7 + 4.5 * L);
    M.downlight.color.setRGB(1, 0.93, 0.8).multiplyScalar(0.8 + 6 * L);
    ave.lamps.color.setRGB(1, 0.8, 0.55).multiplyScalar(0.6 + 6 * L);
    city.setNight(L); sea.setNight(cur.night);
    if (bloom) { const nb = cur.night; bloom.enabled = nb > 0.02; bloom.strength = 0.42 * nb; bloom.threshold = 2.4 - 1.1 * nb; } // só com o céu escuro: com sol baixo, o brilho do céu virava um clarão branco sobre a torre
  }
  // o reflexo vê o mesmo céu da tela: o Sky enquanto o sol está acima do horizonte e a cúpula do crepúsculo por cima.
  // A cena do reflexo é montada uma vez; a cada chamada só mudam os uniformes
  const envCena = new THREE.Scene(), envCeu = new Sky(); envCeu.scale.setScalar(100); envCeu.material.uniforms.showSunDisc.value = 0;
  envCeu.material.fragmentShader = radianciaDoCeu;
  envCena.add(envCeu, new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), ceu.material));
  let reflexo = null;
  function rebuildEnv(tamanho = 256) {
    envCeu.visible = sky.visible; envCeu.material.uniforms.sunPosition.value.copy(cur.sun);
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG', 'cloudScale', 'cloudCoverage', 'cloudDensity', 'cloudElevation', 'time']) envCeu.material.uniforms[k].value = U[k].value;
    const rt = pmrem.fromScene(envCena, 0, 0.1, 1000, { size: tamanho });
    reflexo?.dispose();
    reflexo = rt; scene.environment = rt.texture; scene.environmentIntensity = cur.env;
    sun.shadow.needsUpdate = true;
  }

  // ---------- câmera ----------
  let fly = null;
  function flyTo(pos, target, dur = 2.2, done) {
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...target), k: 0, dur, done };
  }
  function setView(name) {
    const v = VIEWS[name]; if (!v) return;
    leaveBalcony(); clearCut(); flyTo(v.pos, v.target);
  }
  // vista da sacada: final 01 fica à esquerda de quem olha o mar (x < 0)
  let balcony = null;
  function goBalcony(n, final = 1) {
    stopTour(); clearCut();
    const s = final === 1 ? -1 : 1;
    const top = n >= 13;
    const y = floorY(Math.min(n, 13)) + 1.62;
    const pos = top ? [4.0 * s, y, 5.5] : [5.6 * s, y, 1.2]; // na cobertura, do fundo do terraço, por cima da piscina
    const tgt = [pos[0] + 0.32, y - 0.14, pos[2] - 1.0]; // olhando o mar (leste, um pouco ao sul do sol nascente)
    balcony = { n, final };
    mode = 'balcony'; controls.enableZoom = false; controls.enablePan = false; controls.enabled = false;
    flyTo(pos, tgt, 2.6, () => { controls.minDistance = 0.01; controls.maxDistance = 1.5; controls.rotateSpeed = -0.35; controls.maxPolarAngle = Math.PI * 0.62; controls.enabled = true; });
    hl.visible = false;
    onMode && onMode('balcony', { n, final, height: y - 1.62 + 0.0 });
  }
  function leaveBalcony() {
    if (mode !== 'balcony') return;
    mode = 'orbit'; balcony = null; controls.enabled = true; controls.enablePan = true; controls.minDistance = 12; controls.maxDistance = 650; controls.rotateSpeed = 1; controls.maxPolarAngle = Math.PI * 0.65;
    onMode && onMode('orbit');
  }
  function showFloor(n) {
    if (n == null) { hl.visible = false; return; }
    const y = n === 13 ? floorY(13) : floorY(n); hl.position.y = y + 0.02; hl.visible = true; hl.scale.setScalar(1);
  }

  // ---------- passeio de câmera (também é o roteiro do filme) ----------
  const SHOTS = filmShots();
  function startTour() { leaveBalcony(); clearCut(); tour = { t: 0 }; controls.enabled = false; onMode && onMode('tour'); }
  function stopTour() { if (!tour) return; tour = null; controls.enabled = true; onMode && onMode('orbit'); }
  const tourLen = SHOTS.reduce((a, s) => a + s.dur, 0);
  function shotAt(t) {
    let acc = 0; for (const s of SHOTS) { if (t < acc + s.dur) return { s, p: (t - acc) / s.dur }; acc += s.dur; }
    return { s: SHOTS[SHOTS.length - 1], p: 1 };
  }
  let lastShot = null;
  function applyShot(t, instantMoment) {
    const { s, p } = shotAt(t);
    if (s !== lastShot) { lastShot = s; if (s.moment && s.moment !== moment) setMoment(s.moment, instantMoment); }
    const r = s.cam(p); camera.position.set(...r.pos); controls.target.set(...r.target); camera.fov = r.fov || 40; camera.updateProjectionMatrix(); camera.lookAt(controls.target);
  }

  // ---------- tamanho ----------
  function resize() {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth, h = canvas.clientHeight || canvas.parentElement.clientHeight;
    if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(PR); composer.setSize(w, h); }
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas.parentElement); resize();

  // ---------- laço ----------
  let visible = true, last = performance.now();
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(canvas);
  let raf = 0;
  setMoment('amanhecer', true); camera.position.set(...VIEWS.praia.pos); controls.target.set(...VIEWS.praia.target); controls.update();
  function frame(dt) {
    clock += dt; M.pool.userData.tempo.value = clock;
    if (mt < 1) { mt = Math.min(1, mt + dt / 1.6); applyMoment(mt); envDirty = true; }
    // o céu refletido acompanha o sol no mesmo quadro. Com o intervalo de 0,3 s que havia aqui, arrastar a barra do sol
    // punha a luz e a exposição novas sobre o reflexo velho: clarão branco ao anoitecer, quadro escuro ao voltar para
    // o dia, e a mesma hora clara num quadro e escura no seguinte. Em movimento o cubo é pequeno (barato); com o sol
    // parado há 0,3 s, sai um último em tamanho cheio
    if (envDirty) { rebuildEnv(coarse ? 64 : 128); envDirty = false; ultimoEnv = clock; envFino = false; }
    else if (!envFino && clock - ultimoEnv > 0.3) { rebuildEnv(); envFino = true; }
    if (tour) { tour.t += dt; if (tour.t >= tourLen) { stopTour(); } else applyShot(tour.t); }
    else if (fly) {
      fly.k = Math.min(1, fly.k + dt / fly.dur); const e = fly.k < 0.5 ? 4 * fly.k ** 3 : 1 - (-2 * fly.k + 2) ** 3 / 2;
      camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e);
      camera.lookAt(controls.target);
      if (fly.k >= 1) { const d = fly.done; fly = null; d && d(); controls.update(); }
    } else {
      if (mode === 'orbit' && controls.enabled) {
        const distance = Math.max(1, camera.position.distanceTo(controls.target));
        controls.maxPolarAngle = Math.min(Math.PI * 0.65, Math.acos(THREE.MathUtils.clamp((1.4 - controls.target.y) / distance, -1, 1)));
      }
      controls.update();
    }
    ceu.position.copy(camera.position);
    sea.update(clock, camera); city.update(camera); U.time.value = clock; gm.userData.tempo.value = clock;
    if (composer) composer.render(); else renderer.render(scene, camera);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (filmT !== null || !visible) return;
    frame(dt);
  }
  rebuildEnv(); if (!film) raf = requestAnimationFrame(loop);
  onReady && onReady();

  // libera tudo: laço, observadores, eventos, geometrias, materiais, texturas e o contexto WebGL
  let descartado = false;
  if (cidade && orlaLocal) {
    import('../palco/apartamento/modelo.js')
      .then(({carregarGlb, BASE}) => carregarGlb(BASE + 'orla-vizinhos.glb', () => {}))
      .then(({scene: bairro}) => {
        if (descartado) { descartar(bairro); return; }
        city.instalarOrla(bairro);
        renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true;
      })
      .catch(() => {}); // Com rede limitada, o bairro instanciado continua disponível.
  }
  function dispose() {
    if (descartado) return; descartado = true;
    cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    canvas.removeEventListener('pointerdown', aoTocar); canvas.removeEventListener('pointerleave', aoSair);
    controls.dispose();
    if (!cidade) scene.add(city.mesh);
    descartar(scene);
    for (const m of Object.values(M)) if (m && m.isMaterial) m.dispose();
    planTex.dispose(); ceu.geometry.dispose(); ceu.material.dispose();
    reflexo?.dispose();
    pmrem.dispose();
    if (composer) { bloom && bloom.dispose(); composer.dispose(); }
    renderer.dispose(); renderer.forceContextLoss();
  }

  return {
    dispose, lados,
    sun, setMoment, setSol, setView, goBalcony, leaveBalcony, showFloor, startTour, stopTour, showCut, clearCut, flyTo, controls, interiorPronto,
    get cut() { return cutN; },
    get moment() { return moment; }, get mode() { return mode; }, tourLen, shots: SHOTS,
    // filme: desenha o quadro do instante t (s), sem depender do relógio
    renderFilm(t) {
      if (filmT === null) { controls.enabled = false; }
      const dtf = filmT === null ? 0 : t - filmT; filmT = t; clock = t;
      const { s } = shotAt(t);
      if (s !== lastShot && s.moment) { lastShot = s; setMoment(s.moment, true); rebuildEnv(); }
      applyShot(t, true);
      sea.update(clock, camera); city.update(camera); U.time.value = clock; gm.userData.tempo.value = clock;
      if (composer) composer.render(); else renderer.render(scene, camera);
      return dtf;
    },
    // filme: um quadro de uma tomada em p (pode passar de 0..1 para as folgas dos cortes), com o mar no instante t
    renderFilmShot(shot, p, t) {
      if (lastShot !== shot) { lastShot = shot; setMoment(shot.moment, true); rebuildEnv(); city.mesh.visible = shot.city ?? (shot.moment === 'noite' || shot.moment === 'entardecer'); }
      clock = t; filmT = t;
      const r = shot.cam(p); camera.position.set(...r.pos); controls.target.set(...r.target); camera.fov = r.fov || 40; camera.updateProjectionMatrix(); camera.lookAt(controls.target);
      sea.update(t, camera); city.update(camera); U.time.value = t;
      if (composer) composer.render(); else renderer.render(scene, camera);
    },
    renderer, scene, camera, torre: tower, materiais: M,
  };
}

// ---------- roteiro de câmera ----------
// cada plano: nome, duração, momento do dia e câmera(p) com p de 0 a 1. É o passeio do 3D e as tomadas do filme.
function filmShots() {
  const ease = p => p * p * (3 - 2 * p), easeOut = p => 1 - (1 - p) ** 3;
  const L = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
  return [
    // rente ao mar ao amanhecer, avançando para a praia; a torre cresce no quadro
    { id: 'mar', dur: 7, moment: 'amanhecer', cam: p => ({ pos: L([78, 3.2, -470], [30, 6.5, -175], easeOut(p)), target: L([0, 24, 0], [0, 27, 4], p), fov: 30 }) },
    // subida pela fachada do mar, do lazer à cobertura, com o friso de luz no eixo
    { id: 'fachada', dur: 6.5, moment: 'amanhecer', cam: p => ({ pos: L([-14, 7, -23], [-19, 52, -27], ease(p)), target: L([0, 13, 2], [0, 45, 4], ease(p)), fov: 40 }) },
    // coberturas com piscina no entardecer, vistas do lado do mar, com o céu do poente atrás
    { id: 'coberturas', dur: 6.5, moment: 'entardecer', city: false, cam: p => ({ pos: L([-28, 48.5, -27], [-6, 49.5, -33], ease(p)), target: L([-1, 45.6, 6], [1, 45.8, 6], ease(p)), fov: 36 }) },
    // da sala para a sacada do 10º andar, abrindo para o mar ao nascer do sol
    { id: 'sacada', dur: 6.5, moment: 'amanhecer', cam: p => { const y = floorY(10) + 1.6; return { pos: L([-5.2, y, 4.4], [-5.9, y + 0.05, 0.9], easeOut(p)), target: L([-1.5, y - 0.2, -20], [4, y - 1.8, -40], ease(p)), fov: 50 }; } },
    // noite, da areia, girando devagar
    { id: 'noite', dur: 6, moment: 'noite', cam: p => { const a = -2.62 + ease(p) * 0.42; return { pos: [Math.sin(a) * 96, 2.6 + p * 5, 8 + Math.cos(a) * 96], target: [0, 25, 6], fov: 34 }; } },
    // aérea do lado da cidade no entardecer, olhando por cima da torre para a praia e o mar
    { id: 'aerea', dur: 6, moment: 'entardecer', city: false, cam: p => ({ pos: L([-58, 50, 78], [-34, 60, 102], ease(p)), target: L([0, 14, -110], [0, 11, -140], ease(p)), fov: 42 }) },
  ];
}

// ---------- mar ----------
function makeSea(seg) {
  const g = new THREE.PlaneGeometry(7000, 6000, seg, seg).rotateX(-Math.PI / 2);
  // mais vértices perto da praia: concentra a malha (deforma em z)
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = (3000 - p.getZ(i)) / 6000; p.setZ(i, SHORE + 8 - Math.pow(t, 2.2) * 6008); }
  g.computeBoundingSphere();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x0d3b48, roughness: 0.23, metalness: 0, envMapIntensity: 0.90, specularIntensity: 0.9, clearcoat: 0 });
  const uni = { uTime: { value: 0 }, uNight: { value: 0 } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      uniform float uTime; varying vec3 vWPos;
      float swell(vec2 q, float t){ return 0.34*sin(dot(q, vec2(0.018,0.92))*0.11 + t*0.9) + 0.18*sin(dot(q, vec2(0.35,0.94))*0.21 + t*1.35) + 0.09*sin(dot(q, vec2(-0.5,0.86))*0.37 + t*1.9); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 wp0 = (modelMatrix * vec4(transformed, 1.0)).xyz;
      float shoreD = clamp((${SHORE.toFixed(1)} - wp0.z) / 40.0, 0.0, 1.0);
      transformed.y += swell(wp0.xz, uTime) * mix(0.25, 1.0, shoreD);
      vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uTime; uniform float uNight; varying vec3 vWPos;
      vec3 gNW = vec3(0.0, 1.0, 0.0);
      float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      vec2 dwave(vec2 q, vec2 dir, float k, float a, float w, float t){ float ph = dot(q, dir)*k + t*w; return dir * (a*k*cos(ph)); }
      float shoreZ(float x){ return ${SHORE.toFixed(1)} + 3.2*sin(x*0.021) + 1.4*sin(x*0.067+1.3); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float dShore = shoreZ(vWPos.x) - vWPos.z; // metros mar adentro
      float camD = length(vWPos - cameraPosition);
      vec3 deep = vec3(0.012, 0.075, 0.10), shallow = vec3(0.06, 0.28, 0.30);
      vec3 wc = mix(shallow, deep, smoothstep(2.0, 70.0, dShore));
      // arrebentação: frentes de onda andando para a praia, quebradas por ruído
      float n = vn(vWPos.xz*vec2(0.09, 0.35) + vec2(uTime*0.05, 0.0)) * 0.6 + vn(vWPos.xz*0.6) * 0.4;
      float trecho = vn(vec2(vWPos.x*0.046, dShore*0.08-uTime*0.048));
      float pulso = vn(vec2(vWPos.x*0.019, uTime*0.035));
      float crista = dShore*0.32 + uTime*0.87 + 3.5*trecho + 1.65*n + pulso;
      wc *= 0.94 + 0.12 * vn(vWPos.xz*0.027 + vec2(0.0,uTime*0.012));
      float band = smoothstep(0.46,0.93,sin(crista)) * (1.0-smoothstep(9.0,52.0,dShore));
      float wash = 1.0-smoothstep(0.3,3.6,dShore + 1.3*sin(uTime*0.64 + vWPos.x*0.08));
      float filamentos = smoothstep(0.28,0.70,n*0.72+0.28*vn(vWPos.xz*1.7));
      float foam = clamp(band*(0.18+0.82*filamentos)*smoothstep(0.16,0.65,trecho)+wash*(0.40+0.52*n),0.0,1.0);
      foam *= 1.0 - smoothstep(250.0, 900.0, camD);
      wc = mix(wc, vec3(0.86, 0.9, 0.9) * mix(1.0, 0.25, uNight), foam);
      diffuseColor.rgb = wc;
      diffuseColor.a = smoothstep(-1.4, 0.6, dShore);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.85, foam);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec2 posOnda = vWPos.xz;
        vec2 q = posOnda + 12.0 * vec2(vn(posOnda*0.036), vn(posOnda*0.054 + vec2(17.0,3.0)));
        float t = uTime; vec2 s = vec2(0.0);
        // cada onda some quando o comprimento dela cabe em ~1 pixel da água (fp = metros por pixel aqui):
        // ondas menores que o pixel viravam listras de moiré ao longe, sobretudo na vista alta da sacada
        float fp = max(length(dFdx(q)), length(dFdy(q)));
        #define AA(k) (1.0 - smoothstep(0.3, 1.1, (k) * fp))
        s += AA(0.11) * dwave(q, normalize(vec2(0.05,1.0)), 0.11, 0.18, 0.9, t);
        s += AA(0.21) * dwave(q, normalize(vec2(0.35,0.94)), 0.21, 0.125, 1.35, t);
        s += AA(0.37) * dwave(q, normalize(vec2(-0.5,0.86)), 0.37, 0.09, 1.9, t);
        float camD2 = length(vWPos - cameraPosition);
        s += AA(1.3) * dwave(q, normalize(vec2(0.8,0.6)), 1.3, 0.035, 3.1, t);
        s += AA(2.1) * dwave(q, normalize(vec2(-0.7,0.7)), 2.1, 0.022, 4.0, t);
        s += AA(3.7) * dwave(q, normalize(vec2(0.2,-0.98)), 3.7, 0.012, 5.3, t);
        s += AA(6.1) * dwave(q, normalize(vec2(-0.93,-0.35)), 6.1, 0.007, 6.9, t);
        vec2 rugas = q + 2.8 * vec2(vn(q*.26+vec2(t*.04,0.)),vn(q*.21+vec2(0.,-t*.05)));
        s += AA(2.8) * dwave(rugas, normalize(vec2(0.97,-0.42)), 2.8, 0.018, 2.65, t);
        s += AA(4.4) * dwave(rugas, normalize(vec2(-0.31,0.95)), 4.4, 0.009, 3.2, t);
        #undef AA
        s *= mix(0.72, 0.18, smoothstep(100.0, 1050.0, camD2));
        vec3 nW = normalize(vec3(-s.x, 1.0, -s.y));
        gNW = nW;
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
      }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      // de noite o reflexo da lua é a trilha desenhada abaixo; o especular da luz direcional virava um clarão.
      // De dia, o brilho do sol na água fica limitado para não estourar
      float pico = max(max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.g), reflectedLight.directSpecular.b);
      reflectedLight.directSpecular *= (1.0 - 0.97 * uNight) / (1.0 + pico * (1.0 - uNight));`)
      .replace('#include <opaque_fragment>', `
      if (uNight > 0.0) {
        // noite: o brilho do céu rente ao horizonte e a trilha da lua, quebrada pelas ondas em pontos de luz
        vec3 V = normalize(cameraPosition - vWPos), R = reflect(-V, gNW);
        float fres = pow(1.0 - max(dot(V, gNW), 0.0), 4.0);
        vec3 L = vec3(${LUA.x.toFixed(4)}, ${LUA.y.toFixed(4)}, ${LUA.z.toFixed(4)});
        float rl = max(dot(R, L), 0.0);
        float trilha = min(pow(rl, 900.0) * 3.0, 1.2) + pow(rl, 60.0) * 0.1;
        outgoingLight += uNight * (vec3(0.05, 0.08, 0.12) * fres + vec3(0.85, 0.86, 0.82) * trilha);
      }
      #include <opaque_fragment>`);
  };
  mat.transparent = true; mat.depthWrite = true;
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.position.y = SEA_Y;
  // o resto do mar até 40 km: sem ela, de cima de um andar alto o céu aparecia entre o fim do mar e o horizonte
  const longe = new THREE.Mesh(new THREE.PlaneGeometry(90000, 36000, 24, 24).rotateX(-Math.PI / 2).translate(0, 0, SHORE + 8 - 6000 - 18000 + 2), mat);
  longe.position.y = SEA_Y - 0.05; longe.renderOrder = 1;
  return {
    mesh, longe,
    update(t, cam) { uni.uTime.value = t; mesh.position.x = Math.round(cam.position.x / 50) * 50; longe.position.x = mesh.position.x; },
    setNight(v) { uni.uNight.value = v; mat.color.setRGB(0.05, 0.23, 0.28).lerp(new THREE.Color(0.01, 0.03, 0.05), v); },
  };
}

// ---------- chão: areia na frente, cidade atrás ----------
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, envMapIntensity: 0.7 });
  m.userData.tempo = { value: 0 };
  m.onBeforeCompile = sh => {
    sh.uniforms.uTempo = m.userData.tempo;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGW;
      uniform float uTempo;
      float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      float vn0(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      // duas grades giradas 37° somadas: o ruído de valor de uma grade só, cortado por smoothstep (grama/terra,
      // restinga), virava um mosaico de quadrados visível da Planta; o contraste volta ao da grade única
      float vn(vec2 p){ float a = vn0(p), b = vn0(mat2(0.8, -0.6, 0.6, 0.8) * p * 1.13 + 17.3); return clamp(0.5 + (a + b - 1.0) * 0.72, 0.0, 1.0); }
      float gMolhado = 0.0; vec2 gMarola = vec2(0.0); float gPraia = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float sz = ${SHORE.toFixed(1)} + 3.2*sin(vGW.x*0.021) + 1.4*sin(vGW.x*0.067+1.3);
      float n = vn(vGW.xz*0.35)*0.5 + vn(vGW.xz*2.3)*0.3 + vn(vGW.xz*0.04)*0.2;
      float dAgua = vGW.z - sz;                       // metros praia acima a partir da linha d'água
      float camD = length(cameraPosition - vGW);
      gPraia = smoothstep(-15.5, -17.0, vGW.z);
      // areia seca: clara e quente, em manchas largas que o vento junta e espalha
      float manchas = vn(vGW.xz*0.025)*0.6 + vn(vGW.xz*0.11)*0.4;
      // albedo de areia de verdade (~0,5) e saturado: o ACES lava os tons claros para cinza
      vec3 sand = mix(vec3(0.61, 0.49, 0.35), vec3(0.78, 0.67, 0.51), manchas) * (0.92 + n*0.1);
      // marolas do vento: cristas paralelas à praia, tortas, que somem ao longe (sem serrilhado)
      float perto = 1.0 - smoothstep(25.0, 140.0, camD);
      vec2 dirM = normalize(vec2(0.25, 1.0));
      float fase = dot(vGW.xz, dirM) * 9.0 + vn(vGW.xz*0.4)*6.0;
      float detalhe = perto * (1.0 - smoothstep(0.4, 1.5, fwidth(fase)));
      gMarola = dirM * cos(fase) * 0.05 * detalhe * smoothstep(3.0, 12.0, dAgua);
      sand *= 1.0 + sin(fase) * 0.015 * detalhe;
      // pegadas e conchinhas na areia fofa de cima
      float pis = step(0.9, vn(vGW.xz*2.2 + 3.0)) * smoothstep(14.0, 30.0, dAgua) * (1.0 - smoothstep(60.0, 180.0, camD)); // some ao longe: manchas menores que um pixel cintilam
      sand = mix(sand, sand * 0.84, pis * 0.7);
      sand += vec3(0.08) * step(0.985, h21(floor(vGW.xz*9.0))) * perto;
      // linha da maré alta: alga e conchas secas, uma faixa fina e irregular
      float mare = 15.0 + 2.5*sin(vGW.x*0.05) + 1.2*vn(vGW.xz*0.3);
      sand = mix(sand, sand * vec3(0.72, 0.68, 0.62), smoothstep(2.2, 0.0, abs(dAgua - mare)) * (0.25 + 0.45*vn(vGW.xz*1.3)));
      // areia molhada: escura e lisa, espelhando o céu; a borda sobe e desce com o vaivém das ondas
      float vaivem = 1.6 + 1.4*sin(uTempo*0.6 + vGW.x*0.05);
      gMolhado = 1.0 - smoothstep(vaivem + 2.0, vaivem + 9.0, dAgua);
      vec3 wet = vec3(0.36, 0.25, 0.14) * (0.95 + n*0.08);
      sand = mix(sand, wet, gMolhado);
      gMolhado *= gPraia;
      // restinga em manchas sobre a duna, entre o calçadão e a areia
      // o contorno vem só das oitavas largas (a de 1 m, cortada pelo smoothstep, desenhava quadrados); a fina
      // fica dentro da mancha, como touceiras mais escuras e mais claras
      float vg = vn(vGW.xz*0.12)*0.7 + vn(vGW.xz*0.37)*0.3;
      float restinga = smoothstep(-17.5, -21.0, vGW.z) * smoothstep(-48.0, -38.0, vGW.z) * smoothstep(0.36, 0.6, vg + (vn(vGW.xz*1.7) - 0.5)*0.06);
      sand = mix(sand, vec3(0.36, 0.40, 0.23) * (0.74 + n*0.3 + vn(vGW.xz*0.9)*0.18), restinga);
      // bairro: ruas na grade das quadras (entorno.js), lotes com grama, terra e piso
      // distância ao eixo de cada rua, com a borda suavizada na largura de um pixel (fwidth): de longe, ruas e
      // meio-fios de 1,6 m viram menos de um pixel e, com borda dura, cintilavam quando a câmera se mexia
      float hx = ${(QUADRA.rx / 2).toFixed(2)}, hz = ${(QUADRA.rz / 2).toFixed(2)};
      float dx = abs(mod(vGW.x + ${(QUADRA.ox - QUADRA.rx / 2 + QUADRA.px / 2).toFixed(2)}, ${QUADRA.px.toFixed(1)}) - ${(QUADRA.px / 2).toFixed(2)});
      float dz = abs(mod(vGW.z - ${(QUADRA.oz + QUADRA.rz / 2 - QUADRA.pz / 2).toFixed(2)}, ${QUADRA.pz.toFixed(1)}) - ${(QUADRA.pz / 2).toFixed(2)});
      float wx = max(fwidth(dx), 0.02), wz = max(fwidth(dz), 0.02);
      float temZ = smoothstep(${(QUADRA.oz - 2.4).toFixed(1)}, ${(QUADRA.oz - 1.8).toFixed(1)}, vGW.z);
      float ruaX = 1.0 - smoothstep(hx - wx, hx + wx, dx), ruaZ = (1.0 - smoothstep(hz - wz, hz + wz, dz)) * temZ;
      float rua = max(ruaX, ruaZ);
      float fioX = smoothstep(hx - wx, hx + wx, dx) - smoothstep(hx + 1.6 - wx, hx + 1.6 + wx, dx);
      float fioZ = (smoothstep(hz - wz, hz + wz, dz) - smoothstep(hz + 1.6 - wz, hz + 1.6 + wz, dz)) * temZ;
      float meioFio = max(fioX, fioZ);
      float gr = vn(vGW.xz*0.05)*0.7 + vn(vGW.xz*0.19)*0.3;
      vec3 lote = mix(vec3(0.52, 0.47, 0.37), vec3(0.33, 0.41, 0.22), smoothstep(0.36, 0.64, gr)) * (0.86 + n*0.14 + vn(vGW.xz*0.45)*0.1);
      // pátios cimentados: retângulos na grade dos lotes (9 x 7 m), recuados 0,6 m da divisa, borda de um pixel
      vec2 cel = vGW.xz / vec2(9.0, 7.0), fc = fract(cel);
      float aBorda = min(min(fc.x, 1.0 - fc.x) * 9.0, min(fc.y, 1.0 - fc.y) * 7.0), wB = max(fwidth(aBorda), 0.02);
      lote = mix(lote, vec3(0.62, 0.60, 0.56) * (0.94 + n*0.08), step(0.88, h21(floor(cel) + 7.0)) * smoothstep(0.6 - wB, 0.6 + wB, aBorda) * 0.85);
      vec3 town = mix(lote, vec3(0.66, 0.64, 0.6), min(meioFio, 1.0) * (1.0 - rua));
      town = mix(town, vec3(0.19, 0.195, 0.205) * (0.9 + n*0.15), rua);
      diffuseColor.rgb = mix(sand, town, smoothstep(-17.0, -15.5, vGW.z));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.22, gMolhado);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + (viewMatrix * vec4(-gMarola.x, 0.0, -gMarola.y, 0.0)).xyz * gPraia);`);
  };
  return m;
}

function makeAvenue() {
  const group = new THREE.Group();
  const W = 7000;
  // asfalto e faixa um pouco acima do chão e com deslocamento de profundidade: de longe, 2 cm não bastam
  // para o buffer de profundidade separar as camadas e a rua piscava ao mover a câmera
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(W, 9.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  asphalt.position.set(0, 0.02, -10.4); asphalt.receiveShadow = true; group.add(asphalt);
  const walkA = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 4.8), new THREE.MeshStandardMaterial({ color: 0xb9b1a5, roughness: 0.9 }));
  walkA.position.set(0, 0.06, -3.3); walkA.receiveShadow = true; group.add(walkA);
  const walkB = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 3.2), new THREE.MeshStandardMaterial({ color: 0xa8584e, roughness: 0.9 })); // ciclovia da orla
  walkB.position.set(0, 0.06, -16.7); walkB.receiveShadow = true; group.add(walkB);
  // faixa central tracejada
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 0.14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd8d2c4, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 400);
  const m4 = new THREE.Matrix4(); for (let i = 0; i < 400; i++) { m4.makeTranslation(-1200 + i * 6, 0.05, -10.4); dash.setMatrixAt(i, m4); } group.add(dash);
  // postes do calçadão
  const N = 70, pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 7, 6), new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.5, metalness: 0.5 }), N);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffcc8c });
  const lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.12, 0.32), lampMat, N);
  for (let i = 0; i < N; i++) { const x = -1038 + i * 30; m4.makeTranslation(x, 3.5, -15.6); pole.setMatrixAt(i, m4); m4.makeTranslation(x, 6.95, -15.2); lamp.setMatrixAt(i, m4); }
  pole.castShadow = true; group.add(pole, lamp);
  return { group, lamps: lampMat };
}

// cúpula do crepúsculo: degradê do horizonte ao zênite e o brilho do lado do sol, tudo em função da altura do sol
// (t = 0 com o sol no horizonte, 1 com ele a −14°). Fica transparente com o sol acima de 4,5°, onde vale o Sky.
function makeCeuCrepusculo() {
  const cor = (h) => new THREE.Color(h);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSol: { value: new THREE.Vector3(0, -1, 0) },
      uZ: { value: [cor('#2a4f86'), cor('#0f1b3a'), cor('#030813')] },
      uH: { value: [cor('#c98a62'), cor('#2f3a58'), cor('#0e1826')] },
      uBrilho: { value: cor('#ff6a1f').multiplyScalar(1.4) },
      uForca: { value: 0.7 },
    },
    vertexShader: `varying vec3 vDir;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vDir = w.xyz - modelMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSol; uniform vec3 uZ[3]; uniform vec3 uH[3]; uniform vec3 uBrilho; uniform float uForca; varying vec3 vDir;
      vec3 tres(vec3 a, vec3 b, vec3 c, float t) { return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0); }
      void main() {
        vec3 d = normalize(vDir);
        float alt = degrees(asin(clamp(uSol.y, -1.0, 1.0)));
        float t = smoothstep(0.0, 1.0, clamp(-alt / 14.0, 0.0, 1.0));
        vec3 zen = tres(uZ[0], uZ[1], uZ[2], t), hor = tres(uH[0], uH[1], uH[2], t);
        float h = max(d.y, 0.0);
        vec3 c = mix(hor, zen, pow(smoothstep(0.0, 0.7, h), 0.55));
        float lado = max(dot(normalize(d.xz + 1e-5), normalize(uSol.xz + 1e-5)), 0.0);
        float faixa = exp(-h * 10.0), resta = pow(1.0 - t, 4.0); // o laranja some na primeira metade do crepúsculo
        c += uBrilho * (pow(lado, 5.0) * 0.9 + 0.05) * faixa * resta;
        c *= uForca;
        float a = 1.0 - smoothstep(0.0, 4.5, alt); // o Sky rente ao horizonte é escuro demais: até 4,5° a cúpula manda
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(2300, 48, 24), material);
  m.renderOrder = -1; m.frustumCulled = false; return m;
}

const LUA = new THREE.Vector3(0.32, 0.26, -1).normalize(), LUAR = new THREE.Color(0.74, 0.82, 1.0);

function makeStars() {
  const r = mulberry(3), n = 1400, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = Math.asin(0.05 + r() * 0.95); p.set([Math.cos(a) * Math.cos(e) * 4000, Math.sin(e) * 4000, Math.sin(a) * Math.cos(e) * 4000], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
}
