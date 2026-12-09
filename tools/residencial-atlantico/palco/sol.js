// Sol de Balneário Rincão para o palco: posição real pelo dia e pela hora (NOAA, o mesmo cálculo das outras
// apresentações) e a barra que o visitante arrasta. No 3D o mar fica em −z; RUMO_MAR é para onde a praia olha.
import { sunPosition, localToUtcMs, sunTimes } from '../../bernardi-feliciano/src/solar.js';

export const LOCAL = { lat: -28.840653, lon: -49.239382 }; // orla de Balneário Rincão
export const RUMO_MAR = 115; // graus a partir do norte: a costa corre de nordeste a sudoeste e o mar fica a sudeste
const ANO = 2026;
const RAD = Math.PI / 180;
const BUSSOLA = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];

// direção do sol no referencial da cena: −z = mar, +x = à direita de quem olha o mar
export function solEm(mes, dia, hora) {
  const { azimuth, elevation } = sunPosition(localToUtcMs(ANO, mes, dia, hora), LOCAL.lat, LOCAL.lon);
  const r = (azimuth - RUMO_MAR) * RAD, e = elevation * RAD;
  return {
    azimute: azimuth, altura: elevation, manha: hora < 12,
    dir: [Math.sin(r) * Math.cos(e), Math.sin(e), -Math.cos(r) * Math.cos(e)],
    de: BUSSOLA[Math.round(azimuth / 45) % 8],
  };
}

export function horarios(mes, dia) {
  const t = sunTimes(ANO, mes, dia);
  return { nasce: t.sunrise, poe: t.sunset };
}

export const fmtHora = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };

const DIAS = [[1, 21, '21 jan'], [2, 21, '21 fev'], [3, 20, '20 mar, outono'], [4, 21, '21 abr'], [5, 21, '21 mai'], [6, 21, '21 jun, inverno'], [7, 21, '21 jul'], [8, 21, '21 ago'], [9, 22, '22 set, primavera'], [10, 21, '21 out'], [11, 21, '21 nov'], [12, 21, '21 dez, verão']];
const PLAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4l14 8-14 8z"/></svg>';
const PAUSA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5v14"/><path d="M16 5v14"/></svg>';

// Barra do sol dentro de um espaço da moldura. aoMudar(sol) recebe solEm(...) a cada mudança.
// Começa no mês de hoje, um pouco antes do pôr do sol. Devolve { atual(), parar() }.
// o dia e a hora escolhidos valem para todos os cenários: quem vai do prédio para a sacada encontra a mesma luz
let lembrado = null;
/** o sol escolhido por último (ou o padrão, 10h de hoje), para cenários sem barra própria, como a planta */
export function solAtual() {
  const [m, d] = lembrado ? lembrado.dia.split('-').map(Number) : [new Date().getMonth() + 1, 21];
  return solEm(m, d, lembrado ? lembrado.hora : 7.5);
}

export function barraSol(mol, espaco, aoMudar, { hora = null, amanhecer = false } = {}) {
  const hoje = lembrado ? Number(lembrado.dia.split('-')[0]) : new Date().getMonth() + 1;
  const el = mol.pôr(espaco, `<div class="sol" role="group" aria-label="Luz do sol">
    <label class="campo"><span class="sr">Dia do ano</span><select data-dia>${DIAS.map(([m, d, n]) => `<option value="${m}-${d}"${m === hoje ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <input type="range" min="5" max="20.5" step="0.0833333" aria-label="Hora do dia" data-hora>
    <button type="button" class="chip" data-periodo="9" aria-label="Ver luz das 9 horas">9h</button>
    <button type="button" class="chip" data-periodo="16" aria-label="Ver luz das 16 horas">16h</button>
    <output data-texto aria-hidden="true"></output>
    <button type="button" class="icone redondo" data-play aria-pressed="false" aria-label="Ver o dia passar">${PLAY}</button>
    <p class="info" data-info></p>
  </div>`);
  const dia = el.querySelector('[data-dia]'), faixa = el.querySelector('[data-hora]'), texto = el.querySelector('[data-texto]');
  const play = el.querySelector('[data-play]'), info = el.querySelector('[data-info]');
  const data = () => dia.value.split('-').map(Number);
  const [mesInicial, diaInicial] = data();
  const horaPadrao = amanhecer ? horarios(mesInicial, diaInicial).nasce + 0.65 : 7.5;
  faixa.value = String(hora ?? lembrado?.hora ?? horaPadrao);

  let ultimo = null, leitura = null;
  // hContinua: a hora exata enquanto o dia passa sozinho. A barra anda em passos de 5 min e arredonda o valor;
  // ler a hora dela a cada quadro prendia o play no mesmo lugar (cada quadro soma bem menos que 5 min)
  function mudar(hContinua = null) {
    const [m, d] = data(), h = hContinua ?? Number(faixa.value), s = solEm(m, d, h);
    const chave = dia.value + fmtHora(h);
    if (leitura !== chave) {
      leitura = chave;
      const t = horarios(m, d);
      texto.textContent = fmtHora(h);
      faixa.setAttribute('aria-valuetext', fmtHora(h));
      const pos = s.altura > 0 ? `Sol a ${Math.round(s.altura)}° de altura, vindo do ${s.de}` : 'Sol abaixo do horizonte';
      info.innerHTML = `<span class="h">${fmtHora(h)} · </span>${pos}. Nasce às ${fmtHora(t.nasce)} e se põe às ${fmtHora(t.poe)}.`;
    }
    ultimo = s; lembrado = { dia: dia.value, hora: h }; aoMudar(s);
  }
  faixa.addEventListener('input', () => { if (raf) parar(); mudar(); });
  dia.addEventListener('change', () => mudar(raf ? hAnim : null));

  let raf = 0, hAnim = 10;
  function parar() { cancelAnimationFrame(raf); raf = 0; play.setAttribute('aria-pressed', 'false'); play.setAttribute('aria-label', 'Ver o dia passar'); play.innerHTML = PLAY; }
  for (const b of el.querySelectorAll('[data-periodo]')) b.onclick = () => {
    parar(); faixa.value = b.dataset.periodo; mudar();
  };
  play.addEventListener('click', () => {
    if (raf) { parar(); return; }
    play.setAttribute('aria-pressed', 'true'); play.setAttribute('aria-label', 'Parar o dia'); play.innerHTML = PAUSA;
    let antes = performance.now();
    hAnim = Number(faixa.value) >= 20.5 ? 5 : Number(faixa.value);
    const passo = (agora) => {
      hAnim += (Math.min(500, agora - antes) / 1000) * 0.6; antes = agora; // 0,6 h por segundo: o dia inteiro em ~26 s
      if (hAnim > 20.5) hAnim = 5;
      faixa.value = String(hAnim); mudar(hAnim);
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
  });
  mudar();
  return { atual: () => ultimo, parar };
}
