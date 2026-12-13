// Visita 360° do Residencial Atlântico.
// Cada ponto tem um panorama pronto por hora do sol (verão e inverno, das 6h às 18h) e, no apartamento, um com a luz
// interna acesa e outro apagada. O apartamento existe nos dois finais (01 e 02, espelhados) e a sacada em cada andar.
// Todos os panoramas olham para o mesmo norte (centro = mar), então trocar de luz ou andar mantém a direção do olhar.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NOME_HORA = { amanhecer: 'Amanhecer', dia: 'Dia', entardecer: 'Entardecer' };

  const estado = $('#estado'), erro = $('#erro'), horasEl = $('#horas'), luzBtn = $('#luz'), mapa = $('#mapa'), folha = $('#ambientes');
  const estacoesEl = $('#estacoes'), horaIn = $('#hora'), horaTxt = $('#hora-texto'), finaisEl = $('#finais'), andarSel = $('#andar');
  const horaDe = (est, h) => est + String(h).padStart(2, '0');
  const base = n => dados.pontos[n].base || n;            // a sacada de outro andar responde pela sacada do 10º
  const grupoDe = n => dados.grupos.find(x => x.id === dados.pontos[n].grupo);
  let dados, sol, viewer, tam = 'm', horaPadrao;
  let pref = { hora: 'amanhecer', luz: 'on' };
  let atual = null, indo = null;          // { ponto, hora, luz }
  let ocupado = false, pendente = null, relogio = 0, ficha = 0, primeira = true, dicaNoAr = false;
  const vistos = new Set(), cones = [];

  const avisar = t => { estado.textContent = t; estado.classList.remove('some'); };
  const calar = () => { estado.classList.add('some'); dicaNoAr = false; };
  const idCena = (p, h, l) => p + '|' + h + '|' + l;
  const arquivo = (p, h, l) => './img/' + tam + '/' + p + '__' + h + '__' + l + '.webp?v=' + dados.v;
  const hfovInicial = () => (innerWidth < innerHeight ? 72 : 98);

  function maxTextura() {
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      return gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0;
    } catch (e) { return 0; }
  }

  function resolver(ponto, hora, luz) {
    const p = dados.pontos[ponto];
    if (!p) return null;
    const h = p.horas[hora] ? hora : dados.horas.find(x => p.horas[x]);
    if (!h) return null;
    return { ponto, hora: h, luz: p.horas[h].includes(luz) ? luz : 'on' };
  }

  function seguinte(ponto) {
    const o = dados.ordem, i = o.indexOf(base(ponto));
    return o[(i + 1) % o.length];
  }

  // ---------------------------------------------------------------- panorama
  function marca(div, m) {
    const nome = dados.pontos[m.para].nome;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'marca' + (m.lado ? ' ' + m.lado : '');
    b.setAttribute('aria-label', 'Ir para ' + nome);
    const s = document.createElement('span');
    s.textContent = nome;
    b.append(s);
    b.addEventListener('click', ev => { ev.stopPropagation(); mostrar(m.para, { andando: true }); });
    for (const t of ['mousedown', 'touchstart', 'pointerdown']) b.addEventListener(t, ev => ev.stopPropagation());
    div.append(b);
  }

  function cenas() {
    const s = {};
    for (const [nome, p] of Object.entries(dados.pontos)) {
      for (const [h, luzes] of Object.entries(p.horas)) {
        for (const l of luzes) {
          s[idCena(nome, h, l)] = {
            type: 'equirectangular', panorama: arquivo(nome, h, l), yaw: p.yaw, pitch: p.pitch, hfov: hfovInicial(),
            hotSpots: (p.marcas || []).filter(m => dados.pontos[m.para]).map(m => ({ pitch: m.pitch, yaw: m.yaw, cssClass: 'ponto', createTooltipFunc: marca, createTooltipArgs: m })),
          };
        }
      }
    }
    return s;
  }

  function mostrar(ponto, o = {}) {
    if (!dados) return;
    const alvo = resolver(ponto, pref.hora, pref.luz);
    if (!alvo) return;
    if (ocupado) { pendente = [ponto, o]; return; }
    if (atual && alvo.ponto === atual.ponto && alvo.hora === atual.hora && alvo.luz === atual.luz) return;
    const p = dados.pontos[alvo.ponto];
    const mesmo = !!atual && atual.ponto === alvo.ponto;
    let pitch = p.pitch, yaw = p.yaw, hfov = hfovInicial();
    if (viewer && atual) {
      hfov = viewer.getHfov();
      if (mesmo || o.manter) { pitch = viewer.getPitch(); yaw = viewer.getYaw(); }
      else if (o.espelhar) { pitch = viewer.getPitch(); yaw = -viewer.getYaw(); }      // o outro final é o espelho deste
      else if (o.andando) { yaw = viewer.getYaw(); pitch = -4; }
    }
    ocupado = true; indo = alvo; erro.hidden = true;
    clearTimeout(relogio);
    relogio = setTimeout(() => avisar(!mesmo ? 'Carregando a vista…' : alvo.hora !== atual.hora ? 'Movendo o sol…' : 'Trocando a luz…'), primeira ? 0 : 300);
    const id = idCena(alvo.ponto, alvo.hora, alvo.luz);
    if (viewer) { viewer.loadScene(id, pitch, yaw, hfov); return; }
    const cs = cenas();
    cs[id].pitch = pitch; cs[id].yaw = yaw;
    try {
      viewer = pannellum.viewer('pano', {
        default: { firstScene: id, autoLoad: true, showControls: false, keyboardZoom: true, mouseZoom: true, friction: 0.12, minHfov: 55, maxHfov: 110, sceneFadeDuration: reduz ? 0 : 300 },
        scenes: cs,
      });
    } catch (e) { falhar(); return; }
    viewer.on('load', carregou);
    viewer.on('error', falhar);
    viewer.on('mousedown', tocou);
    viewer.on('touchstart', tocou);
  }

  function carregou() {
    clearTimeout(relogio);
    calar();
    ocupado = false; atual = indo;
    if (!pendente) pref.hora = atual.hora;      // se a hora pedida não existia aqui, os controles seguem a que apareceu
    vistos.add(arquivo(atual.ponto, atual.hora, atual.luz));
    atualizar();
    if (primeira) {
      primeira = false;
      $('#acoes').hidden = false;
      avisar('Arraste para olhar ao redor'); dicaNoAr = true;
      setTimeout(() => { if (dicaNoAr) calar(); }, 5000);
    }
    precarregar();
    if (pendente) { const [p, o] = pendente; pendente = null; mostrar(p, o); }
  }

  function tocou() { if (dicaNoAr) calar(); }

  function falhar() {
    clearTimeout(relogio);
    calar();
    ocupado = false; pendente = null;
    $('#erro-texto').textContent = !maxTextura() ? 'Este navegador não abre a vista em 360°. Abra a visita em outro navegador ou aparelho.'
      : navigator.onLine === false ? 'A conexão caiu e esta vista não carregou.' : 'Esta vista não carregou.';
    erro.hidden = false;
    $('#tentar').focus();
  }

  // Deixa em cache o que a pessoa tende a pedir em seguida: a outra luz, o próximo ambiente, as outras horas e os vizinhos.
  function precarregar() {
    if (navigator.connection && navigator.connection.saveData) return;
    const minha = ++ficha, a = atual, fila = [];
    const por = (pt, h, l) => {
      const r = resolver(pt, h, l);
      if (!r) return;
      const u = arquivo(r.ponto, r.hora, r.luz);
      if (!vistos.has(u)) { vistos.add(u); fila.push(u); }
    };
    const p = dados.pontos[a.ponto];
    if (sol) {       // a barra do sol anda de parada em parada: as duas vizinhas e a mesma hora na outra estação
      const hs = sol.horarios, i = hs.indexOf(+a.hora.slice(1));
      for (const k of [i + 1, i - 1]) if (hs[k] !== undefined) por(a.ponto, horaDe(a.hora[0], hs[k]), a.luz);
      for (const e of sol.estacoes) if (e.id !== a.hora[0]) por(a.ponto, e.id + a.hora.slice(1), a.luz);
    } else for (const h of dados.horas) if (h !== a.hora) por(a.ponto, h, a.luz);
    por(a.ponto, a.hora, a.luz === 'on' ? 'off' : 'on');
    const andares = dados.pontos[base(a.ponto)].andares;
    if (andares) for (const k of [p.andar + 1, p.andar - 1]) if (andares[k]) por(andares[k], a.hora, a.luz);
    por(seguinte(a.ponto), a.hora, a.luz);
    if (p.par) por(p.par, a.hora, a.luz);
    for (const m of p.marcas || []) por(m.para, a.hora, a.luz);
    (function prox() {
      if (minha !== ficha || !fila.length) return;
      const im = new Image();
      im.onload = im.onerror = prox;
      im.src = fila.shift();
    })();
  }

  // ---------------------------------------------------------------- interface
  function atualizar() {
    const p = dados.pontos[atual.ponto], g = grupoDe(atual.ponto), b = base(atual.ponto);
    const lugarTxt = g.final ? (p.andar || dados.andar || 10) + 'º andar · Final ' + g.final : '';
    $('#grupo').textContent = g.final ? g.nome + ' · ' + lugarTxt : g.sub ? g.nome + ' · ' + g.sub : g.nome;
    $('#nome').textContent = p.nome;
    document.title = p.nome + (lugarTxt ? ' · ' + lugarTxt : '') + ' · Visita 360° · Residencial Atlântico';
    const padrao = atual.hora === horaPadrao && atual.luz === 'on';
    history.replaceState(null, '', '#' + atual.ponto + (padrao ? '' : '/' + atual.hora + '/' + atual.luz));
    for (const b of horasEl.children) {
      b.disabled = !p.horas[b.dataset.hora];
      b.setAttribute('aria-pressed', String(b.dataset.hora === atual.hora));
    }
    luzBtn.hidden = !p.horas[atual.hora].includes('off');
    luzBtn.setAttribute('aria-checked', String(atual.luz === 'on'));
    if (sol) {
      const est = atual.hora[0], h = +atual.hora.slice(1), e = sol.estacoes.find(x => x.id === est);
      for (const bt of estacoesEl.children) bt.setAttribute('aria-pressed', String(bt.dataset.estacao === est));
      horaIn.value = sol.horarios.indexOf(h);
      horaTxt.textContent = h + 'h';
      horaIn.setAttribute('aria-valuetext', h + ' horas, ' + e.nome.toLowerCase() + ', ' + e.data);
    }
    // onde estou: o lado do apartamento e, na sacada, o andar
    const andares = dados.pontos[b].andares;
    finaisEl.hidden = !p.par;
    for (const bt of finaisEl.children) bt.setAttribute('aria-pressed', String(bt.dataset.final === g.final));
    $('#andar-campo').hidden = !andares;
    if (andares) {
      if (andarSel.dataset.de !== b) {
        andarSel.dataset.de = b; andarSel.textContent = '';
        for (const n of Object.keys(andares).map(Number).sort((x, y) => y - x)) andarSel.append(new Option(n + 'º', andares[n]));
      }
      andarSel.value = atual.ponto;
    }
    $('#lugar').hidden = !p.par && !andares;
    const sg = seguinte(atual.ponto), gs = grupoDe(sg);
    $('#proximo-texto').textContent = 'Seguir para ' + dados.pontos[sg].nome + (gs.final && gs.final !== g.final ? ' · Final ' + gs.final : '');
    for (const bt of document.querySelectorAll('[data-ponto]')) {
      bt.setAttribute('aria-current', String(bt.dataset.ponto === b));
      if (bt.dataset.planta) bt.hidden = dados.pontos[bt.dataset.ponto].grupo !== p.grupo;     // na planta, só os pontos deste final
    }
    mapa.hidden = !p.planta;
    espelho = g.final === '02'; ultimoYaw = null;
    if (g.final) $('#mapa-titulo').textContent = 'Planta · Final ' + g.final;
    for (const pl of document.querySelectorAll('.planta')) {
      pl.classList.toggle('espelho', espelho);
      const im = $('img', pl);
      if (im && g.final) im.alt = 'Planta do apartamento Final ' + g.final + ' com os pontos da visita';
    }
    for (const c of cones) {
      c.hidden = !p.planta;
      if (p.planta) { c.style.left = p.planta[0] * 100 + '%'; c.style.top = p.planta[1] * 100 + '%'; }
    }
  }

  let ultimoYaw = null, espelho = false;       // no Final 02 a planta aparece espelhada, e o cone gira ao contrário
  function girarCones() {
    if (viewer && atual && dados.pontos[atual.ponto].planta) {
      const y = Math.round(viewer.getYaw());
      if (y !== ultimoYaw) { ultimoYaw = y; for (const c of cones) c.style.transform = 'rotate(' + (espelho ? -y : y) + 'deg)'; }
    }
    requestAnimationFrame(girarCones);
  }

  function montarPlanta(el) {
    const img = new Image();
    img.src = './planta.webp?v=' + dados.v;
    img.alt = 'Planta do apartamento Final 01 com os pontos da visita';
    img.width = dados.planta.w; img.height = dados.planta.h;
    el.append(img);
    const cone = document.createElement('span');
    cone.className = 'cone'; cone.hidden = true;
    el.append(cone); cones.push(cone);
    for (const [nome, p] of Object.entries(dados.pontos)) {
      if (!p.planta || p.base) continue;
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.ponto = nome; b.dataset.planta = '1'; b.title = p.nome;
      b.style.left = p.planta[0] * 100 + '%'; b.style.top = p.planta[1] * 100 + '%';
      b.setAttribute('aria-label', 'Ir para ' + p.nome);
      b.addEventListener('click', () => { if (folha.open) folha.close(); mostrar(nome); });
      el.append(b);
    }
  }

  function montarLista() {
    const lista = $('#lista');
    for (const g of dados.grupos) {
      const nomes = dados.ordem.filter(n => dados.pontos[n].grupo === g.id);
      if (!nomes.length) continue;
      const h = document.createElement('h3');
      h.textContent = g.final ? g.nome + ' · Final ' + g.final : g.nome;
      lista.append(h);
      if (g.sub) { const s = document.createElement('p'); s.className = 'sub'; s.textContent = g.final ? g.sub.split(' · ')[0] : g.sub; lista.append(s); }
      const ul = document.createElement('ul');
      for (const n of nomes) {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.dataset.ponto = n; b.textContent = dados.pontos[n].nome;
        b.addEventListener('click', () => { folha.close(); mostrar(n); });
        li.append(b); ul.append(li);
      }
      lista.append(ul);
    }
    // a planta vem depois da lista: quem abre a folha quer primeiro os nomes dos ambientes
    if (Object.values(dados.pontos).some(p => p.planta)) {
      const bloco = document.createElement('div'), h = document.createElement('h3'), sub = document.createElement('p'), pl = document.createElement('div');
      bloco.className = 'folha-planta'; pl.className = 'planta'; sub.className = 'sub';
      h.textContent = 'Planta do apartamento'; sub.textContent = 'Toque em um ponto para ir até ele.';
      bloco.append(h, sub, pl); lista.append(bloco); montarPlanta(pl);
    }
  }

  function ligarControles() {
    if (sol) {
      for (const e of sol.estacoes) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.estacao = e.id; b.textContent = e.nome; b.title = e.nome + ' · ' + e.data;
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => { pref.hora = e.id + pref.hora.slice(1); if (atual) mostrar(atual.ponto); });
        estacoesEl.append(b);
      }
      estacoesEl.hidden = sol.estacoes.length < 2;
      horaIn.max = sol.horarios.length - 1;
      horaIn.addEventListener('input', () => {
        const h = sol.horarios[+horaIn.value];
        horaTxt.textContent = h + 'h';
        pref.hora = horaDe(pref.hora[0], h);
        if (atual) mostrar(atual.ponto);
      });
      $('#hora-campo').hidden = false;
    }
    for (const f of dados.grupos.filter(g => g.final)) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.final = f.final; b.textContent = 'Final ' + f.final;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { const p = atual && dados.pontos[atual.ponto]; if (p && p.par && grupoDe(atual.ponto).final !== f.final) mostrar(p.par, { espelhar: true }); });
      finaisEl.append(b);
    }
    andarSel.addEventListener('change', () => { if (dados.pontos[andarSel.value]) mostrar(andarSel.value, { manter: true }); });
    for (const h of sol ? [] : dados.horas) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.hora = h; b.textContent = NOME_HORA[h] || h;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { pref.hora = h; if (atual) mostrar(atual.ponto); });
      horasEl.append(b);
    }
    horasEl.hidden = !!sol || dados.horas.length < 2;   // com uma hora só não há o que escolher
    luzBtn.addEventListener('click', () => { if (!atual) return; pref.luz = atual.luz === 'on' ? 'off' : 'on'; mostrar(atual.ponto); });
    $('#proximo').addEventListener('click', () => { if (atual) mostrar(seguinte(atual.ponto)); });
    $('#abrir-ambientes').addEventListener('click', () => folha.showModal());
    $('#fechar-ambientes').addEventListener('click', () => folha.close());
    folha.addEventListener('click', ev => { if (ev.target === folha) folha.close(); });
    $('#tentar').addEventListener('click', () => {
      if (indo) history.replaceState(null, '', '#' + indo.ponto + '/' + indo.hora + '/' + indo.luz);
      location.reload();
    });
    const tc = $('#tela-cheia'), raiz = document.documentElement;
    if (raiz.requestFullscreen && document.fullscreenEnabled) {
      tc.hidden = false;
      tc.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else raiz.requestFullscreen().catch(() => {}); });
      document.addEventListener('fullscreenchange', () => {
        const on = !!document.fullscreenElement;
        tc.setAttribute('aria-pressed', String(on));
        tc.setAttribute('aria-label', on ? 'Sair da tela cheia' : 'Ver em tela cheia');
        tc.title = on ? 'Sair da tela cheia' : 'Ver em tela cheia';
      });
    }
    addEventListener('hashchange', () => { const d = lerEndereco(); if (d) mostrar(d.ponto); });
  }

  function lerEndereco() {
    const [ponto, hora, luz] = decodeURIComponent(location.hash.slice(1)).split('/');
    if (!dados.pontos[ponto]) return null;
    if (dados.horas.includes(hora)) pref.hora = hora;
    if (luz === 'on' || luz === 'off') pref.luz = luz;
    return { ponto };
  }

  function iniciar(d) {
    dados = d;
    const tx = maxTextura(), tela = Math.max(screen.width, screen.height) * (devicePixelRatio || 1);
    const pouca = navigator.deviceMemory && navigator.deviceMemory < 4;
    tam = dados.tamanhos.g && tx >= dados.tamanhos.g && tela >= 1600 && !pouca ? 'g' : 'm';
    sol = dados.sol || null;
    horaPadrao = pref.hora = sol ? sol.padrao : dados.horas[0];
    ligarControles();
    montarPlanta($('[data-planta]', mapa));
    montarLista();
    requestAnimationFrame(girarCones);
    const d0 = lerEndereco();
    mostrar(d0 ? d0.ponto : dados.ordem[0]);
  }

  // leitura do estado para conferência (não muda nada)
  window.visita360 = { estado: () => ({ atual, indo, ocupado, tam, yaw: viewer && viewer.getYaw(), pitch: viewer && viewer.getPitch(), hfov: viewer && viewer.getHfov() }) };

  fetch('./pontos.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then(iniciar)
    .catch(falhar);
})();
