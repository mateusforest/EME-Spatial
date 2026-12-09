// O apartamento assado no Blender (GLB com Draco), já com os materiais sem luz: atlas, vidro quase invisível
// e folhas com cor por vértice. Usado por dentro (cenário Apartamento) e cortado de cima (cenário Planta).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export const BASE = '/assets/residencial-atlantico/3d/';

export function carregarGlb(url, aoProgresso) {
  const draco = new DRACOLoader().setDecoderPath(BASE + 'draco/');
  const loader = new GLTFLoader().setDRACOLoader(draco);
  return new Promise((ok, falha) => loader.load(url, (g) => { draco.dispose(); ok(g); }, (e) => e.total && aoProgresso(e.loaded / e.total), (e) => { draco.dispose(); falha(e); }));
}

// Noite: o Blender assou cada faixa duas vezes, com o céu do dia e com o céu escuro e as luminárias acesas
// (atlas-<faixa>-noite.webp, mesma UV). O shader mistura as duas pela altura do sol; a de noite só baixa quando
// a hora pede. Devolve { definir(k) } com k de 0 (dia) a 1 (noite) e { pronta } quando as texturas chegaram.
// Acerto de cor do atlas: o assado sai claro e rosado, com piso, parede e madeira no mesmo tom. Aqui ele ganha
// contraste, um pouco de cor e um branco mais neutro de dia (de noite a luz quente das luminárias fica).
// x contraste, y saturação, z exposição, w esfriar. Com ?depurar, ?cor=1.15,1.05,0.97,0.035 troca os valores.
const COR = (() => {
  const q = new URLSearchParams(location.search), c = q.has('depurar') && q.get('cor');
  const v = c ? c.split(',').map(Number) : [1.06, 1.06, 1.0, 0.0];
  return { value: new THREE.Vector4(...v) };
})();

function misturaNoite(faixas) {
  const uNoite = { value: 0 };
  let pedida = null, pronta = false, ultimo = 0;
  const api = { aoFicarPronta: null };
  for (const { material } of faixas) {
    material.userData.mapNoite = { value: null };
    material.onBeforeCompile = (sh) => {
      sh.uniforms.uNoite = uNoite; sh.uniforms.mapNoite = material.userData.mapNoite; sh.uniforms.uCor = COR;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
        uniform float uNoite;
        uniform sampler2D mapNoite;
        uniform vec4 uCor;
        vec3 acertarCor(vec3 c) {
          vec3 p = pow(max(c, 0.0), vec3(1.0 / 2.2));
          float frio = uCor.w * (1.0 - 0.8 * uNoite);
          p *= vec3(1.0 - frio, 1.0 - frio * 0.2, 1.0 + frio * 0.7) * uCor.z;
          p = (p - 0.5) * uCor.x + 0.5;
          p = mix(vec3(dot(p, vec3(0.299, 0.587, 0.114))), p, uCor.y);
          return pow(clamp(p, 0.0, 1.0), vec3(2.2));
        }`)
        .replace('#include <map_fragment>', `#ifdef USE_MAP
          vec4 atlas = mix(texture2D(map, vMapUv), texture2D(mapNoite, vMapUv), uNoite);
          diffuseColor *= vec4(acertarCor(atlas.rgb), atlas.a);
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
  Object.defineProperty(api, 'pronta', { get: () => pronta });
  return Object.assign(api, {
    /** baixa a luz da noite antes de precisar dela: sem isso, ao chegar no crepúsculo o interior escurecia e
     * depois saltava para o atlas da noite quando ele chegava */
    preparar() { if (!pedida) baixar(); },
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
    // o interior de dia perde luz com o sol baixo (de 12° a 1°): com o atlas do dia inteiro até o pôr do sol, o teto
    // da sacada ficava mais claro que o céu do crepúsculo e parecia um recorte do próprio céu
    const t = Math.min(1, Math.max(0, (altura - 1) / 11)), dia = 0.7 + 0.3 * t * t * (3 - 2 * t);
    const k = noite?.pronta ? dia + (1 - dia) * kNoite : dia + (0.42 - dia) * kNoite;
    for (const m of tintas) m.color.setScalar(k);
  }
  if (noite) {
    noite.aoFicarPronta = () => { if (ultimo) aplicar(ultimo); };
    const ocioso = globalThis.requestIdleCallback || ((f) => setTimeout(f, 1500));
    ocioso(() => noite.preparar(), { timeout: 4000 });
  }
  return { aplicar, descartar() { if (noite) { noite.aoFicarPronta = null; noite.descartar(); } } };
}

// { cena, obstaculos, noite }: obstaculos = tudo menos vidro (o que barra o toque). clip: planos de corte opcionais.
// noite: só com { noite: true }. Quem acrescentar shader ao material deve encadear o onBeforeCompile daqui.
export async function carregarApartamento(aoProgresso = () => {}, { clip = null, noite = false, solDireto = false } = {}) {
  const gltf = await carregarGlb(BASE + 'apartamento/apartamento.glb', aoProgresso);
  const obstaculos = [], faixas = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const velho = o.material, comum = clip ? { clippingPlanes: clip, toneMapped: false } : { toneMapped: false };
    if (o.name.startsWith('vidros')) {
      const vidro = new THREE.MeshBasicMaterial({ color: 0xc6d9da, side: THREE.DoubleSide, transparent: true, opacity: 0.055, depthWrite: false, ...comum });
      vidro.forceSinglePass = true;
      vidro.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 normalVidro; varying vec3 olharVidro;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nnormalVidro = normalMatrix * normal; olharVidro = -mvPosition.xyz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 normalVidro; varying vec3 olharVidro;')
          .replace('#include <opaque_fragment>', `float incidencia = abs(dot(normalize(normalVidro), normalize(olharVidro)));
            diffuseColor.a += 0.30 * pow(1.0-clamp(incidencia,0.0,1.0),3.0);
            #include <opaque_fragment>`);
      };
      o.material = vidro;
    }
    else {
      if (o.name.startsWith('folhas')) o.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...comum });
      else {
        const Material = solDireto ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
        o.material = new Material({ map: velho.map, side: clip ? THREE.DoubleSide : velho.side, ...comum }); if (velho.map) velho.map.anisotropy = 4;
        const letra = /^faixa_([a-z])/.exec(o.name)?.[1];
        if (letra && velho.map && !faixas.some((f) => f.material === o.material)) faixas.push({ letra, material: o.material });
      }
      if (solDireto) { o.castShadow = true; o.receiveShadow = true; }
      obstaculos.push(o);
    }
    velho.dispose();
  });
  const mistura = noite && faixas.length ? misturaNoite(faixas) : null;
  // O atlas fornece a luz indireta. Somamos apenas o sol que chega à superfície
  // depois do teste de sombra da torre e do próprio apartamento.
  if (solDireto) for (const { material } of faixas) {
    const atlas = material.onBeforeCompile;
    material.onBeforeCompile = function (shader, renderer) {
      atlas.call(this, shader, renderer);
      const malha = gltf.scene.getObjectByProperty('material', material);
      shader.uniforms.basePeca = { value: malha.position };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 basePeca; varying vec3 pInterior;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\npInterior = position + basePeca;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 pInterior;
          bool dentro(vec2 p,vec4 ret) { return all(greaterThanEqual(p,ret.xy)) && all(lessThanEqual(p,ret.zw)); }
          float tecido(vec3 p) {
            vec2 planta = p.xz * 46.2;
            bool sofa = dentro(planta,vec4(299.,51.,375.,155.)) && p.y > 0.21 && p.y < 0.88;
            bool cama = (dentro(planta,vec4(87.,671.,173.,766.)) || dentro(planta,vec4(59.,791.,156.,896.)) ||
              dentro(planta,vec4(289.,896.,373.,946.)) || dentro(planta,vec4(289.,957.,373.,1007.))) && p.y > 0.32 && p.y < 0.78;
            if (!(sofa || cama)) return 1.0;
            vec2 fase = vec2(p.x+p.y*0.73,p.z+p.y*0.91) * 780.;
            vec2 filtro = 1.0-smoothstep(vec2(0.6),vec2(3.),fwidth(fase));
            return 1.0+0.05*dot(sin(fase)*filtro,vec2(0.58,0.42));
          }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= tecido(pInterior);');
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight = diffuseColor.rgb * mix(0.62, 0.92, uNoite) + reflectedLight.directDiffuse * 1.35 * (1.0 - uNoite); outgoingLight /= 1.0 + 0.26 * max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);\n#include <opaque_fragment>'
      );
    };
  }
  return { cena: gltf.scene, obstaculos, noite: mistura };
}
