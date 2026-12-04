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

  // abertura: o voo anda junto com a rolagem
  const flight = $('#inicio'), vv = $('#voo-v'), caps = $$('.cap'), bar = $('#voo-bar'), vooHint = $('#voo-hint');
  const small = matchMedia('(max-width: 860px)').matches;
  let vDur = 0, vWant = 0, vCur = 0, vRaf = 0;
  function flightP() { const total = flight.offsetHeight - innerHeight; return total > 0 ? Math.min(1, Math.max(0, -flight.getBoundingClientRect().top / total)) : 0; }
  function setCaps(p) {
    caps.forEach(c => { const on = p >= +c.dataset.from && p < +c.dataset.to; c.classList.toggle('on', on); c.setAttribute('aria-hidden', String(!on)); });
    bar.style.transform = `scaleX(${p})`; vooHint.classList.toggle('gone', p > 0.04);
  }
  function seekLoop() {
    vRaf = 0; const d = vWant - vCur; if (Math.abs(d) < 0.01) return;
    vCur += d * 0.18; if (!vv.seeking) vv.currentTime = vCur;
    vRaf = requestAnimationFrame(seekLoop);
  }
  function onFlight() {
    const p = flightP(); setCaps(p);
    if (vDur) { vWant = p * (vDur - 0.05); if (!vRaf) vRaf = requestAnimationFrame(seekLoop); }
  }
  if (!reduce) {
    // baixa o voo inteiro antes: assim dá para ir e voltar em qualquer ponto, mesmo em servidor sem Range
    const vSrc = small ? vv.dataset.srcSmall : vv.dataset.src;
    fetch(vSrc).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { vv.src = URL.createObjectURL(b); }).catch(() => { vv.src = vSrc; });
    vv.addEventListener('loadedmetadata', () => { vDur = vv.duration; vv.play().then(() => vv.pause()).catch(() => {}); onFlight(); });
    addEventListener('scroll', onFlight, { passive: true }); addEventListener('resize', onFlight);
  } else { caps.forEach((c, i) => c.classList.toggle('on', i === 0)); }
  onFlight();

  // filme completo, no botão do fim do voo
  const filmBtn = $('#film-open'), film = $('#film'), filmVideo = $('#film-video');
  if (FILM) {
    const vertical = matchMedia('(max-aspect-ratio: 4/5)').matches;
    filmBtn.hidden = false;
    filmBtn.addEventListener('click', () => {
      filmVideo.src = vertical && FILM.vertical ? FILM.vertical : FILM.full;
      film.showModal(); filmVideo.play().catch(() => {});
    });
    const closeFilm = () => { filmVideo.pause(); film.close(); };
    $('#film-close').addEventListener('click', closeFilm);
    film.addEventListener('close', () => filmVideo.pause());
    film.addEventListener('click', e => { if (e.target === film) closeFilm(); });
  }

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
