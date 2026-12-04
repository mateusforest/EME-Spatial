// Exporta as duas casas e o lote (mesma geometria da visita 3D) para GLB, mais as direções reais do sol,
// para renderizar no Blender:  node tools/bernardi-feliciano/export-blender.mjs <pasta de saída>
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MeshBuilder, buildHouse } from './src/build-houses.js';
import { buildSite, buildTiles, buildPlants } from './src/scene-parts.js';
import { sunPosition, localToUtcMs, sunTimes } from './src/solar.js';

// FileReader mínimo para o GLTFExporter rodar no Node
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then(b => { this.result = b; this.onloadend?.(); this.onload?.({ target: this }); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then(b => { this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(b).toString('base64')}`; this.onloadend?.(); this.onload?.({ target: this }); }); }
};

const out = resolve(process.argv[2] || 'render-out');
mkdirSync(out, { recursive: true });

// materiais simples nomeados; o Blender troca cada um pelo material realista de mesmo nome
const cache = new Map();
const M = new Proxy({}, { get: (_, name) => {
  if (typeof name !== 'string') return undefined;
  if (!cache.has(name)) { const m = new THREE.MeshStandardMaterial({ color: 0xcccccc }); m.name = name; cache.set(name, m); }
  return cache.get(name);
} });

let seed = 7;
const rnd = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;

const scene = new THREE.Scene();
const world = new THREE.Group(); world.name = 'projeto'; scene.add(world);
const builder = new MeshBuilder();
const ctx = { builder, group: world, materials: M, colliders: [], doors: [], sconces: [], plants: [], plantLights: [], roofSlopes: [], ridges: [] };
buildHouse(1, M, ctx);
buildHouse(-1, M, ctx);
buildSite(builder, ctx);
builder.build(M, world);
const tileHolder = new THREE.Group();
buildTiles(ctx, tileHolder, M.tile, M.ridgecap, rnd);
buildPlants(ctx, world, M, rnd);
world.children.forEach(o => { if (o.isMesh && o.material && !o.material.name) o.material.name = 'plant'; });

// instâncias de telha e cumeeira viram malhas únicas, com a cor de cada peça nos vértices
for (const inst of tileHolder.children) {
  const g = inst.geometry.index ? inst.geometry.toNonIndexed() : inst.geometry;
  const n = g.attributes.position.count, pos = [], nor = [], col = [];
  const m4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color(1, 1, 1);
  if (!g.attributes.normal) g.computeVertexNormals();
  for (let i = 0; i < inst.count; i++) {
    inst.getMatrixAt(i, m4); nm.getNormalMatrix(m4);
    if (inst.instanceColor) inst.getColorAt(i, c);
    for (let k = 0; k < n; k++) {
      v.fromBufferAttribute(g.attributes.position, k).applyMatrix4(m4); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(g.attributes.normal, k).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b);
    }
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  mg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  mg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(mg, inst.material);
  mesh.name = inst.material.name;
  world.add(mesh);
}
// portas: grava o ângulo de abertura usado nas imagens (fechadas, como no render do cliente)
for (const d of ctx.doors) { if (d.userData.auto) d.rotation.y = 0; }

const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
writeFileSync(resolve(out, 'bernardi-feliciano.glb'), Buffer.from(glb));

// sol real no endereço para cada imagem (direção no sistema do Blender: X = X, Y = -Z, Z = Y do three)
const AZ_X = 123.2 * Math.PI / 180, AZ_IN = 33.1 * Math.PI / 180;
const NORTH = [Math.cos(-AZ_X), -Math.cos(-AZ_IN)], EAST = [Math.cos(Math.PI / 2 - AZ_X), -Math.cos(Math.PI / 2 - AZ_IN)];
const moments = {
  esquina: [2026, 12, 8, 17.0],
  frente: [2026, 12, 8, 16.2],
  aerea: [2026, 12, 8, 10.3],
  quintal: [2027, 4, 15, 10.0],
  entardecer: [2026, 12, 8, 19.55],
  sala: [2026, 12, 8, 16.6],
};
const sun = {};
for (const [k, [y, m, d, h]] of Object.entries(moments)) {
  const p = sunPosition(localToUtcMs(y, m, d, h));
  const a = p.azimuth * Math.PI / 180, e = p.elevation * Math.PI / 180;
  const tx = EAST[0] * Math.sin(a) + NORTH[0] * Math.cos(a), tz = EAST[1] * Math.sin(a) + NORTH[1] * Math.cos(a);
  sun[k] = { date: `${d}/${m}/${y}`, hour: h, azimuth: p.azimuth, elevation: p.elevation, dir: [tx * Math.cos(e), -tz * Math.cos(e), Math.sin(e)], sunset: sunTimes(y, m, d).sunset };
}
sun.north = [NORTH[0], -NORTH[1], 0];
sun.sconces = ctx.sconces.map(v => [v.x, -v.z, v.y]);
sun.plants = ctx.plantLights.map(v => [v.x, -v.z, v.y]);
writeFileSync(resolve(out, 'sun.json'), JSON.stringify(sun, null, 1));
console.log('ok', out, Object.keys(sun).join(', '), [...cache.keys()].join(' '));
