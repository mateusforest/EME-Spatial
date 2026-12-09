// Torre do Residencial Atlântico, montada a partir da planta do pavimento tipo (finais 01 e 02).
// Medidas em metros. x atravessa o prédio (0 = eixo de simetria entre os finais 01 e 02),
// z vai da frente (z = 0, voltada para o mar, a leste) para os fundos; y para cima.
// A planta foi lida da imagem divulgada (47 px por metro, aproximado): as medidas são ilustrativas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const H_TERREO = 4.2, H_LAZER = 4.2, H_TIPO = 3.06, H_DUPLEX = 3.3, N_TIPO = 11;
export const Y_LAZER = H_TERREO;
export const Y_TIPO0 = H_TERREO + H_LAZER;
export const Y_DUPLEX = Y_TIPO0 + N_TIPO * H_TIPO; // 42,06
export const Y_TOPO = Y_DUPLEX + 2 * H_DUPLEX; // 48,66
// andares: 1..11 tipo, 12 e 13 cobertura duplex (piso inferior e superior)
export function floorY(n) { return n <= N_TIPO ? Y_TIPO0 + (n - 1) * H_TIPO : Y_DUPLEX + (n - N_TIPO - 1) * H_DUPLEX; }
export function floorH(n) { return n <= N_TIPO ? H_TIPO : H_DUPLEX; }

// curva da lateral (borda da laje), da frente para os fundos
const SIDE = [[8.1, 0], [7.75, 3], [7.5, 6], [7.4, 9], [7.45, 12], [7.75, 15], [8.3, 17.3], [8.9, 19]];
const sideCurve = new THREE.CatmullRomCurve3(SIDE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
export function sideX(z) { // x da borda da laje na cota z (0..19)
  let best = SIDE[0][0], bd = 1e9;
  for (let i = 0; i <= 120; i++) { const p = sideCurve.getPoint(i / 120); const d = Math.abs(p.z - z); if (d < bd) { bd = d; best = p.x; } }
  return best;
}
function sidePts(z0, z1, inset = 0, n = 10) { const o = []; for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; o.push([sideX(z) - inset, z]); } return o; }

// borda da laje, metade direita (x >= 0), da frente-centro aos fundos-centro
export function plateHalf() {
  return [[0, 0.62], [3.6, 0.62], [3.6, 0], ...sidePts(0, 19, 0, 16), [7.6, 19], [7.6, 22.4], [4.1, 22.4], [4.1, 23.45], [2.2, 23.75], [0, 23.8]];
}
const mirror = half => [...half, ...half.slice().reverse().map(([x, z]) => [-x, z])].filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
export const PLATE = mirror(plateHalf());

// vedação do pavimento tipo, metade direita; cada ponto diz o tipo do trecho que começa nele
// curtain = pano de vidro do living; door = esquadria de piso a teto para a sacada; wall = parede com janelas; white = requadro branco
function enclosureHalf() {
  const side = sidePts(3, 12, 0.22, 6).map(p => ({ p, t: 'wall' }));
  return [
    { p: [0, 0.4], t: 'curtain' }, { p: [3.6, 0.4], t: 'white' }, { p: [3.6, 3.0], t: 'door' },
    ...side.slice(0, -1), { p: side[side.length - 1].p, t: 'white' },
    { p: [6.85, 12], t: 'door' }, { p: [6.85, 19], t: 'white' }, { p: [7.42, 19], t: 'wall' },
    { p: [7.42, 22.2], t: 'wall' }, { p: [4.1, 22.2], t: 'door' }, { p: [0, 22.2], t: 'end' },
  ];
}
function enclosure(half) { // contorno fechado com tipos, espelhando a metade
  const right = half.slice(0, -1);
  const left = half.slice(1).reverse().map((s, i, arr) => ({ p: [-s.p[0], s.p[1]], t: i + 1 < arr.length ? half[half.length - 2 - i].t : 'curtain' }));
  // o tipo de cada trecho espelhado é o do trecho original correspondente
  const out = [...right, ...left];
  return out;
}
export const ENCLOSURE = enclosure(enclosureHalf());

// ---------- utilidades de geometria ----------
function inside(pt, poly) {
  let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (((zi > pt[1]) !== (zj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - zi) / (zj - zi) + xi)) c = !c;
  } return c;
}
function slab(poly, y, thick) {
  const s = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return g;
}
// quadrilátero vertical de (x0,z0) a (x1,z1), de y0 a y1, com normal n
function vquad(x0, z0, x1, z1, y0, y1, nx, nz, off = 0) {
  const ox = nx * off, oz = nz * off;
  const g = new THREE.BufferGeometry();
  const p = [x0 + ox, y0, z0 + oz, x1 + ox, y0, z1 + oz, x1 + ox, y1, z1 + oz, x0 + ox, y1, z0 + oz];
  const len = Math.hypot(x1 - x0, z1 - z0), h = y1 - y0;
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, len, 0, len, h, 0, h], 2));
  // ordem dos vértices conforme a normal, para a face da frente apontar para fora
  const cross = (x1 - x0) * nz - (z1 - z0) * nx; // >0: (x0->x1) com normal à direita
  g.setIndex(cross > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
  return g;
}
function box(w, h, d, x, y, z, ry = 0) { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; }
function outward(a, b, poly) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
  let nx = dz / L, nz = -dx / L;
  const m = [(a[0] + b[0]) / 2 + nx * 0.05, (a[1] + b[1]) / 2 + nz * 0.05];
  if (inside(m, poly)) { nx = -nx; nz = -nz; }
  return [nx, nz];
}

// ---------- materiais ----------
export function makeMaterials() {
  const M = {
    white: new THREE.MeshStandardMaterial({ color: 0xeee9e1, roughness: 0.62 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x4a4039, roughness: 0.78 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.6 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x454846, roughness: 0.36, metalness: 0.56 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x566675, roughness: 0.075, metalness: 0.42, envMapIntensity: 2.3, emissive: 0xffc98a, emissiveIntensity: 0, specularIntensity: 1 }),
    glassLit: new THREE.MeshPhysicalMaterial({ color: 0x566675, roughness: 0.075, metalness: 0.42, envMapIntensity: 2.3, emissive: 0xffc98a, emissiveIntensity: 0, specularIntensity: 1 }),
    glassWarm: new THREE.MeshPhysicalMaterial({ color: 0x566675, roughness: 0.075, metalness: 0.42, envMapIntensity: 2.3, emissive: 0xffb877, emissiveIntensity: 0, specularIntensity: 1 }),
    railTop: new THREE.MeshStandardMaterial({ color: 0xc9c6c0, roughness: 0.35, metalness: 0.7 }),
    rail: new THREE.MeshPhysicalMaterial({ color: 0x9aaab0, roughness: 0.095, metalness: 0, transparent: true, opacity: 0.45, envMapIntensity: 1.45, depthWrite: false, side: THREE.DoubleSide }),
    soffit: new THREE.MeshStandardMaterial({ color: 0xd8c6ab, roughness: 0.7, emissive: 0xffc38a, emissiveIntensity: 0 }),
    led: new THREE.MeshBasicMaterial({ color: 0xffe2b8 }),
    downlight: new THREE.MeshBasicMaterial({ color: 0xfff1d6 }),
    pool: new THREE.MeshPhysicalMaterial({ color: 0x4b9c98, roughness: 0.12, metalness: 0, envMapIntensity: 1.0, emissive: 0x2fd0e6, emissiveIntensity: 0 }),
    deck: new THREE.MeshStandardMaterial({ color: 0x9a7556, roughness: 0.8 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x8d877f, roughness: 0.9 }),
    foliage: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: THREE.DoubleSide }),
    garden: new THREE.MeshStandardMaterial({ color: 0x47573a, roughness: 0.95 }),
    highlight: new THREE.MeshBasicMaterial({ color: 0xd9b27c, transparent: true, opacity: 0.9, depthWrite: false }),
  };
  M.pool.userData.tempo = { value: 0 };
  M.pool.onBeforeCompile = sh => {
    sh.uniforms.uTempo = M.pool.userData.tempo;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPiscina;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiscina = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTempo; varying vec3 vPiscina;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 refracao = 0.012 * vec2(sin(vPiscina.z*7.0+uTempo*0.9), cos(vPiscina.x*5.0-uTempo*0.72));
        vec2 rejunte = abs(fract((vPiscina.xz+refracao)/0.14)-0.5);
        float AA = max(fwidth(vPiscina.x),fwidth(vPiscina.z))/0.14;
        float grade = smoothstep(0.44,0.49+AA,max(rejunte.x,rejunte.y))*(1.0-smoothstep(0.12,0.7,AA));
        float caustica = sin(vPiscina.z*5.3+uTempo*.84+sin(vPiscina.x*3.1-uTempo*.56))
                       + sin(vPiscina.x*5.1-uTempo*.62+cos(vPiscina.z*2.7+uTempo*.5));
        diffuseColor.rgb *= (0.94+0.13*smoothstep(0.85,1.85,caustica))*(1.0-0.16*grade);
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 onda = vec2(sin(vPiscina.x*8.0 + vPiscina.z*3.4 + uTempo*1.2),
                         cos(vPiscina.z*7.3 - vPiscina.x*4.2 - uTempo));
        float nivel = 1.0-smoothstep(0.02,0.20,max(fwidth(vPiscina.x),fwidth(vPiscina.z)));
        normal = normalize(normal + mat3(viewMatrix)*vec3(onda.x,0.,onda.y)*0.032*nivel);
      `);
  };
  M.deck.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDeck;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeck = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDeck;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float tabua = vDeck.x/0.145;
        float borda = min(fract(tabua),1.-fract(tabua));
        float pixel = max(fwidth(tabua),0.003);
        float junta = (1.-smoothstep(0.006,0.013+pixel,borda))*(1.-smoothstep(0.15,0.8,pixel));
        float tom = fract(sin(mod(floor(tabua)*31.73,6.28318))*917.5);
        diffuseColor.rgb *= (0.86+0.20*tom)*(1.-0.34*junta);
      `);
  };
  M.stone.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPedra;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPedra = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPedra;
      float grao(vec2 p) { return fract(sin(mod(dot(p, vec2(37.17, 91.93)), 6.2831)) * 4375.5453); }
      float ruidoMineral(vec2 p) {
        vec2 i = floor(p), t = fract(p);
        t = t*t*(3.0-2.0*t);
        return mix(mix(grao(i), grao(i+vec2(1,0)), t.x),
                   mix(grao(i+vec2(0,1)), grao(i+1.0), t.x), t.y);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 uv = vec2(vPedra.x + 0.48*vPedra.z, vPedra.y);
        vec2 p = uv * vec2(2.2, 2.8);
        p += 0.37 * vec2(ruidoMineral(3.1*p), ruidoMineral(2.7*p+13.1));
        float primeira = 9.0, segunda = 9.0, tonalidade = 0.0;
        for (int j=-1; j<=1; j++) for (int i=-1; i<=1; i++) {
          vec2 celula = floor(p) + vec2(float(i),float(j));
          vec2 amostra = celula + 0.09 + 0.82 * vec2(grao(celula),grao(celula+47.3));
          float d = length(amostra-p);
          if (d < primeira) { segunda=primeira; primeira=d; tonalidade=grao(celula+23.8); }
          else { segunda=min(segunda,d); }
        }
        float borda = segunda-primeira;
        float junta = 1.0-smoothstep(0.0,0.035+fwidth(borda),borda);
        float naParede = (1.0 - smoothstep(0.06,0.14,abs(vPedra.z+0.8))) * step(vPedra.x,-0.08);
        diffuseColor.rgb *= mix(vec3(1.0),vec3(0.72,0.61,0.52),naParede);
        float veio = ruidoMineral(uv*vec2(6.1,9.7)+2.4*ruidoMineral(p*3.0));
        float granulo = (ruidoMineral(uv*58.0)-0.5)*(1.0-smoothstep(0.15,0.9,length(fwidth(uv))*58.0));
        diffuseColor.rgb *= vec3(1.04,0.98,0.9)*(0.69 + 0.26*tonalidade + 0.36*veio + 0.19*granulo - junta*0.12);
      `);
  };
  // Irradiância de uma linha finita sob a testeira. A integral cobre o comprimento
  // inteiro e cai suavemente nas extremidades, inclusive nas folhas à frente do muro.
  const intensidadeFita = { value: 0 };
  for (const m of [M.stone, M.foliage]) {
    m.userData.intensidadeFita = intensidadeFita;
    const anterior = m.onBeforeCompile;
    m.onBeforeCompile = function(sh, renderer) {
      anterior.call(this, sh, renderer);
      sh.uniforms.intensidadeFita = intensidadeFita;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFita;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFita = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float intensidadeFita; varying vec3 vFita;')
        .replace('#include <opaque_fragment>', `vec2 dyz = vec2(2.52,-1.35) - vFita.yz;
          float d = max(0.18, length(dyz));
          float linha = (atan((-0.24-vFita.x)/d) - atan((-10.42-vFita.x)/d)) / d;
          vec3 direcao = vec3(clamp(vFita.x,-10.42,-0.24)-vFita.x, dyz);
          float incidencia = max(0.0, dot(normal, normalize(mat3(viewMatrix) * direcao)));
          float recuo = smoothstep(0.0,0.18,dyz.x);
          outgoingLight += diffuseColor.rgb * vec3(1.0,0.43,0.17) * intensidadeFita * linha * incidencia * recuo;
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'fita-' + m.uuid;
  }
  // Distribuição dos embutidos nos forros frontais, no mesmo referencial das sacadas.
  M.soffit.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vForro;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvForro = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vForro;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 local = vec2(abs(vForro.x), vForro.z);
        float alcance = distance(local, vec2(5.8,1.5));
        float aceso = smoothstep(0.2,0.8,fract(sin(floor(vForro.y/3.06)*17.7+sign(vForro.x)*3.2)*437.51));
        totalEmissiveRadiance *= 0.13 + (0.35 + 1.8*aceso)*exp(-0.64*alcance*alcance);
      `);
  };
  // vidro aceso: a luz de dentro é mais forte perto do teto e cai em direção ao piso
  for (const m of [M.glass, M.glassLit, M.glassWarm]) m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
varying float vGy; varying float vGx;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vGy = uv.y; vGx = uv.x;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vGy; varying float vGx;`)
      .replace('#include <opaque_fragment>', `#if NUM_HEMI_LIGHTS > 0
      vec3 reflexo = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float ceu = smoothstep(-0.22, 0.44, reflexo.y);
      float painel = fract(sin(dot(floor(vec2(vGx/1.2, vGy/1.55)), vec2(17.13,5.71)))*417.2);
      outgoingLight *= 0.86 + 0.18*painel;
      outgoingLight += hemisphereLights[0].skyColor * mix(vec3(0.040, 0.043, 0.046), vec3(0.095, 0.108, 0.12), ceu);
      #endif
      #include <opaque_fragment>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fy = fract(vGy / 3.06);
      totalEmissiveRadiance *= (0.45 + 0.75 * smoothstep(0.1, 0.95, fy)) * (0.85 + 0.3 * sin(vGx * 1.7 + vGy * 0.3));`);
  };
  return M;
}

// ---------- um pavimento tipo ----------
// devolve geometrias por material; lit = quais janelas ficam acesas à noite (por final)
function typicalFloor(y, h, { glassAll = false, litA = true, litB = true } = {}) {
  const G = { white: [], wall: [], glass: [], glassLit: [], glassWarm: [], frame: [], railTop: [], rail: [], soffit: [], downlight: [], garden: [], stone: [] };
  const slabT = 0.37;
  // laje (a borda branca aparece na fachada)
  G.white.push(slab(PLATE, y + h - slabT, slabT));
  // forro das sacadas iluminado à noite (face inferior da laje): placa fina sob a laje
  const sof = slab(PLATE, y + h - slabT - 0.01, 0.01); G.soffit.push(sof);
  // vedação
  const enc = ENCLOSURE, poly = enc.map(s => s.p);
  for (let i = 0; i < enc.length; i++) {
    const a = enc[i].p, b = enc[(i + 1) % enc.length].p; let t = enc[i].t;
    if (t === 'end') continue;
    if (glassAll && (t === 'wall')) t = 'door';
    const [nx, nz] = outward(a, b, poly);
    const y0 = y, y1 = y + h - slabT; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const lit = a[0] + b[0] < 0 ? litA : litB; // final 01 à esquerda (x < 0), final 02 à direita
    const gl = lit ? 'glassLit' : 'glass';
    if (t === 'white') { G.white.push(vquad(a[0], a[1], b[0], b[1], y0, y1, nx, nz)); continue; }
    if (t === 'curtain') {
      G[lit ? 'glassWarm' : 'glass'].push(vquad(a[0], a[1], b[0], b[1], y, y + h, nx, nz, 0.02));
      const n = Math.max(1, Math.round(L / 1.2));
      for (let k = 0; k <= n; k++) { const f = k / n, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; G.frame.push(box(0.06, h, 0.1, x + nx * 0.06, y + h / 2, z + nz * 0.06)); }
      G.frame.push(box(L, 0.044, 0.08, (a[0] + b[0]) / 2 + nx * 0.06, y + 0.96, (a[1] + b[1]) / 2 + nz * 0.06));
      G.frame.push(box(Math.abs(b[0] - a[0]) + 0.06 || 0.06, 0.07, 0.1, (a[0] + b[0]) / 2 + nx * 0.06, y + h - 0.02, (a[1] + b[1]) / 2 + nz * 0.06));
      continue;
    }
    if (t === 'door') {
      G[gl].push(vquad(a[0], a[1], b[0], b[1], y0, y1, nx, nz, 0.01));
      const n = Math.max(1, Math.round(L / 1.5));
      for (let k = 0; k <= n; k++) { const f = k / n, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; G.frame.push(box(0.07, y1 - y0, 0.07, x + nx * 0.04, (y0 + y1) / 2, z + nz * 0.04)); }
      continue;
    }
    // parede com janelas: um vão a cada ~2,6 m
    G.wall.push(vquad(a[0], a[1], b[0], b[1], y0, y1, nx, nz));
    // A curva lateral é dividida em trechos de cerca de 1,5 m.
    // Distribui janelas ao longo dela sem depender de um único trecho reto longo.
    const lateral = Math.abs(a[0]) > 7 && Math.abs(b[0]) > 7 && a[1] >= 3 && b[1] >= 3 && Math.max(a[1], b[1]) <= 12;
    const bays = lateral ? Number(Math.floor((a[1] + b[1]) / 3) % 2 === 0) : Math.floor(L / 2.4);
    for (let k = 0; k < bays; k++) {
      const f0 = (k + 0.5) / bays, w = Math.min(1.3, L / bays - 0.6) / L;
      if (w <= 0) continue;
      const xa = a[0] + (b[0] - a[0]) * (f0 - w / 2), za = a[1] + (b[1] - a[1]) * (f0 - w / 2), xb = a[0] + (b[0] - a[0]) * (f0 + w / 2), zb = a[1] + (b[1] - a[1]) * (f0 + w / 2);
      const angulo = -Math.atan2(zb - za, xb - xa);
      G.frame.push(box(w * L + 0.1, 1.49, 0.075, (xa + xb) / 2 + nx * 0.045, y + 1.65, (za + zb) / 2 + nz * 0.045, angulo));
      G[gl].push(vquad(xa, za, xb, zb, y + 0.95, y + 2.35, nx, nz, 0.092));
    }
  }
  // Vasos e divisões no fundo das sacadas dão profundidade à fachada vista da rua.
  for (const lado of [-1, 1]) {
    G.wall.push(box(0.22,h-slabT,1.85,lado*3.72,y+(h-slabT)/2,2.06));
    if ((Math.round(y/H_TIPO) + lado + 1) % 4 === 0) {
      const x = lado * 6.84;
      G.stone.push(box(1.12,0.38,0.46,x,y+0.19,1.86));
      for (let j=0;j<4;j++) {
        const copa = new THREE.IcosahedronGeometry(1,1);
        copa.scale(0.27,0.3+0.09*(j%2),0.23).translate(x-0.38+0.25*j,y+0.52,1.83);
        G.garden.push(copa);
      }
    }
  }
  // guarda-corpos de vidro nas bordas das sacadas
  const railRuns = [
    [[3.6, 0], ...sidePts(0, 3, 0, 3)],
    sidePts(12, 19, 0, 8),
    [[4.1, 22.4], [4.1, 23.45], [2.2, 23.75], [0.15, 23.8]],
  ];
  for (const run of railRuns) for (const s of [1, -1]) for (let i = 0; i < run.length - 1; i++) {
    const a = [run[i][0] * s, run[i][1]], b = [run[i + 1][0] * s, run[i + 1][1]];
    const [nx, nz] = outward(a, b, PLATE);
    G.rail.push(vquad(a[0], a[1], b[0], b[1], y + h, y + h + 1.1, nx, nz, -0.05));
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); // perfil fino no topo do vidro
    const paineis = Math.max(1, Math.round(L / 1.4));
    for (let j = 0; j < paineis; j++) {
      const f = j / paineis;
      G.frame.push(box(0.028, 1.04, 0.035, a[0] + f * (b[0] - a[0]) - nx * 0.05, y + h + 0.54, a[1] + f * (b[1] - a[1]) - nz * 0.05));
    }
    G.railTop.push(box(L + 0.03, 0.035, 0.05, (a[0] + b[0]) / 2 - nx * 0.05, y + h + 1.1, (a[1] + b[1]) / 2 - nz * 0.05, -Math.atan2(b[1] - a[1], b[0] - a[0])));
  }
  // luminárias embutidas no forro das sacadas (o forro é a laje de cima: aqui fica a luz da sacada deste andar)
  for (const s of [1, -1]) {
    for (const [x, z] of [[5.8, 1.5], [7.2, 13.8], [7.5, 16.2], [2.1, 22.9]]) {
      const g = new THREE.CircleGeometry(0.11, 10); g.rotateX(Math.PI / 2); g.translate(x * s, y + h - slabT - 0.02, z); G.downlight.push(g);
    }
  }
  return G;
}

// Touceiras desenhadas no espaço disponível entre o passeio e o muro.
function folhagemDoCanteiro() {
  const random = mulberry(41), pos = [], cores = [], indices = [];
  const tons = [0x718340, 0x405c33, 0x83924f, 0x566e35, 0x97a063];
  function touceira(x, z, altura, abertura, largura, folhas, tom) {
    const giro = random() * Math.PI * 2;
    for (let j = 0; j < folhas; j++) {
      const a = giro + j * 2.4 + random() * 0.35;
      const dx = Math.cos(a), dz = Math.sin(a);
      const h = altura * (0.55 + random() * 0.65);
      const raio = abertura * (0.45 + random() * 0.7);
      const ponta = 0.08 + random() * 0.33;
      const cor = new THREE.Color(tons[tom]).multiplyScalar(0.72 + 0.48 * random());
      let i = pos.length / 3;
      for (let k = 0; k <= 6; k++) {
        const t = k / 6, d = raio * t ** 1.45;
        const y = 0.18 + h * (Math.sin(t * Math.PI * 0.83) + ponta * t);
        const w = largura * (0.02 + Math.sin(Math.PI * t) ** 0.72);
        for (const lado of [-1, 0, 1]) {
          pos.push(x + dx*d - dz*w*lado, y - Math.abs(lado)*w*0.45, z + dz*d + dx*w*lado);
          const luz = (0.52 + 0.48*t) * (lado === 0 ? 1.14 : 0.88);
          cores.push(cor.r*luz, cor.g*luz, cor.b*luz);
        }
        if (k < 6) { indices.push(i,i+3,i+1,i+1,i+3,i+4, i+1,i+4,i+2,i+2,i+4,i+5); i += 3; }
      }
    }
  }
  // Maciços de folhas largas e intervalos baixos; a borda tem lâminas finas arqueadas.
  for (const [cx, h, n] of [[-9.65,0.98,12],[-8.0,0.59,6],[-6.65,0.92,10],[-4.8,0.45,4],[-3.4,1.02,13],[-1.45,0.79,9]]) {
    for (let j=0; j<n; j++) touceira(cx+(random()-0.5)*1.23, -1.22-random()*0.60,
      h*(0.73+0.35*random()), 0.52+random()*0.33, 0.092+random()*0.079, 11, j%4);
  }
  // Folhas intermediárias cruzam as rosetas altas, cobrindo o fundo onde o maciço é mais cheio.
  for (const centro of [-9.1,-6.38,-3.05]) {
    for (let j=0; j<8; j++) touceira(centro + (random()-0.5)*1.44, -1.62-random()*0.26,
      0.52+random()*0.25, 0.47+random()*0.19, 0.085+random()*0.055, 9, j%4);
  }
  // Ilhas de vegetação com eixos oblíquos: algumas avançam até a guia,
  // outras recuam para o muro. Os limites entre as ilhas ficam irregulares.
  const borda = [
    [-9.62,-1.72,0.94,13], [-8.47,-1.42,0.53,6], [-7.02,-1.91,0.76,12],
    [-5.88,-1.48,0.49,7], [-4.69,-1.78,0.58,9], [-3.20,-1.41,0.91,14],
    [-2.31,-1.91,0.49,8], [-1.29,-1.61,0.66,9]
  ];
  for (const [cx, cz, raio, quantidade] of borda) {
    const rumo = random()*Math.PI, vigor = 0.33+0.31*random();
    for (let j=0; j<quantidade; j++) {
      const a = random()*Math.PI*2, r = Math.sqrt(random());
      const x = cx + Math.cos(a)*r*raio;
      const z = cz + Math.sin(a+rumo)*r*0.23;
      const estreita = random()<0.38;
      touceira(x,z,vigor*(0.64+0.55*random()),0.29+0.29*random(),
        estreita ? 0.026 : 0.067+0.04*random(), 9+Math.floor(5*random()), Math.floor(5*random()));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores,3));
  g.setIndex(indices); g.computeVertexNormals(); return g;
}

// ---------- prédio completo ----------
export function buildTower(M, { rand = mulberry(7) } = {}) {
  const root = new THREE.Group(); root.name = 'torre';
  const floors = []; // por andar: { n, y, h, group }
  const norm = g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) n.deleteAttribute(a); n.clearGroups(); return n; };
  const add = (group, G) => { for (const k in G) if (G[k].length) { const m = new THREE.Mesh(mergeGeometries(G[k].map(norm), false), M[k]); m.castShadow = k !== 'rail' && k !== 'downlight' && k !== 'soffit'; m.receiveShadow = k !== 'downlight'; group.add(m); } };

  // embasamento (garagem e acesso), ocupando o lote
  const base = new THREE.Group(); base.name = 'embasamento';
  const GB = { foliage: [], dark: [], stone: [], glassWarm: [], frame: [], white: [], garden: [], deck: [], pool: [], rail: [], led: [] };
  const LOT = [[-10.5, -0.6], [10.5, -0.6], [10.5, 31], [-10.5, 31]];
  // O pórtico claro avança além da faixa escura. A porta fica no fundo do vão.
  GB.dark.push(box(21, H_TERREO, 28.6, 0, H_TERREO / 2, 16.7));
  GB.dark.push(box(10.4, 2.65, 3.1, -5.3, 1.325, 0.87), box(2.3, 2.65, 3.1, 9.35, 1.325, 0.87));
  GB.dark.push(box(21, 1.65, 3.18, 0, 3.38, 0.88));
  GB.stone.push(box(10.42, 2.53, 0.12, -5.3, 1.26, -0.74));
  GB.white.push(box(8.76, 0.28, 2.7, 4.12, 2.93, -0.65));
  for (const x of [-0.15, 8.39]) GB.white.push(box(0.26, 2.82, 2.7, x, 1.41, -0.65));
  GB.deck.push(box(8.26, 0.07, 2.61, 4.12, 2.76, -0.62));
  GB.stone.push(box(8.29, 0.09, 6.0, 4.12, 0.045, -0.56));
  GB.frame.push(box(5.2, 2.65, 0.14, 5.4, 1.35, 2.28));
  for (let y = 0.18; y < 2.62; y += 0.16) GB.dark.push(box(5.14, 0.024, 0.05, 5.4, y, 2.18));
  GB.glassWarm.push(vquad(0.12, 2.27, 2.65, 2.27, 0.09, 2.7, 0, -1));
  for (const x of [0.15, 1.4, 2.65]) GB.frame.push(box(0.05, 2.61, 0.08, x, 1.4, 2.2));
  GB.led.push(box(8.14, 0.026, 0.045, 4.12, 2.72, -1.81));
  // Perfil recolhido sob a testeira. A luz raspa a pedra sem expor a fita à rua.
  GB.dark.push(box(10.34, 0.10, 0.60, -5.32, 2.58, -1.04));
  GB.stone.push(box(10.1, 0.16, 1.36, -5.33, 0.09, -1.48));
  GB.foliage.push(folhagemDoCanteiro());
  // laje do lazer: o pavimento de lazer ocupa a projeção da torre; o resto do lote é terraço
  GB.dark.push(slab(LOT.map(([x, z]) => [x * 1.003, z]), H_TERREO - 0.02, 0.22));
  // deck e piscina na frente do lazer (pavimento lazer, voltado para o mar)
  GB.deck.push(box(9.6, 0.06, 4.8, -4.9, H_TERREO + 0.23, 2.0));
  GB.pool.push(box(6.6, 0.05, 2.6, -5.6, H_TERREO + 0.27, 1.75));
  GB.garden.push(box(2.6, 0.5, 6.0, 9.0, H_TERREO + 0.45, 26.5), box(20.6, 0.5, 1.4, 0, H_TERREO + 0.45, 30.2), box(1.4, 0.5, 26, -9.7, H_TERREO + 0.45, 17));
  for (const [a, b] of [[[-10.5, -0.6], [10.5, -0.6]], [[10.5, -0.6], [10.5, 31]], [[-10.5, 31], [-10.5, -0.6]]]) {
    const [nx, nz] = outward(a, b, LOT); GB.rail.push(vquad(a[0], a[1], b[0], b[1], H_TERREO + 0.2, H_TERREO + 1.3, nx, nz, -0.05));
  }
  add(base, GB);
  // letreiro
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 0.89), new THREE.MeshBasicMaterial({ map: signTexture(), transparent: true, depthWrite: false, toneMapped: false }));
  sign.position.set(-6.45, 3.37, -0.745); sign.rotation.y = Math.PI; base.add(sign);

  root.add(base);

  // pavimento de lazer: vidro em volta, salão iluminado
  const lazer = new THREE.Group(); lazer.name = 'lazer';
  const GL = { white: [], glassWarm: [], frame: [], soffit: [], downlight: [] };
  const inner = ENCLOSURE.map(s => s.p);
  for (let i = 0; i < inner.length; i++) {
    const a = inner[i], b = inner[(i + 1) % inner.length]; const [nx, nz] = outward(a, b, inner);
    GL.glassWarm.push(vquad(a[0], a[1], b[0], b[1], Y_LAZER + 0.22, Y_TIPO0 - 0.32, nx, nz, 0.01));
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.8));
    for (let k = 0; k < n; k++) { const f = k / n; GL.frame.push(box(0.07, H_LAZER - 0.5, 0.07, a[0] + (b[0] - a[0]) * f + nx * 0.04, Y_LAZER + 0.22 + (H_LAZER - 0.5) / 2, a[1] + (b[1] - a[1]) * f + nz * 0.04)); }
  }
  GL.white.push(slab(PLATE, Y_TIPO0 - 0.32, 0.32));
  GL.soffit.push(slab(PLATE, Y_TIPO0 - 0.33, 0.01));
  add(lazer, GL);
  root.add(lazer);
  floors.push({ n: 0, y: Y_LAZER, h: H_LAZER, group: lazer });

  // pavimentos tipo
  for (let n = 1; n <= N_TIPO; n++) {
    const g = new THREE.Group(); g.name = 'andar-' + n;
    add(g, typicalFloor(floorY(n), H_TIPO, { litA: rand() < 0.62, litB: rand() < 0.62 }));
    root.add(g); floors.push({ n, y: floorY(n), h: H_TIPO, group: g });
  }
  // cobertura duplex: piso inferior todo envidraçado
  const d1 = new THREE.Group(); d1.name = 'duplex-inferior';
  add(d1, typicalFloor(Y_DUPLEX, H_DUPLEX, { glassAll: true, litA: true, litB: true }));
  root.add(d1); floors.push({ n: 12, y: Y_DUPLEX, h: H_DUPLEX, group: d1 });
  // piso superior recuado, com terraço e piscina privativa na frente de cada cobertura
  const d2 = new THREE.Group(); d2.name = 'duplex-superior';
  const y2 = Y_DUPLEX + H_DUPLEX, G2 = { white: [], glassWarm: [], frame: [], rail: [], pool: [], deck: [], led: [], wall: [] };
  const UP = [[-7.2, 6.2], [7.2, 6.2], [7.2, 22.2], [-7.2, 22.2]];
  for (let i = 0; i < 4; i++) {
    const a = UP[i], b = UP[(i + 1) % 4]; const [nx, nz] = outward(a, b, UP);
    if (i === 2) { G2.wall.push(vquad(a[0], a[1], b[0], b[1], y2, Y_TOPO - 0.4, nx, nz)); continue; }
    G2.glassWarm.push(vquad(a[0], a[1], b[0], b[1], y2, Y_TOPO - 0.4, nx, nz, 0.01));
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 1.6);
    for (let k = 0; k <= n; k++) { const f = k / n; G2.frame.push(box(0.07, H_DUPLEX - 0.4, 0.07, a[0] + (b[0] - a[0]) * f + nx * 0.04, y2 + (H_DUPLEX - 0.4) / 2, a[1] + (b[1] - a[1]) * f + nz * 0.04)); }
  }
  G2.white.push(slab(UP.map(([x, z]) => [x * 1.06, z - 0.5 + (z > 10 ? 1 : 0)]), Y_TOPO - 0.4, 0.4));
  // parapeito branco curvo no topo da frente (coroamento) com friso de luz
  for (const s of [1, -1]) {
    G2.pool.push(box(4.6, 0.05, 3.3, 4.3 * s, y2 + 0.06, 2.6));
    // Borda mineral com junta entre a lâmina d'água e o deck de madeira.
    for (const borda of [-1, 1]) {
      G2.white.push(box(4.94, 0.10, 0.17, 4.3*s, y2+0.09, 2.6+borda*1.735));
      G2.white.push(box(0.17, 0.10, 3.3, 4.3*s+borda*2.385, y2+0.09, 2.6));
    }
    G2.deck.push(box(6.6, 0.04, 5.6, 4.0 * s, y2 + 0.03, 3.2));
  }
  // O pano central chega à testeira frontal. Os terraços laterais ficam abertos.
  const frenteTopo = [[-8.12, -0.04], [0, -0.26], [8.12, -0.04], [7.65, 5.72], [-7.65, 5.72]];
  G2.white.push(slab(frenteTopo, Y_TOPO - 0.4, 0.4));
  G2.glassWarm.push(vquad(-3.6, 0.4, 3.6, 0.4, y2, Y_TOPO - 0.4, 0, -1));
  for (let x = -3.6; x <= 3.61; x += 1.2) G2.frame.push(box(0.065, H_DUPLEX - 0.4, 0.09, x, y2 + (H_DUPLEX - 0.4) / 2, 0.34));
  G2.frame.push(box(7.2, 0.055, 0.09, 0, y2 + 0.96, 0.34));
  G2.white.push(box(0.24, H_DUPLEX - 0.4, 6.2, 0, y2 + (H_DUPLEX - 0.4) / 2, 3.1)); // divisa entre os terraços
  for (const s of [1, -1]) for (const [a, b] of [[[0.2, 0.05], [3.6, 0.05]], [[3.6, 0.05], [sideX(0) - 0.05, 0.05]], [[sideX(0) - 0.05, 0.05], [sideX(6.2) - 0.05, 6.2]]]) {
    const A = [a[0] * s, a[1]], B = [b[0] * s, b[1]]; const [nx, nz] = outward(A, B, PLATE);
    G2.rail.push(vquad(A[0], A[1], B[0], B[1], y2, y2 + 1.15, nx, nz, -0.05));
  }
  G2.led.push(box(15.4, 0.05, 0.05, 0, Y_TOPO - 0.42, 5.65));
  add(d2, G2);
  // casa de máquinas
  const cm = new THREE.Mesh(box(5.6, 2.6, 6.5, 0, Y_TOPO + 1.3, 15.5), M.white); cm.castShadow = true; d2.add(cm);
  root.add(d2); floors.push({ n: 13, y: y2, h: H_DUPLEX, group: d2 });

  // friso vertical de luz no eixo da fachada do mar e montantes brancos dos requadros
  const GF = { white: [], led: [] };
  GF.white.push(box(0.66, Y_TOPO - Y_TIPO0 + 0.4, 0.72, 0, (Y_TOPO + Y_TIPO0) / 2, 0.13));
  GF.led.push(box(0.095, Y_TOPO - Y_TIPO0 + 0.3, 0.05, 0, (Y_TOPO + Y_TIPO0) / 2, -0.245));
  for (const s of [1, -1]) GF.white.push(box(0.36, Y_DUPLEX - Y_TIPO0, 0.6, 3.6 * s, (Y_DUPLEX + Y_TIPO0) / 2, 0.3));
  add(root, GF);

  root.traverse(o => { if (o.isMesh && (o.material === M.led || o.material === M.downlight)) o.castShadow = false; });
  return { root, floors };
}

// realce do andar escolhido: um friso dourado em volta da laje
export function floorHighlight(M) {
  const pts = PLATE.map(([x, z]) => new THREE.Vector3(x * 1.012, 0, z < 1 ? z - 0.08 : z + (z > 20 ? 0.08 : 0)));
  pts.push(pts[0].clone());
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0);
  const g = new THREE.TubeGeometry(curve, 240, 0.09, 6, false);
  const m = new THREE.Mesh(g, M.highlight); m.visible = false; m.renderOrder = 5; return m;
}

function signTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 216; const x = c.getContext('2d');
  x.clearRect(0, 0, 1024, 216);
  x.fillStyle = '#f1ebe1'; x.textAlign = 'center';
  x.font = '300 34px "Jost", "Helvetica Neue", Arial, sans-serif'; x.fillText('R E S I D E N C I A L', 512, 70);
  x.font = '500 104px "Jost", "Helvetica Neue", Arial, sans-serif'; x.fillText('ATLÂNTICO', 512, 178);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
