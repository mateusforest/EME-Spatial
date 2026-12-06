// Player da visita guiada: liga o roteiro embutido à cena, à fala, à interface e à mesa.
import { paradaInicial, criarVisita, recursosSeguintes } from '../core/visita.mjs';
import { duracaoCaminhoPrincipal } from '../core/roteiro.mjs';
import { ancoraNaTela } from '../core/giro.mjs';
import { criarCena } from './cena.js';
import { criarFala } from './fala.js';
import { criarInterface } from './interface.js';
import { abrirMesa } from './mesa.js';

const r = JSON.parse(document.getElementById('roteiro').textContent);
const $ = (id) => document.getElementById(id);
const midia = (p) => `${r.midia}/${p}`;
const reduzir = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const celular = () => window.matchMedia('(max-aspect-ratio: 1/1)').matches;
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
    video: $('corretora-video'), corretora: $('corretora'), retrato: $('retrato'), nome: $('nome-corretora'),
    legenda: $('legenda'), titulo: $('fala-titulo'),
    btnPausa: $('btn-pausa'), btnPausaTexto: $('btn-pausa-texto'), btnVoltar: $('btn-voltar'), btnPular: $('btn-pular'),
  },
  midia: r.midia,
  corretora: r.corretora,
  aoMudar: () => posicionarCorretora(),
});

const cena = criarCena({
  palco: $('palco'),
  camadas: [$('cena-a'), $('cena-b')],
  midia: r.midia,
  aoMover: (e) => posicionarCorretora(e),
});

function posicionarCorretora(e = cena.estado()) {
  ui.indicador(fala.posicionar(e));
}

// Indicador "Olhar para a <corretora>": volta ao enquadramento inicial; se ela ainda ficar fora, vira até ela.
function olharCorretora() {
  const ancora = fala.ancora();
  if (!ancora) return;
  const { lim, dims } = cena.estado();
  let p = cena.inicial();
  const a = ancoraNaTela(ancora, p, lim, dims);
  if (!a.visivel) p = { x: p.x + dims.telaW * 0.62 - a.left, y: p.y };
  cena.irPara(p, !reduzir());
  $('palco').focus({ preventScroll: true });
}

// Ao chegar numa parada: imagens com <link rel="preload">, vídeos ocultos com preload="auto".
const precarregadas = new Set();
const audios = []; // guarda a referência para o navegador não descartar o áudio antes de baixar
function precarregar(id) {
  const passagens = new Set((r.paradas[id].saidas ?? []).flatMap((s) => [s.passagem, s.passagem_celular]).filter(Boolean).map(midia));
  const videos = [];
  for (const u of recursosSeguintes(r, id, celular())) {
    if (VIDEO.test(u)) {
      if (!(reduzir() && passagens.has(u))) videos.push(u);
      continue;
    }
    if (precarregadas.has(u)) continue;
    precarregadas.add(u);
    if (AUDIO.test(u)) audios.push(Object.assign(new Audio(), { preload: 'auto', src: u }));
    else document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'image', href: u }));
  }
  cena.precarregarVideos(videos);
}

function chegar(id, { falar = true } = {}) {
  const p = r.paradas[id];
  if (location.hash.slice(1) !== p.modulo) history.replaceState(null, '', `#${p.modulo}`);
  ui.parada(p);
  precarregar(id);
  if (falar) falarParada();
  else depoisDaFala();
}

function falarParada() {
  const p = paradaAtual();
  ui.estado('falando', { focar: true });
  ui.apoio(null);
  fala.tocar(p.fala, { ancora: p.fala.ancora }, depoisDaFala);
}

function depoisDaFala() {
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
  ui.estado('falando', { focar: true });
  ui.apoio(d.apoio, d.pergunta);
  fala.tocar(d.fala, { ancora: paradaAtual().fala?.ancora, duvida: true, titulo: d.pergunta }, depoisDaFala);
}

async function seguir(i) {
  if (andando) return;
  andando = true;
  const cel = celular();
  const { destino, passagem, passagemCelular } = visita.escolher(i);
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

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || ui.naTelaInicial() || ui.dialogoAberto()) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  if (cena.tecla(e.key)) e.preventDefault();
});

let minutos = null;
try { minutos = Math.max(1, Math.ceil(duracaoCaminhoPrincipal(r) / 60)); } catch { /* sem caminho até a mesa: não diz a duração */ }
ui.iniciar({ minutos, temSom });
cena.mostrar(paradaAtual().cena, { esmaecer: false });
