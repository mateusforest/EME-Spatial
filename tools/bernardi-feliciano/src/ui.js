/* Interface da apresentação: tela cheia, valores e condições, central, imagens, sol, folhas do app. */
const get = id => document.getElementById(id);
const A = '/assets/bernardi-feliciano/oficial/';

/* ---- destino dos leads: os corretores da imobiliária recebem um clique cada, em ordem, sem repetir ----
   A vez de cada um fica num contador no Supabase (função spatial_proximo_lead), igual para todos os visitantes.
   Sem resposta em 1,5 s, segue um rodízio guardado no próprio aparelho para o clique nunca se perder. */
const LEADS = ['5554992298585', '5554997032062', '5554996106993'];
const LEAD = 'https://wa.me/' + LEADS[0];
(() => {
  const SB = 'https://vjoajqrwqdeujqaognac.supabase.co', KEY = 'sb_publishable_YAKkQdkU6Ek7aAq-XwHBpg_4J7qxc63';
  async function proximo() {
    try {
      const r = await fetch(SB + '/rest/v1/rpc/spatial_proximo_lead', {
        method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ p_chave: 'bernardi-feliciano', p_total: LEADS.length }), signal: AbortSignal.timeout(1500),
      });
      const i = await r.json();
      if (r.ok && Number.isInteger(i) && i >= 0 && i < LEADS.length) return i;
    } catch {}
    let i = 0;
    try { i = ((+localStorage.getItem('bf-lead-vez') || 0) + 1) % LEADS.length; localStorage.setItem('bf-lead-vez', i); } catch {}
    return i;
  }
  document.addEventListener('click', async e => {
    const a = e.target.closest && e.target.closest('a[data-lead]');
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (a.dataset.indo) return;
    a.dataset.indo = '1';
    const url = a.href.replace(/https:\/\/wa\.me\/\d+/, 'https://wa.me/' + LEADS[await proximo()]);
    delete a.dataset.indo;
    if (a.target === '_blank') window.open(url, '_blank', 'noopener'); else location.href = url;
  });
})();

/* ---- tela cheia do visualizador (fora do modo app) ---- */
(() => {
  const viewerPanel = document.querySelector('#visita .viewer'), expandView = get('expand-view'), viewerShell = get('viewer-shell');
  if (!viewerPanel || !expandView || !viewerShell) return;
  function syncViewerSize() {
    const expanded = document.fullscreenElement === viewerPanel || viewerShell.open;
    viewerPanel.classList.toggle('is-expanded', expanded);
    expandView.setAttribute('aria-pressed', String(expanded));
    expandView.lastElementChild.textContent = expanded ? 'Sair da tela cheia' : 'Tela cheia';
  }
  viewerShell.addEventListener('close', () => { viewerShell.before(viewerPanel); syncViewerSize(); expandView.focus({ preventScroll: true }); });
  document.addEventListener('fullscreenchange', syncViewerSize);
  expandView.addEventListener('click', async () => {
    if (viewerShell.open) return viewerShell.close();
    if (document.fullscreenElement === viewerPanel) return document.exitFullscreen();
    if (viewerPanel.requestFullscreen && document.fullscreenEnabled) { try { await viewerPanel.requestFullscreen(); return; } catch {} }
    viewerShell.append(viewerPanel); viewerShell.showModal(); syncViewerSize(); expandView.focus({ preventScroll: true });
  });
})();

/* ---- pronto / dica ---- */
(() => {
  const c = get('model'), v = c.closest('.viewer');
  const done = () => v.classList.add('used');
  c.addEventListener('pointerdown', done, { once: true });
  c.addEventListener('keydown', done, { once: true });
  new MutationObserver((m, o) => { if (c.dataset.renderer) { v.classList.add('ready'); o.disconnect(); } }).observe(c, { attributes: true, attributeFilter: ['data-renderer'] });
  setTimeout(() => v.classList.add('ready'), 12000);
})();

/* ---- Valores e condições ----
   Planos: {nome, desconto(%), entrada(%), entradaVezes, parcelas, juros(% a.m.), nota} */
const CONDICOES = {
  imoveis: [
    { id: 'casa1', nome: 'Casa 1 · esquina', preco: 195000, status: 'Lançamento', nota: '35 m² · 2 dormitórios · lote de esquina · Rua Taquari com Rua Carlos Schuler' },
    { id: 'casa2', nome: 'Casa 2', preco: 195000, status: 'Lançamento', nota: '35 m² · 2 dormitórios · Rua Taquari · Bairro Municipal' },
  ],
  padrao: { entrada: 10, parcelas: 120, juros: 0, reforco: 0, intervalo: 12 },
  planos: [
    { nome: 'Direto com a imobiliária', entrada: 10, entradaVezes: 6, parcelas: 120, juros: 0, nota: 'Entrada de 10% em até 6x e saldo em 120 parcelas. Valores base, antes de reajuste anual pelo IPCA. Exemplo para simulação.' },
    { nome: 'Financiamento bancário', entrada: 20, parcelas: 360, juros: .75, nota: 'Entrada de 20% e saldo em 360 meses a 0,75% ao mês, sem seguros e taxas. Sujeito à aprovação de crédito. Exemplo para simulação.' },
    { nome: 'À vista', desconto: 5, entrada: 100, nota: 'Pagamento único com 5% de desconto. Exemplo para simulação.' },
  ],
};

(() => {
  const $ = get, money = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), cents = v => Math.round((v + Number.EPSILON) * 100) / 100;
  let item = CONDICOES.imoveis[0], plan = null;
  function simulate(price, { down, months, rate, index, corr, balloon, freq }) {
    const c = index === 'none' ? 0 : corr;
    if (![price, down, months, rate, c, balloon, freq].every(Number.isFinite) || price <= 0) return { error: 'Informe o valor do imóvel para simular.' };
    if (down < 0 || down > 100 || !Number.isInteger(months) || months < 1 || months > 420 || rate < 0 || rate > 5 || c < 0 || c > 3 || balloon < 0) return { error: 'Revise os campos. Use entrada de 0 a 100%, prazo de 1 a 420 meses e taxas dentro dos limites indicados.' };
    const dv = cents(price * down / 100), principal = cents(price - dv), j = rate / 100, cc = c / 100;
    if (principal === 0 && balloon > 0) return { error: 'Para pagamento à vista, remova os reforços.' };
    let pv = 0; for (let k = freq; k <= months; k += freq) pv += balloon / Math.pow(1 + j, k);
    if (pv > principal + .001) return { error: 'Os reforços ultrapassam o saldo financiado. Reduza os reforços ou a entrada.' };
    const ann = j === 0 ? months : -Math.expm1(-months * Math.log1p(j)) / j, regular = cents(Math.max(0, principal - pv) / ann);
    let bal = principal; const rows = [];
    for (let m = 1; m <= months; m++) {
      const extra = m % freq === 0 ? balloon : 0, due = cents(bal * (1 + j)), inst = m === months ? cents(Math.max(0, due - extra)) : regular;
      bal = cents(due - inst - extra);
      if (bal < -.05) return { error: 'Essa combinação quita o saldo antes do último reforço. Reduza os reforços.' };
      const f = Math.pow(1 + cc, m), mi = cents(inst * f), ad = cents(extra * f);
      rows.push({ m, mi, ad, t: cents(mi + ad) });
    }
    const total = cents(dv + rows.reduce((s, r) => s + r.t, 0));
    return { down: dv, rows, total, first: rows[0].mi, last: rows[rows.length - 1].mi, count: Math.floor(months / freq) };
  }
  const read = () => ({ down: $('sim-down').valueAsNumber, months: $('sim-months').valueAsNumber, rate: $('sim-rate').valueAsNumber, index: $('sim-index').value, corr: $('sim-corr').valueAsNumber || 0, balloon: $('sim-balloon').valueAsNumber || 0, freq: +$('sim-freq').value });
  const price = () => item.preco ?? $('sim-price').valueAsNumber;
  function defaults() { const d = CONDICOES.padrao; $('sim-down').value = d.entrada; $('sim-months').value = d.parcelas; $('sim-rate').value = d.juros; $('sim-index').value = 'none'; $('sim-corr').value = ''; $('sim-balloon').value = d.reforco; $('sim-freq').value = d.intervalo; update(); }
  let last = null;
  function update() {
    const inp = read();
    $('sim-corr-wrap').hidden = inp.index === 'none';
    $('sim-price-wrap').hidden = item.preco != null;
    const r = simulate(price(), inp); last = { r, inp };
    const err = $('sim-error');
    if (r.error) { err.textContent = r.error; err.hidden = false; for (const id of ['r-down', 'r-first', 'r-total']) $(id).textContent = '—'; $('r-rows').innerHTML = ''; $('r-count').textContent = ''; }
    else {
      err.hidden = true;
      $('r-down-label').textContent = 'Entrada · ' + inp.down + '%'; $('r-down').textContent = money(r.down);
      $('r-months-label').textContent = inp.months + ' parcelas · primeira'; $('r-first').textContent = money(r.first);
      $('r-last').textContent = inp.index !== 'none' && inp.corr > 0 ? 'Última: ' + money(r.last) : 'Mensais, com ajuste de centavos na última';
      $('r-balloon-label').textContent = 'Reforços' + (inp.balloon > 0 ? ' · ' + r.count : '');
      $('r-balloon').textContent = inp.balloon > 0 ? money(inp.balloon) : 'Sem reforços';
      $('r-balloon-note').textContent = inp.balloon > 0 ? 'Valor base a cada ' + inp.freq + ' meses' : 'Você pode incluir acima';
      $('r-total').textContent = money(r.total); $('r-count').textContent = inp.months + ' meses';
      $('r-rows').innerHTML = r.rows.map(x => `<tr><td>${x.m}</td><td>${money(x.mi)}</td><td>${x.ad ? money(x.ad) : '—'}</td><td>${money(x.t)}</td></tr>`).join('');
    }
    const msg = r.error ? `Olá! Vi a apresentação da ${item.nome.toLowerCase()} (Rua Taquari, Bairro Municipal) pela EME Spatial e gostaria de consultar o valor e as condições.` : `Olá! Simulei a ${item.nome.toLowerCase()} (Rua Taquari, Bairro Municipal) com entrada de ${money(r.down)} (${inp.down}%) e ${inp.months} parcelas a partir de ${money(r.first)}. Pode confirmar as condições?`;
    const link = location.protocol.startsWith('http') ? ' ' + location.href.split('#')[0] : '';
    $('whatsapp').href = LEAD + '?text=' + encodeURIComponent(msg + link);
    $('top-cta') && ($('top-cta').href = LEAD + '?text=' + encodeURIComponent('Olá! Gostaria de agendar uma visita ao terreno das casas na esquina da Rua Taquari com a Rua Carlos Schuler.' + link));
  }
  function renderPlans() {
    const box = $('cond-plans'), pl = CONDICOES.planos, p = item.preco;
    box.hidden = !pl.length || p == null; if (box.hidden) return;
    plan = plan && pl.includes(plan) ? plan : pl[0];
    $('cond-plan-tabs').innerHTML = pl.map((x, i) => `<button type="button" data-plan="${i}" aria-pressed="${x === plan}">${x.nome}</button>`).join('');
    const total = cents(p * (1 - (plan.desconto || 0) / 100)), dv = cents(total * (plan.entrada ?? 100) / 100), n = plan.parcelas || 0, j = (plan.juros || 0) / 100, bal = cents(total - dv), inst = n ? cents(j ? bal * j / (1 - Math.pow(1 + j, -n)) : bal / n) : 0, dn = plan.entradaVezes || 1;
    $('cond-plan-result').innerHTML = `<div><span>Valor${plan.desconto ? ` · desconto de ${plan.desconto}%` : ''}</span><strong>${money(total)}</strong>${plan.desconto ? `<small>Base: ${money(p)}</small>` : ''}</div><div><span>${n ? `Entrada de ${plan.entrada}%` : 'Pagamento único'}</span><b>${money(dv)}</b><small>${dn > 1 ? `Em até ${dn}x de ${money(cents(dv / dn))}` : n ? 'No início' : 'À vista'}</small></div>${n ? `<div><span>${n} parcelas</span><b>${money(inst)}</b><small>${j ? `Juros de ${String(plan.juros).replace('.', ',')}% ao mês` : 'Sem juros, valor base'}</small></div>` : ''}`;
    $('cond-plan-note').textContent = plan.nota || '';
    box.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { plan = pl[+b.dataset.plan]; renderPlans(); if (plan.parcelas) { $('sim-down').value = plan.entrada; $('sim-months').value = plan.parcelas; $('sim-rate').value = plan.juros || 0; update(); } });
  }
  function choose(x) {
    item = x;
    document.dispatchEvent(new CustomEvent('bf-item', { detail: x }));
    $('cond-units').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === x.id)));
    $('cond-price').textContent = x.preco != null ? money(x.preco) : 'Sob consulta';
    $('cond-price-label').textContent = 'Valor · ' + x.nome;
    $('cond-price-note').textContent = x.preco != null ? x.nota : 'Consulte o valor com a imobiliária ou simule abaixo com o valor informado.';
    $('cond-status').textContent = x.status;
    $('cond-status').parentElement.dataset.state = x.status === 'Disponível' ? 'ok' : 'wait';
    renderPlans(); update();
  }
  $('cond-units').innerHTML = CONDICOES.imoveis.map(x => `<button type="button" data-id="${x.id}">${x.nome}</button>`).join('');
  $('cond-units').querySelectorAll('button').forEach(b => b.onclick = () => choose(CONDICOES.imoveis.find(x => x.id === b.dataset.id)));
  for (const id of ['sim-price', 'sim-down', 'sim-months', 'sim-rate', 'sim-index', 'sim-corr', 'sim-balloon', 'sim-freq']) $(id).addEventListener('input', update);
  $('sim-reset').onclick = defaults;
  $('sim-csv').onclick = () => {
    if (!last || last.r.error) return;
    const { r, inp } = last, f = v => v.toFixed(2).replace('.', ',');
    const csv = ['SIMULAÇÃO DE PAGAMENTO - SEM VALIDADE DE PROPOSTA', `Imóvel;${item.nome}`, `Valor;${f(price())}`, `Entrada;${f(r.down)}`, `Juros ao mês (%);${f(inp.rate)}`, `Correção ao mês (%);${f(inp.index === 'none' ? 0 : inp.corr)}`, `Reforço base;${f(inp.balloon)}`, `Intervalo dos reforços (meses);${inp.freq}`, 'Mês;Parcela;Reforço;Pagamento total', ...r.rows.map(x => [x.m, f(x.mi), f(x.ad), f(x.t)].join(';')), `Total com entrada;${f(r.total)}`].join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = 'bernardi-feliciano-simulacao.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  defaults(); choose(item);
  window.bfChoose = id => { const x = CONDICOES.imoveis.find(i => i.id === id); x && choose(x); };
})();

/* ---- central: abas, implantação ao lado, mapa sob demanda ---- */
(() => {
  const $ = get, tabs = [...document.querySelectorAll('.central-tabs [role=tab]')];
  function open(id, focus) {
    tabs.forEach(b => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $(b.getAttribute('aria-controls')).hidden = !on; if (on && focus) b.focus(); });
    if (id === 'loc') { const m = $('c-map'); if (m && !m.src) m.src = m.dataset.src; }
  }
  window.bfOpenTab = open;
  tabs.forEach((b, k) => { b.onclick = () => open(b.dataset.tab); b.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); open(tabs[(k + d + tabs.length) % tabs.length].dataset.tab, true); } }; });
  document.querySelectorAll('[data-open]').forEach(a => a.addEventListener('click', () => open(a.dataset.open)));
  document.addEventListener('bf-item', e => {
    const x = e.detail;
    $('loc-title').textContent = x.nome;
    $('loc-hint').textContent = x.id === 'casa1' ? 'Lado da esquina · 7,50 m de frente' : 'Lado do vizinho · 7,80 m de frente';
    document.querySelectorAll('#loc-visual .c-unit').forEach(u => u.classList.toggle('on', u.dataset.unit === x.id));
  });
  document.querySelectorAll('#loc-visual .c-unit').forEach(u => u.addEventListener('click', () => { const b = document.querySelector('#cond-units [data-id="' + u.dataset.unit + '"]'); b && b.click(); }));
  document.querySelectorAll('#loc-visual .c-unit').forEach(u => u.classList.toggle('on', u.dataset.unit === 'casa1'));
  if (location.hash === '#localizacao') open('loc');
})();

/* ---- imagens do projeto ---- */
(() => {
  const L = [
    ['render-entardecer', 'Fim de tarde · arandelas e janelas acesas'],
    ['render-esquina', 'Casa 1 na esquina · 8 de dezembro, 17h'],
    ['render-frente', 'As duas casas vistas da Rua Taquari · fim de tarde'],
    ['render-aerea', 'Vista aérea do lote de esquina'],
    ['render-quintal', 'Fundos e quintais · manhã de outono'],
    ['render-sala', 'Sala e cozinha integradas'],
    ['projeto-fachada', 'Perspectiva do projeto · casa 1'],
    ['projeto-aerea', 'Perspectiva do projeto · vista aérea'],
    ['projeto-frente', 'Perspectiva do projeto · as duas casas'],
    ['terreno', 'O terreno hoje'],
  ];
  const grid = get('renders'), dlg = get('render-dialog'), img = get('rd-img');
  if (!grid || !dlg) return;
  let k = 0;
  L.forEach(([n, c], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'listitem'); b.setAttribute('aria-label', 'Ampliar: ' + c);
    b.innerHTML = `<img src="${A + n}-mini.webp" alt="" loading="lazy" decoding="async"><span>${c}</span>`;
    b.onclick = () => show(i, true); grid.append(b);
  });
  function show(i, open) { k = (i + L.length) % L.length; img.src = A + L[k][0] + '.webp'; img.alt = L[k][1]; get('rd-cap').textContent = L[k][1]; get('rd-count').textContent = (k + 1) + ' / ' + L.length; if (open && !dlg.open) dlg.showModal(); }
  get('rd-prev').onclick = () => show(k - 1);
  get('rd-next').onclick = () => show(k + 1);
  get('rd-close').onclick = () => dlg.close();
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(k - 1); if (e.key === 'ArrowRight') show(k + 1); });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  let x0 = null;
  dlg.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', e => { if (x0 == null) return; const d = e.changedTouches[0].clientX - x0; Math.abs(d) > 50 && show(k + (d < 0 ? 1 : -1)); x0 = null; });
})();

/* ---- sol: nome do período, cor e o dia passando ---- */
(() => {
  const h = get('hour'), pl = get('sunPlay'), pe = get('sunPeriod');
  if (!h || !pl || !pe) return;
  const box = h.closest('.solar');
  document.addEventListener('bf-sun', e => {
    const s = e.detail, t = s.times, v = s.hour;
    pe.textContent = s.el < -0.8 ? (v < 12 ? 'Madrugada' : 'Noite') : v < t.sunrise + 1 ? 'Amanhecer' : v < t.noon - 1 ? 'Manhã' : v < t.noon + 1 ? 'Meio-dia' : v < t.sunset - 1.3 ? 'Tarde' : 'Fim de tarde';
    const k = Math.max(0, Math.min(1, 1 - s.el / 60));
    box.style.setProperty('--sun', s.el < -0.8 ? '#9fb0d8' : `hsl(${44 - 26 * k} 100% ${80 - 16 * k}%)`);
  });
  const PLAY = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1 0l11 7-11 7z" fill="currentColor"/></svg>', PAUSE = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M1 0h3.5v14H1zM7.5 0H11v14H7.5z" fill="currentColor"/></svg>';
  let raf = 0, last = 0, cur = 0;
  const set = v => { window.bf ? window.bf.setHour(v) : (h.value = v); };
  function stop() { cancelAnimationFrame(raf); raf = 0; pl.setAttribute('aria-pressed', 'false'); pl.setAttribute('aria-label', 'Ver o dia passar'); pl.title = 'Ver o dia passar'; pl.innerHTML = PLAY; }
  function step(now) { const dt = Math.min(.1, (now - (last || now)) / 1000); last = now; cur += dt * 1.1; if (cur >= +h.max) { set(+h.max); stop(); return; } set(cur); raf = requestAnimationFrame(step); }
  pl.onclick = () => {
    if (raf) { stop(); return; }
    cur = +h.value >= +h.max - .1 ? +h.min : +h.value; last = 0; set(cur);
    pl.setAttribute('aria-pressed', 'true'); pl.setAttribute('aria-label', 'Pausar o dia'); pl.title = 'Pausar'; pl.innerHTML = PAUSE;
    raf = requestAnimationFrame(step);
  };
  h.addEventListener('pointerdown', stop); h.addEventListener('keydown', stop);
  get('sunDate')?.addEventListener('change', stop);
  const dock = box.parentElement, home = box.nextSibling, views = document.querySelector('.views'), mq = matchMedia('(max-width:900px)');
  const info = get('sunInfo'), infoHome = info && info.parentElement, infoNext = info && info.nextSibling;
  const place = () => {
    const mobile = views && mq.matches && document.body.classList.contains('app'), tgt = mobile ? views : dock;
    if (box.parentElement !== tgt) tgt === dock ? dock.insertBefore(box, home) : tgt.append(box);
    if (info) { if (mobile && info.parentElement !== box) box.append(info); else if (!mobile && info.parentElement !== infoHome) infoHome.insertBefore(info, infoNext); }
  };
  mq.addEventListener('change', place); place();
  new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();

/* ---- estudo solar: trajetória do sol e horas de sol no lote ---- */
(() => {
  const legend = get('sunmap-legend');
  document.querySelectorAll('[data-study]').forEach(b => b.addEventListener('click', () => window.bf && window.bf.study(b.dataset.study, b.getAttribute('aria-pressed') !== 'true')));
  document.addEventListener('bf-study', e => {
    document.querySelectorAll('[data-study]').forEach(b => b.setAttribute('aria-pressed', String(!!e.detail[b.dataset.study])));
    if (legend) legend.hidden = !e.detail.mapa;
    document.querySelector('.viewer').classList.toggle('studying', e.detail.mapa || e.detail.trajetoria);
  });
  const fmt = h => `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`.replace('h60', 'h59');
  document.addEventListener('bf-sunmap', e => {
    const d = e.detail;
    get('sml-date').textContent = d.label.replace(/^Hoje · /, 'hoje, ');
    get('sml-max').textContent = `sol o dia todo · ${fmt(d.dayLen)}`;
    get('sml-stats').textContent = `Média na faixa da frente: ${fmt(d.front)} · nos quintais dos fundos: ${fmt(d.back)}`;
  });
})();

/* ---- o sol ao longo do ano (texto da seção do terreno) ---- */
function sunFacts(api) {
  const box = get('sun-facts'); if (!box || !api.facts) return;
  box.innerHTML = api.facts().map(f => `<article><b>${f.title}</b><span>${f.text}</span></article>`).join('');
}

/* ---- app em tela cheia: painel de vistas e folhas ---- */
(() => {
  document.body.classList.add('app');
  const $ = get, sheet = $('sheet'), body = $('sheet-body'), parts = { projeto: $('projeto'), cond: $('condicoes'), terreno: $('terreno') };
  for (const k in parts) parts[k] && body.append(parts[k]);
  let last = null;
  function openSheet(k) {
    const key = k === 'loc' || k === 'docs' || k === 'cond' ? 'cond' : k;
    for (const n in parts) parts[n] && (parts[n].hidden = n !== key);
    sheet.dataset.kind = key;
    if (key === 'cond') { const tab = { cond: 'tab-cond', loc: 'tab-loc', docs: 'tab-docs' }[k]; $(tab) && $(tab).click(); }
    last = document.activeElement; sheet.hidden = false; document.body.classList.add('sheet-open'); body.scrollTop = 0;
    sheet.querySelector('.sheet-x').focus({ preventScroll: true });
    parts[key] && parts[key].querySelectorAll('.rv').forEach(e => e.classList.add('in'));
  }
  function closeSheet() { sheet.hidden = true; document.body.classList.remove('sheet-open'); last && last.focus && last.focus({ preventScroll: true }); }
  window.bfOpenSheet = openSheet;
  document.querySelectorAll('[data-sheet]').forEach(b => b.onclick = () => openSheet(b.dataset.sheet));
  sheet.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheet);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden && !document.querySelector('dialog[open]')) closeSheet(); });
  document.querySelectorAll('[data-sun-view],a[href="#visita"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeSheet(); window.bf && window.bf.flyTo(a.hasAttribute('data-sun-view') ? 'fundos' : 'geral'); }));
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => window.bf && window.bf.flyTo(b.dataset.view));
  document.querySelectorAll('[data-enter]').forEach(b => b.onclick = () => window.bf && (window.bf.enterAnimated ? window.bf.enterAnimated(b.dataset.enter === 'casa2' ? 2 : 1) : window.bf.enterHouse(b.dataset.enter)));
  document.addEventListener('bf-view', e => {
    const n = e.detail;
    const vb = document.querySelector(`.views-list [data-view="${n}"]`), now = get('views-now');
    if (now) now.textContent = vb ? vb.firstChild.textContent.trim() : n === 'casa1' ? 'Casa 1 · esquina' : n === 'casa2' ? 'Casa 2' : now.textContent;
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === n)));
    document.querySelectorAll('.hcard').forEach(c => c.classList.toggle('on', c.dataset.for === n));
    document.querySelector('.viewer').classList.toggle('explored', n !== 'geral');
    if (n === 'casa1' || n === 'casa2') window.bfChoose && window.bfChoose(n);
  });
})();

/* ---- cabeçalho e revelação suave (fora do modo app) ---- */
(() => {
  const top = get('top'), hero = get('inicio');
  const on = () => top.classList.toggle('solid', scrollY > hero.offsetHeight - 90);
  on(); addEventListener('scroll', on, { passive: true });
  document.querySelectorAll('.section .row,.twins-head,.cond-price,.sim,.twins-body').forEach(e => e.classList.add('rv'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { document.querySelectorAll('.rv').forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rv').forEach(e => io.observe(e));
})();

/* ---- visita 3D ---- */
(() => {
  const canvas = get('model');
  const test = document.createElement('canvas');
  const ok = !!(test.getContext('webgl2') || test.getContext('webgl'));
  if (!ok || !window.SpatialBF) { const l = document.querySelector('.viewer-loading'); if (l) l.lastChild.textContent = 'Este navegador não abre a visita 3D. Veja as imagens do projeto.'; return; }
  try {
    const api = window.SpatialBF.startViewer(canvas);
    sunFacts(api);
    get('startWalk') && (get('startWalk').hidden = false);
  } catch (e) {
    console.error(e);
    const l = document.querySelector('.viewer-loading'); if (l) l.lastChild.textContent = 'Não foi possível abrir a visita 3D neste aparelho.';
  }
})();

/* ---- celular: painel de vistas recolhível (abre pela alça, por toque ou deslizando) ---- */
(() => {
  const views = get('views'), hd = get('views-handle'), vis = get('visita');
  if (!views || !hd) return;
  const mq = matchMedia('(max-width:900px)');
  const set = open => {
    views.classList.toggle('open', open);
    hd.setAttribute('aria-expanded', String(open));
    vis && vis.classList.toggle('views-open', open && mq.matches);
    if (open) views.scrollTop = 0;
  };
  hd.addEventListener('click', () => set(!views.classList.contains('open')));
  let y0 = null;
  hd.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  hd.addEventListener('touchend', e => {
    if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null;
    if (Math.abs(dy) > 24) { e.preventDefault(); set(dy < 0); }
  });
  // ao escolher algo no painel, ele recolhe para a cena aparecer
  views.addEventListener('click', e => { if (mq.matches && e.target.closest('[data-view],[data-enter],[data-study]')) set(false); });
  document.addEventListener('bf-walk', () => set(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && views.classList.contains('open')) set(false); });
  mq.addEventListener('change', () => set(false));
})();
