// Visita 3D das duas casas de 35 m² no lote 132 (Rua Taquari com Rua Carlos Schuler, Vacaria-RS).
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LOT, MIRROR_X, SALA, QUARTOS, FLOOR_Y, CEIL_Y, ROOMS, RIDGE_X } from './plan.js';
import { MeshBuilder, buildHouse, toWorld, ORIGIN } from './build-houses.js';
import { SITE, sunPosition, sunTimes, localToUtcMs, compassName, formatHour } from './solar.js';
import { createSunPath, createSunMap, createContactShadows } from './solar-study.js';
import { buildSite, buildTiles, buildPlants } from './scene-parts.js';

// Orientação real do lote (OpenStreetMap): a Rua Taquari segue a 123,2° e a Rua Carlos Schuler sai a 33,1°.
// Mundo +X = ao longo da Rua Taquari (azimute 123,2°); mundo -Z = para dentro do lote (azimute 33,1°).
const AZ_X = 123.2 * Math.PI / 180, AZ_IN = 33.1 * Math.PI / 180;
const NORTH = new THREE.Vector3(Math.cos(-AZ_X), 0, -Math.cos(-AZ_IN)).normalize();
const EAST = new THREE.Vector3(Math.cos(Math.PI / 2 - AZ_X), 0, -Math.cos(Math.PI / 2 - AZ_IN)).normalize();

const $ = id => document.getElementById(id);
const coarse = matchMedia('(pointer:coarse)').matches || Math.max(screen.width, screen.height) < 900;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function startViewer(canvas) {
  // ------------------------------------------------------------------ renderer e cena
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75));
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 2000);
  // pós-processamento: oclusão de ambiente (cantos, beirais, encontro com o chão) no desktop
  let composer = null, gtao = null;
  if (!coarse) {
    try {
      const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      gtao = new GTAOPass(scene, camera, 2, 2);
      gtao.updateGtaoMaterial({ radius: 0.75, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 16 });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 });
      gtao.blendIntensity = 1.0;
      composer.addPass(gtao);
      composer.addPass(new OutputPass());
    } catch (e) { console.warn('sem oclusão de ambiente', e); composer = null; gtao = null; }
  }
  scene.fog = new THREE.Fog(0xc9d6df, 180, 700);

  // céu físico com o sol na posição calculada
  const sky = new Sky();
  sky.scale.setScalar(1500);
  Object.assign(sky.material.uniforms.turbidity, { value: 1.8 });
  sky.material.uniforms.rayleigh.value = 2.1;
  sky.material.uniforms.mieCoefficient.value = 0.003;
  sky.material.uniforms.mieDirectionalG.value = 0.82;
  scene.add(sky);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(100);
  envSky.material.uniforms.turbidity.value = 3.2;
  envSky.material.uniforms.rayleigh.value = 1.25;
  envSky.material.uniforms.mieCoefficient.value = 0.0045;
  envSky.material.uniforms.mieDirectionalG.value = 0.82;
  envScene.add(envSky);
  const groundDisc = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5f6a4a }));
  groundDisc.position.y = -1;
  envScene.add(groundDisc);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  const sun = new THREE.DirectionalLight(0xfff1dd, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 2048 : 4096, coarse ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 });
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xd9e6f5, 0xa39480, 0.35);
  scene.add(hemi);

  // ------------------------------------------------------------------ texturas
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (url, srgb = false, repeat = 1) => {
    const t = loader.load(url, () => invalidate(true));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, maxAniso);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(repeat, repeat);
    return t;
  };
  const canvasTex = (w, h, draw, srgb = true, repeat = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, maxAniso);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(repeat, repeat);
    return t;
  };
  let seed = 7;
  const rnd = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;

  // porcelanato 60 × 60 (2,4 m por repetição)
  const porcelain = canvasTex(1024, 1024, (g, w) => {
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 226 + Math.round(rnd() * 8);
      g.fillStyle = `rgb(${v},${v - 4},${v - 11})`; g.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(${150 + rnd() * 60},${140 + rnd() * 60},${130 + rnd() * 50},${0.03 + rnd() * 0.04})`; g.beginPath(); g.ellipse(i * s + rnd() * s, j * s + rnd() * s, 8 + rnd() * 50, 2 + rnd() * 8, rnd() * 3, 0, 7); g.fill(); }
    }
    g.strokeStyle = 'rgba(150,140,128,.85)'; g.lineWidth = 2.2;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, w); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
  }, true, 1 / 2.4);
  // paralelepípedos de basalto (rua real, conforme a foto do terreno)
  const cobble = canvasTex(1024, 1024, (g, w) => {
    g.fillStyle = '#6a6a66'; g.fillRect(0, 0, w, w);
    const rows = 16, rh = w / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * 60;
      while (x < w) {
        const cw = 48 + rnd() * 30, v = 92 + rnd() * 70, tint = rnd() * 10;
        g.fillStyle = `rgb(${v + tint},${v + tint * 0.6},${v})`;
        const pad = 3 + rnd() * 2;
        g.beginPath(); g.roundRect(x + pad, r * rh + pad, cw - 2 * pad, rh - 2 * pad, 7); g.fill();
        g.fillStyle = `rgba(255,255,255,${0.04 + rnd() * 0.05})`; g.beginPath(); g.roundRect(x + pad + 4, r * rh + pad + 3, cw - 2 * pad - 10, (rh - 2 * pad) * 0.4, 5); g.fill();
        x += cw;
      }
    }
  }, true, 1 / 4);
  // porta de alumínio branco com lambri horizontal
  const doorTex = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#f3f3f0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c6c7c4'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
    for (let i = 1; i < 5; i++) { const y = 10 + i * (h - 20) / 5; g.fillStyle = '#b9bbb8'; g.fillRect(14, y - 3, w - 28, 5); g.fillStyle = '#ffffff'; g.fillRect(14, y + 2, w - 28, 2); }
  }, true, 1);
  doorTex.wrapS = doorTex.wrapT = THREE.ClampToEdgeWrapping;
  const slatTex = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#f2f2ef'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = '#c9cac6'; g.fillRect(0, y, w, 2); g.fillStyle = '#fbfbfa'; g.fillRect(0, y + 2, w, 3); }
  }, true, 1);
  slatTex.repeat.set(1, 6);
  const glowTex = canvasTex(256, 256, (g, w, h) => {
    for (const [cy, dir] of [[h * 0.5, -1], [h * 0.5, 1]]) {
      const grd = g.createRadialGradient(w / 2, cy, 2, w / 2, cy + dir * h * 0.32, h * 0.5);
      grd.addColorStop(0, 'rgba(255,214,150,0.95)'); grd.addColorStop(0.35, 'rgba(255,190,120,0.35)'); grd.addColorStop(1, 'rgba(255,170,100,0)');
      g.fillStyle = grd; g.beginPath(); g.moveTo(w / 2 - 6, cy); g.lineTo(w * 0.08, cy + dir * h * 0.5); g.lineTo(w * 0.92, cy + dir * h * 0.5); g.lineTo(w / 2 + 6, cy); g.fill();
    }
  }, true, 1);
  glowTex.wrapS = glowTex.wrapT = THREE.ClampToEdgeWrapping;

  const G = '/assets/casa-m/materials/v2/grass_ground-';
  const P4 = '/assets/priorita/production-v4/';
  const BQ = '/assets/botanique/materials/';
  const plasterN = tex(BQ + 'plaster-normal.png', false, 0.5);
  const grassC = tex(G + 'color.jpg', true, 0.42), grassN = tex(G + 'normal.jpg', false, 0.42), grassR = tex(G + 'roughness.jpg', false, 0.42);
  const pavC = tex(P4 + 'paving-color.png', true, 0.55), pavN = tex(P4 + 'paving-normal.png', false, 0.55), pavR = tex(P4 + 'paving-roughness.png', false, 0.55);
  const oakC = tex('/assets/m/materials/oak-color.webp', true, 0.8), oakR = tex('/assets/m/materials/oak-rough.webp', false, 0.8);
  const linenN = tex('/assets/m/materials/linen-normal.webp', false, 2);
  const limeN = tex(BQ + 'v6/honed-limestone-normal.png', false, 0.6);

  // ------------------------------------------------------------------ materiais
  const std = o => new THREE.MeshStandardMaterial(o);
  const M = {
    plaster: std({ color: 0xbaa083, roughness: 0.93, normalMap: plasterN, normalScale: new THREE.Vector2(0.35, 0.35) }),
    interior: std({ color: 0xf3eee6, roughness: 0.9, normalMap: plasterN, normalScale: new THREE.Vector2(0.12, 0.12), envMapIntensity: 0.3 }),
    foundation: std({ color: 0xbdb5a8, roughness: 0.95 }),
    floor: std({ map: porcelain, roughness: 0.28, metalness: 0, envMapIntensity: 0.6 }),
    ceiling: std({ color: 0xf6f4f0, roughness: 0.85, envMapIntensity: 0.5 }),
    apron: std({ color: 0xb9b4aa, roughness: 0.92, normalMap: limeN, normalScale: new THREE.Vector2(0.4, 0.4) }),
    curbWhite: std({ color: 0xe9e6df, roughness: 0.8 }),
    pebbles: std({ color: 0xe8e4dc, roughness: 0.95, normalMap: linenN, normalScale: new THREE.Vector2(1.6, 1.6) }),
    sconce: std({ color: 0x1d1d1f, roughness: 0.45, metalness: 0.6, emissive: 0xffc982, emissiveIntensity: 0 }),
    soffit: std({ color: 0xf4f3ef, roughness: 0.7, side: THREE.DoubleSide }),
    underlay: std({ color: 0x4a2e24, roughness: 0.95 }),
    fascia: std({ color: 0xf6f6f3, roughness: 0.55 }),
    alu: std({ color: 0xf2f2ef, roughness: 0.34, metalness: 0.25 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe0e6, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    frost: std({ color: 0xe8eef0, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false }),
    sill: std({ color: 0xd8d2c6, roughness: 0.6, normalMap: limeN, normalScale: new THREE.Vector2(0.2, 0.2) }),
    shutter: std({ map: slatTex, roughness: 0.42, metalness: 0.2 }),
    doorFrame: std({ color: 0xf5f3ee, roughness: 0.5 }),
    fabric: std({ color: 0x8a8378, roughness: 0.95, normalMap: linenN, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.5 }),
    cushion: std({ color: 0x9b9386, roughness: 0.95, normalMap: linenN, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.5 }),
    wood: std({ map: oakC, roughnessMap: oakR, color: 0xd8c3a5, roughness: 0.7, envMapIntensity: 0.6 }),
    tv: std({ color: 0x0d0d0f, roughness: 0.18, metalness: 0.4 }),
    cabinet: std({ color: 0xece9e3, roughness: 0.5, envMapIntensity: 0.6 }),
    counter: std({ color: 0x5a524b, roughness: 0.45, normalMap: limeN, normalScale: new THREE.Vector2(0.2, 0.2) }),
    steel: std({ color: 0xc9ccce, roughness: 0.3, metalness: 0.85 }),
    steelDark: std({ color: 0x3c3d3f, roughness: 0.4, metalness: 0.7 }),
    linen: std({ color: 0xf1ede5, roughness: 0.95, normalMap: linenN, normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 0.5 }),
    throw: std({ color: 0x8c6a4e, roughness: 0.95, normalMap: linenN, envMapIntensity: 0.5 }),
    pillow: std({ color: 0xfaf8f3, roughness: 0.95, envMapIntensity: 0.5 }),
    wardrobe: std({ map: oakC, color: 0xe7dccb, roughness: 0.55, envMapIntensity: 0.6 }),
    ceramic: std({ color: 0xfbfbfa, roughness: 0.15, envMapIntensity: 0.8 }),
    wallTile: std({ color: 0xe9e7e2, roughness: 0.2 }),
    mirror: std({ color: 0xdfe6ea, roughness: 0.02, metalness: 1 }),
    lawn: std({ map: grassC, normalMap: grassN, roughnessMap: grassR, color: 0x86b052, roughness: 1 }),
    groundGrass: std({ map: grassC, normalMap: grassN, color: 0x8e9b72, roughness: 1 }),
    paving: std({ map: pavC, normalMap: pavN, roughnessMap: pavR, color: 0xd6d1c6, roughness: 0.95 }),
    curb: std({ color: 0xa9a59c, roughness: 0.9, normalMap: limeN }),
    street: std({ map: cobble, roughness: 0.85, color: 0xa9a7a2 }),
    siteWall: std({ color: 0xc2ab90, roughness: 0.93, normalMap: plasterN, normalScale: new THREE.Vector2(0.35, 0.35) }),
    concretePole: std({ color: 0xb4b1aa, roughness: 0.9 }),
  };
  // pé das paredes um pouco mais escuro (respingo de chuva e terra), com leve variação
  const grime = sh => {
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float gn = fract(sin(dot(floor(vWp.xz * 2.3 + vWp.y * 1.7), vec2(12.9898, 78.233))) * 43758.5453);
      float foot = 1.0 - 0.16 * (1.0 - smoothstep(0.02, 0.5, vWp.y));
      float soft = 0.975 + 0.025 * sin(vWp.x * 0.9 + vWp.z * 1.3) * cos(vWp.y * 2.1);
      diffuseColor.rgb *= foot * soft * (0.985 + 0.015 * gn);`);
  };
  M.plaster.onBeforeCompile = grime; M.siteWall.onBeforeCompile = grime;
  M.doorAlu = std({ map: doorTex, roughness: 0.38, metalness: 0.2 });
  M.doorWood = std({ color: 0xf5f3ee, roughness: 0.55 });
  M.handle = std({ color: 0x2b2b2d, roughness: 0.35, metalness: 0.8 });
  const tileMat = std({ color: 0xffffff, roughness: 0.72, vertexColors: false });
  const INTERIOR = [[M.interior, 0.24], [M.ceiling, 0.26], [M.floor, 0.08], [M.counter, 0.03], [M.wood, 0.05], [M.fabric, 0.05], [M.cushion, 0.05], [M.linen, 0.07], [M.pillow, 0.07], [M.wardrobe, 0.06], [M.cabinet, 0.07], [M.ceramic, 0.06], [M.doorWood, 0.12], [M.doorFrame, 0.12], [M.throw, 0.04]];
  for (const [m] of INTERIOR) { m.emissive = new THREE.Color(0xffe6c4); m.envMapIntensity = Math.min(m.envMapIntensity ?? 1, 0.35); }
  const capMat = std({ color: new THREE.Color().setRGB(0.66, 0.29, 0.17, THREE.SRGBColorSpace), roughness: 0.75, side: THREE.DoubleSide });

  // ------------------------------------------------------------------ construção
  const world = new THREE.Group();
  scene.add(world);
  const builder = new MeshBuilder();
  const TREES = [];
  const ctx = { builder, group: world, materials: M, colliders: [], doors: [], sconces: [], plants: [], plantLights: [], roofSlopes: [], ridges: [] };
  buildHouse(1, M, ctx);
  buildHouse(-1, M, ctx);
  buildSite(builder, ctx);
  builder.build(M, world, { cast: n => !['glass', 'lawn', 'floor', 'street', 'groundGrass', 'paving', 'frost', 'apron', 'pebbles'].includes(n) });
  buildTiles(ctx, world, tileMat, capMat, rnd);
  buildPlants(ctx, world, M, rnd);
  buildGrass(world);
  world.add(createContactShadows());
  const sunPath = createSunPath({ NORTH, EAST });
  scene.add(sunPath.group);
  const sunMap = createSunMap({ NORTH, EAST });
  world.add(sunMap.plane);
  const glows = buildNightLights(ctx, world, glowTex);
  loadTrees(world);

  // terreno distante com colinas suaves (campos de cima da serra)
  {
    const g = new THREE.PlaneGeometry(900, 900, 90, 90).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      const k = smooth(70, 260, r);
      p.setY(i, -0.2 + k * (7 + 5 * Math.sin(x * 0.011 + z * 0.006) + 4 * Math.cos(z * 0.014 - x * 0.007) + 2 * Math.sin(x * 0.031)));
    }
    g.computeVertexNormals();
    const c = grassC.clone(); c.repeat.set(70, 70); c.needsUpdate = true;
    const far = new THREE.Mesh(g, std({ map: c, color: 0x87955f, roughness: 1 }));
    far.receiveShadow = true;
    world.add(far);
  }

  // ------------------------------------------------------------------ sol
  const today = (() => { const d = new Date(Date.now() + SITE.utcOffset * 3600000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; })();
  const nextDate = (m, d) => { const y = (m < today.m || (m === today.m && d < today.d)) ? today.y + 1 : today.y; return { y, m, d }; };
  const DATES = {
    hoje: { ...today, label: 'Hoje' },
    verao: { ...nextDate(12, 21), label: 'Verão · 21 dez' },
    outono: { ...nextDate(3, 20), label: 'Outono · 20 mar' },
    inverno: { ...nextDate(6, 21), label: 'Inverno · 21 jun' },
    primavera: { ...nextDate(9, 22), label: 'Primavera · 22 set' },
  };
  const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  DATES.hoje.label = `Hoje · ${today.d} ${MONTHS[today.m - 1]}`;
  const sunState = { dateKey: 'hoje', hour: 15.5, times: null, az: 0, el: 0, night: 0 };
  const sunDir = new THREE.Vector3();
  let envDirty = true, envTimer = 0;

  function applySun() {
    const D = DATES[sunState.dateKey];
    sunState.times = sunTimes(D.y, D.m, D.d);
    const p = sunPosition(localToUtcMs(D.y, D.m, D.d, sunState.hour));
    sunState.az = p.azimuth; sunState.el = p.elevation;
    const az = p.azimuth * Math.PI / 180, el = p.elevation * Math.PI / 180;
    sunDir.copy(EAST).multiplyScalar(Math.sin(az)).addScaledVector(NORTH, Math.cos(az)).multiplyScalar(Math.cos(el));
    sunDir.y = Math.sin(el);
    sunDir.normalize();
    // no crepúsculo o céu mantém o brilho do horizonte (o shader do céu escurece cedo demais)
    const skyDir = sunDir.clone();
    const minY = Math.sin(-0.4 * Math.PI / 180);
    if (skyDir.y < minY) { const hz = Math.hypot(skyDir.x, skyDir.z) || 1; skyDir.set(skyDir.x / hz * Math.cos(Math.asin(minY)), minY, skyDir.z / hz * Math.cos(Math.asin(minY))); }
    sky.material.uniforms.sunPosition.value.copy(skyDir);
    envSky.material.uniforms.sunPosition.value.copy(sunDir);
    const day = smooth(-2, 6, p.elevation), low = 1 - smooth(4, 30, p.elevation);
    sunState.night = 1 - smooth(-5, 3, p.elevation);
    sun.position.copy(sunDir).multiplyScalar(60).add(new THREE.Vector3(0, 0, 0));
    sun.target.position.set(0, 0, 0);
    sun.intensity = 4.3 * day * (0.55 + 0.45 * smooth(2, 25, p.elevation));
    sun.color.setRGB(1, 0.93 - 0.22 * low, 0.84 - 0.42 * low);
    sun.castShadow = p.elevation > -0.5;
    const tw = smooth(-9, 1, p.elevation); // claridade do crepúsculo
    hemi.intensity = 0.06 + 0.8 * tw * (1 - day) + 0.3 * day;
    hemi.color.setRGB(0.85 - 0.1 * low - 0.25 * (1 - day), 0.9 - 0.15 * low - 0.12 * (1 - day), 1 - 0.25 * low + 0.0 * (1 - day));
    // a neblina das colinas acompanha o céu perto do horizonte: clara de dia, quente no crepúsculo, quase preta à noite
    // (antes ficava cinza-clara à noite e as colinas viravam uma faixa bege acima do lote)
    const fogK = 0.035 + 0.965 * Math.pow(smooth(-8, 3, p.elevation), 1.6), dusk = 1 - day;
    scene.fog.color.setRGB((0.79 + 0.1 * low) * fogK * (1 + 0.35 * dusk), (0.84 - 0.02 * low) * fogK * (1 + 0.02 * dusk), (0.88 - 0.12 * low) * fogK * (1 - 0.3 * dusk));
    sky.material.uniforms.rayleigh.value = envSky.material.uniforms.rayleigh.value = 2.1 + 1.0 * low;
    const n = sunState.night;
    M.sconce.emissiveIntensity = 2.5 * n;
    for (const gl of glows.planes) { gl.material.opacity = 0.9 * n; gl.visible = n > 0.01; } // invisíveis de dia (não entram na oclusão)
    for (const l of glows.lights) l.intensity = l.userData.base * n;
    // luz rebatida dos ambientes (sem vazar para fora): suave de dia, lâmpadas acesas à noite
    for (const [m, k] of INTERIOR) { m.emissiveIntensity = k * (0.55 + 1.6 * n); }
    renderer.shadowMap.needsUpdate = true;
    envDirty = true;
    if (sunPath.group.visible) sunPath.update(DATES[sunState.dateKey], sunState.hour, sunDir);
    if (sunMap.plane.visible) scheduleMap();
    document.dispatchEvent(new CustomEvent('bf-sun', { detail: { ...sunState, label: describeSun() } }));
    invalidate();
  }
  let mapTimer = 0;
  function scheduleMap() {
    clearTimeout(mapTimer);
    mapTimer = setTimeout(() => {
      const D = DATES[sunState.dateKey], st = sunMap.compute(D);
      document.dispatchEvent(new CustomEvent('bf-sunmap', { detail: { ...st, label: D.label } }));
      invalidate();
    }, 60);
  }
  function study(kind, on) {
    if (kind === 'trajetoria') { sunPath.group.visible = on; if (on) { sunPath.update(DATES[sunState.dateKey], sunState.hour, sunDir); flyTo('sol'); } }
    if (kind === 'mapa') { sunMap.plane.visible = on; if (on) { scheduleMap(); flyTo('mapa'); } }
    document.dispatchEvent(new CustomEvent('bf-study', { detail: { trajetoria: sunPath.group.visible, mapa: sunMap.plane.visible } }));
    invalidate();
  }
  function now() {
    const d = new Date(Date.now() + SITE.utcOffset * 3600000);
    sunState.dateKey = 'hoje'; if (dateSel) dateSel.value = 'hoje';
    syncRange();
    const h = d.getUTCHours() + d.getUTCMinutes() / 60;
    const v = Math.max(+hourInput.min, Math.min(+hourInput.max, h));
    hourInput.value = v; setHour(v);
  }
  function describeSun() {
    const t = sunState.times;
    if (sunState.el < -0.83) return sunState.hour < 12 ? `Antes do nascer do sol · nasce ${formatHour(t.sunrise)}` : `Depois do pôr do sol · pôs ${formatHour(t.sunset)} · luzes acesas`;
    return `Sol a ${Math.round(sunState.el)}° de altura, a ${compassName(sunState.az)} (${Math.round(sunState.az)}°) · nasce ${formatHour(t.sunrise)} · põe ${formatHour(t.sunset)}`;
  }
  function updateEnv() {
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0.02);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.025 + 0.045 * smooth(-4, 12, sunState.el);
    envDirty = false;
  }

  // ------------------------------------------------------------------ câmera: órbita, voo e caminhada
  const VIEWS = {
    geral: { t: [-0.4, 1.7, 0.6], d: 25, yaw: -0.62, pitch: 0.2 },
    aerea: { t: [-0.6, 0, 0.4], d: 34, yaw: -0.55, pitch: 0.92 },
    casa1: { t: [-3.9, 1.7, 0.2], d: 13.5, yaw: -0.5, pitch: 0.12 },
    casa2: { t: [3.6, 1.7, 0.4], d: 13.5, yaw: 0.2, pitch: 0.12 },
    fundos: { t: [0.4, 1.0, -1.6], d: 27, yaw: 2.78, pitch: 0.66 },
    sol: { t: [0, 7.5, 0], d: 76, yaw: -0.5, pitch: 0.36 },
    mapa: { t: [0.6, 0, 0.6], d: 41, yaw: -0.3, pitch: 1.22 },
    planta: { t: [0.0, 0.6, 0.4], d: 21, yaw: -0.42, pitch: 1.0 },
  };
  const cam = { t: new THREE.Vector3(...VIEWS.geral.t), d: VIEWS.geral.d, yaw: VIEWS.geral.yaw, pitch: VIEWS.geral.pitch, zoom: 1, zt: 1, tt: new THREE.Vector3(...VIEWS.geral.t), vyaw: 0, vpitch: 0 };
  let cine = null; // entrada animada pela porta
  let curView = 'geral', fly = null;
  const walk = { on: false, x: 0, z: 0, heading: 0, tilt: -0.04, house: 1, keys: new Set(), vx: 0, vz: 0, route: null, rv: 0 };

  function eyeHeight(x, z) { return insideHouse(x, z) ? FLOOR_Y + 1.6 : 1.62; }
  function insideHouse(x, z) {
    const lx = x + ORIGIN.x, ly = ORIGIN.y - z;
    for (const s of [1, -1]) {
      const X = v => (s > 0 ? v : MIRROR_X - v);
      for (const b of [SALA, QUARTOS]) {
        const x0 = Math.min(X(b.x0), X(b.x1)), x1 = Math.max(X(b.x0), X(b.x1));
        if (lx > x0 && lx < x1 && ly > b.y0 && ly < b.y1) return s;
      }
    }
    return 0;
  }
  function placeCamera() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.aspect = w / h;
    if (walk.on) {
      camera.fov = Math.min(88, Math.max(66, 2 * Math.atan(Math.tan(0.62) / Math.min(1, camera.aspect)) * 180 / Math.PI));
      camera.near = 0.05;
      camera.updateProjectionMatrix();
      const y = eyeHeight(walk.x, walk.z);
      camera.position.set(walk.x, y, walk.z);
      const f = new THREE.Vector3(-Math.sin(walk.heading) * Math.cos(walk.tilt), Math.sin(walk.tilt), -Math.cos(walk.heading) * Math.cos(walk.tilt));
      camera.lookAt(camera.position.clone().add(f));
    } else {
      camera.fov = camera.aspect < 1 ? 58 : 40;
      camera.near = 0.2;
      camera.updateProjectionMatrix();
      const d = cam.d / cam.zoom * (camera.aspect < 1 ? 1.25 : 1);
      camera.position.set(cam.t.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, cam.t.y + Math.sin(cam.pitch) * d, cam.t.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d);
      camera.lookAt(cam.t);
    }
  }
  function flyTo(name, instant) {
    const v = VIEWS[name]; if (!v) return;
    curView = name;
    setCutaway(name === 'planta');
    if (walk.on) exitWalk(true);
    const a = { t: cam.t.clone(), d: cam.d, yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom };
    const wide = innerWidth > 900 ? 1 : 0;
    const T = new THREE.Vector3(...v.t);
    if (wide) T.add(new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw)).multiplyScalar(v.d * 0.11)); // painel à direita
    else T.add(new THREE.Vector3(Math.sin(v.yaw) * Math.sin(v.pitch), -Math.cos(v.pitch), Math.cos(v.yaw) * Math.sin(v.pitch)).multiplyScalar(v.d * 0.1)); // celular: cena acima do painel recolhido
    const dy = ((v.yaw - cam.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    fly = { a, T, d: v.d, yaw: a.yaw + dy, pitch: v.pitch, t0: performance.now(), D: instant || reduceMotion ? 1 : 1600 };
    document.dispatchEvent(new CustomEvent('bf-view', { detail: name }));
    invalidate();
  }
  function stepFly(now) {
    if (!fly) return false;
    const k = Math.min(1, (now - fly.t0) / fly.D), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    cam.t.lerpVectors(fly.a.t, fly.T, e);
    cam.d = fly.a.d + (fly.d - fly.a.d) * e;
    cam.yaw = fly.a.yaw + (fly.yaw - fly.a.yaw) * e;
    cam.pitch = fly.a.pitch + (fly.pitch - fly.a.pitch) * e;
    cam.zoom = fly.a.zoom + (1 - fly.a.zoom) * e;
    if (k >= 1) fly = null;
    cam.tt.copy(cam.t); cam.zt = cam.zoom; cam.vyaw = cam.vpitch = 0;
    return true;
  }

  // colisões em coordenadas do mundo
  const toWorldRect = ([x0, x1, y0, y1]) => [x0 - ORIGIN.x, x1 - ORIGIN.x, ORIGIN.y - y1, ORIGIN.y - y0];
  const blocks = ctx.colliders.map(toWorldRect);
  // muros do lote, vizinhos e rua
  blocks.push(toWorldRect([15.15, 15.5, -0.1, 14.3]), toWorldRect([-0.1, 15.5, 14.0, 14.3]));
  const BOUNDS = { x0: -2.4 - ORIGIN.x, x1: 15.1 - ORIGIN.x, z0: ORIGIN.y - 13.95, z1: ORIGIN.y + 2.4 };
  const R = 0.17;
  const canStand = (x, z) => x > BOUNDS.x0 && x < BOUNDS.x1 && z > BOUNDS.z0 && z < BOUNDS.z1 && !blocks.some(([a, b, c, d]) => x > a - R && x < b + R && z > c - R && z < d + R);
  const blocked = (x, z) => blocks.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  function clearLine(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05); for (let k = 1; k <= n; k++) { const q = k / n; if (!canStand(ax + (bx - ax) * q, az + (bz - az) * q)) return false; } return true; }
  function seen(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.04); for (let k = 1; k <= n; k++) { const q = k / n; if (blocked(ax + (bx - ax) * q, az + (bz - az) * q)) return (k - 1) / n; } return 1; }
  const GS = 0.1, NX = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / GS), NZ = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / GS);
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function plan(tx, tz) {
    if (clearLine(walk.x, walk.z, tx, tz)) return [[tx, tz]];
    const ci = x => Math.max(0, Math.min(NX - 1, Math.floor((x - BOUNDS.x0) / GS))), cj = z => Math.max(0, Math.min(NZ - 1, Math.floor((z - BOUNDS.z0) / GS)));
    const cx = c => BOUNDS.x0 + (c % NX + 0.5) * GS, cz = c => BOUNDS.z0 + (Math.floor(c / NX) + 0.5) * GS;
    const s = cj(walk.z) * NX + ci(walk.x), ti = ci(tx), tj = cj(tz);
    const prev = new Int32Array(NX * NZ).fill(-2), q = new Int32Array(NX * NZ);
    let h = 0, e = 0, best = s, bd = 1e9; prev[s] = -1; q[e++] = s;
    while (h < e) {
      const c = q[h++], i = c % NX, j = (c - i) / NX, dd = Math.hypot(i - ti, j - tj);
      if (dd < bd) { bd = dd; best = c; if (!dd) break; }
      for (const [a, b] of N8) {
        const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue;
        const nn = jj * NX + ii; if (prev[nn] !== -2) continue;
        if (canStand(BOUNDS.x0 + (ii + 0.5) * GS, BOUNDS.z0 + (jj + 0.5) * GS)) { prev[nn] = c; q[e++] = nn; } else prev[nn] = -3;
      }
    }
    if (best === s) return [];
    const raw = []; for (let c = best; c !== -1; c = prev[c]) raw.push([cx(c), cz(c)]); raw.reverse(); raw[0] = [walk.x, walk.z];
    if (!bd && canStand(tx, tz) && clearLine(raw[raw.length - 1][0], raw[raw.length - 1][1], tx, tz)) raw.push([tx, tz]);
    const out = []; let k = 0;
    while (k < raw.length - 1) { let m = k + 1; while (m < raw.length - 1 && clearLine(raw[k][0], raw[k][1], raw[m + 1][0], raw[m + 1][1])) m++; out.push(raw[m]); k = m; }
    return out;
  }
  function stepTo(dx, dz) { if (canStand(walk.x + dx, walk.z)) walk.x += dx; if (canStand(walk.x, walk.z + dz)) walk.z += dz; }
  const angTo = (a, b) => ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  function stepWalk(dt) {
    if (!walk.on) return false;
    let moving = false;
    if (walk.keys.size) walk.route = null;
    if (walk.route) {
      const r = walk.route, p = r.pts[0], dx = p[0] - walk.x, dz = p[1] - walk.z, d = Math.hypot(dx, dz);
      if (d < 0.03) { if (canStand(p[0], p[1])) { walk.x = p[0]; walk.z = p[1]; } r.pts.shift(); if (!r.pts.length) { walk.route = null; walk.rv = 0; } }
      else {
        let rest = d; for (let i = 1; i < r.pts.length; i++) rest += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
        const want = Math.min(1.5, 0.22 + rest * 1.5); walk.rv += (want - walk.rv) * Math.min(1, dt * (want > walk.rv ? 3.2 : 9));
        const s = Math.min(d, walk.rv * dt), ox = walk.x, oz = walk.z; stepTo(dx / d * s, dz / d * s);
        if (Math.hypot(walk.x - ox, walk.z - oz) < s * 0.25) { if (++r.stuck > 14) { walk.route = null; walk.rv = 0; } } else r.stuck = 0;
        if (d > 0.12) walk.heading += angTo(walk.heading, Math.atan2(-dx, -dz)) * Math.min(1, dt * 4.2);
        walk.tilt += (-0.04 - walk.tilt) * Math.min(1, dt * 2.4);
      }
      moving = true;
    } else {
      const fw = +walk.keys.has('up') - +walk.keys.has('down'), st = +walk.keys.has('right') - +walk.keys.has('left'), n = Math.max(1, Math.hypot(fw, st));
      const vx = (-Math.sin(walk.heading) * fw + Math.cos(walk.heading) * st) * 1.7 / n, vz = (-Math.cos(walk.heading) * fw - Math.sin(walk.heading) * st) * 1.7 / n, k = Math.min(1, dt * (walk.keys.size ? 9 : 7));
      walk.vx += (vx - walk.vx) * k; walk.vz += (vz - walk.vz) * k;
      if (Math.hypot(walk.vx, walk.vz) > 0.02) { stepTo(walk.vx * dt, walk.vz * dt); moving = true; }
    }
    if (moving) updatePlace();
    return moving;
  }
  function roomAt(x, z) {
    const lx = x + ORIGIN.x, ly = ORIGIN.y - z;
    const s = insideHouse(x, z);
    if (!s) return ly < 0 ? 'rua' : ly > 11.3 ? 'quintal' : 'jardim';
    const hx = s > 0 ? lx : MIRROR_X - lx;
    const r = ROOMS.find(r => hx > r.x0 - 0.08 && hx < r.x1 + 0.08 && ly > r.y0 - 0.08 && ly < r.y1 + 0.08);
    return r ? r.id : 'circulacao';
  }
  function updatePlace() {
    const id = roomAt(walk.x, walk.z), s = insideHouse(walk.x, walk.z) || (walk.x < (7.5 - ORIGIN.x) ? 1 : -1);
    walk.house = s > 0 ? 1 : 2;
    const r = ROOMS.find(r => r.id === id);
    const label = r ? `Casa ${walk.house} · ${r.name} · ${r.area}` : id === 'rua' ? 'Calçada da Rua Taquari' : id === 'quintal' ? `Casa ${walk.house} · quintal dos fundos` : `Casa ${walk.house} · jardim`;
    const place = $('place'); if (place && place.textContent !== label) place.textContent = label;
    const sel = $('rooms'); if (sel && sel.value !== id && [...sel.options].some(o => o.value === id)) sel.value = id;
    const unit = $('unit'); if (unit) unit.value = String(walk.house);
  }
  function enter(house, room) {
    fly = null; setCutaway(false);
    const s = house === 2 ? -1 : 1;
    const X = v => (s > 0 ? v : MIRROR_X - v);
    let lx, ly, head;
    if (room && room !== 'rua' && room !== 'quintal' && room !== 'jardim') {
      const r = ROOMS.find(r => r.id === room) || ROOMS[0];
      [lx, ly, head] = r.spot;
    } else if (room === 'jardim') { lx = 2.4; ly = 2.4; head = 0.1; }
    else if (room === 'quintal') { lx = 2.2; ly = 12.9; head = Math.PI - 0.35; }
    else { lx = 2.7; ly = -1.2; head = 0; }
    walk.on = true; walk.route = null; walk.keys.clear(); walk.vx = walk.vz = 0;
    walk.x = X(lx) - ORIGIN.x; walk.z = ORIGIN.y - ly;
    // heading 0 olha para -Z (para dentro do lote); espelha na casa 2
    walk.heading = s > 0 ? head : -head;
    walk.tilt = -0.04;
    $('visita')?.classList.add('walking');
    updatePlace();
    document.dispatchEvent(new CustomEvent('bf-walk', { detail: { house: s > 0 ? 1 : 2, room } }));
    invalidate();
    canvas.focus({ preventScroll: true });
  }
  function exitWalk(silent) {
    walk.on = false; walk.route = null; walk.keys.clear();
    $('visita')?.classList.remove('walking');
    if (!silent) flyTo(walk.house === 2 ? 'casa2' : 'casa1');
    invalidate();
  }

  // ------------------------------------------------------------------ entrada do usuário
  let drag = null, tap = null;
  const pointers = new Map();
  canvas.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture(e.pointerId);
    fly = null;
    cam.vyaw = cam.vpitch = 0; cine = null;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: cam.zoom, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; tap = null; return; }
    drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey, t: performance.now() };
    tap = [e.clientX, e.clientY, performance.now(), e.button];
    if (walk.on) walk.route = null;
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (!drag) return;
    if (drag.pinch != null && pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (!walk.on) {
        cam.zoom = cam.zt = Math.max(0.55, Math.min(2.8, drag.zoom * d / drag.pinch));
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; panBy(mx - drag.mx, my - drag.my); drag.mx = mx; drag.my = my;
      }
      invalidate(); return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    const nowT = performance.now(), mdt = Math.max(8, nowT - (drag.t || nowT)); drag.t = nowT;
    if (walk.on) { walk.heading -= dx * 0.005; walk.tilt = Math.max(-1.0, Math.min(0.95, walk.tilt + dy * 0.004)); }
    else if (drag.pan) panBy(dx, dy);
    else {
      cam.yaw -= dx * 0.006; cam.pitch = Math.min(1.35, Math.max(0.03, cam.pitch + dy * 0.005));
      cam.vyaw = -dx * 0.006 * 16 / mdt; cam.vpitch = dy * 0.005 * 16 / mdt; // velocidade para a inércia
    }
    invalidate();
  });
  const endPointer = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2 && drag && drag.pinch != null) drag = null;
    if (!pointers.size) drag = null;
  };
  canvas.addEventListener('pointerup', e => {
    const p = tap; tap = null; endPointer(e);
    if (walk.on && p && p[3] === 0 && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 9 && performance.now() - p[2] < 500) goTo(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // zoom em direção ao ponto sob o cursor
  canvas.addEventListener('wheel', e => {
    if (walk.on) return; e.preventDefault(); fly = null; cine = null;
    const z0 = cam.zt, z1 = Math.max(0.55, Math.min(2.8, z0 * Math.exp(-e.deltaY * 0.0012)));
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    ground.constant = 0; const hit = new THREE.Vector3();
    if (ray.ray.intersectPlane(ground, hit) && hit.length() < 60) {
      const k = (1 - z0 / z1) * 0.75; hit.y = cam.tt.y;
      cam.tt.addScaledVector(hit.sub(cam.tt), k); clampTarget(cam.tt);
    }
    cam.zt = z1; invalidate();
  }, { passive: false });
  function clampTarget(v) { const l = Math.hypot(v.x, v.z); if (l > 40) { v.x *= 40 / l; v.z *= 40 / l; } v.y = Math.max(0, Math.min(8, v.y)); }
  function panBy(dx, dy) {
    const s = cam.d / cam.zoom * 0.0017;
    const right = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)), fwd = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
    cam.t.addScaledVector(right, -dx * s).addScaledVector(fwd, dy * s * (1 + Math.sin(cam.pitch)));
    clampTarget(cam.t); cam.tt.copy(cam.t);
  }
  function goTo(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const floorY = insideHouse(walk.x, walk.z) ? FLOOR_Y : 0;
    ground.constant = -floorY;
    const hit = new THREE.Vector3();
    let tx, tz;
    if (ray.ray.direction.y < -0.03 && ray.ray.intersectPlane(ground, hit) && hit.distanceTo(camera.position) < 30) { tx = hit.x; tz = hit.z; }
    else { const d = ray.ray.direction; const l = Math.hypot(d.x, d.z) || 1; tx = walk.x + d.x / l * 4; tz = walk.z + d.z / l * 4; }
    const vis = seen(walk.x, walk.z, tx, tz);
    if (vis < 1) { const l = Math.hypot(tx - walk.x, tz - walk.z), k = Math.max(0, (vis * l - 0.3) / l); tx = walk.x + (tx - walk.x) * k; tz = walk.z + (tz - walk.z) * k; }
    tx = Math.max(BOUNDS.x0 + 0.1, Math.min(BOUNDS.x1 - 0.1, tx)); tz = Math.max(BOUNDS.z0 + 0.1, Math.min(BOUNDS.z1 - 0.1, tz));
    const pts = plan(tx, tz);
    ripple(cx, cy);
    if (!pts.length) return;
    walk.keys.clear(); walk.route = { pts, stuck: 0 };
    invalidate();
  }
  function ripple(x, y) {
    const host = canvas.parentElement, b = host.getBoundingClientRect();
    const d = document.createElement('i'); d.className = 'walk-dot';
    d.style.left = (x - b.left) + 'px'; d.style.top = (y - b.top) + 'px';
    host.append(d); setTimeout(() => d.remove(), 700);
  }
  const keyMap = { w: 'up', s: 'down', a: 'left', d: 'right', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  canvas.addEventListener('keydown', e => {
    if (walk.on) {
      if (e.key === 'Escape') { exitWalk(); return; }
      const k = keyMap[e.key] || keyMap[e.key.toLowerCase?.()];
      if (k) { e.preventDefault(); walk.keys.add(k); invalidate(); }
      return;
    }
    const cmd = { ArrowLeft: 'left', ArrowRight: 'right', '+': 'plus', '=': 'plus', '-': 'minus', Home: 'reset' }[e.key];
    if (cmd) { e.preventDefault(); act(cmd); }
  });
  canvas.addEventListener('keyup', e => { const k = keyMap[e.key] || keyMap[e.key.toLowerCase?.()]; if (k) walk.keys.delete(k); });
  canvas.addEventListener('blur', () => walk.keys.clear());
  function act(cmd) {
    fly = null;
    if (cmd === 'reset') { flyTo(curView); return; }
    if (cmd === 'left' || cmd === 'right') cam.yaw += (cmd === 'left' ? -1 : 1) * 0.22;
    else cam.zt = Math.max(0.55, Math.min(2.8, cam.zt * (cmd === 'plus' ? 1.2 : 1 / 1.2)));
    invalidate();
  }
  document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => act(b.dataset.action)));
  for (const b of document.querySelectorAll('[data-step]')) {
    const on = () => { walk.keys.add(b.dataset.step); invalidate(); }, off = () => walk.keys.delete(b.dataset.step);
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); on(); });
    b.addEventListener('lostpointercapture', off);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on(); } });
    b.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') off(); });
    b.addEventListener('blur', off);
  }
  addEventListener('blur', () => walk.keys.clear());

  // ------------------------------------------------------------------ "Entrar na casa": etiqueta na porta e entrada animada
  const host = canvas.parentElement;
  const entryDoors = ctx.doors.filter(d => d.userData.auto).map(d => {
    const c = d.userData.center, house = c.x < 0 ? 1 : 2;
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'door-cta'; el.hidden = true;
    el.setAttribute('aria-label', `Entrar na casa ${house}`);
    el.innerHTML = '<span class="door-cta-pill"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M4 21h16M14.5 12.5h.01" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>Entrar na casa</span><i class="door-cta-pin" aria-hidden="true"></i>';
    el.addEventListener('click', e => { e.stopPropagation(); enterAnimated(house); });
    host.append(el);
    return { el, house, p: new THREE.Vector3(c.x, FLOOR_Y + 1.05, c.z + 0.08) };
  });
  const tmpV = new THREE.Vector3();
  function updateDoorCtas() {
    const hidden = walk.on || cine || cutaway || sunPath.group.visible || sunMap.plane.visible;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const d of entryDoors) {
      let show = !hidden;
      if (show) {
        const toCam = tmpV.copy(camera.position).sub(d.p), dist = toCam.length();
        show = toCam.z / dist > 0.18 && dist < 48;
        if (show) {
          tmpV.copy(d.p).project(camera);
          show = tmpV.z < 1 && Math.abs(tmpV.x) < 0.95 && Math.abs(tmpV.y) < 0.95;
          if (show) {
            d.el.style.transform = `translate(${((tmpV.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tmpV.y) / 2 * h).toFixed(1)}px)`;
            d.el.style.setProperty('--fade', String(Math.max(0.55, Math.min(1, 1.4 - dist / 40))));
          }
        }
      }
      d.el.hidden = !show;
    }
  }
  function enterAnimated(house) {
    const s = house === 2 ? -1 : 1, X = v => (s > 0 ? v : MIRROR_X - v);
    fly = null; cam.vyaw = cam.vpitch = 0;
    if (walk.on) { walk.on = false; $('visita')?.classList.remove('walking'); }
    const step = toWorld(X(2.70), 3.55);
    const p1 = new THREE.Vector3(step.x, 1.62, step.z);
    const look = new THREE.Vector3(step.x, 1.62 + Math.tan(-0.04) * 3, step.z - 3);
    const q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p1, look, new THREE.Vector3(0, 1, 0)));
    const fov1 = Math.min(88, Math.max(66, 2 * Math.atan(Math.tan(0.62) / Math.min(1, camera.aspect)) * 180 / Math.PI));
    cine = { p0: camera.position.clone(), q0: camera.quaternion.clone(), fov0: camera.fov, p1, q1, fov1, t0: performance.now(), D: reduceMotion ? 1 : 1700, house, X };
    document.dispatchEvent(new CustomEvent('bf-view', { detail: 'casa' + house }));
    invalidate();
  }
  function stepCine(now) {
    const c = cine, k = Math.min(1, (now - c.t0) / c.D), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(c.p0, c.p1, e);
    camera.position.y += Math.sin(Math.PI * e) * 0.6 * (1 - e); // leve arco na aproximação
    camera.quaternion.slerpQuaternions(c.q0, c.q1, e);
    camera.fov = c.fov0 + (c.fov1 - c.fov0) * e; camera.near = 0.05; camera.aspect = canvas.clientWidth / canvas.clientHeight; camera.updateProjectionMatrix();
    if (k < 1) return;
    cine = null;
    // chega à soleira e entra caminhando até a sala, de frente para o ambiente
    enter(c.house, 'jardim');
    walk.x = c.p1.x; walk.z = c.p1.z; walk.heading = 0; walk.tilt = -0.04;
    const a = toWorld(c.X(2.70), 5.35), b = toWorld(c.X(2.40), 6.35);
    walk.route = { pts: [[a.x, a.z], [b.x, b.z]], stuck: 0 };
    updatePlace(); invalidate();
  }

  // ------------------------------------------------------------------ planta por dentro
  let cutaway = false;
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), CEIL_Y - 0.03);
  renderer.localClippingEnabled = true;
  const houseMats = [...new Set([...Object.values(M), tileMat, capMat])].filter(m => m && m.isMaterial && m !== M.lawn && m !== M.groundGrass && m !== M.paving && m !== M.street && m !== M.curb && m !== M.siteWall && m !== M.concretePole);
  const roomLabels = [];
  for (const s of [1, -1]) {
    const X = v => (s > 0 ? v : MIRROR_X - v);
    for (const r of ROOMS) {
      const el = document.createElement('div'); el.className = 'room-tag'; el.hidden = true; el.dataset.room = r.id;
      el.innerHTML = `<b>${r.name}</b><span>${r.area}</span>`;
      host.append(el);
      roomLabels.push({ el, p: toWorld(X((r.x0 + r.x1) / 2), (r.y0 + r.y1) / 2, FLOOR_Y + 0.9) });
    }
  }
  function setCutaway(on) {
    if (on === cutaway) return;
    cutaway = on;
    for (const m of houseMats) { m.clippingPlanes = on ? [cutPlane] : null; m.clipShadows = true; m.needsUpdate = true; }
    M.plaster.side = M.interior.side = on ? THREE.DoubleSide : THREE.FrontSide;
    world.traverse(o => { if (o.isMesh && o.name === 'ceiling') o.visible = !on; });
    $('visita')?.classList.toggle('cutaway', on);
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }
  function updateRoomLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const r of roomLabels) {
      let show = cutaway && !walk.on && !cine;
      if (show) {
        tmpV.copy(r.p).project(camera);
        show = tmpV.z < 1 && Math.abs(tmpV.x) < 0.98 && Math.abs(tmpV.y) < 0.98;
        if (show) r.el.style.transform = `translate(${((tmpV.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tmpV.y) / 2 * h).toFixed(1)}px) translate(-50%, -50%)`;
      }
      r.el.hidden = !show;
    }
  }
  // árvores que ficam entre a câmera e o alvo (ou muito perto da câmera) somem
  function updateTrees() {
    if (!TREES.length) return;
    const cx = camera.position.x, cz = camera.position.z, tx = walk.on ? cx : cam.t.x, tz = walk.on ? cz : cam.t.z;
    const dx = tx - cx, dz = tz - cz, L2 = dx * dx + dz * dz || 1;
    for (const t of TREES) {
      const k = Math.max(0, Math.min(1, ((t.x - cx) * dx + (t.z - cz) * dz) / L2));
      const px = cx + dx * k - t.x, pz = cz + dz * k - t.z;
      const nearCam = Math.hypot(t.x - cx, t.z - cz) < t.r + 2.5;
      const blocks = !walk.on && k > 0.02 && k < 0.98 && Math.hypot(px, pz) < t.r + 0.6 && camera.position.y < 14;
      t.obj.visible = !(nearCam || blocks);
    }
  }

  // ------------------------------------------------------------------ portas automáticas, bússola, laço
  const compass = $('compass-rose');
  function stepDoors(dt) {
    let moving = false;
    for (const d of ctx.doors) {
      const u = d.userData;
      if (u.auto) {
        const near = walk.on && Math.hypot(walk.x - u.center.x, walk.z - u.center.z) < 2.3;
        u.target = near ? 1 : 0;
      }
      if (Math.abs(u.open - u.target) > 0.001) {
        u.open += Math.sign(u.target - u.open) * Math.min(Math.abs(u.target - u.open), dt * 1.6);
        d.rotation.y = u.open * u.openAngle; moving = true;
      }
    }
    if (moving) renderer.shadowMap.needsUpdate = true;
    return moving;
  }
  function updateCompass() {
    if (!compass) return;
    const f = new THREE.Vector3(); camera.getWorldDirection(f); f.y = 0; f.normalize();
    const bearing = Math.atan2(f.dot(EAST), f.dot(NORTH)) * 180 / Math.PI;
    compass.style.transform = `rotate(${-bearing}deg)`;
  }
  let needs = 2, raf = 0, last = 0, shadowsReady = false;
  function invalidate(shadows) { needs = Math.max(needs, 2); if (shadows) renderer.shadowMap.needsUpdate = true; if (!raf) raf = requestAnimationFrame(frame); }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w < 2 || h < 2) return false;
    const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) {
      renderer.setSize(w, h, false);
      if (composer) { composer.setPixelRatio(pr); composer.setSize(w, h); }
    }
    return true;
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now - 16)) / 1000); last = now;
    let active = stepFly(now);
    if (!fly && !walk.on && !cine) {
      if (!drag && (Math.abs(cam.vyaw) > 1e-4 || Math.abs(cam.vpitch) > 1e-4)) {
        const f = dt * 60; cam.yaw += cam.vyaw * f; cam.pitch = Math.min(1.35, Math.max(0.03, cam.pitch + cam.vpitch * f));
        const decay = Math.exp(-dt * 4.5); cam.vyaw *= decay; cam.vpitch *= decay; active = true;
      }
      const kz = Math.min(1, dt * 9);
      if (Math.abs(cam.zt - cam.zoom) > 1e-4) { cam.zoom += (cam.zt - cam.zoom) * kz; active = true; }
      if (cam.t.distanceToSquared(cam.tt) > 1e-6) { cam.t.lerp(cam.tt, kz); active = true; }
    }
    active = stepWalk(dt) || active;
    active = stepDoors(dt) || active;
    if (walk.on && walk.keys.size) active = true;
    if (!resize()) { raf = requestAnimationFrame(frame); return; }
    if (envDirty && now - envTimer > 180) { updateEnv(); envTimer = now; renderer.shadowMap.needsUpdate = true; }
    if (cine) { stepCine(now); active = true; } else placeCamera();
    updateTrees();
    const exposure = (walk.on && insideHouse(walk.x, walk.z) ? 1.55 : (cutaway ? 1.05 : 0.95)) + 1.2 * sunState.night;
    renderer.toneMappingExposure += (exposure - renderer.toneMappingExposure) * (walk.on ? 0.12 : 1);
    if (Math.abs(renderer.toneMappingExposure - exposure) > 0.01) active = true;
    if (composer) { gtao.enabled = !sunPath.group.visible && !cutaway; composer.render(); } else renderer.render(scene, camera);
    updateCompass();
    updateDoorCtas();
    updateRoomLabels();
    if (!shadowsReady) { shadowsReady = true; canvas.dataset.renderer = 'spatial-pbr'; }
    if (envDirty) active = true;
    if (active || --needs > 0) raf = requestAnimationFrame(frame);
    last = active ? now : 0;
  }
  new ResizeObserver(() => invalidate()).observe(canvas);

  // ------------------------------------------------------------------ controles de sol (data e hora)
  const hourInput = $('hour'), dateSel = $('sunDate'), out = $('timeLabel'), info = $('sunInfo');
  function syncRange() {
    const t = sunTimes(DATES[sunState.dateKey].y, DATES[sunState.dateKey].m, DATES[sunState.dateKey].d);
    const min = Math.floor((t.sunrise - 0.4) * 12) / 12, max = Math.ceil((t.sunset + 0.6) * 12) / 12;
    if (hourInput) {
      hourInput.min = min.toFixed(4); hourInput.max = max.toFixed(4);
      sunState.hour = Math.max(min, Math.min(max, sunState.hour));
      hourInput.value = sunState.hour;
    }
  }
  function setHour(v) {
    sunState.hour = +v;
    if (out) out.value = formatHour(sunState.hour);
    hourInput?.setAttribute('aria-valuetext', formatHour(sunState.hour));
    applySun();
  }
  function setDate(key) {
    if (!DATES[key]) return;
    sunState.dateKey = key;
    if (dateSel) dateSel.value = key;
    syncRange();
    setHour(sunState.hour);
  }
  if (dateSel) {
    dateSel.innerHTML = Object.entries(DATES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('') + '<option value="agora">Agora · sol deste momento</option>';
    dateSel.addEventListener('change', () => dateSel.value === 'agora' ? now() : setDate(dateSel.value));
  }
  hourInput?.addEventListener('input', () => setHour(hourInput.value));
  document.addEventListener('bf-sun', e => { if (info) info.textContent = e.detail.label; });

  // ------------------------------------------------------------------ interface de caminhada
  $('startWalk') && ($('startWalk').onclick = () => enter(1, 'rua'));
  $('leaveWalk') && ($('leaveWalk').onclick = () => exitWalk());
  $('rooms') && ($('rooms').onchange = e => enter(walk.house, e.target.value));
  $('unit') && ($('unit').onchange = e => enter(+e.target.value, $('rooms').value));

  window.bf = {
    flyTo, setHour: v => { if (hourInput) hourInput.value = v; setHour(v); }, setDate,
    enterHouse: (h, room) => enter(h === 'casa2' || h === 2 ? 2 : 1, room || 'sala'),
    leave: () => exitWalk(),
    sun: () => ({ ...sunState, label: describeSun() }),
    setCam: (t, d, yaw, pitch) => { fly = null; cine = null; if (walk.on) exitWalk(true); cam.t.set(...t); cam.tt.copy(cam.t); cam.d = d; cam.yaw = yaw; cam.pitch = pitch; cam.zoom = cam.zt = 1; cam.vyaw = cam.vpitch = 0; invalidate(); },
    walkTo: (house, x, y, heading, tilt) => { enter(house, 'sala'); const X = house === 2 ? MIRROR_X - x : x; walk.x = X - ORIGIN.x; walk.z = ORIGIN.y - y; walk.heading = heading; walk.tilt = tilt || 0; updatePlace(); invalidate(); },
    facts: () => facadeFacts(DATES),
    study, now, enterAnimated,
  };
  Object.defineProperty(window.bf, '_debug', { value: { renderer, scene, sun, camera, M, sunState, invalidate } });

  setDate('hoje');
  flyTo('geral', true);
  invalidate(true);
  return window.bf;

  // =====================================================================================
  // Construção do entorno
  function buildGrass(target) {
    // fios de grama baixos sobre o gramado do lote (fora das casas, calçadas e canteiros)
    const count = coarse ? 34000 : 110000;
    const excl = [];
    for (const s of [1, -1]) {
      const X = v => (s > 0 ? v : MIRROR_X - v);
      for (const b of [SALA, QUARTOS]) excl.push([Math.min(X(b.x0 - 0.62), X(b.x1 + 0.62)), Math.max(X(b.x0 - 0.62), X(b.x1 + 0.62)), b.y0 - 0.62, b.y1 + 0.62]);
      excl.push([Math.min(X(1.08), X(2.24)), Math.max(X(1.08), X(2.24)), 4.26, 4.95]);
    }
    const pos = [], colr = [];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const x = rnd() * (LOT.front - 0.2) + 0.05, y = rnd() * 13.9 + 0.05;
      if (excl.some(([a, b, cc, d]) => x > a && x < b && y > cc && y < d)) continue;
      if (Math.abs(x - LOT.divide) < 0.06) continue;
      const wpt = toWorld(x, y, 0.006);
      const f = rnd() * Math.PI * 2, h = 0.028 + rnd() * 0.034, wd = 0.005 + rnd() * 0.003, lean = h * 0.35;
      const dx = Math.cos(f), dz = Math.sin(f);
      pos.push(wpt.x - dz * wd, wpt.y, wpt.z + dx * wd, wpt.x + dz * wd, wpt.y, wpt.z - dx * wd, wpt.x + dx * lean, wpt.y + h, wpt.z + dz * lean);
      c.setHSL(0.21 + rnd() * 0.05, 0.42 + rnd() * 0.18, 0.16 + rnd() * 0.07);
      for (const sh of [0.72, 0.78, 1.02]) colr.push(c.r * sh, c.g * sh, c.b * sh);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    target.add(m);
  }



  function buildNightLights(ctx, target, tex) {
    const planes = [], lights = [];
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (const p of ctx.sconces) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.3), mat.clone());
      m.position.set(p.x, p.y, p.z + 0.035);
      planes.push(m); target.add(m);
    }
    return { planes, lights };
  }

  function loadTrees(target) {
    const draco = new DRACOLoader().setDecoderPath('/assets/priorita/draco/');
    new GLTFLoader().setDRACOLoader(draco).load('/assets/priorita/production-v16/trees.glb', gltf => {
      const near = new THREE.Group();
      gltf.scene.traverse(o => {
        if (o.isMesh && o.name.toLowerCase().includes('near')) {
          const n = o.clone(); n.castShadow = n.receiveShadow = true;
          n.material = o.material.clone(); n.material.side = THREE.DoubleSide; n.material.alphaTest = 0.42; n.material.transparent = false; n.material.depthWrite = true; n.material.color.multiplyScalar(1.2);
          near.add(n);
        }
      });
      const box = new THREE.Box3().setFromObject(near);
      if (box.isEmpty()) return;
      const h = box.max.y - box.min.y;
      // árvore de calçada junto à esquina (foto do terreno) e árvores nos quintais vizinhos
      // só árvores atrás e ao lado do lote, longe do caminho da câmera pela rua
      for (const [x, y, size, rot] of [[-2.0, 13.5, 7.0, 0.4], [-13.5, 13.0, 6.5, 1.9], [30.0, 24.0, 7.0, 2.4], [-6.5, 30.0, 8.0, 0.8], [-16.0, 30.0, 7.5, 1.3]]) {
        const t = near.clone(); t.scale.setScalar(size / h); t.rotation.y = rot;
        const p = toWorld(x, y, 0); t.position.set(p.x, -box.min.y * size / h, p.z); target.add(t);
        TREES.push({ obj: t, x: p.x, z: p.z, r: size * 0.42 });
      }
      const ring = [];
      for (let i = 0; i < 46; i++) { const a = i * 0.1366, r = 70 + 50 * (0.5 + 0.5 * Math.sin(i * 7.16)); ring.push([Math.cos(a * 4.6) * r, Math.sin(a * 4.6) * r, 6 + 3 * (0.5 + 0.5 * Math.sin(2.71 * i)), a * 4]); }
      gltf.scene.traverse(o => {
        if (!o.isMesh || !o.name.toLowerCase().includes('far')) return;
        const m = o.material.clone(); m.alphaTest = 0.48; m.transparent = false; m.side = THREE.DoubleSide; m.color.multiplyScalar(1.15);
        const inst = new THREE.InstancedMesh(o.geometry, m, ring.length);
        const d = new THREE.Object3D();
        ring.forEach(([x, z, s, r], i) => { d.position.set(x, 0, z); d.scale.setScalar(s / h); d.rotation.y = r; d.updateMatrix(); inst.setMatrixAt(i, d.matrix); });
        target.add(inst);
      });
      draco.dispose();
      invalidate(true);
    });
  }
}

// Horários de sol direto em cada fachada (normal da fachada a menos de 90° do azimute do sol e sol acima do horizonte).
export const FACADES = [
  { id: 'frente', name: 'Frentes', bearing: 213.1 },
  { id: 'fundos', name: 'Fundos e quintais', bearing: 33.1 },
  { id: 'esquina', name: 'Lateral da esquina (casa 1)', bearing: 303.2 },
];
export function facadeIntervals(y, m, d, bearing) {
  const out = []; let start = null;
  for (let min = 4 * 60; min <= 21 * 60; min += 5) {
    const h = min / 60, p = sunPosition(localToUtcMs(y, m, d, h));
    const diff = Math.abs(((p.azimuth - bearing + 540) % 360) - 180);
    const lit = p.elevation > 2 && diff < 85;
    if (lit && start == null) start = h;
    if (!lit && start != null) { out.push([start, h]); start = null; }
  }
  if (start != null) out.push([start, 21]);
  return out.filter(([a, b]) => b - a >= 0.4);
}
function facadeFacts(DATES) {
  const seasons = [['verao', 'Verão · 21 de dezembro'], ['outono', 'Outono e primavera · equinócios'], ['inverno', 'Inverno · 21 de junho']];
  return seasons.map(([k, title]) => {
    const D = DATES[k], t = sunTimes(D.y, D.m, D.d);
    const parts = FACADES.map(f => {
      const iv = facadeIntervals(D.y, D.m, D.d, f.bearing);
      return `${f.name}: ${iv.length ? iv.map(([a, b]) => `${formatHour(a)} às ${formatHour(b)}`).join(' e ') : 'quase sem sol direto'}`;
    });
    return { title, text: `Sol a ${Math.round(t.maxElevation)}° ao meio-dia (${formatHour(t.noon)}) · nasce ${formatHour(t.sunrise)} e põe ${formatHour(t.sunset)}.<br>${parts.join('<br>')}` };
  });
}

export { RIDGE_X, QUARTOS };
