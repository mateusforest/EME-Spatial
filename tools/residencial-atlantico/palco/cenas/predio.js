// Cenário Prédio: a torre inteira por fora, com a praia, o mar, a cidade e o céu.
// Hora do dia (amanhecer, tarde, entardecer, noite), pontos de vista e o passeio de câmera.
// Perfil leve: sem a planta e o interior (são da Planta), sombra de 2048 px e brilho só no desktop.
import { startViewer, MOMENTS, VIEWS } from '../../src/viewer.js';
import { moldura } from '../moldura.js';

const coarse = matchMedia('(pointer: coarse)').matches;
const ir = (alvo, cena, extra = {}) => alvo.dispatchEvent(new CustomEvent('palco:ir', { detail: { cena, ...extra } }));

export async function criar(alvo, params = {}, aoProgresso) {
  const canvas = document.createElement('canvas');
  canvas.className = 'cena-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A torre do Residencial Atlântico na beira-mar de Balneário Rincão. Arraste para girar, use dois dedos ou a roda do mouse para aproximar.');
  alvo.appendChild(canvas);

  const mol = moldura(params.ui);
  let passeio = null;
  const v = startViewer(canvas, {
    planUrl: null, interiorUrl: null, sombra: 2048, mar: 160, praia: [240, 40], bloom: !coarse, prMax: coarse ? 1.5 : 2,
    onMode(modo) {
      if (!passeio) return;
      const on = modo === 'tour';
      passeio.setAttribute('aria-pressed', String(on));
      passeio.textContent = on ? 'Parar o passeio' : 'Passeio';
    },
  });
  const hora = params.hora && MOMENTS[params.hora] ? params.hora : 'entardecer';
  v.setMoment(hora, true);
  Object.assign(v.controls, { enableZoom: true });

  mol.pôr('cabeca', '<h1>A torre <em>na beira-mar</em></h1><p class="sub">Balneário Rincão · fachada voltada para o mar</p>');
  const direita = mol.pôr('direita', `<div class="finais" role="group" aria-label="Hora do dia">${Object.entries(MOMENTS).map(([id, m]) => `<button type="button" data-hora="${id}" aria-pressed="${id === hora}">${m.label}</button>`).join('')}</div>`);
  direita.querySelectorAll('[data-hora]').forEach((b) => b.addEventListener('click', () => {
    direita.querySelectorAll('[data-hora]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    v.setMoment(b.dataset.hora);
  }));

  const acoes = mol.pôr('acoes', `<button type="button" class="icone destaque" data-planta>Ver a planta</button><ul class="chips" aria-label="Pontos de vista"><li><button type="button" class="chip" data-passeio aria-pressed="false">Passeio</button></li>${Object.entries(VIEWS).map(([id, w]) => `<li><button type="button" class="chip" data-vista="${id}">${w.label}</button></li>`).join('')}</ul>`);
  acoes.querySelector('[data-planta]').addEventListener('click', () => ir(alvo, 'planta'));
  passeio = acoes.querySelector('[data-passeio]');
  passeio.addEventListener('click', () => (v.mode === 'tour' ? v.stopTour() : v.startTour()));
  acoes.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => v.setView(b.dataset.vista)));

  mol.pôr('aviso', 'Maquete ilustrativa: torre a partir das plantas e perspectivas da Sonego; vizinhança e medidas aproximadas.');
  aoProgresso && aoProgresso(1);

  return {
    sair() { v.dispose(); canvas.remove(); mol.limpar(); },
    info: () => ({ ...v.renderer.info.render, ...v.renderer.info.memory }),
    aplicar() {},
  };
}
