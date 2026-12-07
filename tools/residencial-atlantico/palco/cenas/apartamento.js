// Cenário Apartamento: o Final 01 do andar tipo modelado no Blender, com a luz de entardecer já assada nas texturas.
// O navegador só exibe (MeshBasicMaterial, sem luz nem sombra em tempo real) e só desenha quando a câmera mexe.
// Câmera na altura dos olhos: arrastar olha em volta; tocar num ponto do chão (ou num ambiente da lista) caminha até ele.
// O Final 02 é o mesmo modelo espelhado no eixo do prédio. O fundo das janelas é um panorama do entorno.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { moldura } from '../moldura.js';
import { descartar } from '../descartar.js';
import { EIXO_X, OLHOS, PONTOS, pontoPor, daPraVoar } from '../apartamento/pontos.js';
import { arrastar, interpolar } from '../apartamento/olhar.js';

const BASE = '/assets/residencial-atlantico/3d/';
const coarse = matchMedia('(pointer: coarse)').matches;
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const VOO = reduz ? 0 : 0.9; // s
const ESCURO = reduz ? 0 : 180; // ms: meia troca com a cena escura, para os pontos que não se veem
const RAIO_ALVO = 0.55; // m: área de toque de cada ponto no chão, folgada para o dedo

function carregarGlb(url, aoProgresso) {
  const draco = new DRACOLoader().setDecoderPath(BASE + 'draco/');
  const loader = new GLTFLoader().setDRACOLoader(draco);
  return new Promise((ok, falha) => loader.load(url, (g) => { draco.dispose(); ok(g); }, (e) => e.total && aoProgresso(e.loaded / e.total), (e) => { draco.dispose(); falha(e); }));
}

export async function criar(alvo, params = {}, aoProgresso = () => {}, cancelado = () => false) {
  let final = params.final === '02' ? '02' : '01';

  // download primeiro, contexto WebGL depois: quem sai no meio do carregamento não deixa placa de vídeo presa
  const [rg, rv] = await Promise.allSettled([
    carregarGlb(BASE + 'apartamento/apartamento.glb', (p) => aoProgresso(Math.min(0.95, p * 0.95))),
    new THREE.TextureLoader().loadAsync(BASE + 'apartamento/vista.webp'),
  ]);
  if (rg.status === 'rejected' || rv.status === 'rejected' || cancelado()) {
    if (rg.status === 'fulfilled') descartar(rg.value.scene);
    if (rv.status === 'fulfilled') rv.value.dispose();
    if (cancelado()) return { sair() {}, aplicar() {}, info: () => ({}) };
    throw rg.status === 'rejected' ? rg.reason : rv.reason;
  }
  const gltf = rg.value, vista = rv.value;

  const canvas = document.createElement('canvas');
  canvas.className = 'cena-canvas';
  canvas.tabIndex = 0;
  canvas.style.touchAction = 'none';
  canvas.style.transition = `opacity ${ESCURO}ms ease`;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-roledescription', 'apartamento em 3D');
  canvas.setAttribute('aria-label', 'Apartamento do Residencial Atlântico por dentro. Arraste para olhar em volta; as setas do teclado também giram. Escolha um ambiente na lista para caminhar até ele.');
  alvo.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping; // as texturas já saíram do Blender com a transformação de cor
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(coarse ? 74 : 68, 1, 0.05, 3000);
  camera.rotation.order = 'YXZ';
  const raiz = new THREE.Group();
  scene.add(raiz);

  vista.mapping = THREE.EquirectangularReflectionMapping;
  vista.colorSpace = THREE.SRGBColorSpace;
  scene.background = vista;
  scene.backgroundRotation.set(0, Math.PI / 2, 0); // o centro do panorama olha o mar (−z)

  // materiais sem luz: o atlas assado, o vidro quase invisível e as folhas com cor por vértice.
  // O que não é vidro também barra o toque: um ponto atrás da parede ou do sofá não se alcança tocando nele.
  const obstaculos = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const velho = o.material;
    if (o.name.startsWith('vidros')) o.material = new THREE.MeshBasicMaterial({ color: 0xc9dde4, transparent: true, opacity: 0.1, depthWrite: false });
    else {
      if (o.name.startsWith('folhas')) o.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
      else { o.material = new THREE.MeshBasicMaterial({ map: velho.map, side: velho.side }); if (velho.map) velho.map.anisotropy = 4; }
      obstaculos.push(o);
    }
    velho.dispose();
  });
  raiz.add(gltf.scene);

  // pontos de caminhada: anel no chão + disco invisível maior para o toque
  const anelGeo = new THREE.RingGeometry(0.2, 0.27, 48).rotateX(-Math.PI / 2);
  const alvoGeo = new THREE.CircleGeometry(RAIO_ALVO, 24).rotateX(-Math.PI / 2);
  const anelMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false });
  const alvoMat = new THREE.MeshBasicMaterial({ visible: false });
  const marcas = PONTOS.map((p) => {
    const g = new THREE.Group(); g.position.set(p.x, 0.012, p.z);
    const anel = new THREE.Mesh(anelGeo, anelMat); const toque = new THREE.Mesh(alvoGeo, alvoMat);
    toque.userData.ponto = p.id; g.add(anel, toque); raiz.add(g);
    return { id: p.id, grupo: g, toque };
  });

  // estado da câmera em coordenadas de mundo (já espelhadas no Final 02).
  // atual = ambiente escolhido (lista, título, endereço); onde = ponto em que a câmera de fato está (null no caminho)
  const olho = { x: 0, z: 0, yaw: 0, pitch: -0.08 };
  let atual = null, onde = null, voo = null, troca = 0;
  const mundo = (p) => { const v = raiz.localToWorld(new THREE.Vector3(p.x, 0, p.z)); return { x: v.x, z: v.z, yaw: final === '02' ? -p.yaw : p.yaw }; };

  function espelhar() {
    raiz.scale.x = final === '02' ? -1 : 1;
    raiz.position.x = final === '02' ? 2 * EIXO_X : 0;
    raiz.updateMatrixWorld(true);
  }

  // desenho sob demanda
  let raf = 0, ultimo = 0;
  function pedir() { if (!raf) raf = requestAnimationFrame(quadro); }
  function quadro(t) {
    raf = 0;
    const dt = ultimo ? Math.min(0.1, (t - ultimo) / 1000) : 0; ultimo = t;
    if (voo) {
      voo.t = VOO ? Math.min(1, voo.t + dt / VOO) : 1;
      Object.assign(olho, interpolar(voo.de, voo.para, voo.t));
      if (voo.t >= 1) { onde = voo.id; voo = null; } else pedir();
    }
    if (!voo) ultimo = 0;
    camera.position.set(olho.x, OLHOS, olho.z);
    camera.rotation.set(olho.pitch, olho.yaw, 0);
    for (const m of marcas) m.grupo.visible = m.id !== onde;
    renderer.render(scene, camera);
  }

  function irPara(id, instantaneo = false) {
    const p = pontoPor(id), para = mundo(p);
    // saindo do meio de um voo ou de um corte, a câmera não está em ponto nenhum: o caminho seguro é o corte
    const de = voo || troca ? null : onde;
    atual = p.id;
    clearTimeout(troca); troca = 0; canvas.style.opacity = '';
    if (instantaneo || !VOO) { Object.assign(olho, para); voo = null; onde = p.id; }
    else if (daPraVoar(de, p.id)) { voo = { de: { x: olho.x, z: olho.z, yaw: olho.yaw }, para, t: 0, id: p.id }; onde = null; }
    else { // escurece, troca de cômodo e clareia: voar reto atravessaria as paredes
      voo = null; onde = null; canvas.style.opacity = '0';
      troca = setTimeout(() => { troca = 0; Object.assign(olho, para, { pitch: -0.08 }); onde = p.id; canvas.style.opacity = ''; pedir(); }, ESCURO);
    }
    marcarChips(); pedir();
  }
  // o visitante girou no meio do voo: a câmera fica onde está, e todos os pontos voltam a aparecer
  function interromper() { if (voo) { voo = null; onde = null; } }

  // entrada: arrastar olha; toque curto num ponto caminha até ele. Um dedo só (o segundo da pinça é ignorado)
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  let toque = null;
  const aoBaixar = (e) => {
    if (toque || (e.pointerType === 'mouse' && e.button !== 0)) return;
    canvas.setPointerCapture(e.pointerId);
    toque = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY };
  };
  const aoMover = (e) => {
    if (!toque || e.pointerId !== toque.id) return;
    Object.assign(olho, arrastar(olho, e.clientX - toque.x, e.clientY - toque.y, coarse ? 0.006 : 0.004));
    toque.x = e.clientX; toque.y = e.clientY; interromper(); pedir();
  };
  const aoSoltar = (e) => {
    if (!toque || e.pointerId !== toque.id) return;
    const curto = Math.hypot(e.clientX - toque.ox, e.clientY - toque.oy) < 8; toque = null;
    if (!curto) return;
    const r = canvas.getBoundingClientRect();
    nd.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(nd, camera);
    const alvos = marcas.filter((m) => m.grupo.visible).map((m) => m.toque);
    const hit = ray.intersectObjects([...alvos, ...obstaculos], false)[0];
    if (hit && hit.object.userData.ponto) escolher(hit.object.userData.ponto);
  };
  const aoPerder = (e) => { if (toque && e.pointerId === toque.id) toque = null; };
  const aoTecla = (e) => {
    const passo = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key];
    if (!passo) return;
    e.preventDefault(); interromper();
    Object.assign(olho, arrastar(olho, passo[0], passo[1], 1)); pedir();
  };
  canvas.addEventListener('pointerdown', aoBaixar);
  canvas.addEventListener('pointermove', aoMover);
  canvas.addEventListener('pointerup', aoSoltar);
  canvas.addEventListener('pointercancel', aoPerder);
  canvas.addEventListener('lostpointercapture', aoPerder);
  canvas.addEventListener('keydown', aoTecla);
  canvas.addEventListener('webglcontextrestored', pedir);

  const ro = new ResizeObserver(() => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); pedir();
  });
  ro.observe(canvas);

  // interface
  const mol = moldura(params.ui);
  const cabeca = mol.pôr('cabeca', '<h1>Apartamento <em>por dentro</em></h1><p class="sub"></p>');
  const sub = cabeca.querySelector('.sub');
  const direita = mol.pôr('direita', '<div class="finais" role="group" aria-label="Escolher o final"><button type="button" data-final="01">Final 01</button><button type="button" data-final="02">Final 02</button></div>');
  const acoes = mol.pôr('acoes', `<ul class="chips" aria-label="Ambientes">${PONTOS.map((p) => `<li><button type="button" class="chip" data-ponto="${p.id}">${p.nome}</button></li>`).join('')}</ul>`);
  mol.pôr('aviso', 'Maquete ilustrativa: acabamentos e móveis aproximados dos renders da Sonego.');
  function marcarChips() {
    acoes.querySelectorAll('[data-ponto]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ponto === atual)));
    direita.querySelectorAll('[data-final]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.final === final)));
    sub.textContent = `Final ${final} · andar tipo · ${pontoPor(atual).nome}`;
  }
  // escolha do visitante (lista ou ponto no chão): caminha e guarda o ambiente no endereço
  function escolher(id) {
    irPara(id);
    alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { ambiente: id } }));
  }
  acoes.querySelectorAll('[data-ponto]').forEach((b) => b.addEventListener('click', () => escolher(b.dataset.ponto)));
  function trocarFinal(f) {
    if (f === final) return;
    final = f; espelhar(); irPara(atual, true);
    alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { final } }));
  }
  direita.querySelectorAll('[data-final]').forEach((b) => b.addEventListener('click', () => trocarFinal(b.dataset.final)));

  espelhar();
  irPara(params.ambiente || 'living', true);
  aoProgresso(1);
  // quem entrou pelo botão da planta perdeu o foco junto com o botão: ele vai para a cena
  if (!document.activeElement || document.activeElement === document.body) canvas.focus({ preventScroll: true });

  return {
    aplicar(novo = {}) {
      if (novo.final && novo.final !== final) trocarFinal(novo.final);
      if (novo.ambiente && novo.ambiente !== onde) irPara(novo.ambiente);
    },
    info: () => ({ ...renderer.info.render, ...renderer.info.memory }),
    sair() {
      cancelAnimationFrame(raf); raf = 0; clearTimeout(troca); troca = 0; ro.disconnect();
      canvas.removeEventListener('pointerdown', aoBaixar); canvas.removeEventListener('pointermove', aoMover);
      canvas.removeEventListener('pointerup', aoSoltar); canvas.removeEventListener('pointercancel', aoPerder);
      canvas.removeEventListener('lostpointercapture', aoPerder); canvas.removeEventListener('keydown', aoTecla);
      canvas.removeEventListener('webglcontextrestored', pedir);
      descartar(scene); anelGeo.dispose(); alvoGeo.dispose(); anelMat.dispose(); alvoMat.dispose(); vista.dispose();
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); mol.limpar();
    },
  };
}
