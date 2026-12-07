// Cenário Prédio: a torre inteira por fora, com a praia, o mar e o céu do entardecer.
// Perfil leve: sem a planta e o interior (são da Planta), sombra de 2048 px e brilho só no desktop. "Ver a planta" leva ao cenário Planta.
import { startViewer } from '../../src/viewer.js';
import { moldura } from '../moldura.js';

const coarse = matchMedia('(pointer: coarse)').matches;

export async function criar(alvo, params = {}, aoProgresso) {
  const canvas = document.createElement('canvas');
  canvas.className = 'cena-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A torre do Residencial Atlântico na beira-mar de Balneário Rincão, no entardecer. Arraste para girar.');
  alvo.appendChild(canvas);

  const v = startViewer(canvas, { planUrl: null, interiorUrl: null, sombra: 2048, mar: 160, praia: [240, 40], bloom: !coarse, prMax: coarse ? 1.5 : 2 });
  v.setMoment('entardecer', true);
  Object.assign(v.controls, { enableZoom: true });

  const mol = moldura(params.ui);
  mol.pôr('cabeca', '<h1>A torre <em>na beira-mar</em></h1><p class="sub">Balneário Rincão · fachada voltada para o mar</p>');
  mol.pôr('acoes', '<button type="button" class="icone destaque">Ver a planta</button>').querySelector('button').addEventListener('click', () => alvo.dispatchEvent(new CustomEvent('palco:ir', { detail: { cena: 'planta' } })));
  mol.pôr('aviso', 'Maquete ilustrativa: torre a partir das plantas e perspectivas da Sonego; vizinhança e medidas aproximadas.');
  aoProgresso && aoProgresso(1);

  return {
    sair() { v.dispose(); canvas.remove(); mol.limpar(); },
    info: () => ({ ...v.renderer.info.render, ...v.renderer.info.memory }),
    aplicar() {},
  };
}
