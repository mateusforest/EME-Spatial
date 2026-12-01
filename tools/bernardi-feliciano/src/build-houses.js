// Geometria das duas casas a partir das medidas da planta (plan.js).
// Tudo é construído em coordenadas do lote e convertido para o mundo:
//   mundo X = x - 7,65 (casa 2 espelhada em x), mundo Z = 7,0 - y, mundo Y = altura.
import * as THREE from 'three';
import {
  LOT, MIRROR_X, SALA, QUARTOS, RIDGE_X, SLOPE, RIDGE_Y, FLOOR_Y, CEIL_Y, OVERHANG, RAKE, WALLS, FURNITURE,
} from './plan.js';

export const ORIGIN = { x: 7.65, y: 7.0 };
export const toWorld = (x, y, h = 0) => new THREE.Vector3(x - ORIGIN.x, h, ORIGIN.y - y);

// ---------------------------------------------------------------------------------------------
// Acumulador de triângulos por material
export class MeshBuilder {
  constructor() { this.parts = new Map(); }
  part(mat) {
    if (!this.parts.has(mat)) this.parts.set(mat, { pos: [], nor: [], uv: [] });
    return this.parts.get(mat);
  }
  // Quadrilátero p0..p3 (Vector3, mundo) com normal desejada n; UV planar em metros.
  quad(mat, p0, p1, p2, p3, n, uvScale = 1) {
    const e1 = p1.clone().sub(p0), e2 = p2.clone().sub(p0);
    const g = e1.cross(e2);
    let pts = [p0, p1, p2, p3];
    if (g.dot(n) < 0) pts = [p0, p3, p2, p1];
    const P = this.part(mat);
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    const uvOf = p => ay >= ax && ay >= az ? [p.x * uvScale, p.z * uvScale]
      : ax >= az ? [p.z * uvScale, p.y * uvScale] : [p.x * uvScale, p.y * uvScale];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = pts[i];
      P.pos.push(p.x, p.y, p.z); P.nor.push(n.x, n.y, n.z); P.uv.push(...uvOf(p));
    }
  }
  tri(mat, a, b, c, n) {
    const g = b.clone().sub(a).cross(c.clone().sub(a));
    const pts = g.dot(n) < 0 ? [a, c, b] : [a, b, c];
    const P = this.part(mat);
    for (const p of pts) { P.pos.push(p.x, p.y, p.z); P.nor.push(n.x, n.y, n.z); P.uv.push(p.x, p.z); }
  }
  // Caixa alinhada aos eixos do mundo. faces: material por face {px,nx,py,ny,pz,nz} ou um só material.
  box(mat, min, max, faces = null, uvScale = 1) {
    const m = f => (faces && faces[f]) || mat;
    const [x0, y0, z0] = [min.x, min.y, min.z], [x1, y1, z1] = [max.x, max.y, max.z];
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    if (m('px') !== 'none') this.quad(m('px'), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), V(x1, y0, z1), V(1, 0, 0), uvScale);
    if (m('nx') !== 'none') this.quad(m('nx'), V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), V(-1, 0, 0), uvScale);
    if (m('py') !== 'none') this.quad(m('py'), V(x0, y1, z0), V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(0, 1, 0), uvScale);
    if (m('ny') !== 'none') this.quad(m('ny'), V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), V(0, -1, 0), uvScale);
    if (m('pz') !== 'none') this.quad(m('pz'), V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), V(0, 0, 1), uvScale);
    if (m('nz') !== 'none') this.quad(m('nz'), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), V(x1, y0, z0), V(0, 0, -1), uvScale);
  }
  build(materials, target, opts = {}) {
    for (const [name, P] of this.parts) {
      if (!P.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(P.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2));
      g.computeBoundingSphere();
      const mat = materials[name];
      if (!mat) { console.warn('material ausente', name); continue; }
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = name;
      mesh.castShadow = opts.cast?.(name) ?? !['glass', 'lawn', 'floor'].includes(name);
      mesh.receiveShadow = true;
      target.add(mesh);
    }
    this.parts.clear();
  }
}

// ---------------------------------------------------------------------------------------------
// Casa (side = 1 para a casa 1 na esquina, -1 para a casa 2 espelhada)
export function buildHouse(side, M, ctx) {
  const X = x => (side > 0 ? x : MIRROR_X - x);
  const W = (x, y, h) => toWorld(X(x), y, h);
  const B = ctx.builder;
  const group = ctx.group;
  const roofUnder = x => RIDGE_Y - SLOPE * Math.abs(x - RIDGE_X); // em coordenadas da casa 1
  const colliders = ctx.colliders; // retângulos em coordenadas do lote [x0,x1,y0,y1]
  const rect = (x0, x1, y0, y1) => { const a = X(x0), b = X(x1); return [Math.min(a, b), Math.max(a, b), y0, y1]; };

  // Caixa em coordenadas do lote (x0..x1, y0..y1, altura h0..h1)
  const lbox = (mat, x0, x1, y0, y1, h0, h1, faces) => {
    const a = W(x0, y0, h0), b = W(x1, y1, h1);
    B.box(mat, new THREE.Vector3(Math.min(a.x, b.x), h0, Math.min(a.z, b.z)), new THREE.Vector3(Math.max(a.x, b.x), h1, Math.max(a.z, b.z)), faces ? mapFaces(faces) : null);
  };
  // Converte faces nomeadas no lote (+x,-x,+y,-y,top,bottom) para o mundo
  const mapFaces = f => {
    const o = {};
    const px = side > 0 ? 'px' : 'nx', nx = side > 0 ? 'nx' : 'px';
    if (f['+x']) o[px] = f['+x'];
    if (f['-x']) o[nx] = f['-x'];
    if (f['+y']) o.nz = f['+y'];
    if (f['-y']) o.pz = f['-y'];
    if (f.top) o.py = f.top;
    if (f.bottom) o.ny = f.bottom;
    return o;
  };

  // Prisma de parede com topo inclinado: ao longo de x (paredes de frente/fundos) ou de y (laterais)
  // s0..s1 ao longo do eixo, t0..t1 na espessura, base h0, topo hs0..hs1.
  function wallPiece(alongX, s0, s1, t0, t1, h0, hs0, hs1, matOut, matIn, outSign, matEnds) {
    const P = (s, t, h) => alongX ? W(s, t, h) : W(t, s, h);
    const n = v => v.normalize();
    // faces laterais (espessura): a face em t0 e em t1
    const faceT = (t, mat, sign) => {
      const a = P(s0, t, h0), b = P(s1, t, h0), c = P(s1, t, hs1), d = P(s0, t, hs0);
      const nn = alongX ? new THREE.Vector3(0, 0, -sign) : new THREE.Vector3(sign * side, 0, 0);
      B.quad(mat, a, b, c, d, nn);
    };
    // lado t1 é "+": para paredes ao longo de x, +y do lote; para paredes ao longo de y, +x da casa 1
    faceT(t1, outSign > 0 ? matOut : matIn, 1);
    faceT(t0, outSign < 0 ? matOut : matIn, -1);
    // topo
    {
      const a = P(s0, t0, hs0), b = P(s1, t0, hs1), c = P(s1, t1, hs1), d = P(s0, t1, hs0);
      const up = n(b.clone().sub(a).cross(d.clone().sub(a)));
      if (up.y < 0) up.negate();
      B.quad(matIn, a, b, c, d, up);
    }
    // extremidades (vãos e cantos)
    for (const [s, hs, sgn] of [[s0, hs0, -1], [s1, hs1, 1]]) {
      const a = P(s, t0, h0), b = P(s, t1, h0), c = P(s, t1, hs), d = P(s, t0, hs);
      const nn = alongX ? new THREE.Vector3(sgn * side, 0, 0) : new THREE.Vector3(0, 0, -sgn);
      B.quad(matEnds || matOut, a, b, c, d, nn);
    }
  }

  // ---------------------------------------------------------------- lajes, piso, forro, calçada
  for (const blk of [SALA, QUARTOS]) {
    lbox('foundation', blk.x0 - 0.02, blk.x1 + 0.02, blk.y0 - 0.02, blk.y1 + 0.02, 0, FLOOR_Y, { top: 'floor' });
    // forro
    const a = W(blk.x0, blk.y0, CEIL_Y), b = W(blk.x1, blk.y1, CEIL_Y);
    const min = new THREE.Vector3(Math.min(a.x, b.x), CEIL_Y, Math.min(a.z, b.z)), max = new THREE.Vector3(Math.max(a.x, b.x), CEIL_Y + 0.02, Math.max(a.z, b.z));
    B.box('ceiling', min, max, { py: 'none', px: 'none', nx: 'none', pz: 'none', nz: 'none' });
  }
  // calçada de concreto em volta (0,60 m), como no modelo do SketchUp
  const ap = 0.6, apH = 0.06;
  const apron = [
    [SALA.x0 - ap, 1.10, SALA.y0 - ap, SALA.y0],                     // frente da sala (antes do canteiro)
    [2.22, QUARTOS.x0, SALA.y0 - ap, SALA.y0],                       // frente da sala (porta)
    [QUARTOS.x0, QUARTOS.x1 + ap, QUARTOS.y0 - ap, QUARTOS.y0],      // frente dos quartos
    [SALA.x0 - ap, SALA.x0, SALA.y0, SALA.y1 + ap],                  // lateral da sala
    [QUARTOS.x1, QUARTOS.x1 + ap, QUARTOS.y0, QUARTOS.y1 + ap],      // lateral dos quartos
    [SALA.x0, QUARTOS.x0, SALA.y1, SALA.y1 + ap],                    // fundos da sala
    [QUARTOS.x0 - ap, QUARTOS.x1, QUARTOS.y1, QUARTOS.y1 + ap],      // fundos dos quartos
    [QUARTOS.x0 - ap, QUARTOS.x0, SALA.y1 + ap, QUARTOS.y1],         // trecho atrás da sala
    [QUARTOS.x0 - ap, QUARTOS.x0, QUARTOS.y0 - ap, SALA.y0 - ap],    // canto da frente
  ];
  for (const [x0, x1, y0, y1] of apron) lbox('apron', x0, x1, y0, y1, 0, apH);
  // soleira da porta de entrada
  lbox('apron', 2.25, 3.15, 4.70, 4.95, 0, FLOOR_Y - 0.005);

  // ---------------------------------------------------------------- paredes
  const openingsOut = [];
  for (const w of WALLS) {
    const alongX = (w.x1 - w.x0) >= (w.y1 - w.y0);
    const [s0, s1] = alongX ? [w.x0, w.x1] : [w.y0, w.y1];
    const [t0, t1] = alongX ? [w.y0, w.y1] : [w.x0, w.x1];
    const exterior = !!w.ext;
    const isInterior = !exterior;
    // topo: paredes externas até a estrutura do telhado; internas até o forro
    let top;
    if (w.id === 'juncao') top = () => RIDGE_Y - 0.02;
    else if (exterior) top = alongX ? s => roofUnder(s) : () => roofUnder((t0 + t1) / 2);
    else top = () => CEIL_Y;
    // lado de fora: frente (-y), fundos (+y), lateral da sala (-x), lateral dos quartos (+x)
    let outSign = 0;
    if (w.ext === 'frente') outSign = -1;
    else if (w.ext === 'fundos') outSign = 1;
    else if (w.ext === 'lado') outSign = w.x0 < 2 ? -1 : 1;
    else if (w.ext === 'juncao') outSign = -1;
    const matOut = exterior ? 'plaster' : 'interior';
    const matIn = 'interior';
    const ops = (w.openings || []).slice().sort((a, b) => a.a - b.a);
    const breaks = new Set([s0, s1]);
    for (const o of ops) { breaks.add(Math.max(s0, o.a)); breaks.add(Math.min(s1, o.b)); }
    if (alongX && exterior && RIDGE_X > s0 && RIDGE_X < s1) breaks.add(RIDGE_X);
    // a parede da junção é externa só onde o volume dos quartos avança além da sala
    if (w.id === 'juncao') { breaks.add(SALA.y0); breaks.add(SALA.y1); }
    const bs = [...breaks].sort((a, b) => a - b);
    for (let i = 0; i < bs.length - 1; i++) {
      const a = bs[i], b = bs[i + 1];
      if (b - a < 1e-4) continue;
      const mid = (a + b) / 2;
      const op = ops.find(o => mid > o.a && mid < o.b);
      let mo = matOut, mi = matIn;
      if (w.id === 'juncao' && mid > SALA.y0 && mid < SALA.y1) mo = 'interior';
      const ends = exterior ? 'plaster' : 'interior';
      const ta = top(a), tb = top(b);
      if (!op) {
        wallPiece(alongX, a, b, t0, t1, 0, ta, tb, mo, mi, outSign, ends);
        if (true) colliders.push(alongX ? rect(a, b, t0, t1) : rect(t0, t1, a, b));
      } else {
        const sill = FLOOR_Y + op.sill, head = FLOOR_Y + op.head;
        if (op.sill > 0) {
          wallPiece(alongX, a, b, t0, t1, 0, sill, sill, mo, mi, outSign, ends);
          colliders.push(alongX ? rect(a, b, t0, t1) : rect(t0, t1, a, b));
        }
        if (Math.min(ta, tb) > head + 0.005) wallPiece(alongX, a, b, t0, t1, head, ta, tb, mo, mi, outSign, ends);
      }
    }
    for (const o of ops) openingsOut.push({ wall: w, alongX, t0, t1, outSign, ...o });
  }

  // ---------------------------------------------------------------- telhado
  buildRoof(side, X, W, roofUnder, ctx);

  // ---------------------------------------------------------------- esquadrias de alumínio, portas
  for (const o of openingsOut) buildOpening(o, side, X, W, ctx);

  // ---------------------------------------------------------------- arandelas na frente dos quartos
  const sy = QUARTOS.y0 - 0.005;
  for (const sx of [4.33, 5.86]) {
    lbox('sconce', sx - 0.045, sx + 0.045, sy - 0.07, sy, FLOOR_Y + 1.98, FLOOR_Y + 2.16);
    ctx.sconces.push(W(sx, sy - 0.02, FLOOR_Y + 2.07));
  }
  // arandelas dos fundos
  for (const sx of [4.40, 5.94]) {
    const yb = QUARTOS.y1 + 0.005;
    lbox('sconce', sx - 0.045, sx + 0.045, yb, yb + 0.07, FLOOR_Y + 1.98, FLOOR_Y + 2.16);
  }

  // ---------------------------------------------------------------- jardim junto à porta
  lbox('curbWhite', 1.10, 2.22, 4.28, 4.31, 0, 0.09);
  lbox('curbWhite', 1.10, 1.13, 4.31, 4.92, 0, 0.09);
  lbox('pebbles', 1.13, 2.22, 4.31, 4.92, 0, 0.055);
  ctx.plants.push({ kind: 'cordyline', p: W(1.66, 4.62, 0.05), s: 1.0 });
  ctx.plants.push({ kind: 'grass', p: W(1.30, 4.55, 0.05), s: 0.8 });
  ctx.plants.push({ kind: 'grass', p: W(2.02, 4.66, 0.05), s: 0.7 });
  ctx.plantLights.push(W(1.66, 4.40, 0.06));

  // ---------------------------------------------------------------- mobiliário
  buildFurniture(side, X, W, lbox, ctx);

  // retângulos de mobiliário que bloqueiam a caminhada
  for (const f of FURNITURE) {
    if (f.kind === 'tv') continue;
    if (f.cx != null) { const r = f.r || 0.25; colliders.push(rect(f.cx - r, f.cx + r, f.cy - r, f.cy + r)); }
    else colliders.push(rect(f.x0, f.x1, f.y0, f.y1));
  }
  return group;
}

// ---------------------------------------------------------------------------------------------
function buildRoof(side, X, W, roofUnder, ctx) {
  const B = ctx.builder;
  const T = 0.13; // espessura da estrutura (caibro + ripa)
  const slopes = [
    { from: RIDGE_X, to: QUARTOS.x1 + OVERHANG, y0: QUARTOS.y0 - RAKE, y1: QUARTOS.y1 + RAKE },
    { from: RIDGE_X, to: SALA.x0 - OVERHANG, y0: SALA.y0 - RAKE, y1: SALA.y1 + RAKE },
  ];
  const n = new THREE.Vector3();
  for (const s of slopes) {
    const dir = Math.sign(s.to - s.from);
    const under = x => RIDGE_Y - SLOPE * Math.abs(x - RIDGE_X);
    // superfície inferior (forro do beiral) e superior (base das telhas)
    const a = W(s.from, s.y0, under(s.from)), b = W(s.to, s.y0, under(s.to)), c = W(s.to, s.y1, under(s.to)), d = W(s.from, s.y1, under(s.from));
    n.copy(b).sub(a).cross(d.clone().sub(a)).normalize(); if (n.y > 0) n.negate();
    B.quad('soffit', a, b, c, d, n.clone());
    const up = n.clone().negate();
    const lift = v => v.clone().add(new THREE.Vector3(0, T, 0));
    B.quad('underlay', lift(a), lift(b), lift(c), lift(d), up);
    // testeira (fascia) na borda do beiral
    const fa = W(s.to, s.y0 - 0.02, under(s.to) - 0.07), fb = W(s.to, s.y1 + 0.02, under(s.to) - 0.07);
    const ftop = under(s.to) + T + 0.06;
    {
      const p0 = fa.clone(), p1 = fb.clone(), p2 = new THREE.Vector3(fb.x, ftop, fb.z), p3 = new THREE.Vector3(fa.x, ftop, fa.z);
      const out = new THREE.Vector3(dir * side, 0, 0);
      B.quad('fascia', p0, p1, p2, p3, out);
      const inset = out.clone().multiplyScalar(-0.025);
      B.quad('fascia', p0.clone().add(inset), p3.clone().add(inset), p2.clone().add(inset), p1.clone().add(inset), out.clone().negate());
      B.quad('fascia', p0, p0.clone().add(inset), p1.clone().add(inset), p1, new THREE.Vector3(0, -1, 0));
    }
    // testeiras inclinadas nas empenas (frente e fundos)
    for (const [yy, nz] of [[s.y0, 1], [s.y1, -1]]) {
      const zOff = nz * 0.0; // face externa da testeira
      const q0 = W(s.from, yy, under(s.from) - 0.07), q1 = W(s.to, yy, under(s.to) - 0.07);
      const q2 = new THREE.Vector3(q1.x, under(s.to) + T + 0.11, q1.z), q3 = new THREE.Vector3(q0.x, under(s.from) + T + 0.13, q0.z); // cobre o perfil das telhas na empena
      for (const q of [q0, q1, q2, q3]) q.z += zOff;
      B.quad('fascia', q0, q1, q2, q3, new THREE.Vector3(0, 0, nz));
      const back = new THREE.Vector3(0, 0, -nz * 0.025);
      B.quad('fascia', q0.clone().add(back), q3.clone().add(back), q2.clone().add(back), q1.clone().add(back), new THREE.Vector3(0, 0, -nz));
      const bn = new THREE.Vector3(0, -1, 0);
      B.quad('fascia', q0, q1, q1.clone().add(back), q0.clone().add(back), bn);
    }
    // telhas: instâncias ao longo da água
    ctx.roofSlopes.push({ side, dir: dir * side, xFrom: X(s.from), xTo: X(s.to), y0: s.y0, y1: s.y1, base: under, T, W, from: s.from, to: s.to });
  }
  // parede alta da junção acima do forro fica coberta; rufo sobre a cumeeira nos trechos sem a água da sala
  for (const [y0, y1] of [[QUARTOS.y0 - RAKE, SALA.y0 - RAKE], [SALA.y1 + RAKE, QUARTOS.y1 + RAKE]]) {
    const a = W(RIDGE_X - 0.08, y0, RIDGE_Y - 0.25), b = W(RIDGE_X + 0.0, y1, RIDGE_Y + T + 0.08);
    B.box('fascia', new THREE.Vector3(Math.min(a.x, b.x), a.y, Math.min(a.z, b.z)), new THREE.Vector3(Math.max(a.x, b.x), b.y, Math.max(a.z, b.z)));
  }
  ctx.ridges.push({ x: X(RIDGE_X), y0: QUARTOS.y0 - RAKE, y1: QUARTOS.y1 + RAKE, h: RIDGE_Y + T, W });
}

// ---------------------------------------------------------------------------------------------
// Esquadrias: alumínio branco, vidro, persiana de enrolar, porta lambri
function buildOpening(o, side, X, W, ctx) {
  const B = ctx.builder;
  const t = (o.t0 + o.t1) / 2; // meio da parede
  const sill = FLOOR_Y + o.sill, head = FLOOR_Y + o.head;
  const P = (s, tt, h) => o.alongX ? W(s, tt, h) : W(tt, s, h);
  // caixa em coordenadas (s, t, h) da parede
  const sbox = (mat, s0, s1, ta, tb, h0, h1) => {
    const a = P(s0, ta, h0), b = P(s1, tb, h1);
    B.box(mat, new THREE.Vector3(Math.min(a.x, b.x), Math.min(h0, h1), Math.min(a.z, b.z)), new THREE.Vector3(Math.max(a.x, b.x), Math.max(h0, h1), Math.max(a.z, b.z)));
  };
  const fw = 0.045, fd = 0.07;                       // perfil do marco
  const outT = o.outSign < 0 ? o.t0 : o.t1;          // face externa
  const tFace = o.wall.ext ? t + (outT - t) * 0.35 : t; // esquadria um pouco para fora
  const ta = tFace - fd / 2, tb = tFace + fd / 2;
  const frame = (h0, h1) => {
    sbox('alu', o.a, o.a + fw, ta, tb, h0, h1);
    sbox('alu', o.b - fw, o.b, ta, tb, h0, h1);
    sbox('alu', o.a, o.b, ta, tb, h1 - fw, h1);
    if (h0 > FLOOR_Y + 0.01) sbox('alu', o.a, o.b, ta, tb, h0, h0 + fw);
  };
  const glass = (s0, s1, h0, h1, tt) => sbox('glass', s0, s1, tt - 0.004, tt + 0.004, h0, h1);
  // peitoril
  if (o.sill > 0 && o.wall.ext) {
    const out = o.outSign < 0 ? -1 : 1;
    sbox('sill', o.a - 0.04, o.b + 0.04, outT - out * 0.0 - 0.0, outT + out * 0.035, sill - 0.025, sill);
  }

  if (o.kind === 'fixa') {
    frame(sill, head);
    glass(o.a + fw, o.b - fw, sill + fw, head - fw, tFace);
  } else if (o.kind === 'correr') {
    frame(sill, head);
    const mid = (o.a + o.b) / 2;
    sbox('alu', mid - 0.025, mid + 0.025, ta, tb, sill, head);
    glass(o.a + fw, mid, sill + fw, head - fw, tFace - 0.015);
    glass(mid, o.b - fw, sill + fw, head - fw, tFace + 0.015);
  } else if (o.kind === 'basculante') {
    frame(sill, head);
    const n = 3, hh = (head - sill - 2 * fw) / n;
    for (let i = 0; i < n; i++) {
      const h0 = sill + fw + i * hh;
      glass(o.a + fw, o.b - fw, h0 + 0.01, h0 + hh - 0.01, tFace);
      sbox('alu', o.a + fw, o.b - fw, ta, tb, h0 + hh - 0.012, h0 + hh + 0.004);
    }
    sbox('frost', o.a + fw, o.b - fw, tFace - 0.006, tFace - 0.005, sill + fw, head - fw);
  } else if (o.kind === 'persiana') {
    // caixa da persiana integrada no topo do vão e lâminas parcialmente baixadas
    const boxH = 0.17, slatsTo = head - boxH - 0.36;
    sbox('alu', o.a, o.b, o.t0 + 0.005, o.t1 - 0.005, head - boxH, head);
    frame(sill, head - boxH);
    const mid = (o.a + o.b) / 2;
    sbox('alu', mid - 0.025, mid + 0.025, ta, tb, sill, head - boxH);
    glass(o.a + fw, mid, sill + fw, head - boxH - fw, tFace - 0.015);
    glass(mid, o.b - fw, sill + fw, head - boxH - fw, tFace + 0.015);
    // lâminas por fora do vidro
    const out = o.outSign < 0 ? -1 : 1;
    const tl = tFace + out * 0.055;
    sbox('shutter', o.a + 0.03, o.b - 0.03, tl - 0.012, tl + 0.012, slatsTo, head - boxH);
    sbox('alu', o.a + 0.02, o.a + 0.045, tl - 0.02, tl + 0.02, sill, head - boxH);
    sbox('alu', o.b - 0.045, o.b - 0.02, tl - 0.02, tl + 0.02, sill, head - boxH);
    sbox('alu', o.a + 0.03, o.b - 0.03, tl - 0.018, tl + 0.018, slatsTo - 0.03, slatsTo);
  } else if (o.kind === 'entrada' || o.kind === 'interna') {
    const outer = o.kind === 'entrada';
    const jd = outer ? fd : (o.t1 - o.t0) + 0.02;
    const tj0 = outer ? ta : o.t0 - 0.01, tj1 = outer ? tb : o.t1 + 0.01;
    const mat = outer ? 'alu' : 'doorFrame';
    sbox(mat, o.a, o.a + 0.04, tj0, tj1, FLOOR_Y, head);
    sbox(mat, o.b - 0.04, o.b, tj0, tj1, FLOOR_Y, head);
    sbox(mat, o.a, o.b, tj0, tj1, head - 0.04, head);
    void jd;
    // folha da porta num pivô (aberta para dentro). A porta de entrada abre quando alguém se aproxima.
    const leafW = (o.b - o.a) - 0.08, leafH = head - FLOOR_Y - 0.045, leafT = 0.04;
    if (o.kind === 'interna' && (o.b - o.a) > 0.99) return; // passagem sem folha
    const hingeS = o.b - 0.04; // dobradiça junto ao lado maior de s
    const inSign = o.swing || (o.outSign ? -(o.outSign) : 1); // para dentro do ambiente
    const hinge = P(hingeS, tFace + (outer ? 0 : 0), FLOOR_Y + 0.01);
    const pivot = new THREE.Group();
    pivot.position.copy(hinge);
    // geometria da folha em coordenadas locais do pivô: ao longo de s negativo
    const dirS = P(hingeS - 1, tFace, 0).sub(P(hingeS, tFace, 0)).normalize();
    const dirT = P(hingeS, tFace + 1, 0).sub(P(hingeS, tFace, 0)).normalize();
    const leafMat = outer ? ctx.materials.doorAlu : ctx.materials.doorWood;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, leafT), leafMat);
    leaf.castShadow = leaf.receiveShadow = true;
    const basis = new THREE.Matrix4().makeBasis(dirS, new THREE.Vector3(0, 1, 0), dirS.clone().cross(new THREE.Vector3(0, 1, 0)));
    leaf.position.copy(dirS.clone().multiplyScalar(leafW / 2)).add(new THREE.Vector3(0, leafH / 2, 0));
    leaf.quaternion.setFromRotationMatrix(basis);
    pivot.add(leaf);
    // puxador
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, outer ? 0.32 : 0.12, 0.09), ctx.materials.handle);
    handle.position.copy(dirS.clone().multiplyScalar(leafW - 0.08)).add(new THREE.Vector3(0, outer ? 1.05 : 1.0, 0));
    pivot.add(handle);
    // abertura: gira em torno de Y para dentro
    const inDir = dirT.clone().multiplyScalar(inSign);
    const sgn = Math.sign(dirS.clone().cross(inDir).y) || 1;
    const openAngle = (outer ? 1.35 : 1.5) * sgn;
    pivot.userData = { open: outer ? 0 : 1, target: outer ? 0 : 1, openAngle, auto: outer, center: P((o.a + o.b) / 2, tFace, 0) };
    pivot.rotation.y = pivot.userData.open * openAngle;
    ctx.group.add(pivot);
    ctx.doors.push(pivot);
  }
}

// ---------------------------------------------------------------------------------------------
function buildFurniture(side, X, W, lbox, ctx) {
  const F = FLOOR_Y;
  for (const f of FURNITURE) {
    switch (f.kind) {
      case 'sofa': {
        lbox('fabric', f.x0, f.x1, f.y0, f.y1, F, F + 0.42);
        lbox('fabric', f.x0, f.x0 + 0.18, f.y0, f.y1, F + 0.42, F + 0.82);
        lbox('fabric', f.x0, f.x1, f.y0, f.y0 + 0.16, F + 0.42, F + 0.62);
        lbox('fabric', f.x0, f.x1, f.y1 - 0.16, f.y1, F + 0.42, F + 0.62);
        lbox('cushion', f.x0 + 0.2, f.x1 - 0.04, f.y0 + 0.18, (f.y0 + f.y1) / 2 - 0.01, F + 0.42, F + 0.50);
        lbox('cushion', f.x0 + 0.2, f.x1 - 0.04, (f.y0 + f.y1) / 2 + 0.01, f.y1 - 0.18, F + 0.42, F + 0.50);
        break;
      }
      case 'rack': lbox('wood', f.x0, f.x1, f.y0, f.y1, F + 0.12, F + f.h); break;
      case 'tv': lbox('tv', f.x0 - 0.02, f.x1, f.y0, f.y1, F + f.z0, F + f.z1); break;
      case 'bancada': {
        lbox('cabinet', f.x0, f.x1, f.y0, f.y1, F, F + 0.86);
        lbox('counter', f.x0, f.x1, f.y0, f.y1, F + 0.86, F + 0.90);
        break;
      }
      case 'geladeira': lbox('steel', f.x0, f.x1, f.y0, f.y1, F, F + 1.78); break;
      case 'mesa': {
        const c = W(f.cx, f.cy, 0);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(f.r, f.r, 0.035, 40), ctx.materials.wood);
        top.position.set(c.x, F + 0.75, c.z); top.castShadow = top.receiveShadow = true; ctx.group.add(top);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.74, 16), ctx.materials.steelDark);
        leg.position.set(c.x, F + 0.37, c.z); leg.castShadow = true; ctx.group.add(leg);
        for (const [dx, dy] of [[0, -0.55], [0, 0.55]]) {
          lbox('wood', f.cx + dx - 0.2, f.cx + dx + 0.2, f.cy + dy - 0.2, f.cy + dy + 0.2, F + 0.43, F + 0.47);
          lbox('wood', f.cx + dx - 0.2, f.cx + dx + 0.2, f.cy + dy + (dy < 0 ? -0.2 : 0.17), f.cy + dy + (dy < 0 ? -0.17 : 0.2), F + 0.47, F + 0.88);
          lbox('steelDark', f.cx + dx - 0.02, f.cx + dx + 0.02, f.cy + dy - 0.02, f.cy + dy + 0.02, F, F + 0.43);
        }
        break;
      }
      case 'cama': {
        lbox('wood', f.x0, f.x1, f.y0, f.y1, F + 0.08, F + 0.32);
        lbox('linen', f.x0 + 0.02, f.x1 - 0.02, f.y0 + 0.02, f.y1 - 0.02, F + 0.32, F + 0.52);
        lbox('throw', f.x0 + 0.05, f.x0 + 0.65, f.y0 - 0.005, f.y1 + 0.005, F + 0.36, F + 0.535);
        // cabeceira e travesseiros do lado +x
        lbox('wood', f.x1 - 0.06, f.x1, f.y0 - 0.02, f.y1 + 0.02, F, F + 1.05);
        const pw = (f.y1 - f.y0 - 0.12) / (f.casal ? 2 : 1);
        for (let i = 0; i < (f.casal ? 2 : 1); i++) {
          const yy = f.y0 + 0.06 + i * pw;
          lbox('pillow', f.x1 - 0.5, f.x1 - 0.1, yy + 0.03, yy + pw - 0.03, F + 0.52, F + 0.66);
        }
        // criados-mudos
        if (f.casal) lbox('wood', f.x1 - 0.42, f.x1 - 0.02, f.y0 - 0.48, f.y0 - 0.03, F, F + 0.5);
        break;
      }
      case 'armario': {
        lbox('wardrobe', f.x0, f.x1, f.y0, f.y1, F, F + 2.20);
        const n = Math.max(2, Math.round((f.x1 - f.x0) / 0.55));
        for (let i = 1; i < n; i++) {
          const x = f.x0 + (f.x1 - f.x0) * i / n;
          lbox('steelDark', x - 0.004, x + 0.004, f.y0 - 0.004, f.y0, F + 0.05, F + 2.15);
          lbox('steel', x - 0.03, x - 0.012, f.y0 - 0.02, f.y0, F + 0.95, F + 1.25);
        }
        break;
      }
      case 'vaso': {
        const c = W(f.cx, f.cy, 0);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.40, 28), ctx.materials.ceramic);
        bowl.scale.set(1, 1, 1.25); bowl.position.set(c.x, F + 0.2, c.z - 0.0); bowl.castShadow = true; ctx.group.add(bowl);
        lbox('ceramic', f.cx - 0.18, f.cx + 0.18, f.cy + 0.08, f.cy + 0.26, F + 0.40, F + 0.78);
        break;
      }
      case 'box': {
        lbox('glass', f.x0, f.x0 + 0.01, f.y0, f.y1, F + 0.02, F + 1.95);
        lbox('glass', f.x0, f.x1, f.y0, f.y0 + 0.01, F + 0.02, F + 1.95);
        lbox('alu', f.x0, f.x0 + 0.02, f.y0, f.y0 + 0.02, F, F + 1.97);
        lbox('wallTile', f.x0 + 0.01, f.x1, f.y0 + 0.01, f.y1, F, F + 0.03);
        lbox('steel', f.x1 - 0.20, f.x1 - 0.02, (f.y0 + f.y1) / 2 - 0.09, (f.y0 + f.y1) / 2 + 0.09, F + 2.02, F + 2.04);
        break;
      }
      case 'pia': {
        lbox('cabinet', f.x0, f.x1, f.y0, f.y1, F + 0.35, F + 0.80);
        lbox('counter', f.x0, f.x1, f.y0, f.y1, F + 0.80, F + 0.84);
        lbox('mirror', f.x1 - 0.012, f.x1 - 0.005, f.y0 + 0.02, f.y1 - 0.02, F + 1.12, F + 1.40);
        break;
      }
    }
  }
}
