// Cenário Apartamento: o Final 01 do andar tipo modelado no Blender, com a luz de entardecer já assada nas texturas.
// O interior só exibe as texturas (MeshBasicMaterial, sem luz em tempo real); lá fora, o mar e o céu do visualizador.
// Câmera na altura dos olhos: arrastar olha em volta; tocar num ponto do chão (ou num ambiente da lista) caminha até ele.
// O Final 02 é o mesmo modelo espelhado no eixo do prédio. Pelas janelas, o mesmo mundo da vista da sacada.
import * as THREE from 'three';
import { moldura } from '../moldura.js';
import { descartar } from '../descartar.js';
import { EIXO_X, FRENTE_Z, OLHOS, PONTOS, pontoPor, daPraVoar } from '../apartamento/pontos.js';
import { mapaDePassagem, controleDePasso } from '../apartamento/caminhada.js';
import { arrastar, interpolar } from '../apartamento/olhar.js';
import { carregarApartamento, luzInterior } from '../apartamento/modelo.js';
import { startViewer } from '../../src/viewer.js';
import { floorY, floorH } from '../../src/tower.js';
import { ANDARES } from '../rota.js';
import { barraSol } from '../sol.js';

const coarse = matchMedia('(pointer: coarse)').matches;
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const VOO = reduz ? 0 : 0.9; // s
const ESCURO = reduz ? 0 : 180; // ms: meia troca com a cena escura, para os pontos que não se veem
const RAIO_ALVO = 0.55; // m: área de toque de cada ponto no chão, folgada para o dedo
// aba Vista: recuado dentro da sacada, para o teto, o guarda-corpo e as paredes laterais emoldurarem o mar
// (colado no vidro, só se via água e a pessoa parecia flutuar). Com ?depurar&vz=&vp= dá para testar outros valores
const _q = new URLSearchParams(location.search);
const VISTA_Z = _q.has('depurar') && _q.get('vz') ? Number(_q.get('vz')) : 2.40;
const VISTA_PITCH = _q.has('depurar') && _q.get('vp') ? Number(_q.get('vp')) : -0.17;
const nomeAndar = (n) => (n >= 13 ? 'Cobertura duplex' : n + 'º andar');


export async function criar(alvo, params = {}, aoProgresso = () => {}, cancelado = () => false) {
  // modo vista (aba Vista da sacada): o mesmo apartamento, parado na sacada, com o andar em destaque
  const vista = params.modo === 'vista';
  let final = params.final === '02' ? '02' : '01';
  let andar = ANDARES.includes(params.andar) ? params.andar : 10;

  // download primeiro, contexto WebGL depois: quem sai no meio do carregamento não deixa placa de vídeo presa
  let modelo;
  try { modelo = await carregarApartamento((p) => aoProgresso(Math.min(0.95, p * 0.95)), { noite: true, solDireto: true }); }
  catch (e) { if (cancelado()) return { sair() {}, aplicar() {}, info: () => ({}) }; throw e; }
  if (cancelado()) { descartar(modelo.cena); return { sair() {}, aplicar() {}, info: () => ({}) }; }
  const { cena: casa, obstaculos, noite } = modelo;

  const livre = vista ? null : mapaDePassagem(casa);
  const canvas = document.createElement('canvas');
  canvas.className = 'cena-canvas';
  canvas.tabIndex = 0;
  canvas.style.touchAction = 'none';
  canvas.style.transition = `opacity ${ESCURO}ms ease`;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-roledescription', 'apartamento em 3D');
  canvas.setAttribute('aria-label', 'Apartamento do Residencial Atlântico por dentro. Arraste para olhar em volta; use WASD ou as setas para caminhar. No celular, arraste o controle para andar. Escolha um ambiente na lista para caminhar até ele.');
  alvo.appendChild(canvas);

  // o mesmo mundo do prédio (céu, mar, praia, orla, cidade e a torre) e o mesmo sol da barra.
  // O andar do apartamento sai da torre para dar lugar ao modelo; na cobertura (outra planta) fica a torre.
  const v = startViewer(canvas, { planUrl: null, interiorUrl: null, alcanceSombra: 14, sombra: coarse ? 1024 : 2048, mar: coarse ? 160 : 260, praia: [240, 40], bloom: false, prMax: coarse ? 1.5 : 2 });
  v.controls.enabled = false;
  v.renderer.shadowMap.autoUpdate = false;
  let Y = floorY(andar);
  // clipIntersection: some só o que está ao mesmo tempo acima do piso e abaixo do teto, isto é, a faixa do andar
  const faixa = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
  for (const m of Object.values(v.materiais)) if (m && m.isMaterial) { m.clippingPlanes = faixa; m.clipIntersection = true; m.clipShadows = true; m.needsUpdate = true; }
  // o interior assado acompanha a hora: atlas do dia ou da noite (luminárias acesas), misturados no crepúsculo
  const luz = luzInterior(casa, noite);
  const camera = v.camera;
  camera.fov = vista ? (coarse ? 67 : 59) : (coarse ? 74 : 68); camera.near = 0.08; camera.updateProjectionMatrix();
  camera.rotation.order = 'YXZ';
  const raiz = new THREE.Group();
  v.scene.add(raiz);
  raiz.add(casa); // o que não é vidro barra o toque: um ponto atrás da parede ou do sofá não se alcança tocando nele

  // pontos de caminhada: anel no chão + disco invisível maior para o toque
  const anelGeo = new THREE.RingGeometry(0.2, 0.27, 48).rotateX(-Math.PI / 2);
  const alvoGeo = new THREE.CircleGeometry(RAIO_ALVO, 24).rotateX(-Math.PI / 2);
  const anelMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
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
  const mundo = (p) => { const w = raiz.localToWorld(new THREE.Vector3(p.x, 0, p.z)); return { x: w.x, z: w.z, pitch: p.id === 'living' ? -0.17 : -0.08, yaw: final === '02' ? -p.yaw : p.yaw }; };

  // modelo no referencial da torre: x = eixo do prédio, z = frente da sacada; o Final 02 é o espelho
  const cobertura = () => andar >= 13;
  function espelhar() {
    Y = floorY(andar);
    faixa[0].constant = cobertura() ? 1e6 : Y - 0.12; faixa[1].constant = -(Y + floorH(andar) + 0.12);
    raiz.visible = !cobertura();
    v.renderer.shadowMap.needsUpdate = true;
    raiz.scale.x = final === '02' ? -1 : 1;
    raiz.position.set(final === '02' ? EIXO_X : -EIXO_X, Y + 0.01, -FRENTE_Z);
    raiz.updateMatrixWorld(true);
    v.sun.position.sub(v.sun.target.position);
    v.sun.target.position.set(final === '02' ? 4 : -4, Y + 1.3, 10);
    v.sun.position.add(v.sun.target.position);
  }

  // o visualizador desenha todo quadro (o mar mexe); antes de cada um, a câmera vem do olhar e do voo
  const passos = controleDePasso(canvas, () => !vista && !cobertura());
  const acessivel = (x,z) => livre((x-raiz.position.x)*raiz.scale.x, z-raiz.position.z);
  function retaLivre(de, para) {
    const n = Math.max(1, Math.ceil(Math.hypot(para.x-de.x, para.z-de.z) / 0.06));
    for (let i=1; i<=n; i++) {
      if (!acessivel(de.x+(para.x-de.x)*i/n, de.z+(para.z-de.z)*i/n)) return false;
    }
    return true;
  }
  function mover(dt) {
    if (vista || cobertura() || troca) return;
    const [lado, frente, giro] = passos.eixo();
    if (!lado && !frente && !giro) return;
    interromper();
    olho.yaw += giro * dt * 1.6;
    const distancia = dt * 1.65;
    const c = Math.cos(olho.yaw), s = Math.sin(olho.yaw);
    const dx = (lado*c - frente*s) * distancia, dz = (-lado*s - frente*c) * distancia;
    // Subpassos e deslizamento lateral impedem que uma queda de FPS atravesse a divisória.
    const n = Math.max(1, Math.ceil(distancia / 0.055));
    for (let i=0; i<n; i++) {
      if (dx && acessivel(olho.x + dx/n, olho.z)) { olho.x += dx/n; onde = null; }
      if (dz && acessivel(olho.x, olho.z + dz/n)) { olho.z += dz/n; onde = null; }
    }
  }
  let ultimo = 0;
  const pedir = () => {};
  v.controls.update = () => {
    const t = performance.now(), dt = ultimo ? Math.min(0.1, (t - ultimo) / 1000) : 0; ultimo = t;
    mover(dt);
    if (voo) {
      voo.t = VOO ? Math.min(1, voo.t + dt / VOO) : 1;
      Object.assign(olho, interpolar(voo.de, voo.para, voo.t));
      olho.pitch = THREE.MathUtils.lerp(voo.de.pitch, voo.para.pitch, voo.t * voo.t * (3 - 2 * voo.t));
      if (voo.t >= 1) { onde = voo.id; voo = null; }
    }
    camera.position.set(olho.x, Y + OLHOS, olho.z);
    camera.rotation.set(olho.pitch, olho.yaw, 0);
    for (const m of marcas) m.grupo.visible = !vista && !cobertura() && m.id !== onde;
    return false;
  };

  function irPara(id, instantaneo = false) {
    passos.parar();
    const p = pontoPor(cobertura() ? 'sacada' : id);
    // na cobertura, do fundo do terraço olhando o mar (a planta do duplex não está modelada)
    // na aba Vista, encostado no guarda-corpo e olhando um pouco para baixo: mar, praia e orla no quadro
    const para = cobertura() ? { x: (final === '02' ? 1 : -1) * 4, z: vista ? 3.8 : 5.5, yaw: vista ? (final === '02' ? -0.46 : 0.46) : 0, pitch: vista ? VISTA_PITCH : -0.12 }
      : vista && p.id === 'sacada' ? { ...mundo({ ...p, z: VISTA_Z, yaw: 0.46 }), pitch: VISTA_PITCH } : mundo(p);
    // saindo do meio de um voo ou de um corte, a câmera não está em ponto nenhum: o caminho seguro é o corte
    const de = voo || troca ? null : onde;
    atual = p.id;
    clearTimeout(troca); troca = 0; canvas.style.opacity = '';
    if (instantaneo || !VOO || cobertura()) { Object.assign(olho, para); voo = null; onde = p.id; }
    else if (!vista && daPraVoar(de, p.id) && retaLivre(olho, para)) { voo = { de: { ...olho }, para, t: 0, id: p.id }; onde = null; }
    else { // escurece, troca de cômodo e clareia: voar reto atravessaria as paredes
      voo = null; onde = null; canvas.style.opacity = '0';
      troca = setTimeout(() => { troca = 0; Object.assign(olho, para); onde = p.id; canvas.style.opacity = ''; pedir(); }, ESCURO);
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
    canvas.focus({ preventScroll: true });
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
    if (!vista && !cobertura()) return;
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

  // interface
  const mol = moldura(params.ui);
  const cabeca = mol.pôr('cabeca', vista ? '<h1>Vista <em>da sacada</em></h1><p class="sub"></p>' : '<h1>Apartamento <em>por dentro</em></h1><p class="sub"></p>');
  const sub = cabeca.querySelector('.sub');
  const direita = mol.pôr('direita', '<div class="finais" role="group" aria-label="Escolher o final"><button type="button" data-final="01">Final 01</button><button type="button" data-final="02">Final 02</button></div>');
  const destino = document.createElement('button');
  destino.type = 'button'; destino.className = 'icone abrir-andar';
  destino.onclick = () => escolher(atual === 'sacada' ? 'living' : 'sacada');
  direita.appendChild(destino);
  const entorno = document.createElement('a');
  entorno.className = 'icone abrir-andar'; entorno.textContent = 'Ver vizinhança';
  entorno.hidden = !vista;
  direita.appendChild(entorno);
  const acoes = mol.pôr('acoes', `<label class="campo"${vista ? ' hidden' : ''}><span class="sr">Ambiente</span><select data-ambiente>${PONTOS.map((p) => `<option value="${p.id}">${p.nome}</option>`).join('')}</select></label>`
    + `<label class="campo"><span class="sr">Andar</span><select data-andar>${ANDARES.map((n) => `<option value="${n}">${nomeAndar(n)}</option>`).join('')}</select></label>`);
  const selAmb = acoes.querySelector('[data-ambiente]'), selAndar = acoes.querySelector('[data-andar]');
  const sol = barraSol(mol, 'acoes', (s) => { v.setSol(s); luz.aplicar(s); }, { amanhecer: vista });
  mol.pôr('aviso', vista ? 'Vista ilustrativa: altura pelo andar; a orla e o entorno são simplificados.' : 'Arraste para olhar. Use o controle de caminhada no celular ou WASD e setas no teclado. Acabamentos ilustrativos.');
  function marcarChips() {
    entorno.href = "../decimo-andar/entorno/?andar=" + andar + "&final=" + final + "&vista=casas";
    destino.hidden = vista || cobertura();
    destino.textContent = atual === 'sacada' ? 'Ir ao living' : 'Ir à sacada';
    passos.controle.hidden = vista || cobertura();
    selAmb.value = atual; selAndar.value = String(andar);
    selAmb.closest('label').hidden = vista || cobertura();
    direita.querySelectorAll('[data-final]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.final === final)));
    sub.textContent = vista || cobertura()
      ? `Final ${final} · ${nomeAndar(andar)} · cerca de ${Math.round(Y + 0.8)} m acima da areia`
      : `Final ${final} · ${nomeAndar(andar)} · ${pontoPor(atual).nome}`;
  }
  // escolha do visitante (lista ou ponto no chão): caminha e guarda o ambiente no endereço
  function escolher(id) {
    irPara(id);
    alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { ambiente: id } }));
  }
  selAmb.addEventListener('change', () => escolher(selAmb.value));
  function trocarFinal(f) {
    if (f === final) return;
    final = f; espelhar(); irPara(atual, true);
    alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { final } }));
  }
  direita.querySelectorAll('[data-final]').forEach((b) => b.addEventListener('click', () => trocarFinal(b.dataset.final)));
  function trocarAndar(n) {
    if (n === andar) return;
    andar = n; espelhar(); irPara(cobertura() ? 'sacada' : atual, true);
    alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { andar } }));
  }
  selAndar.addEventListener('change', () => trocarAndar(Number(selAndar.value)));

  espelhar();
  irPara(vista ? 'sacada' : params.ambiente || 'living', true);
  aoProgresso(1);
  // quem entrou pelo botão da planta perdeu o foco junto com o botão: ele vai para a cena
  if (!document.activeElement || document.activeElement === document.body) canvas.focus({ preventScroll: true, focusVisible: false });

  return {
    aplicar(novo = {}) {
      if (novo.final && novo.final !== final) trocarFinal(novo.final);
      if (novo.andar && novo.andar !== andar) trocarAndar(novo.andar);
      if (novo.ambiente && novo.ambiente !== onde) irPara(novo.ambiente);
    },
    info: () => ({ posicao: [olho.x,Y+OLHOS,olho.z], ...v.renderer.info.render, ...v.renderer.info.memory }),
    sair() {
      clearTimeout(troca); troca = 0; sol.parar();
      canvas.removeEventListener('pointerdown', aoBaixar); canvas.removeEventListener('pointermove', aoMover);
      canvas.removeEventListener('pointerup', aoSoltar); canvas.removeEventListener('pointercancel', aoPerder);
      canvas.removeEventListener('lostpointercapture', aoPerder); canvas.removeEventListener('keydown', aoTecla);
      passos.sair(); luz.descartar();
      v.dispose(); canvas.remove(); mol.limpar(); // o visualizador libera a cena inteira, o modelo e os anéis junto
    },
  };
}
