// Estudo solar: trajetória do sol no céu e mapa de horas de sol direto no lote.
import * as THREE from 'three';
import { LOT, MIRROR_X, SALA, QUARTOS, RIDGE_X, SLOPE, RIDGE_Y, OVERHANG, RAKE } from './plan.js';
import { sunPosition, sunTimes, localToUtcMs, formatHour } from './solar.js';
import { ORIGIN, toWorld } from './build-houses.js';

const DOME = 19; // raio da cúpula onde o caminho do sol é desenhado (m)

// Direção do sol no mundo a partir de azimute/altura, dadas as direções de norte e leste no mundo
export function sunVector(az, el, NORTH, EAST, out = new THREE.Vector3()) {
  const a = az * Math.PI / 180, e = el * Math.PI / 180;
  out.copy(EAST).multiplyScalar(Math.sin(a)).addScaledVector(NORTH, Math.cos(a)).multiplyScalar(Math.cos(e));
  out.y = Math.sin(e);
  return out.normalize();
}

function label(text, { color = '#fff', bg = 'rgba(30,14,28,.72)', size = 44, w = 1.5 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `700 ${size}px Manrope, system-ui, sans-serif`;
  const tw = Math.ceil(g.measureText(text).width) + size;
  c.width = tw; c.height = Math.round(size * 1.7);
  g.font = `700 ${size}px Manrope, system-ui, sans-serif`;
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, c.width, c.height, c.height / 2); g.fill(); }
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  s.scale.set(w * c.width / c.height, w, 1);
  s.renderOrder = 10;
  return s;
}

export function createSunPath({ NORTH, EAST }) {
  const group = new THREE.Group();
  group.visible = false;
  const center = new THREE.Vector3(0, 0.05, 0);
  const tmp = new THREE.Vector3();

  // rosa dos ventos no chão
  const ring = new THREE.Mesh(new THREE.RingGeometry(DOME - 0.07, DOME + 0.07, 160).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.75, depthWrite: false, fog: false }));
  ring.position.y = 0.06; ring.renderOrder = 5;
  group.add(ring);
  const ticks = [];
  for (let d = 0; d < 360; d += 15) {
    const dir = new THREE.Vector3().copy(EAST).multiplyScalar(Math.sin(d * Math.PI / 180)).addScaledVector(NORTH, Math.cos(d * Math.PI / 180));
    const len = d % 90 === 0 ? 1.4 : d % 45 === 0 ? 0.9 : 0.45;
    ticks.push(dir.clone().multiplyScalar(DOME).setY(0.07), dir.clone().multiplyScalar(DOME - len).setY(0.07));
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks), new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.8, fog: false })));
  for (const [name, d] of [['N', 0], ['L', 90], ['S', 180], ['O', 270]]) {
    const dir = new THREE.Vector3().copy(EAST).multiplyScalar(Math.sin(d * Math.PI / 180)).addScaledVector(NORTH, Math.cos(d * Math.PI / 180));
    const s = label(name, { color: d === 0 ? '#ffcf7a' : '#fff', size: 52, w: 1.7 });
    s.position.copy(dir.multiplyScalar(DOME + 1.8)).setY(0.6);
    group.add(s);
  }

  const arcs = new THREE.Group(); group.add(arcs);
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false, toneMapped: false }));
  const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0xffd27a, dashSize: 0.5, gapSize: 0.35, transparent: true, opacity: 0.85, fog: false }));
  group.add(sunBall, ray);

  function arc(y, m, d, { radius, color, opacity, hours, tag }) {
    const t = sunTimes(y, m, d);
    if (t.sunrise == null) return;
    const pts = [];
    for (let h = t.sunrise; h <= t.sunset + 1e-6; h += 1 / 12) {
      const p = sunPosition(localToUtcMs(y, m, d, h));
      pts.push(sunVector(p.azimuth, Math.max(p.elevation, 0), NORTH, EAST).multiplyScalar(DOME));
    }
    const p = sunPosition(localToUtcMs(y, m, d, t.sunset));
    pts.push(sunVector(p.azimuth, 0, NORTH, EAST).multiplyScalar(DOME));
    const curve = new THREE.CatmullRomCurve3(pts);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 2, radius, 8, false), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, fog: false, toneMapped: false, depthWrite: opacity >= 1 }));
    arcs.add(mesh);
    if (hours) {
      for (let h = Math.ceil(t.sunrise); h <= Math.floor(t.sunset); h++) {
        const q = sunPosition(localToUtcMs(y, m, d, h));
        const v = sunVector(q.azimuth, q.elevation, NORTH, EAST).multiplyScalar(DOME);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false }));
        dot.position.copy(v); arcs.add(dot);
        if (h % 2 === 0 || h === Math.ceil(t.sunrise)) {
          const s = label(`${h}h`, { size: 40, w: 1.05 });
          s.position.copy(v).multiplyScalar(1.07); s.position.y += 0.5; arcs.add(s);
        }
      }
    }
    if (tag) {
      const q = sunPosition(localToUtcMs(y, m, d, t.noon));
      const s = label(tag, { size: 38, w: 1.0, bg: 'rgba(30,14,28,.55)', color: '#f3dfc3' });
      s.position.copy(sunVector(q.azimuth, q.elevation, NORTH, EAST).multiplyScalar(DOME * 1.08)); s.position.y += 0.6;
      arcs.add(s);
    }
  }

  let key = '';
  function update(D, hour, sunDir) {
    const k = `${D.y}-${D.m}-${D.d}`;
    if (k !== key) {
      key = k;
      for (const o of [...arcs.children]) { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); arcs.remove(o); }
      const yy = D.y;
      arc(yy, 12, 21, { radius: 0.05, color: 0xffb36b, opacity: 0.45, tag: 'Verão · 21 dez' });
      arc(yy, 6, 21, { radius: 0.05, color: 0x9ec3ff, opacity: 0.5, tag: 'Inverno · 21 jun' });
      arc(D.y, D.m, D.d, { radius: 0.11, color: 0xffd27a, opacity: 1, hours: true });
    }
    const above = sunDir.y > -0.01;
    sunBall.visible = ray.visible = above;
    if (above) {
      sunBall.position.copy(sunDir).multiplyScalar(DOME);
      ray.geometry.setFromPoints([center, tmp.copy(sunBall.position)]);
      ray.computeLineDistances();
    }
  }
  return { group, update };
}

// ---------------------------------------------------------------------------------------------
// Mapa de horas de sol direto no lote, com as casas e os muros do projeto como obstáculos.
export function createSunMap({ NORTH, EAST }) {
  const STEP = 0.3;
  const NX = Math.round(LOT.front / STEP), NY = Math.round(14.0 / STEP); // células de 30 cm
  // obstáculos em coordenadas do lote: [x0,x1,y0,y1,z0,z1]
  const boxes = [];
  const T = 0.13 + 0.12; // estrutura + telha
  const top = x => RIDGE_Y + T - SLOPE * Math.abs(x - RIDGE_X);
  const under = x => RIDGE_Y - SLOPE * Math.abs(x - RIDGE_X);
  for (const side of [1, -1]) {
    const X = x => (side > 0 ? x : MIRROR_X - x);
    const strip = (a, b, y0, y1, wallFrom, wallTo) => {
      for (let x = a; x < b - 1e-6; x += 0.25) {
        const x1 = Math.min(b, x + 0.25), xm = (x + x1) / 2;
        const inside = xm > wallFrom && xm < wallTo;
        const z0 = inside ? 0 : under(xm);
        const xa = X(x), xb = X(x1);
        boxes.push([Math.min(xa, xb), Math.max(xa, xb), y0, y1, z0, top(xm)]);
      }
    };
    strip(SALA.x0 - OVERHANG, QUARTOS.x0, SALA.y0 - RAKE, SALA.y1 + RAKE, SALA.x0, QUARTOS.x0);
    strip(QUARTOS.x0, QUARTOS.x1 + OVERHANG, QUARTOS.y0 - RAKE, QUARTOS.y1 + RAKE, QUARTOS.x0, QUARTOS.x1);
    // paredes sob os beirais nas empenas (frente e fundos não têm beiral baixo)
    boxes.push([Math.min(X(SALA.x0), X(QUARTOS.x0)), Math.max(X(SALA.x0), X(QUARTOS.x0)), SALA.y0, SALA.y1, 0, 2.8]);
    boxes.push([Math.min(X(QUARTOS.x0), X(QUARTOS.x1)), Math.max(X(QUARTOS.x0), X(QUARTOS.x1)), QUARTOS.y0, QUARTOS.y1, 0, 2.8]);
  }
  boxes.push([15.15, 15.30, 0, 14.07, 0, 1.84], [0, 15.30, 14.0, 14.15, 0, 1.84]);
  const bounds = boxes.reduce((b, q) => [Math.min(b[0], q[0]), Math.max(b[1], q[1]), Math.min(b[2], q[2]), Math.max(b[3], q[3]), 0, Math.max(b[5], q[5])], [1e9, -1e9, 1e9, -1e9, 0, 0]);
  const inHouse = (x, y) => {
    for (const side of [1, -1]) {
      const X = v => (side > 0 ? v : MIRROR_X - v);
      for (const b of [SALA, QUARTOS]) {
        const a = Math.min(X(b.x0), X(b.x1)) - 0.05, c = Math.max(X(b.x0), X(b.x1)) + 0.05;
        if (x > a && x < c && y > b.y0 - 0.05 && y < b.y1 + 0.05) return true;
      }
    }
    return false;
  };
  const hit = (ox, oy, oz, dx, dy, dz, q) => {
    let t0 = 0, t1 = 80;
    const o = [ox, oy, oz], d = [dx, dy, dz];
    for (let i = 0; i < 3; i++) {
      const lo = q[i * 2], hi = q[i * 2 + 1];
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo || o[i] > hi) return false; continue; }
      let a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i];
      if (a > b) [a, b] = [b, a];
      if (a > t0) t0 = a; if (b < t1) t1 = b;
      if (t0 > t1) return false;
    }
    return true;
  };

  const canvas = document.createElement('canvas'); canvas.width = NX; canvas.height = NY;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(LOT.front, 14.0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.78, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  const c = toWorld(LOT.front / 2, 7.0, 0.095);
  plane.position.copy(c);
  plane.renderOrder = 4;
  plane.visible = false;

  const RAMP = [[0, [40, 62, 120]], [0.25, [52, 118, 170]], [0.5, [92, 176, 140]], [0.75, [250, 206, 84]], [1, [255, 124, 52]]];
  const color = k => {
    for (let i = 1; i < RAMP.length; i++) if (k <= RAMP[i][0]) {
      const [a, ca] = RAMP[i - 1], [b, cb] = RAMP[i], f = (k - a) / (b - a);
      return ca.map((v, j) => Math.round(v + (cb[j] - v) * f));
    }
    return RAMP[RAMP.length - 1][1];
  };

  let key = '', last = null;
  function compute(D) {
    const k = `${D.y}-${D.m}-${D.d}`;
    if (k === key) return last;
    key = k;
    const t = sunTimes(D.y, D.m, D.d);
    const dt = 1 / 4;
    const dirs = [];
    for (let h = t.sunrise + dt / 2; h < t.sunset; h += dt) {
      const p = sunPosition(localToUtcMs(D.y, D.m, D.d, h));
      if (p.elevation < 1) continue;
      const v = sunVector(p.azimuth, p.elevation, NORTH, EAST);
      dirs.push([v.x, -v.z, v.y]); // mundo → lote: x = X, y = -Z, z = altura
    }
    const hours = new Float32Array(NX * NY);
    let max = 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = (i + 0.5) * STEP, y = (j + 0.5) * STEP;
      if (inHouse(x, y)) { hours[j * NX + i] = -1; continue; }
      let lit = 0;
      for (const [dx, dy, dz] of dirs) {
        if (!hit(x, y, 0.1, dx, dy, dz, bounds)) { lit++; continue; }
        let blocked = false;
        for (const q of boxes) if (hit(x, y, 0.1, dx, dy, dz, q)) { blocked = true; break; }
        if (!blocked) lit++;
      }
      const hrs = lit * dt; hours[j * NX + i] = hrs; if (hrs > max) max = hrs;
    }
    const dayLen = t.sunset - t.sunrise;
    const g = canvas.getContext('2d'), img = g.createImageData(NX, NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const v = hours[j * NX + i], o = ((NY - 1 - j) * NX + i) * 4; // linha 0 da imagem = fundos do lote
      if (v < 0) { img.data[o + 3] = 0; continue; }
      const [r, gg, b] = color(Math.min(1, v / dayLen));
      img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    tex.needsUpdate = true;
    // estatísticas para a legenda
    let sumFront = 0, nFront = 0, sumBack = 0, nBack = 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const v = hours[j * NX + i], y = (j + 0.5) * STEP; if (v < 0) continue;
      if (y < 3.0) { sumFront += v; nFront++; } else if (y > 11.6) { sumBack += v; nBack++; }
    }
    last = { dayLen, max, front: sumFront / Math.max(1, nFront), back: sumBack / Math.max(1, nBack), times: t };
    return last;
  }
  return { plane, compute, formatHours: h => `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`, formatHour };
}

// ---------------------------------------------------------------------------------------------
// Sombra de contato suave em volta das casas (ambient occlusion pintado no chão)
export function createContactShadows() {
  const group = new THREE.Group();
  const pad = 1.2;
  const make = (w, d) => {
    const s = 64, cw = Math.round((w + 2 * pad) * s / 4), ch = Math.round((d + 2 * pad) * s / 4);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    const px = pad * s / 4, blur = 0.45 * s / 4;
    g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#fff';
    g.shadowColor = 'rgba(255,255,255,1)'; g.shadowBlur = blur * 2.2; g.shadowOffsetX = cw * 2;
    g.fillRect(px - cw * 2, px, cw - 2 * px, ch - 2 * px);
    const t = new THREE.CanvasTexture(c);
    return t;
  };
  for (const side of [1, -1]) {
    const X = v => (side > 0 ? v : MIRROR_X - v);
    for (const b of [SALA, QUARTOS]) {
      const w = b.x1 - b.x0, d = b.y1 - b.y0;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 2 * pad, d + 2 * pad).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: make(w, d), transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      const cx = (X(b.x0) + X(b.x1)) / 2, cy = (b.y0 + b.y1) / 2;
      m.position.copy(toWorld(cx, cy, 0.066));
      m.renderOrder = 2;
      group.add(m);
    }
  }
  return group;
}

export { ORIGIN };
