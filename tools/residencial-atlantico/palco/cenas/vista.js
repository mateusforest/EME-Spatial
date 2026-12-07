// Cenário Vista da sacada: a câmera na sacada do andar e do final escolhidos, olhando o mar.
// Arrastar gira a cabeça. Andar (1º ao 11º e cobertura), final e hora do dia mudam a vista sem recarregar.
// Perfil leve: sem cidade (fica atrás de quem olha o mar), sem planta, sombra de 2048 px e brilho só no desktop.
import { startViewer, MOMENTS } from '../../src/viewer.js';
import { ANDARES } from '../rota.js';
import { floorY } from '../../src/tower.js';
import { moldura } from '../moldura.js';

const coarse = matchMedia('(pointer: coarse)').matches;
const nomeAndar = (n) => (n >= 13 ? 'Cobertura duplex' : n + 'º andar');

export async function criar(alvo, params = {}, aoProgresso) {
  let final = params.final === '02' ? '02' : '01';
  let andar = params.andar ?? 8;
  let altura = 0;

  const canvas = document.createElement('canvas');
  canvas.className = 'cena-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Vista da sacada do Residencial Atlântico para o mar de Balneário Rincão. Arraste para olhar em volta.');
  alvo.appendChild(canvas);

  const mol = moldura(params.ui);
  let sub = null;
  const v = startViewer(canvas, {
    planUrl: null, interiorUrl: null, cidade: false, sombra: 2048, mar: 220, praia: [240, 40], bloom: !coarse, prMax: coarse ? 1.5 : 2,
    onMode(modo, info) {
      if (modo !== 'balcony') return;
      altura = info.height;
      if (sub) sub.textContent = `Final ${final} · ${nomeAndar(andar)} · cerca de ${Math.round(altura + 0.8)} m acima da areia`;
    },
  });
  let hora = 'entardecer';
  v.setMoment(hora, true);

  const cabeca = mol.pôr('cabeca', '<h1>Vista <em>da sacada</em></h1><p class="sub"></p>');
  sub = cabeca.querySelector('.sub');
  const direita = mol.pôr('direita', '<div class="finais" role="group" aria-label="Escolher o final"><button type="button" data-final="01">Final 01</button><button type="button" data-final="02">Final 02</button></div>');
  const acoes = mol.pôr('acoes', `<label class="campo"><span class="sr">Andar</span><select data-andar>${ANDARES.map((n) => `<option value="${n}">${nomeAndar(n)}</option>`).join('')}</select></label><ul class="chips" aria-label="Hora do dia">${Object.entries(MOMENTS).map(([id, m]) => `<li><button type="button" class="chip" data-hora="${id}">${m.label}</button></li>`).join('')}</ul>`);
  mol.pôr('aviso', 'Vista ilustrativa: altura aproximada pelo andar; a orla e o entorno são simplificados.');
  const sel = acoes.querySelector('[data-andar]');

  function marcar() {
    direita.querySelectorAll('[data-final]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.final === final)));
    acoes.querySelectorAll('[data-hora]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hora === hora)));
    sel.value = String(andar);
  }
  function irSacada() { marcar(); v.goBalcony(andar, final === '02' ? 2 : 1); }
  const avisar = () => alvo.dispatchEvent(new CustomEvent('palco:rota', { detail: { final, andar } }));

  direita.querySelectorAll('[data-final]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.final === final) return;
    final = b.dataset.final; irSacada(); avisar();
  }));
  sel.addEventListener('change', () => { andar = Number(sel.value); irSacada(); avisar(); });
  acoes.querySelectorAll('[data-hora]').forEach((b) => b.addEventListener('click', () => { hora = b.dataset.hora; v.setMoment(hora); marcar(); }));

  // começa sobre o mar, à frente da sacada e já olhando o mar, e recua até ela
  const s = final === '02' ? 1 : -1, y = floorY(Math.min(andar, 13)) + 1.62;
  v.flyTo([5.6 * s, y + 5, -12], [5.6 * s + 3, y - 2, -40], 0.001, () => setTimeout(irSacada, 100));
  marcar();
  aoProgresso && aoProgresso(1);

  return {
    info: () => ({ ...v.renderer.info.render, ...v.renderer.info.memory }),
    aplicar(novo = {}) {
      const f = novo.final === '02' ? '02' : '01', n = novo.andar ?? andar;
      if (f !== final || n !== andar) { final = f; andar = n; irSacada(); }
    },
    sair() { v.dispose(); canvas.remove(); mol.limpar(); },
  };
}
