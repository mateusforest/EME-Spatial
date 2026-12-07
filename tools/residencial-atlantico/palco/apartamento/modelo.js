// O apartamento assado no Blender (GLB com Draco), já com os materiais sem luz: atlas, vidro quase invisível
// e folhas com cor por vértice. Usado por dentro (cenário Apartamento) e cortado de cima (cenário Planta).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export const BASE = '/assets/residencial-atlantico/3d/';

function carregarGlb(url, aoProgresso) {
  const draco = new DRACOLoader().setDecoderPath(BASE + 'draco/');
  const loader = new GLTFLoader().setDRACOLoader(draco);
  return new Promise((ok, falha) => loader.load(url, (g) => { draco.dispose(); ok(g); }, (e) => e.total && aoProgresso(e.loaded / e.total), (e) => { draco.dispose(); falha(e); }));
}

// Noite: o Blender assou cada faixa duas vezes, com o céu do dia e com o céu escuro e as luminárias acesas
// (atlas-<faixa>-noite.webp, mesma UV). O shader mistura as duas pela altura do sol; a de noite só baixa quando
// a hora pede. Devolve { definir(k) } com k de 0 (dia) a 1 (noite) e { pronta } quando as texturas chegaram.
function misturaNoite(faixas) {
  const uNoite = { value: 0 };
  let pedida = null, pronta = false, ultimo = 0;
  const api = { aoFicarPronta: null };
  for (const { material } of faixas) {
    material.userData.mapNoite = { value: null };
    material.onBeforeCompile = (sh) => {
      sh.uniforms.uNoite = uNoite; sh.uniforms.mapNoite = material.userData.mapNoite;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
        uniform float uNoite;
        uniform sampler2D mapNoite;`)
        .replace('#include <map_fragment>', `#ifdef USE_MAP
          diffuseColor *= mix(texture2D(map, vMapUv), texture2D(mapNoite, vMapUv), uNoite);
        #endif`);
    };
  }
  function baixar() {
    const loader = new THREE.TextureLoader();
    pedida = Promise.all(faixas.map(({ letra, material }) => loader.loadAsync(`${BASE}apartamento/atlas-${letra}-noite.webp`).then((t) => {
      const dia = material.map;
      t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      if (dia) { t.channel = dia.channel; t.wrapS = dia.wrapS; t.wrapT = dia.wrapT; }
      material.userData.mapNoite.value = t;
    }))).then(() => { pronta = true; uNoite.value = ultimo; api.aoFicarPronta?.(); }, () => { pedida = null; });
  }
  return Object.assign(api, {
    get pronta() { return pronta; },
    definir(k) {
      ultimo = k;
      if (k > 0 && !pedida) baixar();
      uNoite.value = pronta ? k : 0;
    },
    descartar() { for (const { material } of faixas) material.userData.mapNoite.value?.dispose(); },
  });
}

// Luz do interior pela hora da barra do sol. Dia: o atlas assado com o céu claro, um pouco mais claro com o sol alto.
// Noite: o atlas assado com as luminárias acesas, misturado no crepúsculo (sol de 2° a -6°). Enquanto ele não
// chega, escurece o do dia. Devolve aplicar(sol) e descartar().
export function luzInterior(cena, noite) {
  const tintas = [];
  cena.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.color && !m.transparent && !tintas.includes(m)) tintas.push(m); });
  let ultimo = null;
  function aplicar(s) {
    ultimo = s;
    const { altura } = s;
    const kNoite = Math.min(1, Math.max(0, (2 - altura) / 8));
    if (noite) noite.definir(kNoite);
    const dia = altura < 2 ? 0.95 : Math.min(1.1, 0.95 + (altura - 2) / 13 * 0.15);
    const k = noite?.pronta ? dia + (1 - dia) * kNoite : dia + (0.42 - dia) * kNoite;
    for (const m of tintas) m.color.setScalar(k);
  }
  if (noite) noite.aoFicarPronta = () => { if (ultimo) aplicar(ultimo); };
  return { aplicar, descartar() { if (noite) { noite.aoFicarPronta = null; noite.descartar(); } } };
}

// { cena, obstaculos, noite }: obstaculos = tudo menos vidro (o que barra o toque). clip: planos de corte opcionais.
// noite: só com { noite: true }. Quem acrescentar shader ao material deve encadear o onBeforeCompile daqui.
export async function carregarApartamento(aoProgresso = () => {}, { clip = null, noite = false } = {}) {
  const gltf = await carregarGlb(BASE + 'apartamento/apartamento.glb', aoProgresso);
  const obstaculos = [], faixas = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const velho = o.material, comum = clip ? { clippingPlanes: clip, toneMapped: false } : { toneMapped: false };
    if (o.name.startsWith('vidros')) o.material = new THREE.MeshBasicMaterial({ color: 0xc9dde4, transparent: true, opacity: 0.1, depthWrite: false, ...comum });
    else {
      if (o.name.startsWith('folhas')) o.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...comum });
      else {
        o.material = new THREE.MeshBasicMaterial({ map: velho.map, side: clip ? THREE.DoubleSide : velho.side, ...comum }); if (velho.map) velho.map.anisotropy = 4;
        const letra = /^faixa_([a-z])/.exec(o.name)?.[1];
        if (letra && velho.map && !faixas.some((f) => f.material === o.material)) faixas.push({ letra, material: o.material });
      }
      obstaculos.push(o);
    }
    velho.dispose();
  });
  return { cena: gltf.scene, obstaculos, noite: noite && faixas.length ? misturaNoite(faixas) : null };
}
