// Cena da parada: imagem que gira com arrasto e setas, vídeo de passagem e esmaecimento.
import { limitesGiro, posInicial, arrastar, reajustar, escolherTransicao, ESPERA_MAX_MS } from '../core/giro.mjs';

const PASSO_TECLA = 60;
const GIRO_MINIMO = 80;     // "zoom" só entra se o "largo" deixar girar menos que isto (tela deitada)
const ESMAECER_MS = 300;
const CONSULTA_MS = 150;
const AVISO_ESPERA_MS = 100;
const SETAS = { ArrowLeft: [PASSO_TECLA, 0], ArrowRight: [-PASSO_TECLA, 0], ArrowUp: [0, PASSO_TECLA], ArrowDown: [0, -PASSO_TECLA] };

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

export function limitesDaCena(cena, telaW, telaH) {
  const base = { imgW: cena.w, imgH: cena.h, telaW, telaH };
  const largo = limitesGiro({ ...base, modo: 'largo' });
  return cena.giro === 'zoom' && largo.maxX < GIRO_MINIMO ? limitesGiro({ ...base, modo: 'zoom' }) : largo;
}

// Retângulo da imagem na tela, com 1 px de sobra para nenhuma borda subpixel aparecer no limite do giro.
function retangulo(dims, lim, pos) {
  const width = dims.imgW * lim.escala + 1;
  const height = dims.imgH * lim.escala + 1;
  return { left: dims.telaW / 2 - width / 2 + pos.x, top: dims.telaH / 2 - height / 2 + pos.y, width, height };
}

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

export function criarCena({ palco, camadas, midia, aoMover }) {
  let ativa = 0;
  let atual = null;
  let dims = null;
  let lim = null;
  let pos = { x: 0, y: 0 };
  let travada = false;
  let passagem = null;
  const videos = new Map();

  const estado = () => ({ pos, lim, dims });

  function definir(c) {
    atual = c;
    dims = { imgW: c.w, imgH: c.h, telaW: palco.clientWidth, telaH: palco.clientHeight };
    lim = limitesDaCena(c, dims.telaW, dims.telaH);
    pos = posInicial(c.foco ?? 0.5, lim, dims);
  }

  function desenhar(suave = false) {
    if (!atual) return;
    const img = camadas[ativa];
    img.classList.toggle('suave', suave);
    colocar(img, retangulo(dims, lim, pos));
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
    desenhar();
    if (passagem && !passagem.celular) colocar(passagem.video, retangulo(dims, lim, pos));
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

  // Mostra a camada já carregada com a cena `atual`: por esmaecimento ou num corte.
  async function revelar(img, esmaecer) {
    const velha = camadas[ativa];
    img.classList.remove('suave');
    colocar(img, retangulo(dims, lim, pos));
    img.removeAttribute('aria-hidden');
    velha.setAttribute('aria-hidden', 'true');
    if (esmaecer) {
      img.classList.add('entrando');
      void img.offsetWidth;
      img.classList.add('ativa');
      await esperar(ESMAECER_MS);
      img.classList.remove('entrando');
    } else {
      img.classList.add('ativa');
    }
    velha.classList.remove('ativa', 'suave');
    ativa = camadas.indexOf(img);
    aoMover?.(estado());
  }

  async function mostrar(c, { esmaecer = true } = {}) {
    travada = true;
    try {
      const img = await carregar(c);
      definir(c);
      await revelar(img, esmaecer);
    } finally {
      travada = false;
    }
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

  // Leva à cena `c`: vídeo de passagem quando pronto em até 4 s, senão esmaecimento.
  async function passar(c, { url = null, celular = false, reduzir = false, aoEsperar, aoDecidir } = {}) {
    travada = true;
    const destino = carregar(c);
    const video = url && !reduzir ? videoDe(url) : null;
    const t0 = performance.now();
    let avisou = false;
    let modo;
    try {
      for (;;) {
        const esperouMs = performance.now() - t0;
        modo = escolherTransicao({ temPassagem: !!url, pronta: !!video && pronto(video), esperouMs, reduzirMovimento: reduzir });
        if (modo !== 'esperar') break;
        acordar(video);
        if (!avisou && esperouMs >= AVISO_ESPERA_MS) { avisou = true; aoEsperar?.(); }
        await esperar(CONSULTA_MS);
      }
      aoDecidir?.(modo);
      const img = await destino;
      definir(c);
      if (modo !== 'passagem') {
        if (video) { video.pause(); video.currentTime = 0; }
        await revelar(img, true);
        return modo;
      }
      video.classList.toggle('cobrir', celular);
      if (!celular) colocar(video, retangulo(dims, lim, pos));
      passagem = { video, celular, pular: null };
      const como = await tocarPassagem(video);
      await revelar(img, false);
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
