// Cenário Prédio: a torre inteira por fora, com a praia, o mar, a cidade e o céu.
// Sol pela data e hora (barra do sol), pontos de vista e o passeio de câmera.
// Perfil leve: sem a planta e o interior (são da Planta), sombra de 2048 px e brilho só no desktop.
import { andaresDaTorre } from './andares.js';
import { PointLight } from 'three';
import { startViewer, VIEWS } from '../../src/viewer.js';
import { moldura } from '../moldura.js';
import { barraSol } from '../sol.js';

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
  const v = startViewer(canvas, { orlaLocal: true,
    planUrl: null, interiorUrl: null, sombra: 2048, mar: 160, praia: [240, 40], bloom: !coarse, prMax: coarse ? 1.5 : 2,
    onMode(modo) {
      if (!passeio) return;
      const on = modo === 'tour';
      passeio.setAttribute('aria-pressed', String(on));
      passeio.textContent = on ? 'Parar o passeio' : 'Passeio';
      if (!on && sol && sol.atual()) v.setSol(sol.atual(), false); // o passeio tem a luz dele; ao parar, volta a da barra
    },
  });
  let sol = null;
  Object.assign(v.controls, { enableZoom: true });

  mol.pôr('cabeca', '<h1>A torre <em>na beira-mar</em></h1><p class="sub">Passe sobre um andar ou toque para abrir a planta.</p>');
  const acoes = mol.pôr('acoes', `<button type="button" class="icone destaque" data-planta>Ver a planta</button><label class="campo"><span class="sr">Ponto de vista</span><select data-vista><option value="" disabled selected>Ângulo</option>${Object.entries(VIEWS).map(([id, w]) => `<option value="${id}">${w.label}</option>`).join('')}</select></label><button type="button" class="icone" data-passeio aria-pressed="false">Passeio</button>`);
  const andares = andaresDaTorre(v,canvas,alvo,n => ir(alvo, n === 13 ? 'vista' : 'planta', { andar:n }),params.andar);
  acoes.querySelector('[data-planta]').addEventListener('click', andares.abrirAtual);
  passeio = acoes.querySelector('[data-passeio]');
  passeio.addEventListener('click', () => (v.mode === 'tour' ? v.stopTour() : v.startTour()));
  acoes.querySelector('[data-vista]').addEventListener('change', (e) => v.setView(e.target.value));
  const vistaInicial = new URLSearchParams(location.search).get('vista');
  if (Object.hasOwn(VIEWS, vistaInicial)) {
    const vista = VIEWS[vistaInicial];
    acoes.querySelector('[data-vista]').value = vistaInicial;
    v.camera.position.set(...vista.pos);
    v.controls.target.set(...vista.target);
    v.controls.update();
  }
  const horariosDasVistas = { acesso: 19, praia: 18.75 };
  // Luz rasante no revestimento e luz sob a marquise, com alcance restrito ao térreo.
  const luminarias = [[1.1, 2.48, -0.65, 28], [6.8, 2.48, -0.65, 32],
    [-11.9, 0.45, -1.6, 26]]
    .map(([x,y,z,potencia]) => {
      const luz = new PointLight(0xffc084, 0, 8); luz.position.set(x,y,z); v.scene.add(luz);
      return { luz, potencia };
    });
  sol = barraSol(mol, 'acoes', (s) => {
    v.setSol(s);
    const k = Math.min(1, Math.max(0, (12 - s.altura) / 12));
    for (const { luz, potencia } of luminarias) luz.intensity = potencia * (0.12 + 0.88 * k);
  }, { hora: Object.hasOwn(horariosDasVistas, vistaInicial) ? horariosDasVistas[vistaInicial] : null });

  mol.pôr('aviso', 'Maquete ilustrativa: torre a partir das plantas e perspectivas da Sonego; vizinhança e medidas aproximadas.');
  aoProgresso && aoProgresso(1);

  return {
    sair() { andares.sair(); sol.parar(); v.dispose(); canvas.remove(); mol.limpar(); },
    info: () => ({ ...v.renderer.info.render, ...v.renderer.info.memory }),
    aplicar() {},
  };
}
