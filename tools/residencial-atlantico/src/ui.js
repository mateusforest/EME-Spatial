// Interface da página do Residencial Atlântico (sem dependências; o 3D vem de SpatialAtl, montado pelo build)
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FILM = /*FILM*/null;

  // topo opaco depois da abertura; menu no celular
  const top = $('#top'), nav = $('#nav'), menuBtn = $('#menu-btn');
  const onScroll = () => top.classList.toggle('solid', scrollY > 40 || nav.classList.contains('open'));
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const closeMenu = () => { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.setAttribute('aria-label', 'Abrir menu'); onScroll(); };
  menuBtn.addEventListener('click', () => {
    const open = !nav.classList.contains('open'); nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu'); onScroll();
    if (open) nav.querySelector('a').focus();
  });
  nav.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menuBtn.focus(); } });

  // entrada suave
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  // abertura: a entrada desce do céu sozinha e para diante da fachada; depois o visitante escolhe a vista
  const HERO = /*HERO*/null;
  const hero = $('#inicio'), copy = $('#hero-copy'), vista = $('#vista'), fusao = $('#fusao'), pass = $('#passagem'), ent = $('#entrada');
  const soundBtn = $('#sound-btn'), live = $('#v-live'), viewBtns = $$('#views button');
  const VOL = '/*VOL*/', VOLX = '/*VOLX*/';
  const byId = Object.fromEntries(HERO.views.map((v, i) => [v.id, { ...v, i }]));
  const PASS = new Set(HERO.pass.flatMap(p => { const [a, b] = p.split('-'); return [`${a}-${b}`, `${b}-${a}`]; }));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // vídeos recortados para tela em pé: só quando a tela é mais estreita que 2:3, assim o último quadro casa com a foto
  const narrow = () => matchMedia('(max-aspect-ratio: 2/3)').matches;
  let cur = HERO.start, busy = false, queued = null, soundOn = false, introOn = hero.classList.contains('intro');
  const whoosh = new Audio(HERO.VA + '/passagem.mp3'); whoosh.preload = 'none'; whoosh.volume = .8;

  function setSound(on) {
    soundOn = on;
    soundBtn.setAttribute('aria-pressed', String(on));
    const t = on ? 'Desligar o som' : 'Ligar o som';
    soundBtn.setAttribute('aria-label', t); soundBtn.dataset.tip = t; soundBtn.innerHTML = on ? VOL : VOLX;
    if (introOn) ent.muted = !on;
  }
  soundBtn.addEventListener('click', () => setSound(!soundOn));

  function showCopy(id) {
    const v = byId[id];
    $('#v-num').textContent = String(v.i + 1).padStart(2, '0') + ' / ' + String(HERO.views.length).padStart(2, '0');
    $('#v-nome').textContent = v.nome; $('#v-texto').textContent = v.texto;
    live.textContent = `Vista ${v.i + 1} de ${HERO.views.length}: ${v.nome}. ${v.texto}`;
  }
  function markBtns() {
    viewBtns.forEach(b => {
      const on = b.dataset.v === cur;
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      // traz a vista atual para dentro do painel, sem mexer na página se a abertura já saiu da tela
      if (on && !introOn && hero.getBoundingClientRect().bottom > innerHeight * .5) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  const cache = {};
  const getBlob = src => cache[src] || (cache[src] = fetch(src).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => URL.createObjectURL(b)));
  const passSrc = key => `${HERO.VA}/${key}${narrow() ? '-m' : ''}.mp4`;
  // baixa só as passagens que saem da vista atual
  const prep = id => [...PASS].filter(k => k.startsWith(id + '-')).forEach(k => getBlob(passSrc(k)).catch(() => {}));

  async function fly(key, btn) {
    // se a passagem ainda não chegou, o botão mostra que está carregando; depois de 6 s desiste e funde as fotos
    const slow = setTimeout(() => btn && btn.setAttribute('aria-busy', 'true'), 120);
    const src = await Promise.race([getBlob(passSrc(key)), wait(6000).then(() => null)]).catch(() => null);
    clearTimeout(slow); if (btn) btn.removeAttribute('aria-busy');
    if (!src) return false;
    pass.src = src; pass.playbackRate = 1.25;
    try { await pass.play(); } catch { return false; }
    pass.classList.add('on');
    if (soundOn) { whoosh.currentTime = 0; whoosh.play().catch(() => {}); }
    await new Promise(r => { pass.onended = r; setTimeout(r, ((pass.duration || 10) / 1.25) * 1000 + 1500); });
    return true;
  }
  async function fade(id) {
    fusao.src = byId[id].img;
    await fusao.decode().catch(() => {});
    fusao.classList.add('on');
    await wait(reduce ? 0 : 320);
  }
  async function go(id) {
    if (introOn) endIntro();
    if (busy) { queued = id; return; }
    if (id === cur) return;
    busy = true;
    const from = cur; cur = id; markBtns();
    // com passagem em vídeo, o nome e o texto saem da frente até a câmera chegar; na fusão de fotos só troca a legenda
    const willFly = !reduce && PASS.has(`${from}-${id}`);
    copy.classList.add('out');
    if (willFly) { hero.classList.add('moving'); copy.inert = true; }
    await wait(reduce ? 0 : 250);
    const flown = willFly && await fly(`${from}-${id}`, viewBtns.find(b => b.dataset.v === id));
    if (!flown) { hero.classList.remove('moving'); await fade(id); }
    vista.src = byId[id].img; vista.alt = byId[id].alt;
    await vista.decode().catch(() => {});
    pass.classList.remove('on'); fusao.classList.remove('on');
    showCopy(id); copy.classList.remove('out'); hero.classList.remove('moving'); copy.inert = false;
    busy = false; prep(id);
    const q = queued; queued = null;
    if (q && q !== cur) go(q);
  }
  viewBtns.forEach((b, i) => {
    b.addEventListener('click', () => go(b.dataset.v));
    b.addEventListener('keydown', e => {
      // no computador as vistas ficam em grade: para os lados anda uma, para cima e para baixo anda uma linha
      const cols = getComputedStyle(b.closest('ul')).display === 'grid' ? 3 : 1;
      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = viewBtns[(i + d + viewBtns.length) % viewBtns.length]; n.focus(); go(n.dataset.v);
    });
  });

  // entrada: tenta com som; se o navegador não deixar, segue sem som e o botão de som fica à mão
  function endIntro() {
    if (!introOn) return;
    introOn = false; hero.classList.remove('intro'); ent.classList.add('done');
    setTimeout(() => { ent.pause(); ent.hidden = true; }, 900);
    markBtns(); prep(cur);
  }
  if (introOn) {
    ent.src = `${HERO.VA}/entrada${narrow() ? '-m' : ''}.mp4`;
    const giveUp = setTimeout(endIntro, 4000);        // rede lenta: não segura a página esperando a entrada
    ent.addEventListener('playing', () => clearTimeout(giveUp), { once: true });
    ent.addEventListener('timeupdate', () => { if (ent.currentTime > 3.6) hero.classList.remove('intro'); });
    ent.addEventListener('ended', endIntro);
    ent.addEventListener('error', endIntro);
    ent.muted = false;
    ent.play().then(() => setSound(true)).catch(() => { ent.muted = true; ent.play().catch(endIntro); });
  } else { ent.hidden = true; prep(cur); }

  // filme completo, no botão da abertura
  const filmBtn = $('#film-open'), film = $('#film'), filmVideo = $('#film-video');
  if (FILM) {
    const vertical = matchMedia('(max-aspect-ratio: 4/5)').matches;
    filmBtn.hidden = false;
    // 4K (AV1) só em tela grande, sem economia de dados e em aparelho que toca liso; no resto, 1080p
    let uhd = false;
    const telaGrande = Math.max(screen.width, screen.height) * devicePixelRatio >= 2400;
    if (FILM.uhd && telaGrande && navigator.mediaCapabilities && !(navigator.connection && navigator.connection.saveData)) {
      navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: 'video/mp4; codecs="av01.0.12M.10"', width: 3840, height: 2160, bitrate: 11e6, framerate: 24 } })
        .then(r => { uhd = r.supported && r.smooth; }).catch(() => {});
    }
    filmBtn.addEventListener('click', () => {
      filmVideo.src = vertical && FILM.vertical ? FILM.vertical : uhd ? FILM.uhd : FILM.full;
      film.showModal(); filmVideo.play().catch(() => {});
    });
    // se o 4K falhar no meio do caminho, cai para o 1080p sem o visitante precisar fazer nada
    filmVideo.addEventListener('error', () => { if (uhd) { uhd = false; filmVideo.src = FILM.full; filmVideo.play().catch(() => {}); } });
    const closeFilm = () => { filmVideo.pause(); film.close(); };
    $('#film-close').addEventListener('click', closeFilm);
    film.addEventListener('close', () => filmVideo.pause());
    film.addEventListener('click', e => { if (e.target === film) closeFilm(); });
  }

  // visita guiada com a Sofia: o player abre por cima da página e, ao fechar, volta ao mesmo ponto
  const tour = $('#tour'), tourFrame = $('#tour-frame');
  const TOUR_SRC = '/visitar/visita-residencial-atlantico/?embed=1';
  let tourFrom = null, tourY = 0;
  function openTour(from) {
    tourFrom = from; tourY = scrollY;
    if (nav.classList.contains('open')) closeMenu();
    document.documentElement.classList.add('locked');
    tourFrame.src = TOUR_SRC;
    tour.showModal();
    tourFrame.focus();
  }
  function closeTour() { if (tour.open) tour.close(); }
  tour.addEventListener('close', () => {
    // se o fechamento veio de dentro do player (postMessage), o foco ainda está no iframe: tira de lá primeiro
    tourFrame.blur(); window.focus();
    tourFrame.src = 'about:blank';               // para a voz e o vídeo do player
    document.documentElement.classList.remove('locked');
    scrollTo({ top: tourY, behavior: 'instant' });
    const back = tourFrom && tourFrom.isConnected ? tourFrom : $('#apresentacao [data-visita]');
    back.focus({ preventScroll: true });
    requestAnimationFrame(() => { if (document.activeElement !== back) back.focus({ preventScroll: true }); });
  });
  $('#tour-close').addEventListener('click', closeTour);
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-visita]'); if (!a) return;
    e.preventDefault(); openTour(a.closest('#nav') ? $('#apresentacao [data-visita]') : a);
  });
  addEventListener('message', e => {
    if (e.origin === location.origin && e.data && e.data.tipo === 'visita:fechar') closeTour();
  });

  // diferenciais: seis à vista, os outros no botão
  const more = $('#extras-more'), all = $('#extras-all');
  more.addEventListener('click', () => {
    const open = all.hidden; all.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
    more.querySelector('span').textContent = open ? 'Mostrar menos' : 'Ver todos os 23 diferenciais';
  });

  // imagem ampliada
  const lb = $('#lightbox'), lbImg = $('#lb-img'), lbCap = $('#lb-cap');
  document.addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]'); if (!z) return;
    const img = z.querySelector('img');
    lbImg.src = z.dataset.zoom; lbImg.alt = img ? img.alt : ''; lbCap.textContent = z.dataset.caption || (img ? img.alt : '');
    lb.showModal();
  });
  $('#lb-close').addEventListener('click', () => lb.close());
  lb.addEventListener('click', e => { if (e.target === lb || e.target === lbImg) lb.close(); });

  // galeria: setas
  const rail = $('#rail');
  $$('[data-rail]').forEach(b => b.addEventListener('click', () => {
    const w = rail.querySelector('li').getBoundingClientRect().width + 16;
    rail.scrollBy({ left: Number(b.dataset.rail) * w, behavior: reduce ? 'auto' : 'smooth' });
  }));

  // plantas: final 01 e 02 (abas com setas do teclado)
  const tabs = $$('[role="tab"]'), planImg = $('#plan-img'), planZoom = $('#plan-zoom'), planPanel = $('#plan-panel');
  const ALT = {
    '01': 'Planta humanizada do apartamento final 01: sacada com churrasqueira e living de frente para o mar, cozinha, área de serviço, lavabo e três suítes',
    '02': 'Planta humanizada do apartamento final 02, espelhada em relação ao final 01: sacada com churrasqueira e living de frente para o mar, cozinha, área de serviço, lavabo e três suítes',
  };
  function pickPlan(tab) {
    tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    const p = tab.dataset.plan, src = planImg.src.replace(/planta-0\d/, 'planta-' + p);
    planImg.src = src; planImg.alt = ALT[p]; planZoom.dataset.zoom = src; planZoom.setAttribute('aria-label', 'Ampliar a planta do final ' + p);
    planPanel.setAttribute('aria-labelledby', tab.id);
    const p3d = $('#plan-3d'); if (p3d) p3d.href = '3d/' + (p === '02' ? '?final=02' : '') + '#planta';
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pickPlan(t));
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); pickPlan(n);
    });
  });

  // ---------- 3D ----------
  const stage = $('#stage'), canvas = $('#atl-3d'), load = $('#stage-load'), hint = $('#stage-hint');
  const bbar = $('#balcony-bar'), barT = $('#balcony-t'), floorSel = $('#floor-sel'), floorHint = $('#floor-hint');
  let V = null, final = 1;
  const moments = $$('[data-moment]'), views = $$('[data-view]'), finals = $$('[data-final]');
  const floorName = n => n >= 12 ? 'cobertura duplex' : n + 'º andar';
  function start() {
    if (V || !window.SpatialAtl) return;
    try {
      V = SpatialAtl.startViewer(canvas, {
        planUrl: canvas.dataset.plan,
        onMode(mode, info) {
          bbar.hidden = mode !== 'balcony' && mode !== 'cut';
          if (mode === 'balcony') barT.innerHTML = `Vista da sacada · <b>final 0${info.final}, ${floorName(info.n)}</b> · cerca de ${Math.round(info.height + 0.8)} m acima da areia`;
          if (mode === 'cut') barT.innerHTML = info.n > 11 ? `<b>Cobertura duplex</b> aberta · a planta das coberturas não foi divulgada` : `<b>${floorName(info.n)}</b> por dentro · dois apartamentos de 156 m², um espelhado no outro`;
          $('#tour-btn').setAttribute('aria-label', mode === 'tour' ? 'Parar o passeio' : 'Passeio de câmera');
          $('#tour-btn').innerHTML = mode === 'tour' ? ICON_PAUSE : ICON_PLAY;
        },
      });
      load.classList.add('done');
      V.showFloor(Number(floorSel.value));
    } catch (err) {
      console.error(err);
      $('#stage-load-t').textContent = 'Não foi possível abrir o 3D neste aparelho. As imagens e plantas abaixo seguem disponíveis.';
      load.querySelector('.spinner').hidden = true;
    }
  }
  const ICON_PLAY = $('#tour-btn').innerHTML;
  const ICON_PAUSE = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/></svg>';
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); requestAnimationFrame(start); } }, { rootMargin: '300px 0px' }).observe(stage);
  canvas.addEventListener('pointerdown', () => hint.classList.add('gone'), { once: true });

  const setRadio = (list, el) => list.forEach(b => b.setAttribute('aria-checked', String(b === el)));
  moments.forEach(b => b.addEventListener('click', () => { setRadio(moments, b); V && V.setMoment(b.dataset.moment); }));
  views.forEach(b => b.addEventListener('click', () => { V && V.setView(b.dataset.view); V && V.showFloor(Number(floorSel.value)); }));
  finals.forEach(b => b.addEventListener('click', () => { setRadio(finals, b); final = Number(b.dataset.final); }));
  floorSel.addEventListener('change', () => {
    const n = Number(floorSel.value);
    floorHint.textContent = n > 11 ? `Coberturas: Ver por dentro abre o topo da torre.` : `${n}º andar: Ver por dentro abre a torre nesse andar, com a planta.`;
    if (V) { if (V.mode === 'balcony') V.goBalcony(n, final); else if (V.cut !== null) V.showCut(n); else V.showFloor(n); }
  });
  $('#cut-go').addEventListener('click', () => { if (!V) start(); if (!V) return; V.showCut(Number(floorSel.value)); hint.classList.add('gone'); });
  $('#balcony-go').addEventListener('click', () => { if (!V) start(); if (!V) return; V.goBalcony(Number(floorSel.value), final); hint.classList.add('gone'); });
  $('#balcony-exit').addEventListener('click', () => { V && V.setView('praia'); V && V.showFloor(Number(floorSel.value)); });
  $('#tour-btn').addEventListener('click', () => { if (!V) start(); if (!V) return; V.mode === 'tour' ? V.stopTour() : V.startTour(); hint.classList.add('gone'); });
  $('#fs-btn').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => $('#fs-btn').setAttribute('aria-label', document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia'));
  $('#pent-3d').addEventListener('click', () => {
    stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    floorSel.value = '13'; floorSel.dispatchEvent(new Event('change'));
    const go = () => { if (!V) return setTimeout(go, 200); V.goBalcony(13, final); };
    setTimeout(go, 600);
  });
})();
