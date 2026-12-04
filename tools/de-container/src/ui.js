/* Interface do site da De Container: o 3D "monte o seu", os cartões de uso e o menu. */
const DATA = /*DATA*/null;
const $ = id => document.getElementById(id);
const form = $('opcoes'), box = $('viewer'), canvas = $('model');
const br = (v, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
let viewer = null, light = 'dia';

function read() {
  const f = new FormData(form);
  return { tam: +f.get('tam'), uso: f.get('uso'), cor: f.get('cor'), deck: f.get('deck') === 'on', terraco: f.get('terraco') === 'on' };
}
const corNome = hex => DATA.cores.find(c => c.hex === hex)?.nome || '';
function summary(c) {
  const s = DATA.sizes[c.tam], area = s.L * s.W, deck = (s.L + 0.6) * 2.7, uso = DATA.usos[c.uso];
  const extras = [c.deck && 'deck coberto', c.terraco && 'terraço no teto'].filter(Boolean);
  $('resumo-frase').textContent = `${uso.frase} de ${c.tam} pés, ${corNome(c.cor).toLowerCase()}${extras.length ? ', com ' + extras.join(' e ') : ''}.`;
  const rows = [['Medidas externas', `${br(s.L, 2)} × ${br(s.W, 2)} m`], ['Área do container', `${br(area)} m²`]];
  if (c.deck) rows.push(['Deck coberto', `${br(deck)} m²`]);
  if (c.terraco) rows.push(['Terraço no teto', `${br(area)} m²`]);
  $('resumo-lista').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('cor-nome').textContent = corNome(c.cor);
  const msg = `Olá! Montei no site da De Container ${uso.msg} de ${c.tam} pés, na cor ${corNome(c.cor).toLowerCase()}${extras.length ? ', com ' + extras.join(' e ') : ''}. Gostaria de conversar sobre um orçamento.`;
  $('wa-config').href = DATA.wa + encodeURIComponent(msg);
}
function apply() { const c = read(); summary(c); viewer?.set(c); }
form.addEventListener('change', apply);
form.addEventListener('submit', e => e.preventDefault());

function setForm(p) {
  for (const [k, v] of Object.entries(p)) {
    const el = form.elements[k];
    if (typeof v === 'boolean') el.checked = v;
    else [...form.querySelectorAll(`[name="${k}"]`)].forEach(r => { r.checked = r.value === String(v); });
  }
}
function setLight(name) {
  light = name; box.dataset.luz = name;
  document.querySelectorAll('[data-light]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.light === name)));
  viewer?.setLight(name);
}

/* ---- 3D ---- */
async function start() {
  if (viewer || !window.SpatialDC) return;
  try {
    // as placas do 3D usam a mesma fonte da página
    try { await Promise.race([document.fonts.load('600 40px Jost'), new Promise(r => setTimeout(r, 1500))]); } catch {}
    if (viewer) return;
    viewer = window.SpatialDC.startConfigurator(canvas, { onReady: () => box.classList.add('ready') });
    window.dcViewer = viewer;
    viewer.setLight(light); viewer.set(read());
  } catch (e) {
    console.error(e); box.classList.add('failed');
    $('v-loading').innerHTML = '<p>O 3D não abriu neste aparelho. As opções ao lado continuam valendo para o pedido pelo WhatsApp.</p>';
  }
}
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { start(); o.disconnect(); } }, { rootMargin: '500px' }).observe(box);
const used = () => box.classList.add('used');
canvas.addEventListener('pointerdown', used, { once: true });
canvas.addEventListener('wheel', used, { once: true, passive: true });
document.querySelectorAll('[data-light]').forEach(b => b.addEventListener('click', () => setLight(b.dataset.light)));
$('v-reset').addEventListener('click', () => viewer?.reset());

// cartões de uso: abrem a combinação no 3D
document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
  const p = DATA.presets[b.dataset.preset];
  setForm(p.cfg); setLight(p.light); apply(); start();
  $('monte').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}));

// tela cheia
(() => {
  const shell = $('viewer-shell'), full = $('v-full');
  function sync() { const on = document.fullscreenElement === box || shell.open; box.classList.toggle('is-full', on); full.setAttribute('aria-pressed', String(on)); const t = on ? 'Sair da tela cheia' : 'Abrir em tela cheia'; full.setAttribute('aria-label', t); full.dataset.tip = t; }
  shell.addEventListener('close', () => { shell.before(box); sync(); });
  document.addEventListener('fullscreenchange', sync);
  full.addEventListener('click', async () => {
    if (shell.open) return shell.close();
    if (document.fullscreenElement === box) return document.exitFullscreen();
    if (box.requestFullscreen && document.fullscreenEnabled) { try { await box.requestFullscreen(); return; } catch {} }
    shell.append(box); shell.showModal(); sync();
  });
})();

/* ---- menu no celular ---- */
(() => {
  const btn = $('menu-btn'), nav = $('menu');
  const set = on => { nav.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on)); const t = on ? 'Fechar o menu' : 'Abrir o menu'; btn.setAttribute('aria-label', t); btn.dataset.tip = t; };
  btn.addEventListener('click', () => { const on = !nav.classList.contains('open'); set(on); if (on) nav.querySelector('a').focus(); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); } });
  document.addEventListener('click', e => { if (nav.classList.contains('open') && !e.target.closest('#menu, #menu-btn')) set(false); });
})();

summary(read());
