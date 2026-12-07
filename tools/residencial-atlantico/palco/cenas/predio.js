// Cenário Prédio: a torre inteira por fora, com a praia, o mar e o céu do entardecer.
// Perfil leve: sombra de 2048 px e brilho só no desktop. "Ver a planta" leva ao cenário Planta.
import { startViewer } from '../../src/viewer.js';

const coarse = matchMedia('(pointer: coarse)').matches;

export async function criar(alvo, params = {}, aoProgresso) {
  const canvas = document.createElement('canvas');
  canvas.className = 'cena-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A torre do Residencial Atlântico na beira-mar de Balneário Rincão, no entardecer. Arraste para girar.');
  alvo.appendChild(canvas);

  const v = startViewer(canvas, { sombra: 2048, bloom: !coarse, prMax: coarse ? 1.5 : 2 });
  v.setMoment('entardecer', true);
  Object.assign(v.controls, { enableZoom: true });

  const ui = params.ui;
  ui.cabeca.innerHTML = '<h1>A torre <em>na beira-mar</em></h1><p class="sub">Balneário Rincão · fachada voltada para o mar</p>';
  ui.acoes.innerHTML = '<button type="button" class="icone destaque">Ver a planta</button>';
  ui.acoes.querySelector('button').addEventListener('click', () => alvo.dispatchEvent(new CustomEvent('palco:ir', { detail: { cena: 'planta' } })));
  ui.aviso.textContent = 'Maquete ilustrativa: torre a partir das plantas e perspectivas da Sonego; vizinhança e medidas aproximadas.';
  aoProgresso && aoProgresso(1);

  return {
    sair() { v.dispose(); canvas.remove(); ui.cabeca.replaceChildren(); ui.acoes.replaceChildren(); ui.aviso.textContent = ''; },
    aplicar() {},
  };
}
