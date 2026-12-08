// Player da visita guiada: liga o roteiro embutido à cena, à fala, à interface e à mesa.
import { paradaInicial, criarVisita, recursosSeguintes } from '../core/visita.mjs';
import { duracaoCaminhoPrincipal } from '../core/roteiro.mjs';
import { ancoraNaTela, limitesDaCena, usarMiolo, filmeEmPe, filmeDaFala } from '../core/giro.mjs';
import { criarCena } from './cena.js';
import { criarFala, precisaHevc } from './fala.js';
import { criarInterface } from './interface.js';
import { abrirMesa } from './mesa.js';

const r = JSON.parse(document.getElementById('roteiro').textContent);
const $ = (id) => document.getElementById(id);
const midia = (p) => `${r.midia}/${p}`;
const reduzir = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// A passagem "-m" do celular só quando a tela mostra no máximo o miolo da cena de destino; senão, a de 1920.
const miolo = (c) => {
  const w = $('palco').clientWidth;
  return usarMiolo(c, limitesDaCena(c, w, $('palco').clientHeight), w);
};
// Tela em pé: o filme da parada toca na versão em pé, reenquadrada na corretora.
const emPe = () => filmeEmPe($('palco').clientWidth, $('palco').clientHeight);
const hevc = precisaHevc(); // no Safari a fala toca (e pré-carrega) o video_hevc
const VIDEO = /\.(mp4|webm|mov|m4v)$/i;
const AUDIO = /\.(mp3|m4a|aac|ogg|oga|opus|wav)$/i;

document.title = `Visita guiada · ${r.empreendimento.nome}`;

const visita = criarVisita(r, paradaInicial(r, location.hash));
const paradaAtual = () => r.paradas[visita.atual];
let andando = false;
let mesaAberta = false;
let mesa = null;

const temSom = Object.values(r.paradas).some((p) => p.fala?.audio || p.fala?.video || p.fala?.video_hevc)
  || Object.values(r.duvidas ?? {}).some((d) => d.fala?.audio);

const ui = criarInterface(r, visita, {
  comecar,
  escolher: seguir,
  duvida: abrirDuvida,
  olharCorretora,
  som: (ligado) => fala.definirSom(ligado),
  pausa: () => fala.alternar(),
  voltar: () => (fala.ativa() ? fala.voltar() : falarParada()),
  pular: () => fala.pular(),
  pularPassagem: () => cena.pularPassagem(),
});

const fala = criarFala({
  els: {
    video: $('corretora-video'), filme: $('cena-filme'), tela: $('corretora-tela'), corretora: $('corretora'), retrato: $('retrato'), nome: $('nome-corretora'),
    legenda: $('legenda'), frase: $('frase'), painel: $('painel'), titulo: $('fala-titulo'),
    btnPausa: $('btn-pausa'), btnPausaTexto: $('btn-pausa-texto'), btnVoltar: $('btn-voltar'), btnPular: $('btn-pular'),
  },
  midia: r.midia,
  corretora: r.corretora,
  aoMudar: () => posicionarCorretora(),
  filmeMudo: new URLSearchParams(location.search).get('filme') === 'mudo', // para testar o filme mudo com a voz à parte
});

const cena = criarCena({
  palco: $('palco'),
  camadas: [$('cena-a'), $('cena-b')],
  filme: $('cena-filme'),
  midia: r.midia,
  aoMover: (e) => posicionarCorretora(e),
});

// Quando a corretora aparece fora da tela (no celular, a cena mostra só um pedaço), a câmera vira até ela uma vez.
let virarAteCorretora = false;
function posicionarCorretora(e = cena.estado()) {
  const info = fala.posicionar(e);
  if (virarAteCorretora && info.ancorada) {
    virarAteCorretora = false;
    if (!info.visivel) { olharCorretora({ focar: false }); return; }
  }
  ui.indicador(info);
}

// Indicador "Olhar para a <corretora>": volta ao enquadramento inicial; se ela ainda ficar fora, vira até ela
// (no celular, para o meio da tela, onde ela cabe inteira; na tela larga, um pouco à direita do meio).
function olharCorretora({ focar = true } = {}) {
  const ancora = fala.ancora();
  if (!ancora) return;
  const { lim, dims } = cena.estado();
  let p = cena.inicial();
  const a = ancoraNaTela(ancora, p, lim, dims);
  if (!a.visivel) p = { x: p.x + dims.telaW * (dims.telaW < 600 ? 0.5 : 0.62) - a.left, y: p.y };
  cena.irPara(p, !reduzir());
  if (focar) $('palco').focus({ preventScroll: true });
}

// Ao chegar numa parada: imagens com <link rel="preload">, vídeos ocultos com preload="auto".
// `adiar`: a parada tem filme, e ele não divide a rede nem o decodificador do celular com os vídeos seguintes;
// eles ficam guardados até `soltarVideos()` (o filme baixou inteiro, saiu ou a fala acabou).
const precarregadas = new Set();
const audios = []; // guarda a referência para o navegador não descartar o áudio antes de baixar
// Áudios de reserva: a voz dessas falas já vai dentro do filme, então o áudio à parte só baixa se for preciso.
const reservas = new Set(Object.values(r.paradas).filter((p) => p.fala?.voz_no_filme && p.fala.audio).map((p) => midia(p.fala.audio)));
const reserva = (u) => reservas.has(u) && fala.vozNoFilme();
let videosAdiados = null;
function soltarVideos() {
  if (!videosAdiados) return;
  cena.precarregarVideos(videosAdiados);
  videosAdiados = null;
}
function precarregar(id, adiar = false) {
  const passagens = new Set((r.paradas[id].saidas ?? []).flatMap((s) => [s.passagem, s.passagem_celular]).filter(Boolean).map(midia));
  const videos = [];
  for (const u of recursosSeguintes(r, id, miolo, { hevc, emPe: emPe() })) {
    if (VIDEO.test(u)) {
      if (!(reduzir() && passagens.has(u))) videos.push(u);
      continue;
    }
    if (precarregadas.has(u) || reserva(u)) continue;
    precarregadas.add(u);
    if (AUDIO.test(u)) audios.push(Object.assign(new Audio(), { preload: 'auto', src: u }));
    else document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'image', href: u }));
  }
  if (adiar) videosAdiados = videos;
  else { videosAdiados = null; cena.precarregarVideos(videos); }
}

function chegar(id, { falar = true } = {}) {
  const p = r.paradas[id];
  if (location.hash.slice(1) !== p.modulo) history.replaceState(null, '', `#${p.modulo}`);
  ui.parada(p);
  precarregar(id, falar && !!p.fala?.audio && !!filmeDaFala(p.fala, emPe()));
  if (falar) falarParada();
  else depoisDaFala();
}

// A legenda recebe o texto novo antes de o foco chegar a "Continuar", que a tem como descrição (aria-describedby):
// o leitor de tela lê a fala junto com o botão.
function falarParada() {
  const p = paradaAtual();
  virarAteCorretora = true;
  fala.tocar(p.fala, { ancora: p.fala.ancora, emPe: emPe(), aoBaixar: soltarVideos }, depoisDaFala);
  ui.estado('falando', { focar: true });
  ui.apoio(null);
}

function depoisDaFala() {
  soltarVideos();
  if (visita.atual === r.mesa?.parada) {
    if (!mesaAberta) {
      mesaAberta = true;
      mesa = abrirMesa(r, visita, mesaUi);
    } else mesa?.retomar(); // voltou de uma dúvida: a legenda mostra de novo a fala do passo
    ui.estado('mesa', { focar: true });
    return;
  }
  ui.estado('escolhendo', { focar: true });
}

function abrirDuvida(id) {
  const d = r.duvidas[id];
  visita.abrirDuvida(id);
  fala.tocar(d.fala, { ancora: paradaAtual().fala?.ancora, duvida: true, titulo: d.pergunta }, depoisDaFala);
  ui.estado('falando', { focar: true });
  ui.apoio(d.apoio, d.pergunta);
}

async function seguir(i) {
  if (andando) return;
  andando = true;
  const { destino, passagem, passagemCelular } = visita.escolher(i);
  const cel = miolo(r.paradas[destino].cena);
  const src = cel ? passagemCelular : passagem;
  fala.parar();
  ui.ocupar(i);
  try {
    await cena.passar(r.paradas[destino].cena, {
      url: src ? midia(src) : null,
      celular: cel,
      reduzir: reduzir(),
      aoEsperar: () => ui.ocupar(i, true),
      aoDecidir: (modo) => { ui.estado('passando'); ui.pularPassagem(modo === 'passagem'); },
    });
  } finally {
    andando = false;
  }
  chegar(destino);
}

async function irPara(id, { falar = true } = {}) {
  if (andando) return;
  andando = true;
  fala.parar();
  ui.estado('passando');
  try {
    await cena.passar(r.paradas[id].cena, { reduzir: reduzir() });
  } finally {
    andando = false;
  }
  visita.ir(id);
  mesaAberta = false;
  chegar(id, { falar });
}

const mesaUi = {
  secao: $('mesa'),
  irPara,
  falar: (f, aoTerminar) => fala.tocar(typeof f === 'string' ? { texto: f } : f, { ancora: paradaAtual().fala?.ancora }, aoTerminar),
};

function comecar() {
  if (temSom) fala.destravar();
  chegar(visita.atual);
}

// As setas giram a cena só com o foco na cena, no corpo da página ou num controle fora do painel que não rola.
// No painel (a conversa e a mesa), elas fazem o de sempre: rolar o painel, mexer nos campos.
const rola = (el) => el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY);
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || ui.naTelaInicial() || ui.dialogoAberto()) return;
  const alvo = e.target;
  if (alvo !== $('palco') && alvo !== document.body && (!(alvo instanceof Element) || alvo.closest('#painel, input, textarea, select, [contenteditable="true"]') || rola(alvo))) return;
  if (cena.tecla(e.key)) e.preventDefault();
});

// A tela virou no meio da parada: o filme troca para a versão que cabe (em pé ou deitada).
window.addEventListener('resize', () => fala.ajustarFilme(emPe()));

// Um quadro (iframe) que troca só o "#" do endereço para outro módulo: a visita recomeça nesse módulo.
// (chegar() usa replaceState, que não dispara hashchange.)
window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (id !== paradaAtual().modulo && r.modulos.some((m) => m.id === id)) location.reload();
});

let minutos = null;
try { minutos = Math.max(1, Math.ceil(duracaoCaminhoPrincipal(r) / 60)); } catch { /* sem caminho até a mesa: não diz a duração */ }
ui.iniciar({ minutos, temSom });
cena.mostrar(paradaAtual().cena, { esmaecer: false });
// Na tela inicial, a primeira parada já vai baixando: o filme e, se a voz não vai dentro dele, a voz (para sair na hora).
if (paradaAtual().fala?.audio) {
  if (!reserva(midia(paradaAtual().fala.audio))) audios.push(Object.assign(new Audio(), { preload: 'auto', src: midia(paradaAtual().fala.audio) }));
  fala.aquecerFilme(paradaAtual().fala, emPe());
}

// Modo de diagnóstico (?diag=1 no endereço): um quadro no alto da tela com o que o filme e a voz estão fazendo,
// para quem está com o celular na mão mandar um print quando algo trava. Não aparece na visita normal.
if (new URLSearchParams(location.search).has('diag')) {
  const quadro = Object.assign(document.createElement('div'), { id: 'diag' });
  quadro.setAttribute('aria-hidden', 'true');
  quadro.style.cssText = 'position:fixed;z-index:99;left:8px;right:8px;top:156px;margin:0;padding:8px 10px;border-radius:10px;'
    + 'background:rgba(0,0,0,.78);color:#fff;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;overflow-wrap:anywhere;pointer-events:none';
  document.body.append(quadro);
  const rede = navigator.connection ? `${navigator.connection.effectiveType ?? '?'} ${navigator.connection.downlink ?? '?'} Mbps` : 'não informada';
  const aparelho = /iPhone|iPad/.test(navigator.userAgent) ? `iPhone/iPad ${(/OS (\d+_\d+)/.exec(navigator.userAgent)?.[1] ?? '').replace('_', '.')}`
    : /Android/.test(navigator.userAgent) ? `Android ${/Android ([\d.]+)/.exec(navigator.userAgent)?.[1] ?? ''}` : 'computador';
  setInterval(() => {
    const d = fala.diagnostico();
    const linhas = [
      `${aparelho} · tela ${innerWidth}×${innerHeight} · rede ${rede}`,
      `${paradaAtual().titulo ?? visita.atual} · ${d.arquivo} · ${d.estado}`,
      `modo: ${d.modo}`,
      `filme ${d.filme}s · voz ${d.voz}s · distância ${d.distancia ?? '-'}s · passo ${d.passo}`,
      `baixado à frente ${d.baixadoAFrente}s · pronto ${d.pronto} · esperas nesta fala ${d.esperas}`,
      `engasgos ${d.engasgos} · avisos ${d.avisos} · saltos ${d.saltos} · passos ${d.passos} · alinhou ${d.alinhou} · filme saiu ${d.largou}${d.motivo ? ` (${d.motivo})` : ''}`,
      ...d.notas,
    ];
    quadro.replaceChildren(...linhas.map((l) => Object.assign(document.createElement('div'), { textContent: l })));
  }, 500);
}

// Aberta por cima da página do empreendimento (?embed=1 num iframe): botão e Esc pedem à página que feche a visita.
if (new URLSearchParams(location.search).has('embed') && window.parent !== window) {
  const fechar = () => window.parent.postMessage({ tipo: 'visita:fechar' }, location.origin);
  const btn = document.getElementById('btn-fechar-visita');
  btn.hidden = false;
  btn.addEventListener('click', fechar);
  const voltar = document.getElementById('btn-voltar-pagina');
  voltar.hidden = false;
  voltar.addEventListener('click', fechar);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) fechar(); });
}
