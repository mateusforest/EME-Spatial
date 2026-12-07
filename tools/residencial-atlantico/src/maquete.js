import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { carregarApartamento } from '../palco/apartamento/modelo.js';
import { descartar } from '../palco/descartar.js';
import { AMBIENTES, PX } from '../planta3d/interior.js';

export async function montarMaquete(host, { final = '01', aoEscolher, aoProgresso }) {
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.3);
  const { cena: casa, obstaculos } = await carregarApartamento(aoProgresso, { clip: [corte] });
  const cena = new THREE.Scene();
  cena.add(casa);
  const caixa = new THREE.Box3().setFromObject(casa, true);
  const centro = caixa.getCenter(new THREE.Vector3());
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.className = 'maquete-palco';
  canvas.setAttribute('aria-label', 'Planta mobiliada em 3D. Arraste para girar.');
  host.append(canvas);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  const controles = new OrbitControls(camera, canvas);
  controles.enablePan = controles.enableZoom = false;
  controles.minPolarAngle = 0.04;
  controles.maxPolarAngle = Math.PI / 3;
  controles.maxAzimuthAngle = .65;
  controles.minAzimuthAngle = -.65;
  const seletor = document.createElement('select');
  seletor.className = 'maquete-ambiente';
  seletor.setAttribute('aria-label', 'Aproximar ambiente da planta');
  seletor.add(new Option('Apartamento inteiro', ''));
  for (const a of AMBIENTES) seletor.add(new Option(a.nome, a.id));
  host.append(seletor);
  let foco = null;
  function desenhar() { renderer.render(cena, camera); }
  function enquadrar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const alvo = foco ? new THREE.Vector3(foco.x / PX, .5, foco.y / PX) : centro.clone();
    alvo.x *= casa.scale.x;
    controles.target.copy(alvo);
    camera.position.copy(alvo).add(new THREE.Vector3(-6 * casa.scale.x, 36, 15));
    camera.lookAt(alvo);
    camera.updateMatrixWorld();
    const aspecto = w / h;
    let metade = foco ? Math.max(3.7, 4.3 / aspecto) : 0;
    if (!foco) {
      for (const x of [caixa.min.x, caixa.max.x]) for (const z of [caixa.min.z, caixa.max.z]) {
        const p = camera.worldToLocal(new THREE.Vector3(x * casa.scale.x, 1, z));
        metade = Math.max(metade, Math.abs(p.y) * 1.08, Math.abs(p.x) * 1.08 / aspecto);
      }
    }
    Object.assign(camera, { left: -metade * aspecto, right: metade * aspecto, top: metade, bottom: -metade });
    camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
    controles.update(); desenhar();
  }
  function escolher(a) {
    foco = a; seletor.value = a?.id || ''; aoEscolher(a); enquadrar();
  }
  seletor.onchange = () => escolher(AMBIENTES.find(a => a.id === seletor.value) || null);
  let inicio;
  canvas.onpointerdown = e => { inicio = [e.clientX, e.clientY]; };
  canvas.onpointerup = e => {
    if (!inicio || Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(2 * (e.clientX - r.left) / r.width - 1, 1 - 2 * (e.clientY - r.top) / r.height), camera);
    const hit = ray.intersectObjects(obstaculos, false).find(i => corte.distanceToPoint(i.point) >= 0);
    if (!hit) return;
    const p = casa.worldToLocal(hit.point);
    const distancia = a => Math.hypot(a.x / PX - p.x, a.y / PX - p.z);
    escolher(AMBIENTES.reduce((a,b) => distancia(a) < distancia(b) ? a : b));
  };
  controles.addEventListener('change', desenhar);
  const tamanho = new ResizeObserver(enquadrar);
  tamanho.observe(canvas);
  function definirFinal(f) { casa.scale.x = f === '02' ? -1 : 1; enquadrar(); }
  definirFinal(final);
  return { definirFinal, escolher, descartar() {
    tamanho.disconnect(); controles.dispose(); descartar(cena); renderer.dispose();
    renderer.forceContextLoss(); canvas.remove(); seletor.remove();
  } };
}
