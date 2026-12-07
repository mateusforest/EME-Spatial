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

const coarse = matchMedia('(pointer: coarse)').matches;
const SHORE = -96; // linha d'água média (z)
const shoreZ = x => SHORE + 3.2 * Math.sin(x * 0.021) + 1.4 * Math.sin(x * 0.067 + 1.3);
const SEA_Y = -0.75; // nível médio do mar em relação à avenida
// praia em rampa da avenida (z = -18) até a água, e mais funda depois da linha d'água
function beachHeight(x, z) {
  if (z >= -18) return -0.02;
  const sz = shoreZ(x);
  if (z >= sz) return -0.02 + (SEA_Y + 0.02) * Math.pow((-18 - z) / (-18 - sz), 1.15);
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
  amanhecer: { label: 'Amanhecer', sun: D(-24, 5), color: 0xffb27a, power: 2.6, hemi: 0.55, lights: 0.18, exposure: 0.56, turbidity: 3.2, rayleigh: 1.6, fog: 0xe9c6a9, env: 0.75 },
  tarde: { label: 'Tarde', sun: D(-125, 34), color: 0xfff0dc, power: 2.8, hemi: 0.55, lights: 0, exposure: 0.3, turbidity: 2.4, rayleigh: 1.0, fog: 0xb9cad6, env: 0.24 },
  entardecer: { label: 'Entardecer', sun: D(-150, 2.2), color: 0xff8d55, power: 1.5, hemi: 0.45, lights: 0.7, exposure: 0.78, turbidity: 6, rayleigh: 1.3, fog: 0xb59a8e, env: 0.8 },
  noite: { label: 'Noite', sun: D(-150, -16), color: 0x9fb4d6, power: 0.32, hemi: 0.16, lights: 1, exposure: 1.0, turbidity: 2, rayleigh: 1, fog: 0x0c1520, night: true, env: 0.7 },
};

export const VIEWS = {
  praia: { label: 'Da praia', pos: [-46, 9, -82], target: [0, 24, 6] },
  mar: { label: 'Do mar', pos: [26, 22, -250], target: [0, 22, 0] },
  aerea: { label: 'Aérea', pos: [150, 150, -170], target: [0, 12, 8] },
  fachada: { label: 'Fachada', pos: [-30, 4, -34], target: [0, 26, 2] },
};

export function startViewer(canvas, { onReady, onFloor, onMode, quality, planUrl = '/assets/residencial-atlantico/planta-corte.webp', interiorUrl = '/assets/residencial-atlantico/planta3d/final01.json', cutAt = 1.45, cidade = true, sombra = 4096, bloom: comBloom = true, mar = null, praia = null, prMax = null } = {}) {
  const film = quality === 'film';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: film });
  const PR = film ? 1 : Math.min(devicePixelRatio || 1, prMax ?? (coarse ? 1.6 : 1.8));
  renderer.setPixelRatio(PR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.2, 6000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.maxPolarAngle = Math.PI * 0.497; controls.minDistance = 12; controls.maxDistance = 650;
  controls.enableZoom = false; // a rodinha só aproxima depois de clicar no 3D, para não prender a rolagem da página
  const aoTocar = () => { if (mode === 'orbit') controls.enableZoom = true; stopTour(); };
  const aoSair = () => { controls.enableZoom = !!document.fullscreenElement && mode === 'orbit'; };
  canvas.addEventListener('pointerdown', aoTocar);
  canvas.addEventListener('pointerleave', aoSair);
  scene.fog = new THREE.Fog(0xcad8e0, 400, 3600);

  let composer = null, bloom = null;
  if (comBloom && (!coarse || film)) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.3, 0.38, 2.4); composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // ---------- céu ----------
  const sky = new Sky(); sky.scale.setScalar(5000); scene.add(sky);
  const U = sky.material.uniforms; U.mieCoefficient.value = 0.0016; U.mieDirectionalG.value = 0.78; U.cloudCoverage.value = 0.32; U.cloudDensity.value = 0.45; U.cloudElevation.value = 0.55; U.showSunDisc.value = 0.004; // disco do sol visível, sem estourar o brilho
  const nightTex = gradientTex(['#020611', '#06101d', '#0d1d2e', '#1b2c3e']);
  const stars = makeStars(); scene.add(stars);

  // ---------- luzes ----------
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : sombra, coarse ? 1024 : sombra);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 700 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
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
    const y = floorY(n); cutN = n; cutPlane.constant = y + cutAt; plan.position.y = y + 0.05; plan.visible = n <= N_TIPO; city.mesh.visible = false; // as coberturas têm outra planta
    renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true;
    // do lado da cidade, olhando a planta com o mar ao fundo
    flyTo([-15, y + 25, 41], [0, y, 8], 2.4);
    onMode && onMode('cut', { n });
  }
  function clearCut() { if (cutN === null) return; cutN = null; cutPlane.constant = 9999; plan.visible = false; city.mesh.visible = cur.night > 0.5; renderer.shadowMap.needsUpdate = true; sun.shadow.needsUpdate = true; if (mode === 'orbit') onMode && onMode('orbit'); }

  // ---------- chão, areia, avenida ----------
  const gm = groundMaterial();
  const town = new THREE.Mesh(new THREE.PlaneGeometry(7000, 3600).rotateX(-Math.PI / 2), gm);
  town.position.set(0, -0.02, -17 + 1800); town.receiveShadow = true; scene.add(town);
  const beach = new THREE.Mesh(beachGeometry(praia || undefined), gm); beach.receiveShadow = true; scene.add(beach);
  const ave = makeAvenue(); scene.add(ave.group);
  // sem cidade (perfil leve): um substituto vazio, para o resto do código não precisar perguntar
  const city = cidade ? makeCity() : { mesh: new THREE.Group(), setNight() {}, update() {} }; if (cidade) scene.add(city.mesh);
  // ---------- mar ----------
  const sea = makeSea(mar ?? (coarse && !film ? 220 : 420)); scene.add(sea.mesh);

  // ---------- estado ----------
  let mode = 'orbit', moment = 'amanhecer', night = 0, clock = 0, tour = null, filmT = null;
  const cur = { sun: MOMENTS.amanhecer.sun.clone(), color: new THREE.Color(), power: 0, hemi: 0, lights: 0, exposure: 0.6, turbidity: 3, rayleigh: 1.5, fog: new THREE.Color(), night: 0, env: 0.7 };
  let from = null, to = null, mt = 1;
  function setMoment(name, instant = false) {
    moment = name; const m = MOMENTS[name];
    from = { sun: cur.sun.clone(), color: cur.color.clone(), power: cur.power, hemi: cur.hemi, lights: cur.lights, exposure: cur.exposure, turbidity: cur.turbidity, rayleigh: cur.rayleigh, fog: cur.fog.clone(), night: cur.night, env: cur.env };
    to = { sun: m.sun.clone(), color: new THREE.Color(m.color), power: m.power, hemi: m.hemi, lights: m.lights, exposure: m.exposure, turbidity: m.turbidity, rayleigh: m.rayleigh, fog: new THREE.Color(m.fog), night: m.night ? 1 : 0, env: m.env };
    mt = instant ? 1 : 0; if (instant) applyMoment(1);
    envDirty = true;
  }
  let envDirty = true;
  function applyMoment(k) {
    const e = k * k * (3 - 2 * k);
    cur.sun.copy(from.sun).lerp(to.sun, e).normalize(); cur.color.copy(from.color).lerp(to.color, e);
    for (const p of ['power', 'hemi', 'lights', 'exposure', 'turbidity', 'rayleigh', 'night', 'env']) cur[p] = from[p] + (to[p] - from[p]) * e;
    cur.fog.copy(from.fog).lerp(to.fog, e);
    U.sunPosition.value.copy(cur.sun); U.turbidity.value = cur.turbidity; U.rayleigh.value = cur.rayleigh;
    sun.position.copy(cur.sun).multiplyScalar(400).add(sun.target.position);
    // abaixo do horizonte, a "luz do sol" vira a luz difusa do céu que sobra (ou a lua)
    sun.color.copy(cur.color); sun.intensity = cur.power;
    hemi.intensity = cur.hemi; hemi.color.setRGB(0.75, 0.85, 1).lerp(new THREE.Color(0x6f86b8), cur.night);
    renderer.toneMappingExposure = cur.exposure; scene.environmentIntensity = cur.env;
    scene.fog.color.copy(cur.fog);
    sky.visible = cur.night < 0.98; stars.material.opacity = Math.max(0, cur.night * 1.2 - 0.2);
    scene.background = cur.night > 0.5 ? nightTex : null;
    const L = cur.lights;
    M.glassLit.emissiveIntensity = 0.5 * L; M.glassWarm.emissiveIntensity = 0.62 * L; M.glass.emissiveIntensity = 0.0;
    M.soffit.emissiveIntensity = 0.55 * L; M.pool.emissiveIntensity = 0.9 * L;
    M.led.color.setRGB(1, 0.86, 0.66).multiplyScalar(0.7 + 4.5 * L);
    M.downlight.color.setRGB(1, 0.93, 0.8).multiplyScalar(0.8 + 6 * L);
    ave.lamps.color.setRGB(1, 0.8, 0.55).multiplyScalar(0.6 + 6 * L);
    city.setNight(L); sea.setNight(cur.night);
    // as casinhas da vizinhança só aparecem de noite, como luzes da cidade
    if (!film) city.mesh.visible = cur.night > 0.5 && cutN === null;
    if (bloom) { bloom.strength = 0.12 + 0.42 * L; bloom.threshold = 2.4 - 1.1 * L; }
  }
  function rebuildEnv() {
    const env = new THREE.Scene();
    if (cur.night > 0.5) { env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: nightTex, side: THREE.BackSide }))); }
    else { const s = new Sky(); s.scale.setScalar(100); Object.assign(s.material.uniforms.sunPosition.value, cur.sun); for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG', 'cloudCoverage', 'cloudDensity']) s.material.uniforms[k].value = U[k].value; s.material.uniforms.showSunDisc.value = 0; env.add(s); }
    const rt = pmrem.fromScene(env, 0, 0.1, 1000);
    if (scene.environment) scene.environment.dispose();
    scene.environment = rt.texture; scene.environmentIntensity = cur.env;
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
    mode = 'orbit'; balcony = null; controls.enabled = true; controls.enablePan = true; controls.minDistance = 12; controls.maxDistance = 650; controls.rotateSpeed = 1; controls.maxPolarAngle = Math.PI * 0.497;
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
    clock += dt;
    if (mt < 1) { mt = Math.min(1, mt + dt / 1.6); applyMoment(mt); if (mt >= 1 || (mt > 0.5 && envDirty === 'half')) envDirty = true; }
    if (envDirty === true && mt >= 1) { rebuildEnv(); envDirty = false; }
    if (tour) { tour.t += dt; if (tour.t >= tourLen) { stopTour(); } else applyShot(tour.t); }
    else if (fly) {
      fly.k = Math.min(1, fly.k + dt / fly.dur); const e = fly.k < 0.5 ? 4 * fly.k ** 3 : 1 - (-2 * fly.k + 2) ** 3 / 2;
      camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e);
      camera.lookAt(controls.target);
      if (fly.k >= 1) { const d = fly.done; fly = null; d && d(); controls.update(); }
    } else controls.update();
    sea.update(clock, camera); city.update(camera); U.time.value = clock;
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
  function dispose() {
    if (descartado) return; descartado = true;
    cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    canvas.removeEventListener('pointerdown', aoTocar); canvas.removeEventListener('pointerleave', aoSair);
    controls.dispose();
    if (!cidade) scene.add(city.mesh);
    descartar(scene);
    for (const m of Object.values(M)) if (m && m.isMaterial) m.dispose();
    planTex.dispose(); nightTex.dispose();
    if (scene.environment) scene.environment.dispose();
    pmrem.dispose();
    if (composer) { bloom && bloom.dispose(); composer.dispose(); }
    renderer.dispose(); renderer.forceContextLoss();
  }

  return {
    dispose, lados,
    setMoment, setView, goBalcony, leaveBalcony, showFloor, startTour, stopTour, showCut, clearCut, flyTo, controls, interiorPronto,
    get cut() { return cutN; },
    get moment() { return moment; }, get mode() { return mode; }, tourLen, shots: SHOTS,
    // filme: desenha o quadro do instante t (s), sem depender do relógio
    renderFilm(t) {
      if (filmT === null) { controls.enabled = false; }
      const dtf = filmT === null ? 0 : t - filmT; filmT = t; clock = t;
      const { s } = shotAt(t);
      if (s !== lastShot && s.moment) { lastShot = s; setMoment(s.moment, true); rebuildEnv(); }
      applyShot(t, true);
      sea.update(clock, camera); city.update(camera); U.time.value = clock;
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
    renderer, scene, camera,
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
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x0d3b48, roughness: 0.06, metalness: 0, envMapIntensity: 1.0, specularIntensity: 1, clearcoat: 0 });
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
      float ph = dShore*0.16 + uTime*0.75 + n*1.6;
      float band = smoothstep(0.80, 0.97, sin(ph)*0.5+0.5) * smoothstep(55.0, 12.0, dShore);
      float wash = smoothstep(3.5, 0.0, dShore + 1.2*sin(uTime*0.6 + vWPos.x*0.05)) ;
      float foam = clamp(band * (0.45 + n*0.9) + wash * (0.6 + 0.4*n), 0.0, 1.0);
      foam *= 1.0 - smoothstep(250.0, 900.0, camD);
      wc = mix(wc, vec3(0.86, 0.9, 0.9) * mix(1.0, 0.25, uNight), foam);
      diffuseColor.rgb = wc;
      diffuseColor.a = smoothstep(-1.4, 0.6, dShore);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.85, foam);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec2 q = vWPos.xz; float t = uTime; vec2 s = vec2(0.0);
        s += dwave(q, normalize(vec2(0.05,1.0)), 0.11, 0.34, 0.9, t);
        s += dwave(q, normalize(vec2(0.35,0.94)), 0.21, 0.18, 1.35, t);
        s += dwave(q, normalize(vec2(-0.5,0.86)), 0.37, 0.09, 1.9, t);
        float camD2 = length(vWPos - cameraPosition);
        // ondas finas somem com a distância (evita o quadriculado de serrilhado)
        float near1 = 1.0 - smoothstep(60.0, 420.0, camD2), near2 = 1.0 - smoothstep(25.0, 160.0, camD2);
        s += near1 * dwave(q, normalize(vec2(0.8,0.6)), 1.3, 0.035, 3.1, t);
        s += near1 * dwave(q, normalize(vec2(-0.7,0.7)), 2.1, 0.022, 4.0, t);
        s += near2 * dwave(q, normalize(vec2(0.2,-0.98)), 3.7, 0.012, 5.3, t);
        s += near2 * dwave(q, normalize(vec2(-0.93,-0.35)), 6.1, 0.007, 6.9, t);
        s *= mix(1.0, 0.35, smoothstep(150.0, 1500.0, camD2));
        vec3 nW = normalize(vec3(-s.x, 1.0, -s.y));
        normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
      }`);
  };
  mat.transparent = true; mat.depthWrite = true;
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.position.y = SEA_Y;
  return {
    mesh,
    update(t, cam) { uni.uTime.value = t; mesh.position.x = Math.round(cam.position.x / 50) * 50; },
    setNight(v) { uni.uNight.value = v; mat.color.setRGB(0.05, 0.23, 0.28).lerp(new THREE.Color(0.01, 0.03, 0.05), v); },
  };
}

// ---------- chão: areia na frente, cidade atrás ----------
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGW;
      float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float sz = ${SHORE.toFixed(1)} + 3.2*sin(vGW.x*0.021) + 1.4*sin(vGW.x*0.067+1.3);
      float n = vn(vGW.xz*0.35)*0.5 + vn(vGW.xz*2.3)*0.3 + vn(vGW.xz*0.04)*0.2;
      vec3 sand = vec3(0.80, 0.70, 0.55) * (0.9 + n*0.18);
      vec3 wet = vec3(0.47, 0.40, 0.31);
      sand = mix(wet, sand, smoothstep(0.0, 9.0, vGW.z - sz));
      vec3 town = vec3(0.58, 0.56, 0.52) * (0.88 + n*0.2);
      diffuseColor.rgb = mix(sand, town, smoothstep(-17.0, -15.5, vGW.z));`);
  };
  return m;
}

function makeAvenue() {
  const group = new THREE.Group();
  const W = 7000;
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(W, 9.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.9 }));
  asphalt.position.set(0, 0.0, -10.4); asphalt.receiveShadow = true; group.add(asphalt);
  const walkA = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 4.8), new THREE.MeshStandardMaterial({ color: 0xb9b1a5, roughness: 0.9 }));
  walkA.position.set(0, 0.06, -3.3); walkA.receiveShadow = true; group.add(walkA);
  const walkB = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 3.2), new THREE.MeshStandardMaterial({ color: 0xc9bfae, roughness: 0.9 }));
  walkB.position.set(0, 0.06, -16.7); walkB.receiveShadow = true; group.add(walkB);
  // faixa central tracejada
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 0.14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd8d2c4 }), 400);
  const m4 = new THREE.Matrix4(); for (let i = 0; i < 400; i++) { m4.makeTranslation(-1200 + i * 6, 0.02, -10.4); dash.setMatrixAt(i, m4); } group.add(dash);
  // postes do calçadão
  const N = 70, pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 7, 6), new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.5, metalness: 0.5 }), N);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffcc8c });
  const lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.12, 0.32), lampMat, N);
  for (let i = 0; i < N; i++) { const x = -1050 + i * 30; m4.makeTranslation(x, 3.5, -15.6); pole.setMatrixAt(i, m4); m4.makeTranslation(x, 6.95, -15.2); lamp.setMatrixAt(i, m4); }
  pole.castShadow = true; group.add(pole, lamp);
  return { group, lamps: lampMat };
}

// vizinhança em tom de maquete, com janelas acesas à noite
function makeCity() {
  const r = mulberry(11), list = [];
  for (let x = -900; x <= 900; x += 0) {
    const w = 10 + r() * 12; x += w / 2 + 6 + r() * 10;
    if (Math.abs(x) < 60) { x += w / 2; continue; }
    list.push([x, 4 + r() * 4, w, 10 + r() * 6, 16 + r() * 6]); x += w / 2;
  }
  for (let i = 0; i < 900; i++) {
    const x = (r() - 0.5) * 1900, z = 70 + Math.pow(r(), 0.8) * 900;
    list.push([x, 3 + r() * 3.5, 7 + r() * 7, 7 + r() * 7, z]);
  }
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xd7d0c5, roughness: 0.92 });
  const uni = { uLights: { value: 0 } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW; varying vec3 vCN; varying float vSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 cw = modelMatrix * instanceMatrix * vec4(transformed,1.0); vCW = cw.xyz; vCN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal); vSeed = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.71;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uLights; varying vec3 vCW; varying vec3 vCN; varying float vSeed;
      float h11(float n){ return fract(sin(n)*43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (abs(vCN.y) < 0.5 && uLights > 0.01) {
        vec2 c = vec2(dot(vCW.xz, normalize(vec2(-vCN.z, vCN.x))) / 3.4, vCW.y / 3.0);
        vec2 id = floor(c), f = fract(c);
        float win = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.78) * step(1.0, vCW.y);
        float on = step(0.72, h11(id.x*17.1 + id.y*31.7 + vSeed));
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * win * on * uLights * 1.3;
      }`);
  };
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  list.forEach(([x, h, w, d, z], i) => { m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h, d)); mesh.setMatrixAt(i, m4); });
  mesh.castShadow = true; mesh.receiveShadow = true;
  return { mesh, setNight(v) { uni.uLights.value = v; mat.color.setRGB(0.5, 0.49, 0.47).multiplyScalar(1 - v * 0.6); }, update() {} };
}

function gradientTex(stops) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; return t;
}
function makeStars() {
  const r = mulberry(3), n = 1400, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = Math.asin(0.05 + r() * 0.95); p.set([Math.cos(a) * Math.cos(e) * 4000, Math.sin(e) * 4000, Math.sin(a) * Math.cos(e) * 4000], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
}
