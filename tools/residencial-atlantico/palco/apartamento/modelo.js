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

// { cena, obstaculos }: obstaculos = tudo menos vidro (o que barra o toque). clip: planos de corte opcionais.
export async function carregarApartamento(aoProgresso = () => {}, { clip = null } = {}) {
  const gltf = await carregarGlb(BASE + 'apartamento/apartamento.glb', aoProgresso);
  const obstaculos = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const velho = o.material, comum = clip ? { clippingPlanes: clip, toneMapped: false } : { toneMapped: false };
    if (o.name.startsWith('vidros')) o.material = new THREE.MeshBasicMaterial({ color: 0xc9dde4, transparent: true, opacity: 0.1, depthWrite: false, ...comum });
    else {
      if (o.name.startsWith('folhas')) o.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...comum });
      else { o.material = new THREE.MeshBasicMaterial({ map: velho.map, side: clip ? THREE.DoubleSide : velho.side, ...comum }); if (velho.map) velho.map.anisotropy = 4; }
      obstaculos.push(o);
    }
    velho.dispose();
  });
  return { cena: gltf.scene, obstaculos };
}
