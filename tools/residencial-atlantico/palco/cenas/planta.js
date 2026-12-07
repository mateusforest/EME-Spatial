// Cenário Planta: a torre cortada no andar escolhido (1º ao 11º; padrão 10º), com os dois apartamentos mobiliados.
// O apartamento é o mesmo modelo assado do cenário Apartamento, cortado a 1,3 m do piso; o miolo das paredes cortadas
// aparece cheio, em cinza escuro, como numa planta. O Final 02 é o mesmo modelo espelhado.
// Ao escolher um final, uma laje desce sobre o outro e o fecha; o núcleo de escadas e elevadores fica à vista.
// Sem brilho, sombra de 2048 px e mar com malha menor; o entorno é o mesmo do prédio, com o sol da barra.
import * as THREE from 'three';
import { startViewer } from '../../src/viewer.js';
import { floorY, plateHalf } from '../../src/tower.js';
import { AMBIENTES, PX, RECORTE } from '../../planta3d/interior.js';
import { carregarApartamento, luzInterior } from '../apartamento/modelo.js';
import { EIXO_X, FRENTE_Z } from '../apartamento/pontos.js';
import { descartar } from '../descartar.js';
import { barraSol, solAtual } from '../sol.js';
import { estadoLajes, NUCLEO } from '../lajes.js';
import { moldura } from '../moldura.js';
import { ANDARES } from '../rota.js';

const CORTE = 1.3, PADRAO = 10;
const andarValido = (n) => (n >= 1 && n <= 11 ? n : PADRAO); // coberturas: a planta não foi divulgada
const coarse = matchMedia('(pointer: coarse)').matches;
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dur = (s) => (reduz ? 0.001 : s);
const DUR_LAJE = 0.5;

// laje de um lado (s = -1 para o Final 01, +1 para o 02): a metade da laje do andar, com o núcleo vazado
function laje(s, material) {
  const forma = new THREE.Shape(plateHalf().map(([x, z]) => new THREE.Vector2(x * s, z)));
  const x0 = 0.02 * s, x1 = NUCLEO.meiaLargura * s;
  forma.holes.push(new THREE.Path([new THREE.Vector2(x0, NUCLEO.z0), new THREE.Vector2(x1, NUCLEO.z0), new THREE.Vector2(x1, NUCLEO.z1), new THREE.Vector2(x0, NUCLEO.z1)]));
  const g = new THREE.ExtrudeGeometry(forma, { depth: 0.22, bevelEnabled: false }).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, material);
  m.renderOrder = 2;
  return m;
}

// a planta do apartamento fechado, apagada, no topo da laje: mostra o que fica embaixo sem parecer aberto.
// Vem de planta-01.webp (46,2 px/m, eixo do prédio em x = 758 px, frente da sacada em y = 300 px); o Final 02 é o
// espelho, então a mesma imagem serve aos dois lados com o u invertido. A UV do topo da ExtrudeGeometry é a própria
// coordenada da forma (x da laje, z do mundo).
function plantaFantasma() {
  const PX = 46.2, EIXO = 758, FRENTE = 300, W = 951, H = 1653;
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const base = new THREE.CanvasTexture(canvas);
  base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 8;
  const img = new Image();
  img.onload = () => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H), p = d.data;
    // cinza quente de pouco contraste: parede a 78% do tom da laje, piso e móveis claros quase somem
    for (let i = 0; i < p.length; i += 4) {
      const l = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255;
      const g = 0.78 + 0.22 * Math.min(1, l * 1.15);
      p[i] = 255 * g; p[i + 1] = 252 * g; p[i + 2] = 246 * g;
    }
    ctx.putImageData(d, 0, 0);
    base.needsUpdate = true; for (const t of copias) t.needsUpdate = true;
  };
  img.src = '/assets/residencial-atlantico/planta-01.webp';
  const copias = [];
  return {
    lado(s) {
      const t = base.clone(); copias.push(t);
      // u = (EIXO + x*PX)/W no Final 01 (x < 0); no 02 (x > 0) a imagem espelha: u = (EIXO - x*PX)/W
      t.repeat.set(-s * PX / W, -PX / H); t.offset.set(EIXO / W, 1 - FRENTE / H);
      return t;
    },
  };
}

// hall de escadas e elevadores no vão da laje: piso de pedra clara e as paredes do núcleo cortadas na altura do
// corte, com o topo escuro como o resto da planta. Sem isto, pelo vão se via o andar de baixo (uma faixa azul)
function nucleo(s) {
  const g = new THREE.Group();
  const x0 = 0.02 * s, x1 = NUCLEO.meiaLargura * s, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0), d = NUCLEO.z1 - NUCLEO.z0, cz = (NUCLEO.z0 + NUCLEO.z1) / 2;
  // tons fixos, como o apartamento assado ao lado: no poço entre as lajes, com a exposição do dia, o hall iluminado
  // pela cena ficava azulado e escuro
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.04, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#cfc9bf', toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  // encosta no eixo (sem fresta escura entre as metades) e fica 6 cm acima da laje da torre, com prioridade de desenho
  piso.position.set(cx - 0.02 * s, 0.06, cz); g.add(piso);
  const parede = new THREE.MeshBasicMaterial({ color: '#e4dfd6', toneMapped: false }), lateral = new THREE.MeshBasicMaterial({ color: '#d2ccc2', toneMapped: false }), topo = new THREE.MeshBasicMaterial({ color: '#2a2724' });
  const E = 0.16, H = CORTE - 0.02;
  for (const [px, pz, lx, lz] of [[cx, NUCLEO.z0, w, E], [cx, NUCLEO.z1, w, E], [x1, cz, E, d]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(lx, H, lz), [lateral, lateral, topo, parede, parede, parede]);
    m.position.set(px, H / 2, pz); m.castShadow = true; g.add(m);
  }
  return g;
}

export async function criar(alvo, params = {}, aoProgresso, cancelado = () => false) {
  const ui = params.ui;
  let final = params.final === '02' ? '02' : '01';
  const lado = () => (final === '02' ? 1 : -1);
  let andar = andarValido(params.andar), Y = floorY(andar);

  const canvas = document.createElement('canvas');
  canvas.className = 'cena-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `A torre do Residencial Atlântico cortada no ${andar}º andar, com o apartamento escolhido mobiliado e o outro fechado por uma laje. Arraste para girar, use dois dedos ou a roda do mouse para aproximar.`);
  alvo.appendChild(canvas);

  const v = startViewer(canvas, { planUrl: null, interiorUrl: null, cutAt: CORTE, bloom: false, sombra: 2048, mar: 120, praia: [240, 40], prMax: coarse ? 1.5 : 2 });
  // tudo parado menos o mar: a sombra só é refeita quando algo muda (interior carregado, laje fechada)
  v.renderer.shadowMap.autoUpdate = false;
  v.setSol(solAtual(), true);
  v.showCut(andar);
  // sem a planta desenhada no piso: quem mostra os ambientes é o modelo
  for (const f of ['01', '02']) { const l = v.lados[f]; if (l.piso) { l.piso.removeFromParent(); l.piso.geometry.dispose(); l.piso = null; } }
  Object.assign(v.controls, { minDistance: 2.5, maxDistance: 140, enableZoom: true });

  // lajes dos dois lados, fora do corte (sem clippingPlanes), começando abertas
  const lajes = {};
  const fantasma = plantaFantasma();
  for (const [f, s] of [['01', -1], ['02', 1]]) {
    const topo = new THREE.MeshStandardMaterial({ color: '#dcd7cf', roughness: 0.9, transparent: true, opacity: 0, depthWrite: false, map: fantasma.lado(s) });
    const borda = new THREE.MeshStandardMaterial({ color: '#c9c3b9', roughness: 0.9, transparent: true, opacity: 0, depthWrite: false });
    const m = laje(s, [topo, borda]); m.visible = false; v.scene.add(m);
    lajes[f] = m;
  }
  const nucleos = [nucleo(-1), nucleo(1)];
  for (const n of nucleos) { n.position.y = Y; v.scene.add(n); }
  let k = { '01': 0, '02': 0 }, de = { ...k }, t = 1;
  function pintarLajes() {
    for (const f of ['01', '02']) {
      const m = lajes[f], kf = k[f];
      m.visible = kf > 0.001;
      m.position.y = Y + CORTE + 3 * (1 - kf);
      for (const mt of m.material) { mt.opacity = kf; mt.depthWrite = kf > 0.98; }
      const lado = v.lados[f], aberto = kf < 0.98;
      if (lado.interior && lado.interior.visible !== aberto) v.renderer.shadowMap.needsUpdate = true;
      if (lado.interior) lado.interior.visible = aberto;
    }
  }

  // px da planta recortada -> mundo, no apartamento escolhido
  function mundo(a, y = Y) {
    const x = (a.x + RECORTE[0] - 758) / PX;
    return new THREE.Vector3(final === '02' ? -x : x, y, (a.y + RECORTE[1] - 300) / PX);
  }
  function visaoGeral() {
    const s = lado(), largo = canvas.clientWidth / canvas.clientHeight > 1;
    // de cima e um pouco de lado: o apartamento inteiro no quadro, da sacada às suítes, lendo como planta
    v.flyTo(largo ? [8 * s, Y + 36, 32] : [5 * s, Y + 46, 34], [4.3 * s, Y, largo ? 11.5 : 12.5], dur(2.4));
  }
  let foco = null; // último ambiente escolhido: é onde o visitante entra no apartamento
  function irPara(a) {
    foco = a.id; selAmb.value = a.id;
    const p = mundo(a), s = lado();
    v.flyTo([p.x + 2.2 * s, Y + 5.2, p.z + 5.4], [p.x, Y + 0.4, p.z - 0.4], dur(1.6));
  }

  // espera o modelo assado: até lá, o palco mostra o carregamento e o cenário não mexe na moldura
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), Y + CORTE);
  let modelo = null;
  try { modelo = await carregarApartamento((q) => aoProgresso && aoProgresso(Math.min(0.95, q * 0.95)), { clip: [corte], noite: true }); }
  catch (e) { if (!cancelado()) { v.dispose(); canvas.remove(); throw e; } }
  // o visitante já foi para outro cenário: libera tudo agora, sem montar a interface
  if (cancelado()) { if (modelo) descartar(modelo.cena); v.dispose(); canvas.remove(); return { sair() {}, aplicar() {} }; }
  // parede cortada: a face de trás de quem está aberto pelo corte sai cheia, em cinza escuro (o "poché" da planta)
  const feitos = new Set();
  modelo.cena.traverse((o) => {
    if (!o.isMesh || o.name.startsWith('vidros') || o.name.startsWith('folhas') || feitos.has(o.material)) return;
    feitos.add(o.material);
    const antes = o.material.onBeforeCompile; // a mistura dia/noite do atlas vem primeiro
    o.material.onBeforeCompile = (sh, r) => { antes.call(o.material, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.16, 0.15, 0.14);'); };
    o.material.needsUpdate = true;
  });
  const casas = { '01': modelo.cena, '02': modelo.cena.clone() };
  function porNoAndar() {
    corte.constant = Y + CORTE;
    for (const n of nucleos) n.position.y = Y;
    for (const [f, s] of [['01', 1], ['02', -1]]) {
      casas[f].scale.x = s; casas[f].position.set(-EIXO_X * s, Y + 0.01, -FRENTE_Z);
    }
  }
  for (const f of ['01', '02']) { v.scene.add(casas[f]); v.lados[f].interior = casas[f]; }
  const luz = luzInterior(modelo.cena, modelo.noite);
  porNoAndar();
  v.renderer.shadowMap.needsUpdate = true;
  aoProgresso && aoProgresso(1);

  // interface: título, finais, ambientes, aviso, rótulos
  const mol = moldura(ui);
  const cabeca = mol.pôr('cabeca', '<h1>Apartamento <em class="titulo-final"></em></h1><p class="sub"><span class="sub-andar"></span> · 156,52 m² · 3 suítes, 2 com sacada · frente para o mar</p>');
  const direita = mol.pôr('direita', '<div class="finais" role="group" aria-label="Escolher o final"><button type="button" data-final="01">Final 01</button><button type="button" data-final="02">Final 02</button></div>');
  const acoes = mol.pôr('acoes', `<button type="button" class="icone" data-geral>Ver tudo</button><label class="campo"><span class="sr">Andar</span><select data-andar>${ANDARES.filter((n) => n <= 11).map((n) => `<option value="${n}">${n}º andar</option>`).join('')}</select></label><label class="campo"><span class="sr">Ambiente</span><select data-ambiente><option value="" disabled selected>Ambiente</option>${AMBIENTES.map((a) => `<option value="${a.id}">${a.nome}</option>`).join('')}</select></label><button type="button" class="icone destaque" data-entrar>Entrar no apartamento</button>`);
  // a mesma barra do sol dos outros cenários: luz, sombras e, de noite, as luminárias acesas no apartamento
  const sol = barraSol(mol, 'acoes', (s) => { v.setSol(s, true); luz.aplicar(s); v.renderer.shadowMap.needsUpdate = true; });
  mol.pôr('aviso', 'Maquete ilustrativa: paredes da planta divulgada pela Sonego; móveis, entorno e andar aproximados. Medidas e acabamentos conforme o memorial.');
  const camadaRotulos = mol.pôr('rotulos', '');
  const selAmb = acoes.querySelector('[data-ambiente]');
  selAmb.addEventListener('change', () => irPara(AMBIENTES.find((a) => a.id === selAmb.value)));
  const rotulos = AMBIENTES.map((a) => {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'rotulo'; el.textContent = a.nome;
    el.addEventListener('click', () => irPara(a));
    camadaRotulos.appendChild(el);
    return { a, el };
  });
  acoes.querySelector('[data-geral]').addEventListener('click', visaoGeral);
  acoes.querySelector('[data-entrar]').addEventListener('click', () => alvo.dispatchEvent(new CustomEvent('palco:ir', { detail: { cena: 'apartamento', final, ambiente: foco || 'living' } })));
  const selAndar = acoes.querySelector('[data-andar]');
  function trocarAndar(n) {
    andar = andarValido(n); Y = floorY(andar);
    selAndar.value = String(andar);
    cabeca.querySelector('.sub-andar').textContent = `${andar}º andar`;
    canvas.setAttribute('aria-label', canvas.getAttribute('aria-label').replace(/no \d+º andar/, `no ${andar}º andar`));
    v.showCut(andar); porNoAndar(); pintarLajes(); v.renderer.shadowMap.needsUpdate = true;
    visaoGeral();
  }
  selAndar.addEventListener('change', () => { trocarAndar(Number(selAndar.value)); alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { andar } })); });
  selAndar.value = String(andar);
  cabeca.querySelector('.sub-andar').textContent = `${andar}º andar`;

  function marcar() {
    direita.querySelectorAll('[data-final]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.final === final)));
    cabeca.querySelector('.titulo-final').textContent = `Final ${final}`;
  }
  function escolher(f, { mover = true, instantaneo = false } = {}) {
    final = f; marcar();
    de = { ...k }; t = instantaneo || reduz ? 1 : 0;
    if (t >= 1) { k = estadoLajes(final, 1, de); pintarLajes(); }
    if (mover) visaoGeral();
  }
  direita.querySelectorAll('[data-final]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.final === final) return;
    escolher(b.dataset.final);
    alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { final } }));
  }));

  // laço próprio: animação das lajes e posição dos rótulos
  let pronto = false, raf = 0, antes = performance.now();
  const p = new THREE.Vector3();
  function quadro(agora) {
    raf = requestAnimationFrame(quadro);
    const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
    if (t < 1) { t = Math.min(1, t + dt / DUR_LAJE); k = estadoLajes(final, t, de); pintarLajes(); }
    const r = canvas.getBoundingClientRect(), cam = v.camera, postos = [];
    // rótulo não passa por baixo do cabeçalho nem do painel de baixo (aviso, ações, cenários)
    const topo = ((ui.cabeca?.closest('header') ?? ui.cabeca)?.getBoundingClientRect().bottom ?? 0) - r.top + 8, base = (ui.acoes?.parentElement?.getBoundingClientRect().top ?? r.bottom) - r.top - 8;
    for (const { a, el } of rotulos) {
      p.copy(mundo(a, Y + 1.2)).project(cam);
      const cx = (p.x * 0.5 + 0.5) * r.width, cy = (-p.y * 0.5 + 0.5) * r.height, w = el.offsetWidth / 2 + 4, h = el.offsetHeight / 2 + 4;
      const livre = postos.every((q) => Math.abs(q.x - cx) > q.w + w || Math.abs(q.y - cy) > q.h + h);
      const vis = livre && pronto && cy - h > topo && cy + h < base && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && cam.position.distanceTo(mundo(a)) < 60;
      if (vis) postos.push({ x: cx, y: cy, w, h });
      el.style.opacity = vis ? '1' : '0';
      el.style.pointerEvents = vis ? 'auto' : 'none';
      el.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
    }
  }

  pronto = true;
  escolher(final, { mover: false, instantaneo: true });
  // começa alto, vendo a torre inteira do lado da cidade, e desce até o andar cortado
  v.flyTo([18 * lado(), Y + 60, 95], [0, Y - 6, 0], 0.001, () => setTimeout(visaoGeral, reduz ? 0 : 300));
  raf = requestAnimationFrame(quadro);

  return {
    info: () => ({ ...v.renderer.info.render, ...v.renderer.info.memory }),
    aplicar(novo = {}) {
      const f = novo.final === '02' ? '02' : '01';
      if (novo.andar != null && andarValido(novo.andar) !== andar) trocarAndar(novo.andar);
      if (f !== final) escolher(f);
    },
    sair() {
      cancelAnimationFrame(raf);
      sol.parar(); luz.descartar();
      v.dispose();
      canvas.remove();
      mol.limpar();
    },
  };
}
