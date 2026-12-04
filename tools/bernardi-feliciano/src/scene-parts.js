// Partes do cenário compartilhadas entre a visita 3D e o exportador para o Blender.
import * as THREE from 'three';
import { LOT } from './plan.js';
import { toWorld, ORIGIN } from './build-houses.js';

export function buildSite(B, ctx) {
  const W = (x, y, h) => toWorld(x, y, h);
  const lbox = (mat, x0, x1, y0, y1, h0, h1, faces) => {
    const a = W(x0, y0, h0), b = W(x1, y1, h1);
    B.box(mat, new THREE.Vector3(Math.min(a.x, b.x), h0, Math.min(a.z, b.z)), new THREE.Vector3(Math.max(a.x, b.x), h1, Math.max(a.z, b.z)), faces);
  };
  const top = { px: 'curb', nx: 'curb', pz: 'curb', nz: 'curb', py: 'groundGrass', ny: 'none' };
  // quadras (topo em 0, meio-fio de 15 cm sobre a rua)
  lbox('groundGrass', -2.5, 70, -2.5, 70, -0.15, 0, top);   // quadra do lote
  lbox('groundGrass', -70, 70, -80, -10.5, -0.15, 0, top);  // do outro lado da Rua Taquari
  lbox('groundGrass', -80, -9.5, -2.5, 70, -0.15, 0, top);  // do outro lado da Rua Carlos Schuler
  // ruas de paralelepípedo
  lbox('street', -80, 70, -10.5, -2.5, -0.17, -0.15, { py: 'street', ny: 'none', px: 'none', nx: 'none', pz: 'none', nz: 'none' });
  lbox('street', -9.5, -2.5, -2.5, 70, -0.17, -0.15, { py: 'street', ny: 'none', px: 'none', nx: 'none', pz: 'none', nz: 'none' });
  // calçadas: faixa pavimentada e faixa de grama junto ao meio-fio
  const walkTop = { py: 'paving', ny: 'none' };
  lbox('paving', -1.6, 70, -1.6, 0, 0, 0.012, walkTop);       // Rua Taquari, lado do lote
  lbox('paving', -1.6, 0, 0, 70, 0, 0.012, walkTop);           // Rua Carlos Schuler, lado do lote
  lbox('paving', -70, 70, -13.2, -11.4, 0, 0.012, walkTop);    // em frente, Rua Taquari
  lbox('paving', -12.2, -10.4, -2.5, 70, 0, 0.012, walkTop);   // em frente, Rua Carlos Schuler
  lbox('paving', -80, -9.5, -1.6, -0.0, 0, 0.012, walkTop);    // esquina oposta, Rua Taquari
  // gramado do lote
  lbox('lawn', 0, LOT.front, 0, 14.05, 0, 0.008, { py: 'lawn', ny: 'none', px: 'none', nx: 'none', pz: 'none', nz: 'none' });
  // muros na lateral direita e nos fundos (1,80 m), com capa
  lbox('siteWall', 15.15, 15.30, 0, 14.07, 0, 1.8);
  lbox('siteWall', 0, 15.30, 14.0, 14.15, 0, 1.8);
  lbox('fascia', 15.12, 15.33, 0, 14.07, 1.8, 1.84);
  lbox('fascia', 0, 15.33, 13.97, 14.18, 1.8, 1.84);
  // divisa entre as unidades: guia baixa no gramado
  lbox('apron', LOT.divide - 0.04, LOT.divide + 0.04, 0, 14.0, 0, 0.035);
  ctx.lawnRects = [[0, LOT.front, 0, 14.0]];
}

export function buildTiles(ctx, target, mat, capMat, rnd) {
  // telha de barro: capa e canal em uma peça (perfil "portuguesa"), 21 × 40 cm, 33,5 cm de galga
  const w = 0.21, L = 0.40, e = 0.335;
  const prof = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const u = i / N * w;
    const h = u < 0.09 ? 0.046 * Math.sin(Math.PI * u / 0.09) : -0.008 * Math.sin(Math.PI * (u - 0.09) / 0.12);
    prof.push([u, h]);
  }
  const pos = [], idx = [];
  const ring = (v, dz) => prof.forEach(([u, h]) => pos.push(u, v, h + dz));
  ring(0, 0); ring(L, 0); ring(L, -0.02);
  const n1 = N + 1;
  for (let i = 0; i < N; i++) {
    idx.push(i, i + n1, i + 1, i + 1, i + n1, i + n1 + 1);
    idx.push(n1 + i, 2 * n1 + i, n1 + i + 1, n1 + i + 1, 2 * n1 + i, 2 * n1 + i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const mats = [];
  let count = 0;
  const slopes = ctx.roofSlopes;
  for (const s of slopes) {
    const run = Math.abs(s.to - s.from), len = run * Math.hypot(1, 0.47);
    s.rows = Math.round((len + 0.06 - L + 0.02) / e) + 1; s.cols = Math.round((s.y1 - s.y0) / w);
    s.e = (len + 0.06 - L + 0.02) / (s.rows - 1); // galga ajustada: a última fiada termina 6 cm além da testeira
    count += s.rows * s.cols;
  }
  const mesh = new THREE.InstancedMesh(g, mat, count);
  mesh.name = 'tiles';
  mesh.castShadow = mesh.receiveShadow = true;
  const m4 = new THREE.Matrix4(), rot = new THREE.Matrix4(), tilt = new THREE.Matrix4().makeRotationX(Math.atan2(0.022, L));
  const col = new THREE.Color(), jit = new THREE.Matrix4(), eul = new THREE.Euler();
  let k = 0;
  for (const s of slopes) {
    const dirW = s.dir; // sentido do caimento em X do mundo
    const down = new THREE.Vector3(dirW, -0.47, 0).normalize();
    const normal = new THREE.Vector3(0.47 * dirW, 1, 0).normalize();
    const across = down.clone().cross(normal); // x × y = z → (across, down, normal) destro
    rot.makeBasis(across, down, normal);
    const ridgeTop = s.W(s.from, 0, s.base(s.from) + s.T + 0.012);
    for (let r = 0; r < s.rows; r++) {
      for (let c = 0; c < s.cols; c++) {
        // origem da peça: começa na cumeeira e desce; colunas ao longo do eixo do lote
        const v = r * s.e - 0.02;
        const yLot = s.y0 + 0.02 + c * (s.y1 - s.y0 - 0.04) / s.cols; // telhas recuadas 2 cm das testeiras
        const zWorld = ORIGIN.y - yLot;
        const base = new THREE.Vector3(ridgeTop.x, ridgeTop.y, zWorld).addScaledVector(down, v);
        // ajusta a coluna para o eixo "across" (que aponta em ±Z)
        const shift = across.z > 0 ? 0 : 0;
        void shift;
        jit.makeRotationFromEuler(eul.set((rnd() - 0.5) * 0.018, (rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.02));
        m4.copy(rot).multiply(tilt).multiply(jit).setPosition(base.x, base.y + (rnd() - 0.5) * 0.004, across.z > 0 ? zWorld - w : zWorld);
        mesh.setMatrixAt(k, m4);
        const t = 0.9 + 0.16 * rnd(), warm = rnd();
        col.setRGB((0.70 + 0.07 * warm) * t, (0.31 + 0.05 * warm) * t, (0.19 + 0.03 * warm) * t, THREE.SRGBColorSpace);
        mesh.setColorAt(k, col);
        k++;
      }
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  target.add(mesh);
  // cumeeiras
  const capG = new THREE.CylinderGeometry(0.125, 0.125, 0.42, 14, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
  const capCount = r => Math.floor((r.y1 - r.y0 - 0.42) / 0.36) + 1; // cumeeira não passa da empena
  let nc = 0; for (const r of ctx.ridges) nc += capCount(r);
  const caps = new THREE.InstancedMesh(capG, capMat, nc);
  caps.name = 'ridgecaps';
  caps.castShadow = caps.receiveShadow = true;
  let j = 0;
  for (const r of ctx.ridges) {
    const n = capCount(r), span = (n - 1) * 0.36, start = (r.y0 + r.y1) / 2 - span / 2;
    for (let i = 0; i < n; i++) {
      const y = start + i * 0.36;
      m4.makeRotationZ(0).setPosition(r.x - ORIGIN.x, r.h + 0.05, ORIGIN.y - y);
      caps.setMatrixAt(j++, m4);
    }
  }
  caps.instanceMatrix.needsUpdate = true;
  target.add(caps);
}

export function buildPlants(ctx, target, M, rnd) {
  const leafG = [], leafC = [];
  const push = (a, b, c, color) => { leafG.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) leafC.push(color.r, color.g, color.b); };
  const col = new THREE.Color();
  for (const p of ctx.plants) {
    const n = p.kind === 'cordyline' ? 22 : 46;
    for (let i = 0; i < n; i++) {
      const ang = rnd() * Math.PI * 2, lean = p.kind === 'cordyline' ? 0.35 + rnd() * 0.75 : 0.12 + rnd() * 0.35;
      const len = (p.kind === 'cordyline' ? 0.42 + rnd() * 0.25 : 0.3 + rnd() * 0.28) * p.s;
      const wid = p.kind === 'cordyline' ? 0.045 : 0.008;
      const base = new THREE.Vector3(p.p.x + (rnd() - 0.5) * 0.06, p.p.y + (p.kind === 'cordyline' ? 0.18 : 0), p.p.z + (rnd() - 0.5) * 0.06);
      const dir = new THREE.Vector3(Math.cos(ang) * Math.sin(lean), Math.cos(lean), Math.sin(ang) * Math.sin(lean));
      const side = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(wid);
      const mid = base.clone().addScaledVector(dir, len * 0.5); mid.y += 0.02;
      const tip = base.clone().addScaledVector(dir, len); tip.y -= p.kind === 'cordyline' ? len * 0.18 : len * 0.1;
      if (p.kind === 'cordyline') col.setHSL(0.97 + rnd() * 0.03, 0.55 + rnd() * 0.2, 0.22 + rnd() * 0.12);
      else col.setHSL(0.2 + rnd() * 0.06, 0.35 + rnd() * 0.2, 0.28 + rnd() * 0.14);
      const a1 = mid.clone().add(side), a2 = mid.clone().sub(side);
      push(base.toArray(), a1.toArray(), tip.toArray(), col);
      push(base.toArray(), tip.toArray(), a2.toArray(), col);
    }
    if (p.kind === 'cordyline') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.2, 8), M.wood);
      trunk.position.set(p.p.x, p.p.y + 0.1, p.p.z); target.add(trunk);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(leafG, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(leafC, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  target.add(mesh);
}

