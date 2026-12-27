// Visita 360° do Residencial Atlântico.
// Cada ponto tem um panorama pronto por hora do sol (verão e inverno, das 6h às 18h) e, no apartamento, um com a luz
// interna acesa e outro apagada. O apartamento existe nos dois finais (01 e 02, espelhados) e a sacada em cada andar.
// Todos os panoramas olham para o mesmo norte (centro = mar), então trocar de luz ou andar mantém a direção do olhar.
// O desenho é do motor.js: cubo de seis faces, mar que se mexe e a ida até o ponto vizinho (filme, ou virar e fundir).
// Campos do manifesto além do básico: ponto.usa {hora: hora da imagem}, grupo.curto, grupo.estilo,
// sol.por {estação: horários} quando verão e inverno têm horários diferentes. Horário é número (8) ou texto ('1530' = 15h30).
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NOME_HORA = { amanhecer: 'Amanhecer', dia: 'Dia', entardecer: 'Entardecer' };

  const estado = $('#estado'), erro = $('#erro'), horasEl = $('#horas'), luzBtn = $('#luz'), mapa = $('#mapa'), folha = $('#ambientes');
  const estacoesEl = $('#estacoes'), horaEl = $('#hora-campo'), finaisEl = $('#finais'), andarSel = $('#andar');
  const sufixo = h => (typeof h === 'number' ? String(h).padStart(2, '0') : h);
  const horariosDe = est => ((sol.por && sol.por[est]) || sol.horarios).map(sufixo);
  const textoHora = h => +h.slice(0, 2) + 'h' + (h.length > 2 ? h.slice(2) : '');
  const emMin = h => +h.slice(0, 2) * 60 + +(h.slice(2) || 0);
  const maisPerto = (lista, h) => lista.reduce((a, b) => (Math.abs(emMin(b) - emMin(h)) < Math.abs(emMin(a) - emMin(h)) ? b : a));
  const base = n => dados.pontos[n].base || n;            // a sacada de outro andar responde pela sacada do 10º
  const grupoDe = n => dados.grupos.find(x => x.id === dados.pontos[n].grupo);
  let dados, sol, motor, tam = 'm', horaPadrao;
  const camada = $('#marcas'); let marcasNoAr = [];
  let pref = { hora: 'amanhecer', luz: 'on', andar: 0 };      // andar: o escolhido para a vista da sacada (0 = o do apartamento decorado)
  let atual = null, indo = null;          // { ponto, hora, luz }
  let ocupado = false, pendente = null, relogio = 0, ficha = 0, primeira = true, dicaNoAr = false;
  const vistos = new Set(), cones = [], passos = [];      // passos: pontos visitados e para onde se olhava, para o botão de voltar

  const dizer = (t, ms) => { avisar(t); dicaNoAr = true; clearTimeout(relogioDica); relogioDica = setTimeout(() => { if (dicaNoAr) calar(); }, ms); };
  let relogioDica = 0;
  const avisar = t => { estado.textContent = t; estado.classList.remove('some'); };
  const calar = () => { estado.classList.add('some'); dicaNoAr = false; };
  // na garagem o sol não entra: uma imagem de dia serve a todas as horas de sol e uma de noite às noturnas (campo usa)
  const imagemDe = (p, h) => (dados.pontos[p].usa && dados.pontos[p].usa[h]) || h;
  const idCena = (p, h, l) => p + '|' + imagemDe(p, h) + '|' + l;
  const faces = (p, h, l, t) => [0, 1, 2, 3, 4, 5].map(f => './img/' + t + '/' + p + '__' + imagemDe(p, h) + '__' + l + '__' + f + '.webp?v=' + dados.v);
  const arquivo = (p, h, l) => faces(p, h, l, 'm')[5];       // a face do mar identifica o panorama na fila de espera
  const hfovInicial = () => (innerWidth < innerHeight ? 72 : 98);
  const SOL_MS = 300;        // a passagem de uma hora do sol para a outra: uma fusão curta, que responde ao toque
  let vez = 0, comecou = false;      // vez: só o último pedido responde; comecou: a troca dele já está na tela
  let solAtivo = false;      // a pessoa está mexendo no sol: as outras horas deste ponto passam à frente na fila de espera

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

  // ponto de passagem (meio), dos manifestos antigos: a visita não para nele, vai direto ao ponto seguinte
  const adiante = (de, por) => { const m = dados.pontos[por].meio && dados.pontos[por].marcas.find(x => x.para !== de && dados.pontos[x.para]); return m ? m.para : null; };
  function destino(de, para) {
    for (let k = 0, n; k < 9 && (n = adiante(de, para)); k++) { de = para; para = n; }
    return para;
  }

  // caminhada filmada de um ponto ao outro; só serve se as duas vistas e o filme forem da mesma hora (a luz não pode mudar no caminho).
  // Desligada: a caminhada agora é feita na hora pelo motor, em relevo, igual em todas as horas e com a luz acesa ou apagada
  const FILMES = false;
  // Desligada também a caminhada em relevo: esticar a imagem entorta o que é fino (pé de cadeira, luminária, poste). A vista vira
  // para o caminho, avança e funde na seguinte, sem deformar nada. Com RELEVO = true o motor volta a andar em relevo
  const RELEVO = false;
  function filmeDe(de, para, hora) {
    if (!FILMES) return null;
    const h = imagemDe(de, hora), n = de + '__' + para + '__' + h;
    if (atual && atual.luz === 'off') return null;       // os filmes do apartamento são com a luz acesa
    return !reduz && h === imagemDe(para, hora) && dados.filmes && dados.filmes.includes(n) ? './img/anda/' + n + '.mp4?v=' + dados.v : null;
  }

  // nome curto: dentro do grupo "Garagem", "Garagem, térreo" vira "Térreo"
  function curto(n) {
    const p = dados.pontos[n], g = grupoDe(n).nome + ', ', t = p.nome.startsWith(g) && (!atual || grupoDe(atual.ponto) === grupoDe(n) || folha.open) ? p.nome.slice(g.length) : p.nome;
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  // ---------------------------------------------------------------- panorama
  function marca(m, para) {
    const b = document.createElement('button'), s = document.createElement('span');
    b.type = 'button'; b.className = 'marca';
    b.setAttribute('aria-label', 'Ir para ' + dados.pontos[para].nome);
    s.textContent = curto(para);
    b.append(s);
    b.addEventListener('click', () => mostrar(para, { andando: true, rumo: m.yaw }));
    return b;
  }

  // as marcas ficam numa camada por cima da vista; o motor diz a cada quadro onde cada direção cai na tela
  function montarMarcas(ponto) {
    camada.textContent = ''; marcasNoAr = [];
    for (const m of dados.pontos[ponto].marcas || []) {
      if (!dados.pontos[m.para]) continue;
      const para = destino(ponto, m.para), A = dados.pontos[ponto].pos, B = dados.pontos[m.para].pos, C = dados.pontos[para].pos;
      let pitch = m.pitch;        // pulando um ponto de passagem, a marca fica no chão do destino
      if (A && B && C && B !== C) pitch = Math.atan(Math.tan(pitch * Math.PI / 180) * Math.hypot(B[0] - A[0], B[1] - A[1]) / Math.hypot(C[0] - A[0], C[1] - A[1])) * 180 / Math.PI;
      const d = document.createElement('div'), b = marca(m, para);
      d.className = 'ponto'; d.append(b); camada.append(d);
      const nome = b.firstChild;
      marcasNoAr.push({ d, nome, m: { yaw: m.yaw, pitch, para }, lado: 0 });
    }
    // Meça todas as legendas em um único layout, antes de posicionar as marcas.
    for (const q of marcasNoAr) { q.w = q.nome.offsetWidth; q.h = q.nome.offsetHeight; }
    marcasNoAr.sort((a, b) => a.m.pitch - b.m.pitch);      // a mais perto primeiro: em aperto, o nome dela tem preferência
  }

  // faixa livre da tela, entre o topo e a doca: marca nenhuma fica embaixo dos controles
  let livre = { topo: 0, base: 1e4 };
  function medirLivre() {
    const a = $('#acoes').getBoundingClientRect(), t = $('.titulo').getBoundingClientRect(), l = $('#lugar').getBoundingClientRect(), s = $('#sol').getBoundingClientRect(), m = $('#mapa').getBoundingClientRect();
    // dir: até onde vai a vista à direita. Com o cartão da planta na tela, a marca que cairia atrás dele vira seta na borda
    livre = { topo: Math.max(t.bottom, l.bottom) + 6, base: a.height ? (s.height && $('#sol').classList.contains('aberto') ? s.top : a.top) - 6 : innerHeight, dir: m.width ? m.left - 4 : innerWidth };
  }

  const R = 28, JEITOS = [(w, h) => [0, R + 6 + h / 2], (w, h) => [0, -R - 6 - h / 2], w => [R + 8 + w / 2, 0], w => [-R - 8 - w / 2, 0]];      // nome embaixo, em cima, à direita, à esquerda
  function porMarcas() {
    if (!motor) return;
    const some = motor.andando, W = livre.dir || innerWidth, caixas = [], postas = [];
    let esq = null, dir = null;
    const bate = (x, y, w, h) => x - w / 2 < 8 || x + w / 2 > W - 8 || y - h / 2 < livre.topo || y + h / 2 > livre.base || caixas.some(c => Math.abs(c[0] - x) < (c[2] + w) / 2 + 2 && Math.abs(c[1] - y) < (c[3] + h) / 2 + 2);
    for (const q of marcasNoAr) {
      const p = some ? null : motor.projetar(q.m.yaw, q.m.pitch), dentro = p && p.x > R + 6 && p.x < W - R - 6;
      q.d.hidden = !dentro;
      if (!dentro) {        // fora da vista: a seta da borda mostra o caminho mais perto de cada lado
        const g = ((q.m.yaw - motor.yaw) % 360 + 540) % 360 - 180;
        if (!some && g < 0 && (!esq || g > esq.g)) esq = { g, m: q.m };
        if (!some && g >= 0 && (!dir || g < dir.g)) dir = { g, m: q.m };
        continue;
      }
      q.x = p.x; q.y = p.y;
    }
    seta(setaEsq, esq); seta(setaDir, dir);
    for (const el of [setaEsq, setaDir]) if (!el.hidden) caixas.push(el.caixa);      // as setas da borda também ocupam lugar
    for (const q of marcasNoAr) {
      if (q.d.hidden) continue;
      const p = q;
      let y = Math.min(Math.max(p.y, livre.topo + R), livre.base - R);
      for (const c of caixas) if (Math.abs(c[0] - p.x) < c[2] / 2 + R && Math.abs(c[1] - y) < c[3] / 2 + R) y = c[1] + c[3] / 2 + R + 4;
      for (const c of postas) if (Math.abs(c[0] - p.x) < 2 * R && Math.abs(c[1] - y) < 2 * R) y = c[1] - 2 * R - 4;      // duas marcas na mesma direção: a de trás sobe
      q.y = y; postas.push([p.x, y]);
      q.d.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    }
    for (const [x, y] of postas) caixas.push([x, y, 2 * R, 2 * R]);
    for (const q of marcasNoAr) {
      if (q.d.hidden) continue;
      let achou = null;
      for (const k of [q.lado, 0, 1, 2, 3]) {
        let [dx, dy] = JEITOS[k](q.w, q.h);
        if (k < 2) dx = Math.min(Math.max(q.x, 8 + q.w / 2), W - 8 - q.w / 2) - q.x;      // perto da borda o nome desliza para dentro da tela
        if (!bate(q.x + dx, q.y + dy, q.w, q.h)) { achou = [dx, dy]; q.lado = k; break; }
      }
      q.nome.style.visibility = achou ? '' : 'hidden';
      if (achou) { caixas.push([q.x + achou[0], q.y + achou[1], q.w, q.h]); q.nome.style.transform = 'translate(calc(-50% + ' + achou[0].toFixed(1) + 'px), calc(-50% + ' + achou[1].toFixed(1) + 'px))'; }
    }
  }

  const setaEsq = $('#virar-esq'), setaDir = $('#virar-dir');
  function seta(el, q) {
    const para = q ? q.m.para : '';
    if (el.dataset.para === para && el.hidden === !q) return;
    el.dataset.para = para; el.hidden = !q;
    if (!q) return;
    el.alvo = q.m; $('span', el).textContent = curto(para);
    el.setAttribute('aria-label', 'Virar para ' + dados.pontos[para].nome); el.dataset.dica = 'Virar para ' + dados.pontos[para].nome;
    const r = el.getBoundingClientRect(); el.caixa = [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height];
  }

  function cena(a) {
    const p = dados.pontos[a.ponto], b = dados.pontos[base(a.ponto)];
    return {
      id: idCena(a.ponto, a.hora, a.luz), ponto: a.ponto, faces: faces(a.ponto, a.hora, a.luz, 'm'), facesG: tam === 'g' && p.g ? faces(a.ponto, a.hora, a.luz, 'g') : null,
      mar: p.mar ? './img/apoio/' + a.ponto + '__mar.png?v=' + dados.v : null, prof: RELEVO && p.prof ? './img/apoio/' + a.ponto + '__prof{n}.png?v=' + dados.v : null,
      pos: p.pos ? [p.pos[0], p.pos[1], (b.pos || p.pos)[2]] : b.pos || null, altura: p.pos ? p.pos[2] - dados.mar_z : 10,      // para andar, a sacada de qualquer andar fica no piso do apartamento decorado
    };
  }

  // por onde se passa para ir de um ponto ao vizinho quando o caminho não é reto: as marcas dos dois lados apontam para o mesmo
  // lugar do chão (o vão da porta, a volta da ilha). Devolve [x, y] na planta, null quando é reto, e false quando as marcas
  // não dizem por onde (apontam para longe do destino, ou a volta seria grande demais): aí não se anda, a vista vira e funde
  function viaDe(de, para) {
    const A = dados.pontos[de], B = dados.pontos[para];
    if (!A || !B) return null;
    const a = A.pos || dados.pontos[base(de)].pos, b = B.pos || dados.pontos[base(para)].pos, mA = (A.marcas || []).find(m => m.para === para), mB = (B.marcas || []).find(m => m.para === de);
    if (!a || !b || !mA) return null;
    const R = Math.PI / 180, dx = b[0] - a[0], dy = b[1] - a[1], dist = Math.hypot(dx, dy);
    const fora = Math.abs(((mA.yaw - Math.atan2(dx, dy) / R) % 360 + 540) % 360 - 180);
    if (dist < 0.6 || fora < 6) return null;
    if (fora > 75) return false;
    const ua = [Math.sin(mA.yaw * R), Math.cos(mA.yaw * R)];
    let t = dist * Math.cos(fora * R);       // sem a marca do outro lado: o ponto do rumo mais perto do destino
    if (mB) {       // a + t ua = b + v ub
      const ub = [Math.sin(mB.yaw * R), Math.cos(mB.yaw * R)], det = ub[0] * ua[1] - ua[0] * ub[1];
      const t2 = (ub[0] * dy - ub[1] * dx) / det, v2 = (ua[0] * dy - ua[1] * dx) / det;
      if (Math.abs(det) > 0.15 && t2 > 0.3 && v2 > 0.3 && t2 < 2 * dist && v2 < 2 * dist) t = t2;
    }
    const v = [a[0] + ua[0] * t, a[1] + ua[1] * t];
    return t + Math.hypot(b[0] - v[0], b[1] - v[1]) > 1.5 * dist ? false : v;
  }

  // ir andando até um ambiente que não é vizinho: passa pelos pontos do meio, um trecho de cada vez, e na chegada vira para a melhor vista
  let rota = [], guiado = false, depois = [];      // depois: filmes dos passos que ainda faltam na rota
  function caminho(de, para, max) {
    const vindo = { [de]: null }; let borda = [de];
    for (let k = 0; k < max && borda.length; k++) {
      const nova = [];
      for (const n of borda) for (const m of dados.pontos[n].marcas || []) {
        if (m.para in vindo || !dados.pontos[m.para]) continue;
        vindo[m.para] = n; nova.push(m.para);
        if (m.para === para) { const c = []; for (let x = para; x !== de; x = vindo[x]) c.unshift(x); return c; }
      }
      borda = nova;
    }
    return null;
  }
  function levar(para, max) {
    const c = atual && !ocupado && !reduz ? caminho(atual.ponto, para, max) : null;
    if (!c) { mostrar(para); return; }
    let de = atual.ponto;
    depois = [];
    for (const n of c) {
      const u = filmeDe(de, n, atual.hora);
      if (u && n !== c[0]) depois.push(u);
      de = n;
    }
    rota = c; passo();
  }
  function passo() {
    const n = rota.shift(), m = dados.pontos[atual.ponto].marcas.find(x => x.para === n);
    mostrar(n, { andando: true, rumo: m.yaw, guiado: true });
  }

  // a vista da sacada existe em cada andar; o apartamento decorado, só num. Quem escolhe um andar e entra volta a ele ao sair para a sacada
  const noAndar = n => { const a = dados.pontos[n] && dados.pontos[n].andares; return a && pref.andar && a[pref.andar] ? a[pref.andar] : n; };
  const andarDe = n => dados.pontos[n].andar || 0;

  // passagens em que a vista esticada entorta (porta estreita, parede rente): a câmera anda pouco e a fusão faz o resto
  const CURTAS = new Set(['living>sacada', 'living_f2>sacada_f2', 'sacada>jantar', 'sacada_f2>jantar_f2', 'circulacao>living', 'circulacao_f2>living_f2', 'salao>deck']);
  function mostrar(ponto, o = {}) {
    if (!dados || !motor) return;
    if (dados.pontos[ponto] && dados.pontos[ponto].base) pref.andar = andarDe(ponto);
    ponto = noAndar(ponto);
    if (!o.guiado) { rota = []; depois = []; guiado = false; }
    const alvo = resolver(ponto, pref.hora, pref.luz);
    if (!alvo) return;
    if (ocupado) {
      const aqui = atual && indo && indo.ponto === atual.ponto && alvo.ponto === atual.ponto;      // outro toque na hora ou na luz deste mesmo ponto
      // a troca anterior já está na tela: termina logo e a vez passa ao novo pedido. Se ainda estava carregando, o novo pedido toma o lugar dela
      if (!aqui || comecou) { pendente = [ponto, o]; if (aqui) motor.apressar(); return; }
      pendente = null;
    }
    if (!ocupado && atual && alvo.ponto === atual.ponto && alvo.hora === atual.hora && alvo.luz === atual.luz) return;
    const p = dados.pontos[alvo.ponto], mesmo = !!atual && atual.ponto === alvo.ponto, de = atual;
    if (mesmo && idCena(alvo.ponto, alvo.hora, alvo.luz) === idCena(atual.ponto, atual.hora, atual.luz)) { atual = alvo; atualizar(); return; }      // outra hora com a mesma imagem
    let olhar = () => [p.yaw, p.pitch, atual ? motor.hfov : hfovInicial()];
    if (mesmo || o.manter) olhar = null;
    else if (o.olhar) olhar = () => o.olhar;
    else if (o.espelhar) olhar = () => [-motor.yaw, motor.pitch, motor.hfov];      // o outro final é o espelho deste
    else if (o.andando) olhar = () => [motor.yaw, -4, motor.hfov];
    ocupado = true; indo = alvo; erro.hidden = true; guiado = !!o.guiado; ficha++;      // a fila de espera para: a vez é do que a pessoa pediu
    const filme = o.andando && atual ? filmeDe(atual.ponto, alvo.ponto, alvo.hora) : null;
    depois = depois.filter(u => u !== filme);
    clearTimeout(relogio);
    relogio = setTimeout(() => avisar(!mesmo ? 'Carregando a vista…' : alvo.hora !== atual.hora ? 'Movendo o sol…' : 'Trocando a luz…'), primeira ? 0 : mesmo ? 600 : 300);
    if (!mesmo) $('#proximo').disabled = true;
    if (!mesmo) { camada.textContent = ''; marcasNoAr = []; seta(setaEsq, null); seta(setaDir, null); }
    // a mensagem de espera vale só para o carregamento: quando a troca começa, ela sai
    const minha = ++vez; comecou = false;
    const aoComecar = () => {
      comecou = true;
      clearTimeout(relogio); if (!dicaNoAr) calar();
      if (!pendente) antecipar(alvo, mesmo);
      if (mesmo) return;
      if (o.voltando) passos.pop(); else if (de) { passos.push({ ponto: de.ponto, olhar: [motor.yaw, motor.pitch, motor.hfov] }); if (passos.length > 40) passos.shift(); }
    };
    if (!mesmo) solAtivo = false;
    const dur = mesmo && alvo.hora !== atual.hora ? SOL_MS : 0;
    const via = o.andando && atual ? viaDe(atual.ponto, alvo.ponto) : null;
    motor.ir(cena(alvo), { olhar, dur, calma: mesmo ? 400 : 0, andar: !!o.andando, rumo: o.rumo, via: via || null, relevo: RELEVO && via !== false, curto: atual && CURTAS.has(atual.ponto + '>' + alvo.ponto) ? 0.3 : 0, filme, depois, aoComecar }).then(ok => { if (ok && minha === vez) carregou(); }, e => { if (minha === vez) falhar(e); });
  }

  function carregou() {
    clearTimeout(relogio);
    calar();
    const mudou = !atual || atual.ponto !== indo.ponto, antes = atual;
    ocupado = false; atual = indo;
    // Um ponto de passagem não troca o destino do botão nem inicia a fila de imagens dos vizinhos.
    if (!pendente && rota.length) {
      vistos.add(arquivo(atual.ponto, atual.hora, atual.luz));
      passo();
      return;
    }
    $('#proximo').disabled = false;
    if (mudou) montarMarcas(atual.ponto);
    if (!pendente) pref.hora = atual.hora;      // se a hora pedida não existia aqui, os controles seguem a que apareceu
    vistos.add(arquivo(atual.ponto, atual.hora, atual.luz));
    ultimo[areaDe(grupoDe(atual.ponto))] = atual.ponto;
    atualizar();
    const g = grupoDe(atual.ponto), g0 = antes && grupoDe(antes.ponto);
    if (g.estilo && g0 && g0.final && g0.final !== g.final) dizer('Final ' + g.final + ' · ' + g.estilo, 2500);      // trocou de apartamento: diz a decoração
    else if (antes && dados.pontos[antes.ponto].base && !dados.pontos[atual.ponto].base && g.final) dizer('Apartamento decorado, no ' + (dados.andar || 10) + 'º andar. A vista de cada andar fica na sacada.', 6000);
    if (primeira) {
      primeira = false;
      $('#acoes').hidden = false;
      dizer('Arraste para olhar. Toque no chão para andar.', 5000);
    }
    medirLivre(); porMarcas();
    if (!pendente) precarregar();
    if (pendente) { const [p, o] = pendente; pendente = null; mostrar(p, o); }
    else if (guiado) { guiado = false; const p = dados.pontos[atual.ponto]; requestAnimationFrame(() => motor.virar(p.yaw, p.pitch)); }
  }

  // andar sem mirar na marca: tocar no chão, ou W A S D, leva ao ponto vizinho que estiver naquela direção
  function caminhar(yaw, abertura) {
    if (!atual || ocupado) return false;
    let alvo = null, menor = abertura;
    for (const { m } of marcasNoAr) {
      const d = Math.abs(((m.yaw - yaw) % 360 + 540) % 360 - 180);
      if (d < menor) { menor = d; alvo = m; }
    }
    if (alvo) mostrar(alvo.para, { andando: true, rumo: alvo.yaw });
    return !!alvo;
  }

  function tocou() { rota = []; guiado = false; if (dicaNoAr) calar(); abrirSol(false); }

  function falhar() {
    clearTimeout(relogio);
    calar();
    ocupado = false; pendente = null; rota = []; guiado = false;
    $('#proximo').disabled = false;
    $('#erro-texto').textContent = !motor ? 'Este navegador não abre a vista em 360°. Abra a visita em outro navegador ou aparelho.'
      : navigator.onLine === false ? 'A conexão caiu e esta vista não carregou.' : 'Esta vista não carregou.';
    erro.hidden = false;
    $('#tentar').focus();
  }

  // Deixa em cache o que a pessoa tende a pedir em seguida: a outra luz, o próximo ambiente, as outras horas e os vizinhos.
  // Uma vista por vez. As seis faces compartilham a latência da conexão.
  // O motor consome o mesmo pedido em curso se a pessoa tocar antes da chegada.
  const preparando = new Map();
  function preparar(r) {
    if (!r) return Promise.resolve();
    const c = cena(r), chave = c.faces[5];
    if (vistos.has(chave)) return Promise.resolve();
    if (!preparando.has(chave)) {
      const pedido = Promise.all(c.faces.map(motor.adiantar))
        .then(ok => { if (ok.every(Boolean)) vistos.add(chave); })
        .finally(() => preparando.delete(chave));
      preparando.set(chave, pedido);
    }
    return preparando.get(chave);
  }

  // Seguir pode começar por um corredor ou rampa, não pelo destino final.
  function proximoTrecho(a) {
    const fim = seguinte(a.ponto);
    const via = !reduz && caminho(a.ponto, fim, 4);
    return resolver(noAndar(via ? via[0] : fim), a.hora, pref.luz);
  }
  const outraLuz = a => dados.pontos[a.ponto].horas[a.hora].includes('off')
    ? resolver(a.ponto, a.hora, a.luz === 'on' ? 'off' : 'on') : null;

  function antecipar(a, mesmo) {
    if (navigator.connection?.saveData || document.hidden) return;
    if (rota.length) {
      const r = resolver(noAndar(rota[0]), a.hora, pref.luz);
      if (r) { preparar(r); motor.aquecer([cena(r)]); }
      return;
    }
    if (mesmo) {
      // Aproveite a fusão entre luzes para adiantar uma opção da barra do sol.
      if (sol && solAtivo && !preparando.size) {
        for (const hora of opcoesSol(a)) {
          const r = resolver(a.ponto, hora, a.luz);
          if (r && !vistos.has(arquivo(r.ponto, r.hora, r.luz)) && idCena(r.ponto, r.hora, r.luz) !== idCena(a.ponto, a.hora, a.luz)) {
            preparar(r);
            break;
          }
        }
      }
      return;
    }
    const luz = primeira && outraLuz(a);
    if (luz) { preparar(luz); return; }
    const r = proximoTrecho(a);
    if (r) { preparar(r); motor.aquecer([cena(r)]); }
  }

  function opcoesSol(a) {
    const est = a.hora[0], hs = horariosDe(est), i = hs.indexOf(a.hora.slice(1));
    // Vizinhas, extremos da barra e o mesmo horário na outra estação.
    const opcoes = [hs[i + 1], hs[i - 1], hs[0], hs[hs.length - 1]].filter(Boolean).map(h => est + h);
    for (const e of sol.estacoes) if (e.id !== est) opcoes.push(e.id + maisPerto(horariosDe(e.id), a.hora.slice(1)));
    return [...new Set([...opcoes, ...hs.map(h => est + h)])];
  }

  function precarregar() {
    if (navigator.connection && navigator.connection.saveData) return;
    const minha = ++ficha, a = atual, fila = [], naFila = new Set();
    const por = (pt, h, l) => {
      const r = resolver(pt, h, l);
      if (!r) return;
      const u = arquivo(r.ponto, r.hora, r.luz);
      if (!vistos.has(u) && !naFila.has(u)) { naFila.add(u); fila.push(r); }
    };
    // Depois da chegada, priorize a outra luz e o controle em uso.
    const p = dados.pontos[a.ponto], perto = (p.marcas || []).filter(m => dados.pontos[m.para]).map(m => destino(a.ponto, m.para)), prox = seguinte(a.ponto);
    perto.sort((x, y) => (y === prox) - (x === prox));
    const trecho = proximoTrecho(a), luz = outraLuz(a);
    if (luz) por(luz.ponto, luz.hora, luz.luz);
    if (trecho && !solAtivo) por(trecho.ponto, trecho.hora, trecho.luz);
    if (sol && solAtivo) for (const h of opcoesSol(a)) por(a.ponto, h, a.luz);
    if (trecho && solAtivo) por(trecho.ponto, trecho.hora, trecho.luz);
    por(prox, a.hora, pref.luz);
    for (const n of perto) por(n, a.hora, pref.luz);
    const filmes = [...depois, ...perto.map(n => filmeDe(a.ponto, n, a.hora)).filter(Boolean)], vizinhos = fila.length;
    if (p.par) por(p.par, a.hora, a.luz);

    if (sol) {       // a barra do sol anda de parada em parada: as duas vizinhas e a mesma hora na outra estação
      const hs = horariosDe(a.hora[0]), i = hs.indexOf(a.hora.slice(1));
      for (const k of [i + 1, i - 1]) if (hs[k] !== undefined) por(a.ponto, a.hora[0] + hs[k], a.luz);
      for (const e of sol.estacoes) if (e.id !== a.hora[0]) por(a.ponto, e.id + maisPerto(horariosDe(e.id), a.hora.slice(1)), a.luz);
    } else for (const h of dados.horas) if (h !== a.hora) por(a.ponto, h, a.luz);
    const andares = dados.pontos[base(a.ponto)].andares;
    if (andares) for (const k of [p.andar + 1, p.andar - 1]) if (andares[k]) por(andares[k], a.hora, a.luz);
    // Não dispute a rede com toques rápidos, luz ou o próximo passo da caminhada.
    let n = 0;
    async function continuar() {
      if (minha !== ficha || document.hidden) return;
      if (n === vizinhos) motor.guardarFilmes(filmes);
      if (n >= fila.length) return;
      const r = fila[n++];
      if (r.ponto !== a.ponto) motor.aquecer([cena(r)]);
      await preparar(r);
      if (minha === ficha) setTimeout(continuar, 180);
    }
    setTimeout(continuar, 550);
  }

  // ---------------------------------------------------------------- interface
  function atualizar() {
    const p = dados.pontos[atual.ponto], g = grupoDe(atual.ponto), b = base(atual.ponto);
    const lugarTxt = g.final ? (p.andar || dados.andar || 10) + 'º andar · Final ' + g.final : '';
    const andares = dados.pontos[b].andares, meta = g.final && !andares ? (p.andar || dados.andar || 10) + 'º andar' : '';      // na sacada o andar está no seletor ao lado
    $('#grupo').textContent = meta; $('#grupo').hidden = !meta;
    $('#nome').textContent = p.nome;       // o nome inteiro ("Garagem, térreo"): o título se lê sozinho, sem depender das abas
    document.title = p.nome + (lugarTxt ? ' · ' + lugarTxt : '') + ' · Visita 360° · Residencial Atlântico';
    const padrao = atual.hora === horaPadrao && atual.luz === 'on';
    history.replaceState(null, '', '#' + atual.ponto + (padrao ? '' : '/' + atual.hora + '/' + atual.luz));
    for (const b of horasEl.children) {
      b.disabled = !p.horas[b.dataset.hora];
      b.setAttribute('aria-pressed', String(b.dataset.hora === atual.hora));
    }
    luzBtn.hidden = !p.horas[atual.hora].includes('off');
    luzBtn.setAttribute('aria-checked', String(atual.luz === 'on'));
    luzBtn.dataset.dica = atual.luz === 'on' ? 'Apagar a luz interna' : 'Acender a luz interna';
    $('#sol').classList.toggle('sem-luz', luzBtn.hidden);
    if (sol) marcarHora(pendente && resolver(atual.ponto, pref.hora, pref.luz) ? pref.hora : atual.hora);      // com outro pedido na fila, a barra já mostra o que a pessoa escolheu
    // onde estou: o lado do apartamento e, na sacada, o andar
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
    const sg = seguinte(atual.ponto), gs = grupoDe(sg), aonde = dados.pontos[sg].nome + (gs.final && gs.final !== g.final ? ' · Final ' + gs.final : '');
    $('#proximo-texto').textContent = innerWidth < 1280 ? 'Seguir' : 'Ir para ' + aonde;      // na tela estreita só o verbo; o destino fica no nome acessível
    $('#proximo').setAttribute('aria-label', innerWidth < 1280 ? 'Seguir para ' + aonde : 'Ir para ' + aonde);
    if (innerWidth < 1280) $('#proximo').dataset.dica = 'Ir para ' + aonde; else delete $('#proximo').dataset.dica;
    const ant = passos.length ? dados.pontos[passos[passos.length - 1].ponto].nome : '', av = $('#anterior');
    av.disabled = !ant; av.dataset.dica = ant ? 'Voltar para ' + ant : 'Voltar ao ponto anterior'; av.setAttribute('aria-label', av.dataset.dica);
    for (const bt of $('#grupos').children) bt.setAttribute('aria-current', String(areaDe(g) === bt.dataset.area));
    for (const bt of document.querySelectorAll('[data-ponto]')) {
      bt.setAttribute('aria-current', String(bt.dataset.ponto === b));
      if (bt.dataset.planta) bt.hidden = dados.pontos[bt.dataset.ponto].grupo !== p.grupo;     // na planta, só os pontos deste final
    }
    mapa.hidden = !p.planta;
    espelho = g.final === '02'; ultimoYaw = null;
    if (g.final) mapa.setAttribute('aria-label', 'Planta do apartamento Final ' + g.final);
    for (const pl of document.querySelectorAll('.planta')) {
      pl.classList.toggle('espelho', espelho);
      const im = $('img', pl);
      if (im && g.final) {
        im.alt = 'Planta do apartamento Final ' + g.final + ' com os pontos da visita';
        const src = './planta' + (espelho && dados.planta.f2 ? '_f2' : '') + '.webp?v=' + dados.v;      // cada final com a sua decoração
        if (im.getAttribute('src') !== src) im.src = src;
      }
    }
    for (const c of cones) {
      c.hidden = !p.planta;
      if (p.planta) { c.style.left = p.planta[0] * 100 + '%'; c.style.top = p.planta[1] * 100 + '%'; }
    }
  }

  let ultimoYaw = null, espelho = false;       // no Final 02 a planta aparece espelhada, e o cone gira ao contrário
  function girarCones() {
    if (motor && atual && dados.pontos[atual.ponto].planta) {
      const y = Math.round(motor.yaw);
      if (y !== ultimoYaw) { ultimoYaw = y; for (const c of cones) c.style.transform = 'rotate(' + (espelho ? -y : y) + 'deg)'; }
    }
    requestAnimationFrame(girarCones);
  }

  // nome do ponto da planta: um balão só, fora do cartão (dentro dele a planta é recortada)
  function nomeNaPlanta(b, nome) {
    const d = $('#mapa-dica');
    d.hidden = !b;
    if (b) { const r = b.getBoundingClientRect(), m = mapa.getBoundingClientRect(); d.textContent = nome; d.style.top = (r.top + r.height / 2 - m.top) + 'px'; }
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
      b.type = 'button'; b.dataset.ponto = nome; b.dataset.planta = '1';
      if (mapa.contains(el)) for (const t of ['pointerenter', 'focus', 'pointerleave', 'blur']) b.addEventListener(t, () => nomeNaPlanta(t === 'pointerenter' || t === 'focus' ? b : null, p.nome));
      b.style.left = p.planta[0] * 100 + '%'; b.style.top = p.planta[1] * 100 + '%';
      b.setAttribute('aria-label', 'Ir para ' + p.nome);
      b.addEventListener('click', () => { if (folha.open) folha.close(); levar(nome, 3); });
      el.append(b);
    }
  }

  // ---------------------------------------------------------------- folha de ambientes: uma área por vez, para ela ficar baixa
  const areaDe = g => g.curto || g.nome;            // os dois finais são a mesma área (Apartamento)
  let vista = { area: '', final: '01' };
  const areas = () => [...new Set(dados.grupos.filter(g => dados.ordem.some(n => dados.pontos[n].grupo === g.id)).map(areaDe))];
  const ultimo = {};      // último ponto visto em cada área: voltar a ela retoma de onde se estava
  function irParaArea(a) {
    if (atual && areaDe(grupoDe(atual.ponto)) === a) { abrirFolha(a); return; }
    const n = ultimo[a] || dados.ordem.find(k => areaDe(grupoDe(k)) === a);
    if (n) mostrar(n);
  }

  function listar() {
    const lista = $('#lista'), gs = dados.grupos.filter(g => areaDe(g) === vista.area), g = gs.find(x => x.final === vista.final) || gs[0];
    lista.textContent = '';
    for (const b of $('#abas').children) b.setAttribute('aria-pressed', String(b.dataset.area === vista.area));
    if (gs.length > 1) {        // Final 01 e Final 02, cada um com a sua decoração
      const f = document.createElement('div');
      f.className = 'finais escolha'; f.setAttribute('role', 'group'); f.setAttribute('aria-label', 'Apartamento e decoração');
      for (const x of gs) { const b = botaoFinal(x); b.setAttribute('aria-pressed', String(x === g)); b.addEventListener('click', () => { vista.final = x.final; listar(); $('.escolha [data-final="' + x.final + '"]').focus(); }); f.append(b); }
      lista.append(f);
    }
    const ul = document.createElement('ul');
    for (const n of dados.ordem.filter(k => dados.pontos[k].grupo === g.id)) {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.dataset.ponto = n; b.textContent = curto(n);
      b.setAttribute('aria-current', String(!!atual && n === base(atual.ponto)));
      b.addEventListener('click', () => { folha.close(); mostrar(n); });
      li.append(b); ul.append(li);
    }
    lista.append(ul);
    const temPlanta = dados.ordem.some(n => dados.pontos[n].grupo === g.id && dados.pontos[n].planta), pl = $('#planta-folha');
    $('#folha-planta').hidden = !temPlanta;
    pl.classList.toggle('espelho', g.final === '02');
    for (const b of pl.querySelectorAll('[data-ponto]')) b.hidden = dados.pontos[b.dataset.ponto].grupo !== g.id;
  }

  function abrirFolha(area) {
    const g = atual && grupoDe(atual.ponto);
    vista = { area: area || (g ? areaDe(g) : areas()[0]), final: (g && g.final) || vista.final };
    abrirSol(false); listar();
    if (!folha.open) folha.showModal();
    $('.folha-corpo').scrollTop = 0;
  }

  function botaoFinal(g) {
    const b = document.createElement('button'), t = document.createElement('span'), pal = document.createElement('span');
    b.type = 'button'; b.dataset.final = g.final; pal.className = 'pal'; pal.textContent = 'Final '; t.append(pal, g.final); b.append(t);
    if (g.estilo) { const e = document.createElement('small'); e.textContent = g.estilo; b.append(e); }
    b.setAttribute('aria-label', 'Final ' + g.final + (g.estilo ? ', decoração ' + g.estilo.toLowerCase() : ''));
    return b;
  }

  // hora do sol: uma linha do tempo, com um ponto por horário da estação; a marca (.hora-bola) desliza até o escolhido e diz a hora
  function montarHoras(est) {
    const hs = horariosDe(est);
    if (horaEl.dataset.est === est) return hs;
    horaEl.dataset.est = est; horaEl.style.setProperty('--n', hs.length);
    for (const b of horaEl.querySelectorAll('button')) b.remove();
    for (const h of hs) {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.h = h; b.setAttribute('aria-label', textoHora(h));
      horaEl.append(b);
    }
    return hs;
  }
  // só o desenho: a barra responde ao toque na hora, antes de a imagem chegar
  function marcarHora(hora) {
    const est = hora[0], h = hora.slice(1), hs = montarHoras(est), i = Math.max(0, hs.indexOf(h)), e = sol.estacoes.find(x => x.id === est);
    horaEl.style.setProperty('--i', i); horaEl.querySelector('.hora-bola').textContent = textoHora(h);
    [...horaEl.querySelectorAll('button')].forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    for (const bt of estacoesEl.children) bt.setAttribute('aria-pressed', String(bt.dataset.estacao === est));
    $('#sol-resumo').textContent = textoHora(h);
    $('#abrir-sol').setAttribute('aria-label', 'Ajustar sol e luz: ' + textoHora(h) + ', ' + e.nome.toLowerCase());
    horaEl.setAttribute('aria-label', 'Hora do sol, ' + e.nome.toLowerCase() + ', ' + e.data);
  }
  function escolherHora(hora, foco) {
    if (hora === pref.hora) return;
    pref.hora = hora; solAtivo = true; marcarHora(hora);
    if (foco) { const b = horaEl.querySelector('[aria-checked="true"]'); if (b) b.focus(); }
    if (atual) mostrar(atual.ponto);
  }

  // nas telas menores o sol e a luz ficam num painel acima da doca, fechado até a pessoa pedir
  function abrirSol(sim) {
    const b = $('#abrir-sol');
    if ((b.getAttribute('aria-expanded') === 'true') === sim) return;
    if (atual && !ocupado && !navigator.connection?.saveData) {
      solAtivo = sim;
      if (sim) preparar(outraLuz(atual));
      precarregar();
    }
    b.setAttribute('aria-expanded', String(sim)); $('#sol').classList.toggle('aberto', sim); medirLivre(); porMarcas();
  }

  function ligarControles() {
    if (sol) {
      for (const e of sol.estacoes) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.estacao = e.id; b.textContent = e.nome; b.title = e.nome + ' · ' + e.data;
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => escolherHora(e.id + maisPerto(horariosDe(e.id), pref.hora.slice(1))));
        estacoesEl.append(b);
      }
      estacoesEl.hidden = sol.estacoes.length < 2;
      horaEl.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) escolherHora(pref.hora[0] + b.dataset.h); });
      horaEl.addEventListener('keydown', ev => {       // grupo de opções: as setas andam de hora em hora
        const hs = horariosDe(pref.hora[0]), i = hs.indexOf(pref.hora.slice(1));
        const k = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: hs.length - 1 }[ev.key];
        if (k === undefined) return;
        ev.preventDefault(); escolherHora(pref.hora[0] + hs[Math.max(0, Math.min(hs.length - 1, k))], true);
      });
      let arrasto = false;       // arrastar o dedo pelas paradas também escolhe
      horaEl.addEventListener('pointerdown', () => { arrasto = true; });
      horaEl.addEventListener('pointermove', ev => {
        if (!arrasto || (ev.pointerType === 'mouse' && !ev.buttons)) return;
        const b = document.elementFromPoint(ev.clientX, ev.clientY);
        if (b && b.dataset.h && horaEl.contains(b)) escolherHora(pref.hora[0] + b.dataset.h);
      });
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) horaEl.addEventListener(t, () => { arrasto = false; });
      $('#hora-campo').hidden = dados.horas.length < 2;      // com uma hora só não há o que mover
    }
    for (const f of dados.grupos.filter(g => g.final)) {
      const b = botaoFinal(f);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { const p = atual && dados.pontos[atual.ponto]; if (p && p.par && grupoDe(atual.ponto).final !== f.final) mostrar(p.par, { espelhar: true }); });
      finaisEl.append(b);
    }
    andarSel.addEventListener('change', () => { if (dados.pontos[andarSel.value]) { pref.andar = andarDe(andarSel.value); mostrar(andarSel.value, { manter: true }); } });
    for (const h of sol ? [] : dados.horas) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.hora = h; b.textContent = NOME_HORA[h] || h;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { pref.hora = h; if (atual) mostrar(atual.ponto); });
      horasEl.append(b);
    }
    horasEl.hidden = !!sol || dados.horas.length < 2;   // com uma hora só não há o que escolher
    luzBtn.addEventListener('click', () => { if (!atual) return; pref.luz = atual.luz === 'on' ? 'off' : 'on'; mostrar(atual.ponto); });
    $('#proximo').addEventListener('click', () => { if (atual && !ocupado && !rota.length) levar(seguinte(atual.ponto), 4); });
    $('#anterior').addEventListener('click', () => { const a = passos[passos.length - 1]; if (a && !ocupado) mostrar(a.ponto, { voltando: true, olhar: a.olhar }); });
    for (const el of [setaEsq, setaDir]) el.addEventListener('click', () => { if (el.alvo) motor.virar(el.alvo.yaw, Math.max(el.alvo.pitch * 0.5, -12)); });
    const as = areas();
    for (const a of as) for (const pai of ['#abas', '#grupos']) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.area = a; b.textContent = a;
      b.addEventListener('click', () => { if (pai === '#abas') { vista.area = a; listar(); } else irParaArea(a); });
      $(pai).append(b);
    }
    $('#abas').hidden = $('#grupos').hidden = as.length < 2;
    $('#abrir-sol').hidden = dados.horas.length < 2 && !Object.values(dados.pontos).some(p => Object.values(p.horas).some(l => l.includes('off')));
    $('#abrir-sol').addEventListener('click', () => abrirSol($('#abrir-sol').getAttribute('aria-expanded') !== 'true'));
    $('#abrir-ambientes').addEventListener('click', () => abrirFolha());
    addEventListener('resize', () => { setaEsq.dataset.para = setaDir.dataset.para = '?'; if (atual) { atualizar(); medirLivre(); porMarcas(); } });
    $('#fechar-ambientes').addEventListener('click', () => folha.close());
    folha.addEventListener('click', ev => { if (ev.target === folha) folha.close(); });
    $('#tentar').addEventListener('click', () => {
      if (indo) history.replaceState(null, '', '#' + indo.ponto + '/' + indo.hora + '/' + indo.luz);
      location.reload();
    });
    const tcs = document.querySelectorAll('[data-tela-cheia]'), raiz = document.documentElement;
    if (raiz.requestFullscreen && document.fullscreenEnabled) {
      for (const tc of tcs) { tc.hidden = false; tc.addEventListener('click', () => { folha.close(); if (document.fullscreenElement) document.exitFullscreen(); else raiz.requestFullscreen().catch(() => {}); }); }
      document.addEventListener('fullscreenchange', () => {
        const on = !!document.fullscreenElement, t = on ? 'Sair da tela cheia' : 'Ver em tela cheia';
        for (const tc of tcs) { tc.setAttribute('aria-pressed', String(on)); if (tc.classList.contains('redondo')) { tc.setAttribute('aria-label', t); tc.dataset.dica = t; } else tc.textContent = t; }
      });
    }
    addEventListener('keydown', ev => {
      if (ev.key === 'Escape') abrirSol(false);
      const g = { w: 0, d: 90, s: 180, a: -90 }[ev.key.toLowerCase()];
      if (g === undefined || ev.ctrlKey || ev.metaKey || ev.altKey || folha.open || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
      caminhar(motor.yaw + g, 50);
    });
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
    try { motor = criarMotor($('#pano'), { aoDesenhar: porMarcas, aoTocar: tocou, aoApontar: (yaw, pitch) => { if (pitch < 2) caminhar(yaw, 35); }, aoErro: falhar }); } catch (e) { motor = null; }
    if (!motor) { falhar(); return; }
    const tx = motor.maxTex, tela = Math.max(screen.width, screen.height) * (devicePixelRatio || 1);
    const pouca = navigator.deviceMemory && navigator.deviceMemory < 4;
    tam = dados.tamanhos.g && tx >= dados.tamanhos.g && tela >= 1600 && !pouca ? 'g' : 'm';
    sol = dados.sol || null;
    horaPadrao = pref.hora = sol ? sol.padrao : dados.horas[0];
    ligarControles();
    if (dados.planta) document.documentElement.style.setProperty('--pa', (dados.planta.w / dados.planta.h).toFixed(4));      // o cartão da planta se mede pela altura da janela
    montarPlanta($('[data-planta]', mapa));
    if (Object.values(dados.pontos).some(p => p.planta)) montarPlanta($('#planta-folha'));
    requestAnimationFrame(girarCones);
    const d0 = lerEndereco();
    mostrar(d0 ? d0.ponto : dados.ordem[0]);
  }

  // para conferência: leitura do estado e direção do olhar
  window.visita360 = { estado: () => ({ atual, indo, ocupado, tam, passos: passos.length, ...(motor ? motor.estado() : {}) }), olhar: (y, p, h) => motor && motor.olhar(y, p, h), fixar: k => motor && motor.fixar(k) };

  fetch('./pontos.json', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then(iniciar)
    .catch(falhar);
})();
