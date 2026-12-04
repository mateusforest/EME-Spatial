/* Interface da proposta do food park: 3D, planta, ficha dos containers e menu. */
const DATA = /*DATA*/null;
const $ = id => document.getElementById(id);
let viewer = null, current = 1;
const byId = id => DATA.containers.find(c => c.id === id);
const fmt = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---- visita 3D ---- */
(() => {
  const canvas = $('model'), box = $('viewer'), shell = $('viewer-shell'), full = $('v-full'), card = $('v-card');
  const done = () => box.classList.add('used');
  canvas.addEventListener('pointerdown', done, { once: true });
  canvas.addEventListener('wheel', done, { once: true, passive: true });

  function showCard(id) {
    if (!id) { card.hidden = true; return; }
    const c = byId(id);
    card.innerHTML = `<b><span class="chip" style="--c:${c.cor}"></span>${c.nome}</b><small>${c.pes} pés, ${fmt(c.L)} × ${fmt(c.W)} m, ${fmt(c.area)} m²</small><p>${c.resumo}</p><div class="row"><a href="#proposta" data-goto="${id}">Ver a ficha</a><button type="button" data-close>Fechar</button></div>`;
    card.hidden = false;
  }
  card.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { card.hidden = true; pressNum(0); return; }
    const a = e.target.closest('[data-goto]'); if (a) select(+a.dataset.goto, 'card');
  });
  function pressNum(id) { document.querySelectorAll('[data-num]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.num === id))); }
  function pressView(v) { document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v))); }
  window.fpShow = id => { pressNum(id); pressView(''); showCard(id); box.classList.remove('walking'); start(); viewer?.showContainer(id); done(); };

  async function start() {
    if (viewer || !window.SpatialFP) return;
    try {
      // as placas do 3D usam a mesma fonte da página
      try { await Promise.race([document.fonts.load('800 40px Archivo'), new Promise(r => setTimeout(r, 1500))]); } catch {}
      if (viewer) return;
      viewer = window.SpatialFP.startViewer(canvas, {
        onReady: () => box.classList.add('ready'),
        onPick: id => { pressNum(id); showCard(id); select(id, 'viewer'); done(); },
        onSun: ({ elevation, name, sunrise, sunset }) => {
          const h = v => { const m = Math.round(v * 60); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
          const pos = elevation > 0 ? `Sol a ${Math.round(elevation)}° de altura, vindo do ${name}` : 'Sol abaixo do horizonte, varal aceso';
          $('v-suninfo').textContent = sunrise != null ? `${pos}. Nasce às ${h(sunrise)} e se põe às ${h(sunset)}.` : pos;
        },
        onHeading: deg => { $('v-rose').style.transform = `rotate(${-deg}deg)`; },
      });
      window.fpViewer = viewer;
      window.fpPushSun?.();
    } catch (e) {
      console.error(e); box.classList.add('failed');
      $('v-loading').innerHTML = '<p>O 3D não abriu neste aparelho. A planta mostra os cinco containers e a praça.</p><a class="btn btn-lit" href="#proposta">Ver a planta</a>';
    }
  }
  window.fpStart = start;
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { start(); o.disconnect(); } }, { rootMargin: '400px' }).observe(box);

  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
    pressView(b.dataset.view); pressNum(0); card.hidden = true;
    box.classList.toggle('walking', b.dataset.view === 'caminhar');
    start(); viewer?.select(0); viewer?.setView(b.dataset.view);
    done();
  }));
  document.querySelectorAll('[data-num]').forEach(b => b.addEventListener('click', () => { window.fpShow(+b.dataset.num); select(+b.dataset.num, 'viewer'); }));

  // horário da luz
  const hour = $('sun-hour'), date = $('sun-date'), out = $('sun-time'), play = $('sun-play');
  const fmtH = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
  const push = () => { out.textContent = fmtH(+hour.value); const [mo, d] = date.value.split('-').map(Number); viewer?.setTime(mo, d, +hour.value); };
  hour.addEventListener('input', push); date.addEventListener('change', push);
  let raf = 0;
  play.addEventListener('click', () => {
    const on = play.getAttribute('aria-pressed') !== 'true';
    play.setAttribute('aria-pressed', String(on));
    cancelAnimationFrame(raf);
    if (!on) return;
    let last = performance.now();
    const step = now => {
      let h = +hour.value + (now - last) / 1000 * 1.2; last = now;
      if (h > 23) h = 5;
      hour.value = h; push();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });
  { const m = new Date().getMonth() + 1, o = [...date.options].find(x => +x.value.split('-')[0] === m); if (o) date.value = o.value; }
  window.fpPushSun = push;
  const path = $('sun-path');
  path.addEventListener('click', () => { const on = path.getAttribute('aria-pressed') !== 'true'; path.setAttribute('aria-pressed', String(on)); start(); viewer?.setSunPath(on); done(); });

  // tela cheia
  function sync() { const on = document.fullscreenElement === box || shell.open; box.classList.toggle('is-full', on); full.setAttribute('aria-pressed', String(on)); const t = on ? 'Sair da tela cheia' : 'Abrir em tela cheia'; full.lastElementChild.textContent = t; full.setAttribute('aria-label', t); full.dataset.tip = t; }
  shell.addEventListener('close', () => { shell.before(box); sync(); });
  document.addEventListener('fullscreenchange', sync);
  full.addEventListener('click', async () => {
    if (shell.open) return shell.close();
    if (document.fullscreenElement === box) return document.exitFullscreen();
    if (box.requestFullscreen && document.fullscreenEnabled) { try { await box.requestFullscreen(); return; } catch {} }
    shell.append(box); shell.showModal(); sync();
  });
})();

/* ---- planta e ficha ---- */
function renderFicha(id) {
  const c = byId(id), n = DATA.containers.length;
  $('ficha').innerHTML = `<div class="f-num" style="--c:${c.cor}"><b>0${c.id}</b><small><i></i>${c.pes} pés<br>${c.uso}</small></div>
<h3>${c.titulo}${c.sugestao ? '<span class="f-tag">sugestão</span>' : ''}</h3><p class="f-desc">${c.texto}</p>
<ul>${c.linhas.map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join('')}</ul>
<div class="f-actions"><button type="button" class="f-step tip" data-step="-1" aria-label="Container anterior" data-tip="Container anterior"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button><button type="button" class="f-step tip" data-step="1" aria-label="Próximo container" data-tip="Próximo container"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button><button type="button" data-ver3d="${c.id}">Ver no 3D</button></div>`;
  $('ficha').dataset.n = n;
}
function select(id, from) {
  current = id;
  document.querySelectorAll('.pc').forEach(g => g.classList.toggle('on', +g.dataset.id === id));
  renderFicha(id);
  if (from === 'plan') viewer?.select(id);
  if (from === 'card') document.getElementById('proposta').scrollIntoView({ behavior: 'smooth' });
}
document.querySelectorAll('.pc').forEach(g => {
  const go = () => select(+g.dataset.id, 'plan');
  g.addEventListener('click', go);
  g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});
$('ficha').addEventListener('click', e => {
  const s = e.target.closest('[data-step]'), v = e.target.closest('[data-ver3d]');
  if (s) { const n = DATA.containers.length; select((current - 1 + +s.dataset.step + n) % n + 1, 'plan'); $('ficha').querySelector(`[data-step="${s.dataset.step}"]`)?.focus(); }
  if (v) { window.fpShow(+v.dataset.ver3d); $('visita').scrollIntoView({ behavior: 'smooth' }); }
});
select(1, 'init');

/* ---- menu no celular ---- */
(() => {
  const btn = $('menu-btn'), nav = $('menu');
  const set = on => { nav.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on)); const t = on ? 'Fechar o menu' : 'Abrir o menu'; btn.setAttribute('aria-label', t); btn.dataset.tip = t; };
  btn.addEventListener('click', () => { const on = !nav.classList.contains('open'); set(on); if (on) nav.querySelector('a').focus(); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); } });
  document.addEventListener('click', e => { if (nav.classList.contains('open') && !e.target.closest('#menu, #menu-btn')) set(false); });
})();
