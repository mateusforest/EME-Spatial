// A planta abre isolada; a vista da torre reúne os dois finais no andar escolhido.
import * as THREE from 'three';
import { startViewer } from '../../src/viewer.js';
import { floorY } from '../../src/tower.js';
import { AMBIENTES, PX, RECORTE } from '../../planta3d/interior.js';
import { carregarGlb, arquivoApartamento } from '../apartamento/modelo.js';
import { EIXO_X, FRENTE_Z } from '../apartamento/pontos.js';
import { descartar } from '../descartar.js';
import { barraSol, solAtual } from '../sol.js';
import { NUCLEO } from '../lajes.js';
import { moldura } from '../moldura.js';
import { ANDARES } from '../rota.js';

const CORTE = 1.62, PADRAO = 10;
const andarValido = (n) => (n >= 1 && n <= 11 ? n : PADRAO); // coberturas: a planta não foi divulgada
const coarse = matchMedia('(pointer: coarse)').matches;
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dur = (s) => (reduz ? 0.001 : s);
// hall de escadas e elevadores no vão da laje: piso de pedra clara e as paredes do núcleo cortadas na altura do
// corte, com o topo escuro como o resto da planta. Sem isto, pelo vão se via o andar de baixo (uma faixa azul)
function nucleo(s, mapa) {
  const g = new THREE.Group();
  const x0 = 0.02 * s, x1 = NUCLEO.meiaLargura * s, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0), d = NUCLEO.z1 - NUCLEO.z0, cz = (NUCLEO.z0 + NUCLEO.z1) / 2;
  // tons fixos, como o apartamento assado ao lado: no poço entre as lajes, com a exposição do dia, o hall iluminado
  // pela cena ficava azulado e escuro
  const superficie = new THREE.PlaneGeometry(w + 0.04, d).rotateX(-Math.PI / 2);
  const pos = superficie.attributes.position, uv = superficie.attributes.uv;
  // Um recorte contínuo da planta da Sonego atravessa o eixo dos dois finais.
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (758 + (cx + pos.getX(i)) * PX) / 951, 1 - (300 + (cz + pos.getZ(i)) * PX) / 1653);
  }
  const piso = new THREE.Mesh(superficie, new THREE.MeshBasicMaterial({ map: mapa, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  // encosta no eixo (sem fresta escura entre as metades) e fica 6 cm acima da laje da torre, com prioridade de desenho
  piso.position.set(cx - 0.02 * s, 0.06, cz); g.add(piso);
  const parede = new THREE.MeshBasicMaterial({ color: '#b5a898', toneMapped: false }), lateral = new THREE.MeshBasicMaterial({ color: '#d2ccc2', toneMapped: false }), topo = new THREE.MeshBasicMaterial({ color: '#766b60' });
  const E = 0.16, H = CORTE - 0.02;
  for (const [px, pz, lx, lz] of [[cx, NUCLEO.z0, w, E], [cx, NUCLEO.z1, w, E], [x1, cz, E, d]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(lx, H, lz), [lateral, lateral, topo, parede, parede, parede]);
    m.position.set(px, H / 2, pz); m.castShadow = true; g.add(m);
  }
  return g;
}

// Os acabamentos acompanham o espelhamento do modelo e conservam a escala em metros.
function aplicarTextura(material, acabamento) {
  material.customProgramCacheKey = () => acabamento;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 pontoMaterial;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n pontoMaterial = position;');
    const madeira = `
      vec2 p = pontoMaterial.xz + pontoMaterial.y * vec2(0.17, 0.43);
      float nervura = sin(p.y * 210.0 + 3.0 * sin(p.x * 4.0) + sin(p.x * 11.0));
      float visivel = 1.0 - smoothstep(0.15, 1.8, fwidth(p.y) * 210.0);
      diffuseColor.rgb *= 0.99 + 0.06 * nervura * visivel;
    `;
    const piso = `
      float lado = ${acabamento === 'sacada' ? '0.60' : '0.90'};
      vec2 grade = pontoMaterial.xz / lado;
      vec2 distancia = (0.5 - abs(fract(grade) - 0.5)) * lado;
      vec2 pixel = max(fwidth(pontoMaterial.xz), vec2(0.0001));
      vec2 junta = (1.0 - smoothstep(vec2(0.0), pixel * 0.5 + 0.0015, distancia)) * min(vec2(1.0), 0.003 / pixel);
      float tom = fract(sin(dot(floor(grade), vec2(11.73, 62.19))) * 4375.12);
      diffuseColor.rgb *= mix(0.97, 1.0, tom) * (1.0 - 0.22 * max(junta.x, junta.y));
    `;
    const trama = `
      vec2 p = pontoMaterial.xz + pontoMaterial.y * vec2(0.4, 0.83);
      vec2 fase = p * 480.0;
      vec2 detalhe = 1.0 - smoothstep(vec2(0.2), vec2(2.0), fwidth(fase));
      diffuseColor.rgb *= 1.0 + dot(sin(fase) * detalhe, vec2(0.035));
    `;
    shader.fragmentShader = 'varying vec3 pontoMaterial;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', '#include <color_fragment>\n' +
      (acabamento === 'trama' ? trama : acabamento === 'veio' ? madeira : piso));
  };
}

export async function criar(alvo, params = {}, aoProgresso, cancelado = () => false) {
  const ui = params.ui;
  let final = params.final === '02' ? '02' : '01';
  const lado = () => (final === '02' ? 1 : -1);
  let andar = andarValido(params.andar), Y = floorY(andar);

  const canvas = document.createElement('canvas');
  canvas.className = 'cena-canvas';
  canvas.setAttribute('role', 'img');

  alvo.appendChild(canvas);

  const v = startViewer(canvas, { orlaLocal: true, planUrl: null, interiorUrl: null, cutAt: CORTE, bloom: false, alcanceSombra: 26, sombra: 2048, mar: 120, praia: [240, 40], prMax: coarse ? 1.5 : 2 });
  // tudo parado menos o mar: a sombra só é refeita quando algo muda (interior carregado, troca de andar)
  v.renderer.shadowMap.autoUpdate = false;
  v.setSol(solAtual(), true);
  // sem a planta desenhada no piso: quem mostra os ambientes é o modelo
  for (const f of ['01', '02']) { const l = v.lados[f]; if (l.piso) { l.piso.removeFromParent(); l.piso.geometry.dispose(); l.piso = null; } }
  Object.assign(v.controls, { minDistance: 2.5, maxDistance: 140, enableZoom: true });

  const mapaHall = new THREE.TextureLoader().load('/assets/residencial-atlantico/planta-01.webp');
  mapaHall.colorSpace = THREE.SRGBColorSpace; mapaHall.anisotropy = 4;
  const nucleos = [nucleo(-1, mapaHall), nucleo(1, mapaHall)];
  for (const n of nucleos) { n.position.y = Y; v.scene.add(n); }

  // px da planta recortada -> mundo, no apartamento escolhido
  function mundo(a, y = Y) {
    const x = (a.x + RECORTE[0] - 758) / PX;
    return new THREE.Vector3(final === '02' ? -x : x, y, (a.y + RECORTE[1] - 300) / PX);
  }
  let naTorre = true, fechada = !ANDARES.includes(params.andar), mostrarNomes = false, foco = null;
  const fundo = new THREE.Color('#101d24');
  function visaoGeral(segundos = 0.7) {
    foco = null; selAmb.value = '';
    const s = lado(), x = 4.3 * s;
    if (fechada) {
      const distancia = Math.max(108, 55 * canvas.clientHeight / canvas.clientWidth);
      v.flyTo([distancia * 0.50, 18, 8 - distancia * 0.86], [0, 29, 8], dur(segundos));
      return;
    }
    if (naTorre) {
      v.flyTo([8 * s, Y + 36, 32], [x, Y, 11.5], dur(segundos));
      return;
    }
    const aspecto = canvas.clientWidth / canvas.clientHeight;
    const largo = aspecto > 1.25;
    const distancia = largo ? Math.max(22, 44 / aspecto) : Math.max(46, 17 / aspecto);
    const alvoZ = 10.8;
    // No monitor, distribui os cômodos ao longo da largura. No celular, a sacada fica no alto.
    const rumo = largo ? [-0.36, 0.93, 0.07] : [0, 0.98, 0.18];
    const centroX = x + (largo ? 1.25 : 0);
    v.flyTo([centroX + rumo[0] * distancia, Y + rumo[1] * distancia, alvoZ + rumo[2] * distancia],
      [centroX, Y + 0.45, alvoZ], dur(segundos));
  }
  function irPara(a) {
    if (fechada) { fechada = false; apresentar(); }
    foco = a.id; selAmb.value = a.id;
    const p = mundo(a), s = lado();
    v.flyTo([p.x + 2.2 * s, Y + 5.2, p.z + 5.4], [p.x, Y + 0.4, p.z - 0.4], dur(1.6));
  }

  let modelo;
  try {
    modelo = (await carregarGlb(arquivoApartamento('planta-mobiliada.glb'), aoProgresso || (() => {}))).scene;
  } catch (erro) {
    if (!cancelado()) { v.dispose(); canvas.remove(); throw erro; }
  }
  if (cancelado()) {
    if (modelo) descartar(modelo);
    v.dispose(); canvas.remove(); return { sair() {}, aplicar() {} };
  }
  modelo.traverse(obj => {
    if (!obj.isMesh) return;
    const material = obj.material;
    if (material.name === 'vidro') {
      material.transmission = 0;
      material.transparent = true; material.opacity = 0.12; material.depthWrite = false;
    }
    obj.castShadow = material.name !== 'vidro';
    obj.receiveShadow = true;
    material.envMapIntensity = 0.22;
    const acabamento = material.name === 'piso' ? 'piso' : material.name === 'piso_sacada' ? 'sacada' :
      ['madeira', 'madeira_clara', 'armario'].includes(material.name) ? 'veio' :
      ['manta', 'manta_verde', 'tecido', 'almofada', 'tapete', 'lencol'].includes(material.name) ? 'trama' : null;
    if (acabamento) aplicarTextura(material, acabamento);
  });
  const casas = { '01': modelo, '02': modelo.clone() };
  const ambiente = new THREE.HemisphereLight(0xfff3dc, 0xa39687, 0.8);
  ambiente.layers.enable(1); ambiente.layers.enable(2); v.scene.add(ambiente);
  v.sun.layers.enable(1); v.sun.layers.enable(2);
  v.sun.shadow.camera.layers.enable(1); v.sun.shadow.camera.layers.enable(2);
  const luminarias = [];
  for (const casa of Object.values(casas)) {
    for (const [x, z] of [[5.2, 3.8], [3.4, 10], [3.2, 17], [6.6, 21.2]]) {
      const ponto = new THREE.PointLight(0xffce99, 0, 6.8, 2);
      ponto.position.set(x, 2.4, z); casa.add(ponto); luminarias.push(ponto);
    }
  }
  function iluminar(s) {
    v.setSol(s, true);
    const dia = THREE.MathUtils.smoothstep(s.altura, -4, 12);
    if (!naTorre) v.renderer.toneMappingExposure *= 1 + 0.88 * dia;
    ambiente.intensity = 0.35 + 0.9 * dia;
    ambiente.color.setHex(0xffcf98).lerp(new THREE.Color(0xfff3df), dia);
    for (const ponto of luminarias) ponto.intensity = 17 * (1 - dia);
    v.renderer.shadowMap.needsUpdate = true;
  }
  function porNoAndar() {
    v.sun.target.position.set(0, Y, 11);
    iluminar(solAtual());
    for (const n of nucleos) n.position.y = Y;
    for (const [f, s] of [['01', 1], ['02', -1]]) {
      casas[f].scale.x = s; casas[f].position.set(-EIXO_X * s, Y + 0.01, -FRENTE_Z);
    }
  }
  for (const f of ['01', '02']) { v.scene.add(casas[f]); v.lados[f].interior = casas[f]; }

  // Cada final ocupa sua própria camada. A camada zero mantém a vista contextual da torre.
  for (const f of ['01','02']) casas[f].traverse(o => o.layers.enable(Number(f)));
  const praiaTex = new THREE.TextureLoader().load('/assets/residencial-atlantico/mare-sacada.webp');
  praiaTex.colorSpace = THREE.SRGBColorSpace;
  const areia = new THREE.MeshBasicMaterial({ map: praiaTex, transparent: true, depthWrite: false, toneMapped: false });
  areia.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 uvPraia = vMapUv * 2.0 - 1.0;
      diffuseColor.a *= 0.67 * (1.0 - smoothstep(0.48, 1.0, length(uvPraia)));`);
  };
  const praia = new THREE.Mesh(new THREE.PlaneGeometry(29, 6).rotateX(-Math.PI / 2), areia);
  praia.layers.set(1); praia.layers.enable(2); v.scene.add(praia);
  function apresentar() {
    if (fechada) v.clearCut();
    else if (v.cut !== andar) v.showCut(andar);
    for (const casa of Object.values(casas)) casa.visible = !fechada;
    for (const n of nucleos) n.visible = !fechada;
    abrirAndar.textContent = fechada ? 'Abrir andar' : 'Fechar prédio';
    abrirAndar.setAttribute('aria-expanded', String(!fechada));
    iluminar(solAtual());
    v.camera.layers.set(naTorre ? 0 : Number(final));
    v.scene.background = naTorre ? null : fundo;
    praia.position.set(lado() * 4.3, Y - 0.3, -3.3);
    botaoTorre.textContent = naTorre ? 'Isolar planta' : 'Ver na torre';
    botaoTorre.setAttribute('aria-pressed', String(naTorre));
    canvas.setAttribute('aria-label', fechada ? 'Torre completa do Residencial Atlântico. Use Abrir andar para ver o apartamento mobiliado.' : `Planta do Final ${final} no ${andar}º andar. Arraste para girar ou aproxime para ver os ambientes.`);
  }
  porNoAndar();
  v.renderer.shadowMap.needsUpdate = true;
  aoProgresso && aoProgresso(1);

  // interface: título, finais, ambientes, aviso, rótulos
  const mol = moldura(ui);
  const cabeca = mol.pôr('cabeca', '<h1>Apartamento <em class="titulo-final"></em></h1><p class="sub"><span class="sub-andar"></span> · 156,52 m² · 3 suítes, 2 com sacada · frente para o mar</p>');
  const direita = mol.pôr('direita', '<div class="finais" role="group" aria-label="Escolher o final"><button type="button" data-final="01">Final 01</button><button type="button" data-final="02">Final 02</button></div><button class="icone destaque abrir-andar" type="button" data-abrir-andar>Abrir andar</button>');
  const acoes = mol.pôr('acoes', `<button type="button" class="icone" data-geral>Enquadrar</button><button type="button" class="icone" data-contexto>Ver na torre</button><button type="button" class="chip" data-nomes aria-pressed="false">Nomes</button><label class="campo"><span class="sr">Andar</span><select data-andar>${ANDARES.filter((n) => n <= 11).map((n) => `<option value="${n}">${n}º andar</option>`).join('')}</select></label><label class="campo"><span class="sr">Ambiente</span><select data-ambiente><option value="" disabled selected>Ambiente</option>${AMBIENTES.map((a) => `<option value="${a.id}">${a.nome}</option>`).join('')}</select></label><button type="button" class="icone destaque" data-entrar>Entrar no apartamento</button>`);
  // a mesma barra do sol dos outros cenários: luz, sombras e, de noite, as luminárias acesas no apartamento
  const sol = barraSol(mol, 'acoes', iluminar);
  mol.pôr('aviso', 'Maquete ilustrativa: paredes da planta divulgada pela Sonego; móveis, entorno e andar aproximados. Medidas e acabamentos conforme o memorial.');
  const camadaRotulos = mol.pôr('rotulos', '');
  const selAmb = acoes.querySelector('[data-ambiente]');
  selAmb.addEventListener('change', () => irPara(AMBIENTES.find((a) => a.id === selAmb.value)));
  const rotulos = AMBIENTES.map((a) => {
    const el = document.createElement('button');
    el.type = 'button'; el.hidden = true; el.className = 'rotulo'; el.textContent = a.nome;
    el.addEventListener('click', () => irPara(a));
    camadaRotulos.appendChild(el);
    return { a, el };
  });
  const botaoTorre = acoes.querySelector('[data-contexto]');
  const abrirAndar = direita.querySelector('[data-abrir-andar]');
  abrirAndar.addEventListener('click', () => {
    fechada = !fechada; naTorre = true; apresentar(); visaoGeral();
  });
  botaoTorre.addEventListener('click', () => { fechada = false; naTorre = !naTorre; apresentar(); visaoGeral(); });
  const nomes = acoes.querySelector('[data-nomes]');
  nomes.addEventListener('click', () => {
    mostrarNomes = !mostrarNomes;
    nomes.setAttribute('aria-pressed', String(mostrarNomes));
    for (const { el } of rotulos) el.hidden = !mostrarNomes;
  });
  acoes.querySelector('[data-geral]').addEventListener('click', () => visaoGeral());
  acoes.querySelector('[data-entrar]').addEventListener('click', () => alvo.dispatchEvent(new CustomEvent('palco:ir', { detail: { cena: 'apartamento', final, ambiente: foco || 'living' } })));
  const selAndar = acoes.querySelector('[data-andar]');
  function trocarAndar(n) {
    andar = andarValido(n); Y = floorY(andar);
    selAndar.value = String(andar);
    cabeca.querySelector('.sub-andar').textContent = `${andar}º andar`;

    fechada = false; porNoAndar(); apresentar(); v.renderer.shadowMap.needsUpdate = true;
    visaoGeral();
  }
  selAndar.addEventListener('change', () => { trocarAndar(Number(selAndar.value)); alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { andar } })); });
  selAndar.value = String(andar);
  cabeca.querySelector('.sub-andar').textContent = `${andar}º andar`;

  function marcar() {
    direita.querySelectorAll('[data-final]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.final === final)));
    cabeca.querySelector('.titulo-final').textContent = `Final ${final}`;
  }
  function escolher(f, { mover = true } = {}) {
    final = f; marcar(); apresentar();
    if (mover) visaoGeral();
  }
  direita.querySelectorAll('[data-final]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.final === final && !fechada) return;
    fechada = false;
    escolher(b.dataset.final);
    alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { final } }));
  }));

  // Reposiciona as etiquetas apenas quando estão visíveis.
  let raf = 0;
  const p = new THREE.Vector3();
  function quadro() {
    raf = requestAnimationFrame(quadro);
    if (!mostrarNomes) return;
    const r = canvas.getBoundingClientRect(), cam = v.camera, postos = [];
    // rótulo não passa por baixo do cabeçalho nem do painel de baixo (aviso, ações, cenários)
    const topo = ((ui.cabeca?.closest('header') ?? ui.cabeca)?.getBoundingClientRect().bottom ?? 0) - r.top + 8, base = (ui.acoes?.parentElement?.getBoundingClientRect().top ?? r.bottom) - r.top - 8;
    for (const { a, el } of rotulos) {
      p.copy(mundo(a, Y + 1.2)).project(cam);
      const cx = (p.x * 0.5 + 0.5) * r.width, cy = (-p.y * 0.5 + 0.5) * r.height, w = el.offsetWidth / 2 + 4, h = el.offsetHeight / 2 + 4;
      const livre = postos.every((q) => Math.abs(q.x - cx) > q.w + w || Math.abs(q.y - cy) > q.h + h);
      const vis = !fechada && mostrarNomes && livre && cy - h > topo && cy + h < base && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && cam.position.distanceTo(mundo(a)) < 60;
      if (vis) postos.push({ x: cx, y: cy, w, h });
      el.tabIndex = vis ? 0 : -1;
      el.style.opacity = vis ? '1' : '0';
      el.style.pointerEvents = vis ? 'auto' : 'none';
      el.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
    }
  }

  escolher(final, { mover: false });
  visaoGeral(0.001);
  const orientar = matchMedia('(min-aspect-ratio: 5/4)');
  const reenquadrar = () => { if (!foco) visaoGeral(0.001); };
  orientar.addEventListener('change', reenquadrar);
  raf = requestAnimationFrame(quadro);

  return {
    info: () => ({ ...v.renderer.info.render, ...v.renderer.info.memory }),
    aplicar(novo = {}) {
      const f = novo.final === '02' ? '02' : '01';
      if (novo.andar != null && andarValido(novo.andar) !== andar) trocarAndar(novo.andar);
      if (f !== final) escolher(f);
    },
    sair() {
      orientar.removeEventListener('change', reenquadrar);
      cancelAnimationFrame(raf);
      sol.parar();
      v.dispose();
      canvas.remove();
      mol.limpar();
    },
  };
}
