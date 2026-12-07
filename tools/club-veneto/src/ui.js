/* Interface da apresentação do Residencial Club Vêneto: leads, 3D, apartamentos, imagens e simulação. */
const DATA = /*DATA*/null;
const $ = id => document.getElementById(id);
const A = '/assets/club-veneto/';
const WA = 'Ol%C3%A1!%20Vi%20a%20apresenta%C3%A7%C3%A3o%20do%20Residencial%20Club%20V%C3%AAneto';

/* ---- destino dos leads: um clique para cada corretor, em ordem (contador no Supabase, chave club-veneto).
   Sem resposta em 1,5 s, segue um rodízio guardado no próprio aparelho para o clique nunca se perder. */
const LEADS = ['5554992298585', '5554997032062', '5554996106993'];
(() => {
  const CONTADOR = '/api/lead'; // o próprio site repassa ao banco do Spatial
  async function proximo() {
    try {
      const r = await fetch(CONTADOR, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ p_chave: 'club-veneto', p_total: LEADS.length }), signal: AbortSignal.timeout(1500),
      });
      const i = await r.json();
      if (r.ok && Number.isInteger(i) && i >= 0 && i < LEADS.length) return i;
    } catch {}
    let i = 0;
    try { i = ((+localStorage.getItem('cv-lead-vez') || 0) + 1) % LEADS.length; localStorage.setItem('cv-lead-vez', i); } catch {}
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
    location.href = url;
  });
})();

const unitNum = (andar, final) => `${andar}${final}`;
// Identificadores exclusivos para a demonstração dos três pavimentos tipo.
const demoBay = (floor,final) => (floor-3)*7+Number(final);
const bayLabel = (floor,final) => 'Vaga '+String(demoBay(floor,final)).padStart(2,'0')+' · demonstrativa';
const unitOf = final => DATA.units.find(u => u.final === final);
const stock=DATA.estoque;
const available=Object.keys(stock.unidades).filter(n=>stock.unidades[n]==='Disponível');
const initial=available[0]||Object.keys(stock.unidades)[0];
const statusOf=(floor,final)=>stock.unidades[unitNum(floor,final)];
const stockClass=status=>({'Disponível':'available','Reservado':'reserved','Vendido':'sold'})[status];
const stockTag=status=>`<span class="stock-tag ${stockClass(status)}">${status}</span>`;
let andar=Number(initial.slice(0,-1)),viewer=null;

/* ---- visita 3D ---- */
(() => {
  const canvas = $('model'), box = $('viewer'), shell = $('viewer-shell'), full = $('v-full');
  const panel = $('v-unit'), card = $('v-unit-card'), hint = $('v-unit-hint');
  $('floor-stock-label').textContent=stock.demonstrativo?'Andar · demonstrativo':'Andar';
  const done = () => box.classList.add('used');
  canvas.addEventListener('pointerdown', done, { once: true });
  canvas.addEventListener('wheel', done, { once: true, passive: true });

  let garageFinal=0, visitedBay=null;
  function showCard(final) {
    if (!final) { card.hidden = true; hint.hidden = false; return; }
    const u = unitOf(final), t = DATA.tipos[u.tipo];
    card.innerHTML = `<strong>Apto. ${unitNum(andar, final)}</strong> ${stockTag(statusOf(andar,final))} · ${t.nome} · ${t.area} m² <button type="button" data-enter-model>Entrar no apartamento</button><button type="button" data-garage="${final}">Visitar ${bayLabel(andar,final).toLowerCase()}</button>${statusOf(andar,final)==='Disponível'?`<button type="button" data-conditions="${final}">Parcelas</button>`:''}<a href="#apartamentos" data-goto="${final}">Ficha</a><button type="button" data-overview>Ver andar inteiro</button>`;
    card.hidden = false; hint.hidden = true;
  }
  card.addEventListener('click', e => {
    if (e.target.closest('[data-overview]')) {
      viewer.selectUnit(0); showCard(0);
      document.querySelector('[data-floor][aria-pressed="true"]').focus({preventScroll:true});
      return;
    }
    const a = e.target.closest('[data-goto]'); if (a) { e.preventDefault(); selectUnit(+a.dataset.goto, 'card'); } });

  function start() {
    if (viewer || !window.SpatialCV) return;
    try {
      viewer = window.SpatialCV.startViewer(canvas, {
        onReady: () => box.classList.add('ready'),
        onUnit: final => { showCard(final); if (final) selectUnit(final, 'viewer'); },
        onSun: ({ azimuth, elevation, name, sunrise, sunset }) => {
          const h = v => { const m = Math.round(v * 60); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
          const pos = elevation > 0 ? `Sol a ${Math.round(elevation)}° de altura, vindo do ${name}` : 'Sol abaixo do horizonte';
          $('tour-position').textContent = pos;
          $('v-suninfo').textContent = sunrise != null ? `${pos}. Nasce às ${h(sunrise)} e se põe às ${h(sunset)}.` : pos;
        },
        onGarage: state => {
          $('garage-status').textContent=(state==='arrived'?'Na garagem coberta':'Caminhada livre')+' · '+bayLabel(visitedBay.floor,visitedBay.final);
        },
        onHeading: deg => { $('v-rose').style.transform = `rotate(${-deg}deg)`; },
      });
      window.cvViewer = viewer;
      window.cvPushSun?.();
    } catch (e) {
      console.error(e); box.classList.add('failed');
      $('v-loading').innerHTML = '<p>O 3D não abriu neste aparelho. As imagens do projeto mostram as torres e o clube.</p><a class="btn btn-lit" href="#lazer">Ver as imagens do projeto</a>';
    }
  }
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { start(); o.disconnect(); } }, { rootMargin: '400px' }).observe(box);

  const choice = $('view-choice'), light = $('light-toggle'), settings = $('light-panel');
  const options = $('view-options'), views = [...options.querySelectorAll('[data-view]')];
  function toggleViews(open) {
    options.hidden = !open;
    choice.setAttribute('aria-expanded', String(open));
    if (open) {
      settings.hidden = true;
      light.setAttribute('aria-expanded', 'false');
      options.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    }
  }
  choice.addEventListener('click', () => toggleViews(options.hidden));
  document.addEventListener('pointerdown', e => {
    if (!options.hidden && !choice.parentElement.contains(e.target)) toggleViews(false);
  });
  choice.parentElement.addEventListener('focusout', e => {
    if (!choice.parentElement.contains(e.relatedTarget)) toggleViews(false);
  });
  choice.parentElement.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !options.hidden) {
      e.preventDefault(); e.stopPropagation(); toggleViews(false); choice.focus();
    } else if (['ArrowDown','ArrowUp','Home','End'].includes(e.key)) {
      e.preventDefault();
      if (options.hidden) return toggleViews(true);
      const i = views.indexOf(document.activeElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? views.length - 1 :
        (i + (e.key === 'ArrowDown' ? 1 : -1) + views.length) % views.length;
      views[next].focus();
    }
  });
  options.addEventListener('click', e => {
    const item = e.target.closest('[data-view]');
    if (!item) return;
    const view = item.dataset.view;
    for (const button of views) button.setAttribute('aria-pressed', String(button === item));
    choice.firstElementChild.textContent = item.textContent;
    choice.setAttribute('aria-label', 'Vista: ' + item.textContent);
    toggleViews(false);
    choice.focus({preventScroll:true});
    panel.hidden = view !== 'andar';
    $('walk-exit').hidden=view!=='caminhar';
    showCard(0);
    const guide=view==='caminhar' && garageFinal ? demoBay(andar,garageFinal) : 0;
    $('garage-tour').hidden=!guide;
    box.querySelector('.walk-help').hidden=view!=='caminhar' || guide;
    start(); viewer?.setView(view,guide); done();
  });
  box.addEventListener('click',e=>{
    if(!e.target.closest('[data-leave-view]'))return;
    options.querySelector('[data-view="geral"]').click();
    settings.hidden=true;light.setAttribute('aria-expanded','false');
    choice.focus({preventScroll:true});
  });
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-garage]');
    if(!button)return;
    garageFinal=Number(button.dataset.garage);
    const sheet=button.closest('dialog');if(sheet?.open)sheet.close();
    selectUnit(garageFinal,'garage');
    visitedBay={floor:andar,final:garageFinal};
    $('garage-unit').textContent='Apto. '+unitNum(andar,garageFinal);
    $('garage-status').textContent='Do Bloco A à '+bayLabel(andar,garageFinal).toLowerCase();
    options.querySelector('[data-view="caminhar"]').click();
    garageFinal=0;
    box.scrollIntoView({block:'center'});
    $('garage-return').focus({preventScroll:true});
  });
  $('garage-return').onclick=()=>{
    setFloor(visitedBay.floor);
    selectUnit(visitedBay.final,'garage');
    options.querySelector('[data-view="andar"]').click();
    viewer?.selectUnit(current);showCard(current);
    card.querySelector('[data-garage]').focus({preventScroll:true});
  };
  light.addEventListener('click', () => {
    settings.hidden = !settings.hidden;
    light.setAttribute('aria-expanded', String(!settings.hidden));
  });
  document.querySelectorAll('[data-floor]').forEach(b => b.addEventListener('click', () => {
    setFloor(+b.dataset.floor);
  }));
  window.cvShowCard = showCard;

  // horário da luz
  const hour = $('sun-hour'), out = $('sun-time'), play = $('sun-play');
  const fmt = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
  const tourHour=$('tour-hour');
  const days=[21,21,20,21,21,21,21,21,22,21,21,21];
  const months='Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(' ');
  const seasons={2:'outono',5:'inverno',8:'primavera',11:'verão'};
  let monthIndex=new Date().getMonth();
  const calendars=[...document.querySelectorAll('.solar-months')];
  calendars.forEach((calendar,index)=>{
    const caption=document.createElement('span');
    calendar.querySelector('legend').append(caption);
    months.forEach((month,i)=>{
      const label=document.createElement('label'),radio=document.createElement('input'),text=document.createElement('span');
      radio.type='radio';radio.name='solar-month-'+index;radio.value=i;
      radio.setAttribute('aria-label',days[i]+' de '+month+(seasons[i]?', '+seasons[i]:''));
      text.textContent=month.slice(0,3);label.append(radio,text);calendar.append(label);
    });
    calendar.onchange=e=>{monthIndex=Number(e.target.value);push();};
  });
  tourHour.oninput=()=>{hour.value=tourHour.value;push();};
  let sunFrame=0,shownMonth=-1;
  const push = () => {
    if(shownMonth!==monthIndex){
      for(const calendar of calendars){
        calendar.querySelectorAll('input')[monthIndex].checked=true;
        calendar.querySelector('legend span').textContent=days[monthIndex]+' '+months[monthIndex].slice(0,3).toLowerCase()+(seasons[monthIndex]?' · '+seasons[monthIndex]:'');
      }
      shownMonth=monthIndex;
    }
    if(tourHour.value!==hour.value)tourHour.value=hour.value;
    out.textContent=$('tour-time').textContent=fmt(+hour.value);
    if(!sunFrame)sunFrame=requestAnimationFrame(()=>{
      sunFrame=0;
      const mo=monthIndex+1,d=days[monthIndex];
      viewer?.setTime(mo,d,+hour.value);
    });
  };
  hour.addEventListener('input', () => {if(play.getAttribute('aria-pressed')==='true')play.click();push();});
  let raf = 0;
  play.addEventListener('click', () => {
    const on = play.getAttribute('aria-pressed') !== 'true';
    play.setAttribute('aria-pressed', String(on));
    cancelAnimationFrame(raf);
    if (!on) return;
    let last = performance.now(), position=+hour.value;
    const step = now => {
      position+=Math.min(now-last,250)*.0012;last=now;
      if(position>21)position=5+(position-21);
      const previous=hour.value;hour.value=position;
      if(hour.value!==previous)push();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });
  push();
  window.cvPushSun = push;
  const path = $('sun-path');
  path.addEventListener('click', () => { const on = path.getAttribute('aria-pressed') !== 'true'; path.setAttribute('aria-pressed', String(on)); start(); viewer?.setSunPath(on); done(); });

  const tour = $('model-tour'), room = $('tour-room'), status = $('tour-status');
  const apartmentRooms=Array.from(room.options,o=>o.text);
  let generation = 0, trigger = null;
  async function enterModel(button) {
    const request = ++generation;
    trigger = button;
    if (play.getAttribute('aria-pressed') === 'true') play.click();
    start();
    const from = button.closest('dialog');
    if (from?.open) from.close();
    tour.hidden = false; box.classList.add('tour-active');
    const leisure=button.hasAttribute('data-enter-leisure');
    $('tour-exit').textContent=from?.id==='apartamentos'?'Voltar aos apartamentos':from?.id==='lazer'?'Voltar ao lazer':from?.id==='decorado'?'Voltar ao decorado':'Fechar visita';
    const name=leisure?'Área de lazer':'Apartamento modelo';
    tour.querySelector('.tour-bar strong').textContent=name;
    room.replaceChildren(...(leisure?['Piscina','Deck','Quadra de areia','Salão de festas']:apartmentRooms).map(label=>new Option(label)));
    status.classList.remove('gesture-hint');
    status.textContent = 'Carregando o 3D…'; room.disabled = true;
    $('tour-exit').focus({preventScroll:true});
    try {
      const {createModel} = leisure ? await import('/visitar/residencial-club-veneto/area-de-lazer.js') : await import('/visitar/residencial-club-veneto/apartamento-modelo.js');
      if (request !== generation) return;
      viewer.enterModel(createModel, $('tour-look'));
      room.selectedIndex = leisure?0:7; room.disabled = false;
      status.classList.add('gesture-hint');
      status.textContent = 'Toque no piso para andar · Arraste para olhar';
    } catch (error) {
      console.error(error);
      status.textContent = 'Não foi possível abrir o modelo. Volte ao condomínio para tentar novamente.';
    }
  }
  function exitModel() {
    generation++; viewer?.exitModel(); box.classList.remove('tour-active'); tour.hidden = true;
    const sheet = trigger?.closest('.visit-sheet');
    if (sheet && !sheet.open) sheet.showModal();
    trigger?.focus({preventScroll:true});
  }
  room.addEventListener('change', () => viewer?.modelRoom(room.selectedIndex));
  $('tour-exit').addEventListener('click',exitModel);
  tour.addEventListener('keydown',e => { if(e.key==='Escape'){e.preventDefault();exitModel();} });
  document.addEventListener('click',e => {
    const entry = e.target.closest('[data-enter-model],[data-enter-leisure]');
    if(entry) { enterModel(entry); return; }
    const link = e.target.closest('a[href="#apartamentos"],a[href="#lazer"],a[href="#decorado"]');
    if(link && !link.hasAttribute('data-goto')) {
      e.preventDefault(); const sheet = $(link.hash.slice(1)); if(!sheet.open) sheet.showModal();
    }
  });
  $('lazer').addEventListener('close',()=> $('lazer').querySelector('video')?.pause());
  if (['#apartamentos','#lazer','#decorado'].includes(location.hash)) $(location.hash.slice(1)).showModal();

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

/* ---- apartamentos: planta, ficha e modelos ---- */
let current=Number(initial.slice(-1));
$('stock-summary').textContent=(stock.demonstrativo?'Disponibilidade demonstrativa · ':'')+
  (available.length===1?'1 apartamento disponível':available.length+' apartamentos disponíveis');
function renderPicker(){
  const picker=$('unit-picker');
  picker.innerHTML=`<div class="pick-line"><div class="pick-floor" role="group" aria-label="Andar"><span>Andar</span>${[3,4,5].map(f=>`<button type="button" data-uf="${f}" aria-pressed="${f===andar}">${f}º</button>`).join('')}</div>
  ${available.length===1 && unitNum(andar,current)!==available[0]?'<button type="button" data-available>Ver disponível</button>':''}</div>
  <div class="pick-grid" role="group" aria-label="Apartamentos do andar">${DATA.units.map(u=>{
    const status=statusOf(andar,u.final);
    return `<button type="button" data-pick="${u.final}" aria-pressed="${u.final===current}"><b>${unitNum(andar,u.final)}</b>${stockTag(status)}</button>`;
  }).join('')}</div>`;
  document.querySelectorAll('.pu').forEach(g=>{
    const f=+g.dataset.final;
    g.setAttribute('aria-label','Apartamento '+unitNum(andar,f)+' · '+statusOf(andar,f));
  });
}
function setFloor(floor){
  andar=floor;
  document.querySelectorAll('[data-floor]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.floor===floor)));
  viewer?.setFloor(floor);
  renderUnit(current);renderPicker();
  if(!$('v-unit-card').hidden)window.cvShowCard?.(current);
}
$('unit-picker').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-uf')){
    setFloor(+b.dataset.uf);
    $('unit-picker').querySelector('[data-uf="'+andar+'"]').focus({preventScroll:true});
    return;
  }
  const final=b.hasAttribute('data-available')?Number(available[0].slice(-1)):+b.dataset.pick;
  if(b.hasAttribute('data-available'))setFloor(Number(available[0].slice(0,-1)));
  selectUnit(final,'plan');
  $('unit-picker').querySelector('[data-pick="'+final+'"]').focus({preventScroll:true});
});
function renderUnit(final) {
  const u = unitOf(final), t = DATA.tipos[u.tipo];
  const msg = `${WA}.%20Tenho%20interesse%20no%20apartamento%20${unitNum(andar, final)}%20(${encodeURIComponent(t.titulo)}).`;
  const status=statusOf(andar,final);
  $('unit').innerHTML = `<div class="selected-unit"><strong>Apto. ${unitNum(andar,final)}</strong>${stockTag(status)}</div>
<h3>${t.titulo}, ${t.area} m²</h3>
<button class="apartment-entry" type="button" data-enter-model>Visitar apartamento modelo</button>
<details class="room-list"><summary>Ambientes e áreas</summary><ul>${u.rooms.map(r => `<li><span>${r.nome}</span><span>${r.area} m²</span></li>`).join('')}</ul></details>
<button class="unit-garage" type="button" data-garage="${final}"><img src="${A}externas-4k/14-mini.webp" alt="" loading="lazy"><span><b>Garagem coberta</b><small>${bayLabel(andar,final)}</small></span><span>Ver vaga →</span></button>
<div class="u-actions">${status==='Disponível'?`<button type="button" data-conditions="${final}">Simular parcelas</button><a class="btn btn-lit" data-lead href="https://wa.me/5554992298585?text=${msg}">Consultar valor</a>`:''}<button type="button" data-tipo="${u.tipo}">Ver a planta</button><button type="button" data-ver3d="${final}">Ver no 3D</button></div>`;
}
function selectUnit(final, from) {
  current = final;
  document.querySelectorAll('.pu').forEach(g => g.classList.toggle('on', +g.dataset.final === final));
  renderUnit(final);renderPicker();
  if (from === 'plan') { viewer?.selectUnit(final); window.cvShowCard?.(final); }
  if (from === 'card') $('apartamentos').showModal();
}
document.querySelectorAll('.pu').forEach(g => {
  const go = () => selectUnit(+g.dataset.final, 'plan');
  g.addEventListener('click', go);
  g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});
$('unit').addEventListener('click', e => {
  const t = e.target.closest('[data-tipo]'), v = e.target.closest('[data-ver3d]');
  if (t) openTipo(t.dataset.tipo);
  if (v) {
    document.querySelector('[data-view="andar"]').click();
    viewer?.selectUnit(+v.dataset.ver3d); window.cvShowCard?.(+v.dataset.ver3d);
    $('apartamentos').close();
  }
});
$('tipos').innerHTML = Object.entries(DATA.tipos).map(([k, t]) => `<button type="button" class="tipo" data-tipo="${k}"><img src="${A}${t.img}-mini.webp" alt="" loading="lazy"><div><b>${t.titulo}</b><small>${t.area} m², finais ${DATA.units.filter(u => u.tipo === k).map(u => u.final).join(', ').replace(/, (\d)$/, ' e $1')}. ${t.nome}.</small></div></button>`).join('');
$('tipos').addEventListener('click', e => { const b = e.target.closest('[data-tipo]'); if (b) openTipo(b.dataset.tipo); });
selectUnit(current, 'init');

/* ---- imagens ---- */
const LAZER = [
  ['externas-4k/16', 'Piscina e jardim'],
  ['externas-4k/18', 'Deck e sede do clube'],
  ['externas-4k/05', 'Fachada do clube'],
  ['externas-4k/07', 'Panorama do residencial'],
  ['externas-4k/04', 'Entrada principal'],
  ['externas-4k/15', 'Pátio entre torres'],
  ['externas-4k/09', 'Elevação frontal'],
  ['externas-4k/02', 'Conjunto pela avenida'],
  ['externas-4k/08', 'Detalhe da fachada'],
  ['externas-4k/17', 'Acessos das torres'],
  ['externas-4k/12', 'Acesso em perspectiva'],
  ['externas-4k/01', 'Vista aérea lateral'],
  ['externas-4k/03', 'Torre e rua lateral'],
  ['externas-4k/06', 'Torre e garagens'],
  ['externas-4k/10', 'Esquina das torres'],
  ['externas-4k/11', 'Vista posterior'],
  ['externas-4k/13', 'Pátio de estacionamento'],
  ['externas-4k/14', 'Garagem coberta'],
  ['lazer-aereo', 'Piscina, quadra de areia e área verde vistas do alto'],
  ['piscina', 'Piscina com deck e o salão de festas'],
  ['rua', 'O condomínio visto da rua'],
];
const DECOR = [
  ['interiores-4k/sala-integrada', 'Sala e cozinha integradas'],
  ['interiores-4k/cozinha', 'Cozinha'],
  ['interiores-4k/sala-tv', 'Estar com bancada de refeições'],
  ['interiores-4k/estar', 'Cozinha voltada para a sala'],
  ['interiores-4k/estante', 'Estante da sala'],
  ['interiores-4k/cozinha-servico', 'Cozinha e área de serviço'],
  ['interiores-4k/sofa', 'Sofá e painel de fibras'],
  ['interiores-4k/dormitorio-casal', 'Dormitório de casal'],
  ['interiores-4k/dormitorio-galeria', 'Dormitório com parede de quadros'],
  ['interiores-4k/dormitorio-infantil', 'Dormitório infantil'],
  ['interiores-4k/cabeceira-infantil', 'Cabeceira do quarto infantil'],
  ['interiores-4k/comoda', 'Cômoda e brinquedos'],
  ['interiores-4k/banheiro', 'Bancada e box'],
  ['interiores-4k/banheiro-suite', 'Banheiro da suíte'],
  ['interiores-4k/cuba-redonda', 'Banheiro com cuba redonda'],
  ['interiores-4k/vista-box', 'Banheiro visto do box'],
  ['interiores-4k/lavanderia', 'Lavanderia e bancada'],
  ['bar', 'Cantinho do bar'],
  ['interiores-4k/apartamento-decorado', 'Apartamento decorado visto de cima'],
];
const TIPO_IMGS = Object.entries(DATA.tipos).map(([k, t]) => [t.img, `${t.titulo}, ${t.area} m² (${t.nome})`, k]);
$('mosaic').innerHTML = LAZER.slice(0, 3).map(([f, c], i) => `<figure${i ? '' : ' class="big"'}><button type="button" data-lb="lazer" data-i="${i}" aria-label="Ampliar: ${c}"><img src="${A}${f}-mini.webp" alt="" loading="lazy"></button><figcaption>${c}</figcaption></figure>`).join('');
$('strip').innerHTML = DECOR.slice(0, 3).map(([f, c], i) => `<button type="button" role="listitem" data-lb="decor" data-i="${i}"><img src="${A}${f}-mini.webp" alt="${c}" loading="lazy"><span>${c}</span></button>`).join('');

const lb = $('lightbox');
let set = LAZER, idx = 0;
function show() { const [f, c] = set[idx]; $('lb-img').src = A + f + '.webp'; $('lb-img').alt = c; $('lb-cap').textContent = c; $('lb-count').textContent = `${idx + 1} de ${set.length}`; }
function open(list, i) { set = list; idx = i; show(); if (!lb.open) lb.showModal(); }
function openTipo(k) { open(TIPO_IMGS, TIPO_IMGS.findIndex(x => x[2] === k)); }
document.addEventListener('click', e => { const b = e.target.closest('[data-lb]'); if (b) open(b.dataset.lb === 'lazer' ? LAZER : DECOR, +b.dataset.i); });
$('lb-prev').onclick = () => { idx = (idx - 1 + set.length) % set.length; show(); };
$('lb-next').onclick = () => { idx = (idx + 1) % set.length; show(); };
$('lb-close').onclick = () => lb.close();
lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') $('lb-prev').click(); if (e.key === 'ArrowRight') $('lb-next').click(); });
lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });

/* ---- simulação ---- */
(() => {
  const money = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), cents = v => Math.round((v + Number.EPSILON) * 100) / 100;
  let tipo = 'I';
  $('cond-tipos').innerHTML = Object.entries(DATA.tipos).map(([k, t]) => `<button type="button" data-ct="${k}" aria-pressed="${k === tipo}">${t.titulo}, ${t.area} m²</button>`).join('');
  $('cond-tipos').addEventListener('click', e => {
    const b = e.target.closest('[data-ct]'); if (!b) return;
    tipo = b.dataset.ct;
    document.querySelectorAll('[data-ct]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const t = DATA.tipos[tipo];
    $('cond-wa').href = `https://wa.me/${LEADS[0]}?text=${WA}.%20Gostaria%20de%20saber%20o%20valor%20do%20apartamento%20de%20${encodeURIComponent(t.titulo)}%20(${encodeURIComponent(t.area)}%20m%C2%B2).`;
  });
  const sheet = $('condicoes'), context = $('cond-context');
  function openConditions(final) {
    const unit = final && unitOf(final);
    if (unit) sheet.querySelector('[data-ct="' + unit.tipo + '"]').click();
    context.textContent = unit ? 'Apartamento ' + unitNum(andar,final) + ' · ' + DATA.tipos[unit.tipo].nome : 'Consulte o valor da unidade para simular.';
    if (!sheet.open) sheet.showModal();
  }
  document.addEventListener('click', e => {
    const button = e.target.closest('[data-conditions]');
    if (!button) return;
    e.preventDefault();
    const focused = document.querySelector('#v-unit:not([hidden]) #v-unit-card:not([hidden]) [data-conditions]');
    openConditions(Number(button.dataset.conditions || focused?.dataset.conditions));
  });
  $('cond-tipos').addEventListener('click', () => { context.textContent = 'Consulte o valor da unidade para simular.'; });
  if (location.hash === '#condicoes') openConditions();
  function simulate(price, down, months, rate, balloon, freq) {
    if (![price, down, months, rate, balloon, freq].every(Number.isFinite) || price <= 0) return { error: '' };
    if (down < 0 || down > 100 || !Number.isInteger(months) || months < 1 || months > 420 || rate < 0 || rate > 5 || balloon < 0) return { error: 'A simulação aceita entrada de 0 a 100%, prazo de 1 a 420 meses e juros de até 5% ao mês. Ajuste o valor fora desse limite.' };
    const dv = cents(price * down / 100), principal = cents(price - dv), j = rate / 100;
    if (principal === 0 && balloon > 0) return { error: 'Para pagamento à vista, remova os reforços.' };
    let pv = 0; for (let k = freq; k <= months; k += freq) pv += balloon / Math.pow(1 + j, k);
    if (pv > principal + .001) return { error: 'Os reforços ultrapassam o saldo. Reduza os reforços ou a entrada.' };
    const ann = j === 0 ? months : -Math.expm1(-months * Math.log1p(j)) / j, regular = cents(Math.max(0, principal - pv) / ann);
    const total = cents(dv + Math.max(0, principal - pv) / ann * months + balloon * Math.floor(months / freq));
    return { down: dv, first: regular, total };
  }
  const FIELDS = ['sim-price', 'sim-down', 'sim-months', 'sim-rate', 'sim-balloon', 'sim-freq'], KEY = 'cv-simulacao';
  const DEF = Object.fromEntries(FIELDS.map(id => [id, $(id).value]));
  try { const saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) for (const id of FIELDS) if (saved[id] != null) $(id).value = saved[id]; } catch {}
  let showErr = false;
  function update(e) {
    const v = id => $(id).valueAsNumber;
    const r = simulate(v('sim-price'), v('sim-down'), v('sim-months'), v('sim-rate'), v('sim-balloon') || 0, +$('sim-freq').value);
    // o aviso aparece ao sair do campo e some assim que o valor fica válido
    if (!r.error) showErr = false; else if (e && (e.type === 'blur' || e.type === 'change')) showErr = true;
    $('sim-error').hidden = !(r.error && showErr); $('sim-error').textContent = r.error && showErr ? r.error : '';
    try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(FIELDS.map(id => [id, $(id).value])))); } catch {}
    $('r-down-l').textContent = `Entrada de ${v('sim-down') || 0}%`;
    $('r-months-l').textContent = `${v('sim-months') || 0} parcelas de`;
    $('r-down').textContent = r.down != null ? money(r.down) : '—';
    $('r-first').textContent = r.first != null ? money(r.first) : '—';
    $('r-total').textContent = r.total != null ? money(r.total) : '—';
  }
  document.querySelectorAll('.sim input, .sim select').forEach(el => { el.addEventListener('input', update); el.addEventListener('blur', update); el.addEventListener('change', update); });
  $('sim-reset').addEventListener('click', () => { for (const id of FIELDS) $(id).value = DEF[id]; showErr = false; try { localStorage.removeItem(KEY); } catch {} update(); $('sim-price').focus(); });
  update();
})();

/* ---- menu no celular: abre e fecha a mesma navegação do topo ---- */
(() => {
  const btn = $('menu-btn'), nav = $('menu');
  const set = on => { nav.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on)); const t = on ? 'Fechar o menu' : 'Abrir o menu'; btn.setAttribute('aria-label', t); btn.dataset.tip = t; };
  btn.addEventListener('click', () => { const on = !nav.classList.contains('open'); set(on); if (on) nav.querySelector('a').focus(); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); } });
  document.addEventListener('click', e => { if (nav.classList.contains('open') && !e.target.closest('#menu, #menu-btn')) set(false); });
})();

/* ---- planta: os nomes dos ambientes só aparecem quando cabem com 12 px ou mais ---- */
(() => {
  const fig = document.querySelector('.plan'), svg = fig.querySelector('svg');
  const vb = svg.viewBox.baseVal.width;
  const fit = () => fig.classList.toggle('compact', svg.getBoundingClientRect().width / vb * 9.5 < 12);
  new ResizeObserver(fit).observe(fig); addEventListener('resize', fit); fit();
})();
