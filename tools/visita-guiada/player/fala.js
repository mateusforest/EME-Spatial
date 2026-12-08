// Fala da corretora. Com vídeo, ancorado na cena: o video_alfa (MP4 com a máscara ao lado, em todo navegador)
// ou, sem ele, o WebM VP9 com transparência (no Safari, só HEVC).
// Sem vídeo, ou se ele der erro ou não começar em 4 s: retrato circular junto da legenda.
// A legenda sempre aparece; sem áudio nem vídeo, fica na tela até o cliente tocar em "Continuar".
// Filme da parada (`fala.video_cena`): a corretora filmada no ambiente. Toca mudo na camada da cena, junto da voz
// (o áudio à parte, que é o relógio), e fica parado no último quadro até a parada mudar. Enquanto o filme carrega,
// a voz espera; se a rede não dá conta, a parada segue sem ele.
import { ancoraNaTela, filmeDaFala, passoDoFilme, trechoBaixado, ESPERA_MAX_MS, ESPERAS_FILME, SALTO_FILME_S, COLCHAO_S, COLCHAO_MS } from '../core/giro.mjs';
import { criarAlfa } from './alfa.js';
import { dividirLegenda, trechoNoTempo, trechoNasMarcas, marcasValidas } from '../core/legenda.mjs';

const SILENCIO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

// Safari (e todo navegador do iPhone, que usa o mesmo motor) só mostra transparência em HEVC.
export function precisaHevc(ua = navigator.userAgent, toques = navigator.maxTouchPoints) {
  const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && toques > 1);
  const safari = /Safari\//.test(ua) && !/(Chrome|Chromium|Edg|OPR|Firefox|Android)\//.test(ua);
  return ios || safari;
}

export function criarFala({ els, midia, corretora, aoMudar }) {
  const url = (p) => `${midia}/${p}`;
  const { video, filme = null } = els;
  let noFilme = null; // a fala cujo filme está na cena (para trocar de arquivo se a tela virar)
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
    const i = s.marcas ? trechoNasMarcas(s.marcas, voz.currentTime) : Math.max(0, trechoNoTempo(s.trechos, voz.currentTime, voz.duration));
    const texto = s.trechos[i] ?? ''; // com marcas, vazio enquanto ela ainda não começou a falar
    if (els.frase.textContent !== texto) els.frase.textContent = texto;
  }

  const faixas = (v) => Array.from({ length: v.buffered.length }, (_, i) => [v.buffered.start(i), v.buffered.end(i)]);

  // A voz espera o filme carregar. Para o cliente ela continua "tocando": o botão não vira "Continuar".
  // `contar`: a espera veio de um engasgo da rede (as que o próprio player provoca não contam).
  function segurar(sessao, contar = true) {
    if (s !== sessao || !sessao.filme || sessao.acabou || sessao.pausada || sessao.segura || sessao.relogio !== voz) return;
    if (contar && ++sessao.esperas > ESPERAS_FILME) { largarFilme(sessao); return; }
    sessao.segura = true;
    voz.pause();
    clearTimeout(sessao.limiteFilme);
    sessao.limiteFilme = setTimeout(() => largarFilme(sessao), ESPERA_MAX_MS);
  }

  // O filme engasgou no meio (a rede não acompanhou): a voz espera, e ele para até juntar uma folga de vídeo baixado.
  function engasgou(sessao) {
    if (s !== sessao || filme.ended || filme.seeking) return;
    const antes = sessao.esperas;
    segurar(sessao);
    if (!sessao.segura || sessao.esperas === antes || sessao.enchendo) return;
    sessao.enchendo = true;
    filme.pause();
    const t0 = performance.now();
    const olhar = () => {
      if (s !== sessao || !sessao.enchendo) return;
      const fim = Number.isFinite(filme.duration) ? filme.duration - 0.2 : Infinity;
      const cheio = trechoBaixado(faixas(filme), filme.currentTime, Math.min(filme.currentTime + COLCHAO_S, fim));
      if (!cheio && performance.now() - t0 < COLCHAO_MS) { sessao.olhar = setTimeout(olhar, 250); return; }
      sessao.enchendo = false;
      filme.play().catch(() => {});
    };
    olhar();
  }

  function desistirDeEncher(sessao) {
    sessao.enchendo = false;
    clearTimeout(sessao.olhar);
  }

  function soltar(sessao) {
    if (s !== sessao || !sessao.segura) return;
    sessao.segura = false;
    clearTimeout(sessao.limiteFilme);
    if (!sessao.acabou && !sessao.pausada) tocarMidia(voz, sessao);
  }

  // A rede não dá conta do filme (ou ele deu erro): a parada segue com a imagem, a voz e o retrato na conversa.
  function largarFilme(sessao) {
    if (s !== sessao || !sessao.filme) return;
    sessao.filme = false;
    desistirDeEncher(sessao);
    noFilme = null;
    filme.pause();
    filme.classList.remove('ativa');
    delete filme.dataset.src;
    filme.removeAttribute('src');
    filme.load();
    if (!sessao.ancorada) els.retrato.hidden = false;
    soltar(sessao);
    baixou(sessao);
    aoMudar?.();
  }

  // Avisa (uma vez) que o filme da parada já não disputa a rede: quem chamou pode pré-carregar o que vem depois.
  function baixou(sessao) {
    const avisar = sessao.aoBaixar;
    sessao.aoBaixar = null;
    avisar?.();
  }

  // Filme e voz juntos. A voz segurada volta quando o filme anda de novo e já a alcançou. Tocando, o filme acerta o
  // passo aos poucos; longe da voz, pula só para um trecho já baixado, e se não dá a voz é que espera por ele.
  function acertarFilme() {
    if (!filme) return;
    const junto = !!s && s.filme && !s.acabou && s.relogio === voz;
    if (junto && s.segura) {
      const andando = !filme.paused && !filme.seeking && filme.readyState >= 3 && filme.currentTime >= voz.currentTime - 0.05;
      if (andando || filme.ended) soltar(s);
      return;
    }
    if (!junto || voz.paused || filme.paused || filme.seeking) {
      if (filme.playbackRate !== 1) filme.playbackRate = 1;
      return;
    }
    const d = filme.currentTime - voz.currentTime;
    if (Math.abs(d) > SALTO_FILME_S) {
      const alvo = voz.currentTime + 0.05;
      const fim = Number.isFinite(filme.duration) ? Math.min(alvo + 1, filme.duration) : alvo + 1;
      if (performance.now() - s.salto > 2000 && trechoBaixado(faixas(filme), alvo, fim)) {
        s.salto = performance.now();
        filme.playbackRate = 1;
        filme.currentTime = alvo;
        return;
      }
      if (d < 0) { segurar(s, false); return; }
    }
    const passo = passoDoFilme(d, filme.playbackRate);
    if (filme.playbackRate !== passo) filme.playbackRate = passo;
  }

  // Deixa o filme parado no último quadro (a corretora na pose final, não com a boca aberta).
  function estacionarFilme() {
    if (!filme?.dataset.src) return;
    filme.pause();
    filme.playbackRate = 1;
    if (Number.isFinite(filme.duration) && filme.currentTime < filme.duration - 0.1) filme.currentTime = Math.max(0, filme.duration - 0.05);
  }

  function iniciarFilme(fala, emPe, sessao) {
    const f = filmeDaFala(fala, emPe);
    const o = { signal: sessao.ctl.signal };
    const src = url(f.src);
    noFilme = fala;
    sessao.filme = true;
    filme.classList.toggle('cobrir', f.cobrir);
    filme.muted = true;
    filme.playbackRate = 1;
    if (filme.dataset.src !== src) {
      filme.classList.remove('ativa');
      filme.dataset.src = src;
      filme.src = src;
    } else if (filme.readyState > 0) filme.currentTime = 0;
    filme.addEventListener('playing', () => {
      if (s !== sessao || !sessao.filme) return;
      filme.classList.add('ativa');
      if (!sessao.ancorada) els.retrato.hidden = true; // ela está na cena: o retrato sai da conversa
      aoMudar?.();
    }, o);
    for (const e of ['playing', 'canplay', 'seeked', 'timeupdate', 'ended']) filme.addEventListener(e, acertarFilme, o);
    // travou para carregar: a voz espera (o `waiting` de um pulo pedido pelo player não é engasgo da rede)
    filme.addEventListener('waiting', () => engasgou(sessao), o);
    filme.addEventListener('progress', () => {
      if (Number.isFinite(filme.duration) && trechoBaixado(faixas(filme), filme.currentTime, filme.duration - 0.3)) baixou(sessao);
    }, o);
    filme.addEventListener('error', () => largarFilme(sessao), o);
    segurar(sessao, false); // a voz só começa quando o filme começa
    filme.play().catch((e) => { if (e.name === 'NotAllowedError' || e.name === 'NotSupportedError') largarFilme(sessao); });
  }

  // Na tela inicial: já deixa o filme da primeira parada carregando (onde o navegador carrega sem tocar).
  function aquecerFilme(fala, emPe) {
    const f = filme && !s ? filmeDaFala(fala, emPe) : null;
    if (!f || filme.dataset.src === url(f.src)) return;
    filme.classList.toggle('cobrir', f.cobrir);
    filme.dataset.src = url(f.src);
    filme.src = filme.dataset.src;
  }

  // A tela virou (celular deitado ou em pé): troca o arquivo do filme, no mesmo instante.
  function ajustarFilme(emPe) {
    const f = filme?.dataset.src ? filmeDaFala(noFilme, emPe) : null;
    if (!f || filme.dataset.src === url(f.src)) return;
    const t = filme.currentTime;
    const tocando = !filme.paused && !filme.ended;
    if (tocando && s) segurar(s, false); // a voz espera o arquivo novo chegar ao mesmo ponto
    filme.classList.toggle('cobrir', f.cobrir);
    filme.dataset.src = url(f.src);
    filme.src = filme.dataset.src;
    filme.addEventListener('loadedmetadata', () => {
      filme.currentTime = Math.min(t, Math.max(0, filme.duration - 0.05));
      if (tocando) filme.play().catch(() => {});
    }, { once: true });
  }

  function controles() {
    sincronizar();
    if (!s || s.acabou) return;
    const manual = !s.relogio;
    const tocando = !manual && (!s.relogio.paused || s.segura);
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

  // `natural`: a voz chegou ao fim sozinha; o filme segue até o último quadro (ela ainda se despede, ou a câmera
  // termina o movimento). Pulou, ou seguiu sem voz: o filme vai direto para o último quadro.
  function terminar(sessao = s, natural = false) {
    if (!sessao || sessao !== s || sessao.acabou) return;
    sessao.acabou = true;
    sessao.segura = false;
    desistirDeEncher(sessao);
    clearTimeout(sessao.limiteFilme);
    voz.pause();
    video.pause();
    if (sessao.filme) { if (natural) filme.playbackRate = 1; else estacionarFilme(); }
    baixou(sessao);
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
    clearTimeout(s.limiteFilme);
    desistirDeEncher(s);
    alfa?.parar();
    voz.pause();
    video.pause();
    filme?.pause(); // fica na cena, parado, até a parada mudar ou a fala recomeçar
    if (video.getAttribute('src')) { video.removeAttribute('src'); video.load(); }
    els.corretora.hidden = true;
    s = null;
    sincronizar();
    aoMudar?.();
  }

  // fala: { texto, audio?, marcas?, video_cena?, video_cena_celular?, video?, video_hevc?, video_alfa? }.
  // Nas dúvidas, o vídeo é o trecho "ouvindo" em loop. `emPe`: a tela está em pé (o filme da parada tem versão própria).
  // `aoBaixar`: chamado uma vez quando o filme da parada já não disputa a rede (baixou inteiro, saiu ou a fala acabou).
  function tocar(fala, { ancora = null, duvida = false, titulo = null, emPe = false, aoBaixar = null } = {}, aoTerminar) {
    parar();
    const trechos = fala.audio ? dividirLegenda(fala.texto) : [];
    const comFilme = !!filme && !duvida && !!fala.audio && !!filmeDaFala(fala, emPe);
    const sessao = {
      ctl: new AbortController(), relogio: null, ancora, ancorada: false, terminar: aoTerminar, acabou: false, limite: 0,
      trechos, marcas: marcasValidas(fala.marcas, trechos) ? fala.marcas : null,
      // filme: está na cena; segura: a voz espera por ele; pausada: o cliente pausou; esperas: engasgos da rede;
      // enchendo: o filme parou para juntar folga depois de um engasgo
      filme: false, segura: false, pausada: false, esperas: 0, limiteFilme: 0, salto: 0, enchendo: false, olhar: 0, aoBaixar,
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
      voz.addEventListener('ended', () => terminar(sessao, true), o);
      voz.addEventListener('error', () => { if (s === sessao && s.relogio === voz) { s.relogio = null; controles(); } }, o);
      voz.addEventListener('play', controles, o);
      voz.addEventListener('pause', controles, o);
      voz.addEventListener('timeupdate', () => {
        sincronizar();
        // o filme parou de andar e o navegador não avisou (`waiting`): a voz espera do mesmo jeito
        if (sessao.filme && !filme.paused && filme.readyState < 3) engasgou(sessao);
      }, o);
      // A voz demorou a sair e o filme já andou: ele volta ao ponto dela (trecho já baixado, não trava).
      voz.addEventListener('playing', () => {
        if (sessao.filme && !filme.paused && !filme.seeking && filme.currentTime - voz.currentTime > 0.12 && voz.currentTime < 1) filme.currentTime = voz.currentTime;
      }, { signal: sessao.ctl.signal, once: true });
      if (!comFilme) tocarMidia(voz, sessao); // com filme, a voz começa junto com ele
    }
    const lista = duvida ? candidatos({ video: corretora.ouvindo, video_hevc: corretora.ouvindo_hevc }) : candidatos(fala);
    if (lista.length) iniciarVideo(lista, { loop: duvida, ehRelogio: !duvida && !fala.audio }, sessao);
    if (comFilme) iniciarFilme(fala, emPe, sessao);
    else { estacionarFilme(); baixou(sessao); } // dúvida ou conversa da mesa: ela espera na pose final
    controles();
  }

  function alternar() {
    if (!s || s.acabou) return;
    const r = s.relogio;
    if (!r) { terminar(); return; }
    if (r.paused && !s.segura) {
      s.pausada = false;
      if (r !== video && s.ancorada) video.play().catch(() => {});
      if (s.filme && !filme.ended) {
        segurar(s, false); // a voz volta junto com o filme
        filme.play().catch(() => {});
      } else tocarMidia(r, s);
    } else {
      s.pausada = true;
      s.volta = false;
      s.segura = false;
      desistirDeEncher(s);
      clearTimeout(s.limiteFilme);
      r.pause();
      video.pause();
      if (s.filme) filme.pause();
    }
    controles();
  }

  function voltar() {
    if (!s || s.acabou || !s.relogio) return;
    s.relogio.currentTime = 0;
    if (s.relogio !== video && s.ancorada && !video.loop) video.currentTime = 0;
    if (s.filme) {
      s.esperas = 0;
      filme.currentTime = 0;
      if (!s.pausada) filme.play().catch(() => {});
    }
    if (s.pausada || (s.relogio.paused && !s.segura)) alternar();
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

  // A pessoa saiu da aba (ou bloqueou o celular): o navegador para o filme mudo por conta própria, e a voz seguiria
  // sozinha. A visita espera inteira e volta quando a pessoa volta.
  document.addEventListener('visibilitychange', () => {
    if (!s || s.acabou || !s.filme) return;
    if (document.hidden && !s.pausada) { alternar(); s.volta = true; }
    else if (!document.hidden && s.volta && s.pausada) { s.volta = false; alternar(); }
  });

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
    tocar, parar, alternar, voltar, posicionar, destravar, definirSom, ajustarFilme, aquecerFilme,
    pular: () => terminar(),
    ativa: () => !!s && !s.acabou,
    ancora: () => (s?.ancorada ? s.ancora : null),
  };
}
