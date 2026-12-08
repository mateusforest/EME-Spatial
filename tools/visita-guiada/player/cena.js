// Cena da parada: imagem que gira com arrasto e setas, vídeo de passagem e esmaecimento.
import {
  limitesDaCena, retanguloCena, retanguloPassagem, posInicial, arrastar, reajustar, escolherTransicao, ESPERA_MAX_MS,
} from '../core/giro.mjs';

const PASSO_TECLA = 60;
const ESMAECER_MS = 300;
const ESMAECER_REDUZIDO_MS = 150; // reduzir movimento: só opacidade, curta
const CONSULTA_MS = 150;
const AVISO_ESPERA_MS = 100;
const SETAS = { ArrowLeft: [PASSO_TECLA, 0], ArrowRight: [-PASSO_TECLA, 0], ArrowUp: [0, PASSO_TECLA], ArrowDown: [0, -PASSO_TECLA] };

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const medidas = (video) => ({ w: video.videoWidth, h: video.videoHeight });

// Dentro de um quadro (iframe) e sem giro vertical (celular em pé), o arrasto vertical fica com a página da
// construtora: ela rola por cima da visita. Na página sozinha, todo arrasto fica com a cena, e o "puxar para
// atualizar" do Chrome não recarrega a visita no meio.
let emQuadro = true;
try { emQuadro = window.self !== window.top; } catch { /* quadro de outra origem */ }

function colocar(el, ret) {
  el.style.width = `${ret.width}px`;
  el.style.height = `${ret.height}px`;
  el.style.transform = `translate3d(${ret.left}px, ${ret.top}px, 0)`;
}

// O vídeo está pronto quando o navegador acha que toca até o fim sem parar.
function pronto(video) {
  if (video.readyState >= 4) return true;
  const b = video.buffered;
  return video.readyState >= 3 && b.length > 0 && b.end(b.length - 1) >= video.duration - 0.1;
}

export function criarCena({ palco, camadas, midia, filme = null, aoMover }) {
  let ativa = 0;
  let atual = null;
  let dims = null;
  let lim = null;
  let pos = { x: 0, y: 0 };
  let travada = false;
  let passagem = null;
  const videos = new Map();
  // Uma troca de cena por vez: as duas camadas são compartilhadas, então `mostrar` e `passar` nunca se cruzam.
  let fila = Promise.resolve();
  function emFila(fn) {
    const vez = fila.then(fn);
    fila = vez.catch(() => {});
    return vez;
  }

  const estado = () => ({ pos, lim, dims });

  function toque() {
    palco.style.touchAction = emQuadro && lim.maxY === 0 ? 'pan-y' : 'none';
  }

  function definir(c) {
    atual = c;
    dims = { imgW: c.w, imgH: c.h, telaW: palco.clientWidth, telaH: palco.clientHeight };
    lim = limitesDaCena(c, dims.telaW, dims.telaH);
    pos = posInicial(c.foco ?? 0.5, lim, dims);
    toque();
  }

  function desenhar(suave = false) {
    if (!atual) return;
    const img = camadas[ativa];
    img.classList.toggle('suave', suave);
    colocar(img, retanguloCena(dims, lim, pos));
    if (filme) { filme.classList.toggle('suave', suave); colocar(filme, retanguloCena(dims, lim, pos)); }
    aoMover?.({ ...estado(), suave });
  }

  function irPara(nova, suave = true) {
    if (!atual) return;
    pos = reajustar(nova, lim);
    desenhar(suave);
  }

  const inicial = () => posInicial(atual.foco ?? 0.5, lim, dims);

  function tecla(key) {
    const passo = SETAS[key];
    if (!passo || travada || !atual) return false;
    pos = arrastar(pos, passo[0], passo[1], lim);
    desenhar(true);
    return true;
  }

  function ajustar() {
    if (!atual) return;
    dims = { ...dims, telaW: palco.clientWidth, telaH: palco.clientHeight };
    lim = limitesDaCena(atual, dims.telaW, dims.telaH);
    pos = reajustar(pos, lim);
    toque();
    desenhar();
    if (passagem && !passagem.celular) colocar(passagem.video, retanguloPassagem(medidas(passagem.video), dims, lim, pos));
  }

  // arrasto com ponteiro (toque ou mouse)
  let arrasto = null;
  palco.addEventListener('pointerdown', (e) => {
    if (travada || !atual || (e.pointerType === 'mouse' && e.button !== 0)) return;
    arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY };
    palco.setPointerCapture(e.pointerId);
    palco.classList.add('arrastando');
  });
  palco.addEventListener('pointermove', (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const dx = e.clientX - arrasto.x;
    const dy = e.clientY - arrasto.y;
    arrasto.x = e.clientX;
    arrasto.y = e.clientY;
    pos = arrastar(pos, dx, dy, lim);
    desenhar();
  });
  const soltar = (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    arrasto = null;
    palco.classList.remove('arrastando');
  };
  palco.addEventListener('pointerup', soltar);
  palco.addEventListener('pointercancel', soltar);
  window.addEventListener('resize', ajustar);

  async function carregar(c) {
    const img = camadas[1 - ativa];
    const src = `${midia}/${c.img}`;
    if (img.getAttribute('src') !== src) img.src = src;
    img.alt = c.alt ?? '';
    try { await img.decode(); } catch { /* imagem com erro não trava a visita */ }
    return img;
  }

  // O filme que está na cena agora é o da parada que vai ficar para trás. Quem troca de cena pergunta isto no
  // momento do pedido: a imagem pode demorar a chegar (rede lenta) e, nesse meio-tempo, o filme da parada nova já
  // ter começado. Esconder "o filme" no fim da troca apagaria esse, e a pessoa veria a imagem parada com a voz.
  const filmeNaCena = () => !!filme?.classList.contains('ativa');

  // Mostra a camada já carregada com a cena `atual`: esmaecimento de `ms` (o CSS lê --esmaecer) ou corte (0).
  // `sairFilme`: havia um filme na cena quando a troca foi pedida, e ele sai junto com a imagem velha.
  async function revelar(img, ms, sairFilme = false) {
    const velha = camadas[ativa];
    img.classList.remove('suave');
    colocar(img, retanguloCena(dims, lim, pos));
    img.removeAttribute('aria-hidden');
    if (img !== velha) {
      velha.setAttribute('aria-hidden', 'true');
      if (ms > 0) {
        img.style.setProperty('--esmaecer', `${ms}ms`);
        img.classList.add('entrando');
        void img.offsetWidth;
        img.classList.add('ativa');
        await esperar(ms);
      }
      // o filme da parada que ficou para trás sai antes de a imagem nova descer para a camada de baixo
      if (filme && sairFilme) filme.classList.remove('ativa', 'suave');
      if (filme) colocar(filme, retanguloCena(dims, lim, pos));
      img.classList.remove('entrando');
      velha.classList.remove('ativa', 'suave');
    }
    img.classList.add('ativa');
    ativa = camadas.indexOf(img);
    aoMover?.(estado());
  }

  const duracao = (esmaecer, reduzir) => (!esmaecer ? 0 : reduzir ? ESMAECER_REDUZIDO_MS : ESMAECER_MS);

  function mostrar(c, { esmaecer = true, reduzir = false } = {}) {
    const sairFilme = filmeNaCena();
    return emFila(async () => {
      travada = true;
      try {
        const img = await carregar(c);
        definir(c);
        await revelar(img, duracao(esmaecer, reduzir), sairFilme);
      } finally {
        travada = false;
      }
    });
  }

  function videoDe(url) {
    let v = videos.get(url);
    if (!v) {
      v = document.createElement('video');
      v.className = 'passagem';
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.src = url;
      palco.append(v);
      videos.set(url, v);
    }
    return v;
  }

  // Vídeos ocultos com preload="auto"; os que não servem mais são descartados.
  function precarregarVideos(urls) {
    const manter = new Set(urls);
    for (const [u, v] of videos) {
      if (manter.has(u) || passagem?.video === v) continue;
      v.removeAttribute('src');
      v.load();
      v.remove();
      videos.delete(u);
    }
    for (const u of urls) videoDe(u);
  }

  // No iPhone o vídeo só baixa depois de um play(); toca oculto e volta ao começo.
  function acordar(video) {
    if (video.readyState >= 2) return;
    video.play().then(() => {
      if (passagem?.video !== video) { video.pause(); video.currentTime = 0; }
    }).catch(() => {});
  }

  function tocarPassagem(video) {
    const ctl = new AbortController();
    const o = { signal: ctl.signal };
    return new Promise((ok) => {
      let parado = 0;
      ctl.signal.addEventListener('abort', () => clearTimeout(parado));
      video.addEventListener('ended', () => ok('fim'), o);
      video.addEventListener('error', () => ok('erro'), o);
      video.addEventListener('waiting', () => { clearTimeout(parado); parado = setTimeout(() => ok('erro'), ESPERA_MAX_MS); }, o);
      video.addEventListener('playing', () => clearTimeout(parado), o);
      passagem.pular = () => ok('pulou');
      video.currentTime = 0;
      video.play().then(() => video.classList.add('ativa'), () => ok('erro'));
    }).finally(() => ctl.abort());
  }

  // Leva à cena `c`: vídeo de passagem quando pronto em até 4 s (contados do toque), senão esmaecimento.
  // Se outra troca ainda estiver em curso (a cena de partida carregando), espera a vez já mostrando "Abrindo…".
  function passar(c, opcoes = {}) {
    const t0 = performance.now();
    let avisou = false;
    const avisar = () => { if (!avisou) { avisou = true; opcoes.aoEsperar?.(); } };
    const aviso = setTimeout(avisar, AVISO_ESPERA_MS);
    const sairFilme = filmeNaCena();
    return emFila(() => { clearTimeout(aviso); return passarAgora(c, opcoes, t0, avisar, sairFilme); });
  }

  async function passarAgora(c, { url = null, celular = false, reduzir = false, aoDecidir }, t0, avisar, sairFilme) {
    travada = true;
    const destino = carregar(c);
    const video = url && !reduzir ? videoDe(url) : null;
    let modo;
    try {
      for (;;) {
        const esperouMs = performance.now() - t0;
        modo = escolherTransicao({ temPassagem: !!url, pronta: !!video && pronto(video), esperouMs, reduzirMovimento: reduzir, falhou: !!video?.error });
        if (modo !== 'esperar') break;
        acordar(video);
        if (esperouMs >= AVISO_ESPERA_MS) avisar();
        await esperar(CONSULTA_MS);
      }
      aoDecidir?.(modo);
      const img = await destino;
      definir(c);
      if (modo !== 'passagem') {
        if (video) { video.pause(); video.currentTime = 0; }
        await revelar(img, duracao(true, reduzir), sairFilme);
        return modo;
      }
      video.classList.toggle('cobrir', celular);
      if (!celular) colocar(video, retanguloPassagem(medidas(video), dims, lim, pos));
      passagem = { video, celular, pular: null };
      const como = await tocarPassagem(video);
      await revelar(img, 0, sairFilme);
      video.classList.remove('ativa');
      video.classList.add('saindo');
      video.classList.toggle('rapido', como === 'fim');
      await esperar(como === 'fim' ? 100 : ESMAECER_MS);
      video.classList.remove('saindo', 'rapido');
      video.pause();
      return modo;
    } finally {
      passagem = null;
      travada = false;
    }
  }

  const pularPassagem = () => passagem?.pular?.();

  return { mostrar, passar, pularPassagem, precarregarVideos, tecla, irPara, inicial, estado };
}
