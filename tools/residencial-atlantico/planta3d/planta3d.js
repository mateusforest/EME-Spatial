// Planta em 3D: a torre do Atlântico cortada num andar, com os dois apartamentos mobiliados em volume
// (paredes da planta humanizada, móveis aproximados) e a praia, o mar e o céu ao redor.
// O Final 01 fica em x < 0 (à esquerda de quem olha o mar); o Final 02 é o espelho, em x > 0.
import * as THREE from 'three';
import { startViewer } from '../src/viewer.js';
import { floorY } from '../src/tower.js';
import { AMBIENTES, PX, RECORTE } from './interior.js';

const ANDAR = 10;
const Y = floorY(ANDAR);
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('palco');
const v = startViewer(canvas, { cutAt: 1.3 });
v.setMoment('tarde', true);
v.showCut(ANDAR);
Object.assign(v.controls, { minDistance: 2.5, maxDistance: 140, enableZoom: true });

let final = '01';
const lado = () => (final === '02' ? 1 : -1);
// px da planta recortada -> mundo, no apartamento escolhido
function mundo(a, y = Y) {
  const x = (a.x + RECORTE[0] - 758) / PX;
  return new THREE.Vector3(final === '02' ? -x : x, y, (a.y + RECORTE[1] - 300) / PX);
}
const dur = (s) => (reduz ? 0.001 : s);

// visão geral: do lado da cidade, alto, olhando o apartamento com o mar ao fundo
function visaoGeral() {
  const s = lado(), largo = canvas.clientWidth / canvas.clientHeight > 1;
  const alvo = [4 * s, Y, largo ? 5 : 8];
  const pos = largo ? [9 * s, Y + 24, 42] : [5 * s, Y + 36, 48];
  v.flyTo(pos, alvo, dur(2.4));
}
// um ambiente: de perto, um pouco de lado, olhando para o mar
function irPara(a) {
  const p = mundo(a), s = lado();
  v.flyTo([p.x + 2.2 * s, Y + 5.2, p.z + 5.4], [p.x, Y + 0.4, p.z - 0.4], dur(1.6));
}

// rótulos sobre os ambientes e atalhos embaixo
const camada = document.getElementById('rotulos');
const lista = document.getElementById('ambientes');
const rotulos = AMBIENTES.map((a) => {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'rotulo'; el.textContent = a.nome;
  el.addEventListener('click', () => irPara(a));
  camada.appendChild(el);
  const li = document.createElement('li'), b = document.createElement('button');
  b.type = 'button'; b.className = 'chip'; b.textContent = a.nome;
  b.addEventListener('click', () => irPara(a));
  li.appendChild(b); lista.appendChild(li);
  return { a, el };
});

function escolher(f, mover = true) {
  final = f;
  document.querySelectorAll('[data-final]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.final === f)));
  document.getElementById('titulo-final').textContent = `Final ${f}`;
  if (mover) visaoGeral();
}
document.querySelectorAll('[data-final]').forEach((b) => b.addEventListener('click', () => escolher(b.dataset.final)));
document.getElementById('btn-geral').addEventListener('click', visaoGeral);
escolher(new URLSearchParams(location.search).get('final') === '02' ? '02' : '01', false);

// começa vendo a torre inteira do lado da cidade e desce até o andar cortado
v.flyTo([18 * lado(), Y + 60, 95], [0, Y - 6, 0], 0.001, () => setTimeout(visaoGeral, 300));

let pronto = false;
v.interiorPronto.then(() => { pronto = true; document.getElementById('carregando').hidden = true; });

const p = new THREE.Vector3();
function rotular() {
  requestAnimationFrame(rotular);
  const r = canvas.getBoundingClientRect(), cam = v.camera;
  for (const { a, el } of rotulos) {
    p.copy(mundo(a, Y + 1.2)).project(cam);
    const dist = cam.position.distanceTo(mundo(a));
    const vis = pronto && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && dist < 60;
    el.style.opacity = vis ? '1' : '0';
    el.style.pointerEvents = vis ? 'auto' : 'none';
    el.style.transform = `translate(${(p.x * 0.5 + 0.5) * r.width}px, ${(-p.y * 0.5 + 0.5) * r.height}px) translate(-50%, -50%)`;
  }
}
requestAnimationFrame(rotular);
