import * as THREE from 'three';
import { lajeLocal } from './pontos.js';

// Rasteriza uma vez as barreiras na altura das pernas e do tronco.
// A consulta durante a caminhada custa um único acesso, inclusive no celular.
export function mapaDePassagem(casa) {
  casa.updateMatrixWorld(true);
  const laje = lajeLocal();
  const escala = 12, margem = 1;
  const minX = Math.min(...laje.map(p => p[0])) - margem;
  const minZ = Math.min(...laje.map(p => p[1])) - margem;
  const tela = document.createElement('canvas');
  tela.width = Math.ceil((Math.max(...laje.map(p => p[0])) + margem - minX) * escala);
  tela.height = Math.ceil((Math.max(...laje.map(p => p[1])) + margem - minZ) * escala);
  const ctx = tela.getContext('2d', {willReadFrequently: true});
  ctx.setTransform(escala, 0, 0, escala, -minX * escala, -minZ * escala);
  ctx.beginPath();
  laje.forEach(([x,z], i) => i ? ctx.lineTo(x,z) : ctx.moveTo(x,z));
  ctx.closePath();
  ctx.fillStyle = 'white'; ctx.fill();
  ctx.lineWidth = 0.34; ctx.lineJoin = 'round'; ctx.stroke();
  const pontos = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const niveis = [0.4, 0.87, 1.38];
  casa.traverse(obj => {
    if (!obj.isMesh || obj.name.startsWith('folhas')) return;
    const pos = obj.geometry.attributes.position, idx = obj.geometry.index;
    const count = idx ? idx.count : pos.count;
    ctx.beginPath();
    for (let i = 0; i < count; i += 3) {
      for (let j = 0; j < 3; j++) pontos[j].fromBufferAttribute(pos, idx ? idx.getX(i+j) : i+j).applyMatrix4(obj.matrixWorld);
      for (const altura of niveis) {
        let primeiro = true;
        for (let j = 0; j < 3; j++) {
          const a = pontos[j], b = pontos[(j+1)%3];
          if ((a.y < altura) === (b.y < altura)) continue;
          const t = (altura-a.y)/(b.y-a.y);
          const x = a.x + t*(b.x-a.x), z = a.z + t*(b.z-a.z);
          if (primeiro) ctx.moveTo(x,z); else ctx.lineTo(x,z);
          primeiro = false;
        }
      }
    }
    ctx.stroke();
  });
  const pixels = ctx.getImageData(0, 0, tela.width, tela.height).data;
  return (x,z) => {
    const col = Math.floor((x-minX)*escala), row = Math.floor((z-minZ)*escala);
    const offset = (row*tela.width+col)*4;
    return col>=0 && col<tela.width && row>=0 && row<tela.height && pixels[offset]>220 && pixels[offset+3]===255;
  };
}

export function controleDePasso(canvas, habilitado) {
  const teclas = new Set();
  let dx = 0, dy = 0, dedo = null;
  const controle = document.createElement('button');
  controle.type = 'button';
  controle.className = 'passo';
  controle.setAttribute('aria-label', 'Caminhar. Arraste o controle na direção desejada.');
  controle.innerHTML = '<span aria-hidden="true">✥</span>';
  canvas.after(controle);
  function parar() {
    teclas.clear(); dedo = null; dx = dy = 0;
    controle.firstChild.style.transform = '';
  }
  function apontar(e) {
    const rect = controle.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width/2)/24;
    const y = (rect.top + rect.height/2 - e.clientY)/24;
    const dist = Math.max(1, Math.hypot(x,y));
    dx=x/dist; dy=y/dist;
    controle.firstChild.style.transform = 'translate('+dx*15+'px,'+(-dy*15)+'px)';
  }
  controle.onpointerdown = e => {
    if (dedo !== null) return;
    dedo=e.pointerId; controle.setPointerCapture(dedo); apontar(e);
  };
  controle.onpointermove = e => { if (e.pointerId===dedo) apontar(e); };
  controle.onlostpointercapture = parar;
  const direcoes = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  function pressionar(e) {
    if (!habilitado() || e.altKey || e.ctrlKey || e.metaKey || !direcoes.includes(e.code)) return;
    if (![canvas,controle,document.body].includes(document.activeElement)) return;
    e.preventDefault(); teclas.add(e.code);
  }
  const soltar = e => teclas.delete(e.code);
  window.addEventListener('keydown', pressionar);
  window.addEventListener('keyup', soltar);
  window.addEventListener('blur', parar);
  document.addEventListener('visibilitychange', parar);
  return {
    controle, parar,
    eixo() {
      const x = dx + Number(teclas.has('KeyD')) - Number(teclas.has('KeyA'));
      const y = dy + Number(teclas.has('KeyW') || teclas.has('ArrowUp')) - Number(teclas.has('KeyS') || teclas.has('ArrowDown'));
      const norma = Math.max(1, Math.hypot(x,y));
      return [x/norma,y/norma,Number(teclas.has('ArrowLeft'))-Number(teclas.has('ArrowRight'))];
    },
    sair() {
      window.removeEventListener('keydown', pressionar); window.removeEventListener('keyup', soltar);
      window.removeEventListener('blur', parar); document.removeEventListener('visibilitychange', parar);
      controle.remove();
    }
  };
}
