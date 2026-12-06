// Fala da corretora. Com vídeo, ancorado na cena: o video_alfa (MP4 com a máscara ao lado, em todo navegador)
// ou, sem ele, o WebM VP9 com transparência (no Safari, só HEVC).
// Sem vídeo, ou se ele der erro ou não começar em 4 s: retrato circular junto da legenda.
// A legenda sempre aparece; sem áudio nem vídeo, fica na tela até o cliente tocar em "Continuar".
import { ancoraNaTela, ESPERA_MAX_MS } from '../core/giro.mjs';
import { criarAlfa } from './alfa.js';
import { dividirLegenda, trechoNoTempo } from '../core/legenda.mjs';

const SILENCIO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

// Safari (e todo navegador do iPhone, que usa o mesmo motor) só mostra transparência em HEVC.
export function precisaHevc(ua = navigator.userAgent, toques = navigator.maxTouchPoints) {
  const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && toques > 1);
  const safari = /Safari\//.test(ua) && !/(Chrome|Chromium|Edg|OPR|Firefox|Android)\//.test(ua);
  return ios || safari;
}

export function criarFala({ els, midia, corretora, aoMudar }) {
  const url = (p) => `${midia}/${p}`;
  const { video } = els;
  let alfa; // renderizador do video_alfa, criado no primeiro uso (null: navegador sem WebGL)
  const voz = new Audio();
  voz.preload = 'auto';
  let som = true;
  let s = null; // fala atual: { ctl, relogio, ancora, ancorada, terminar, acabou, limite }

  els.retrato.src = url(corretora.retrato);
  els.nome.textContent = corretora.nome;

  // Com a voz tocando, a legenda acompanha: um trecho por vez (a fala inteira fica para o leitor de tela).
  function sincronizar() {
    const ligada = !!s && s.relogio === voz && s.trechos.length > 0;
    els.painel?.classList.toggle('sincronizada', ligada);
    if (!ligada) return;
    const i = Math.max(0, trechoNoTempo(s.trechos, voz.currentTime, voz.duration));
    if (els.frase.textContent !== s.trechos[i]) els.frase.textContent = s.trechos[i];
  }

  function controles() {
    sincronizar();
    if (!s || s.acabou) return;
    const manual = !s.relogio;
    const tocando = !manual && !s.relogio.paused;
    els.btnPausa.dataset.modo = manual ? 'seguir' : tocando ? 'pausar' : 'retomar';
    els.btnPausaTexto.textContent = tocando ? 'Pausar' : 'Continuar';
    els.btnVoltar.hidden = manual;
    els.btnPular.hidden = manual;
  }

  function mostrarRetrato() {
    els.corretora.hidden = true;
    els.retrato.hidden = false;
    if (s) s.ancorada = false;
    aoMudar?.();
  }

  function mostrarAncorada() {
    els.retrato.hidden = true;
    els.corretora.hidden = false;
    s.ancorada = true;
    aoMudar?.();
  }

  function tocarMidia(el, sessao) {
    el.play().catch((e) => {
      if (s !== sessao || e.name !== 'NotAllowedError') return;
      // som bloqueado pelo navegador: o vídeo segue mudo; o áudio vira legenda com "Continuar"
      if (el === video && !video.muted) { video.muted = true; video.play().catch(() => {}); return; }
      if (s.relogio === el) { s.relogio = null; controles(); }
    });
  }

  function terminar(sessao = s) {
    if (!sessao || sessao !== s || sessao.acabou) return;
    sessao.acabou = true;
    voz.pause();
    video.pause();
    // pulou no meio: a corretora fica parada na pose final, não com a boca aberta
    if (sessao.ancorada && !video.loop && Number.isFinite(video.duration)) video.currentTime = video.duration;
    sessao.terminar?.();
  }

  function iniciarVideo(lista, { loop, ehRelogio }, sessao) {
    const ctl = new AbortController();
    sessao.ctl.signal.addEventListener('abort', () => ctl.abort());
    const o = { signal: ctl.signal };
    let i = 0;
    const falhar = () => {
      clearTimeout(sessao.limite);
      if (s !== sessao) return;
      if (i < lista.length) return tentar();
      ctl.abort();
      video.pause();
      video.removeAttribute('src');
      video.load();
      if (s.relogio === video) s.relogio = null;
      mostrarRetrato();
      controles();
    };
    const tentar = () => {
      const c = lista[i++];
      sessao.alfa = !!c.alfa;
      els.corretora.classList.toggle('alfa', sessao.alfa);
      if (sessao.alfa) {
        if (alfa === undefined) alfa = els.tela ? criarAlfa(els.tela, video) : null;
        if (!alfa) return falhar();
      }
      video.src = url(c.src);
      sessao.limite = setTimeout(falhar, ESPERA_MAX_MS);
      tocarMidia(video, sessao);
    };
    video.loop = loop;
    video.muted = !ehRelogio || !som;
    if (ehRelogio) sessao.relogio = video;
    video.addEventListener('error', falhar, o);
    video.addEventListener('playing', () => {
      clearTimeout(sessao.limite);
      if (sessao.alfa) alfa.iniciar();
      // a voz é o relógio: o vídeo, que costuma começar um pouco depois, alcança a boca na voz
      if (sessao.relogio === voz && Math.abs(video.currentTime - voz.currentTime) > 0.15) video.currentTime = voz.currentTime;
      if (!sessao.ancorada) mostrarAncorada();
    }, o);
    video.addEventListener('play', controles, o);
    video.addEventListener('pause', controles, o);
    if (ehRelogio) video.addEventListener('ended', () => terminar(sessao), o);
    tentar();
  }

  // O video_alfa toca em todo navegador. Sem ele: o Safari só mostra transparência em HEVC (lá o WebM VP9
  // viraria um retângulo opaco), então sem HEVC fica o retrato.
  function candidatos({ video: webm, video_hevc: hevc, video_alfa: empilhado } = {}) {
    if (empilhado) return [{ src: empilhado, alfa: true }];
    return [precisaHevc() ? hevc : webm].filter(Boolean).map((src) => ({ src, alfa: false }));
  }

  // Interrompe a fala atual e esconde a corretora da cena (ela não anda nas passagens).
  function parar() {
    if (!s) return;
    s.ctl.abort();
    clearTimeout(s.limite);
    alfa?.parar();
    voz.pause();
    video.pause();
    if (video.getAttribute('src')) { video.removeAttribute('src'); video.load(); }
    els.corretora.hidden = true;
    s = null;
    sincronizar();
    aoMudar?.();
  }

  // fala: { texto, audio?, video?, video_hevc?, video_alfa? }. Nas dúvidas, o vídeo é o trecho "ouvindo" em loop.
  function tocar(fala, { ancora = null, duvida = false, titulo = null } = {}, aoTerminar) {
    parar();
    const sessao = {
      ctl: new AbortController(), relogio: null, ancora, ancorada: false, terminar: aoTerminar, acabou: false, limite: 0,
      trechos: fala.audio ? dividirLegenda(fala.texto) : [],
    };
    s = sessao;
    const o = { signal: sessao.ctl.signal };
    els.titulo.hidden = !titulo;
    els.titulo.textContent = titulo ?? '';
    els.legenda.textContent = fala.texto;
    mostrarRetrato();
    if (fala.audio) {
      sessao.relogio = voz;
      voz.src = url(fala.audio);
      voz.muted = !som;
      voz.addEventListener('ended', () => terminar(sessao), o);
      voz.addEventListener('error', () => { if (s === sessao && s.relogio === voz) { s.relogio = null; controles(); } }, o);
      voz.addEventListener('play', controles, o);
      voz.addEventListener('pause', controles, o);
      voz.addEventListener('timeupdate', sincronizar, o);
      tocarMidia(voz, sessao);
    }
    const lista = duvida ? candidatos({ video: corretora.ouvindo, video_hevc: corretora.ouvindo_hevc }) : candidatos(fala);
    if (lista.length) iniciarVideo(lista, { loop: duvida, ehRelogio: !duvida && !fala.audio }, sessao);
    controles();
  }

  function alternar() {
    if (!s || s.acabou) return;
    const r = s.relogio;
    if (!r) { terminar(); return; }
    if (r.paused) {
      tocarMidia(r, s);
      if (r !== video && s.ancorada) video.play().catch(() => {});
    } else {
      r.pause();
      video.pause();
    }
    controles();
  }

  function voltar() {
    if (!s || s.acabou || !s.relogio) return;
    s.relogio.currentTime = 0;
    if (s.relogio !== video && s.ancorada && !video.loop) video.currentTime = 0;
    if (s.relogio.paused) alternar();
  }

  // Posiciona a corretora na cena; devolve o que o indicador "Olhar para a <corretora>" precisa.
  function posicionar(e) {
    if (!s?.ancorada || !s.ancora || !e?.lim) return { ancorada: false };
    const a = ancoraNaTela(s.ancora, e.pos, e.lim, e.dims);
    els.corretora.classList.toggle('suave', !!e.suave);
    els.corretora.style.transform = `translate3d(${a.left}px, ${a.top}px, 0)`;
    els.corretora.style.setProperty('--alt', `${a.altura}px`);
    return { ancorada: true, visivel: a.visivel, lado: a.lado };
  }

  // No toque de "Começar": o áudio só toca depois de um gesto do cliente (iPhone).
  function destravar() {
    voz.src = SILENCIO;
    voz.play().catch(() => {});
  }

  function definirSom(ligado) {
    som = ligado;
    voz.muted = !ligado;
    if (s?.relogio === video) video.muted = !ligado;
  }

  return {
    tocar, parar, alternar, voltar, posicionar, destravar, definirSom,
    pular: () => terminar(),
    ativa: () => !!s && !s.acabou,
    ancora: () => (s?.ancorada ? s.ancora : null),
  };
}
