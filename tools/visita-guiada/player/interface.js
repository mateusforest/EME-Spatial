// Interface da visita: tela de início, escolha de caminho, diálogos (Dúvidas, planta, sobre),
// indicador "Olhar para a Sofia", botão de som, selo de exemplo e aviso da corretora.
const $ = (id) => document.getElementById(id);
const MODULO_COM_PLANTA = 'apartamento';
const m2 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export function criar(tag, props = {}, ...filhos) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...filhos);
  return el;
}

export const icone = (nome) => $('icones').content.querySelector(`[data-i="${nome}"] svg`).cloneNode(true);
const visivel = (el) => !!el && el.isConnected && el.checkVisibility?.() !== false && !el.disabled;

export function criarInterface(r, visita, acoes) {
  const painel = $('painel');
  const inicio = $('inicio');
  const saidas = $('saidas');
  const b = {
    comecar: $('btn-comecar'), pausa: $('btn-pausa'), voltar: $('btn-voltar'), pular: $('btn-pular'),
    duvidas: $('btn-duvidas'), planta: $('btn-planta'), apoio: $('btn-apoio'), som: $('btn-som'),
    sobre: $('btn-sobre'), pularPassagem: $('btn-pular-passagem'), indicador: $('indicador'), tela: $('btn-tela'),
  };
  const dlg = { duvidas: $('dlg-duvidas'), imagem: $('dlg-imagem'), sobre: $('dlg-sobre') };
  let estadoAtual = 'inicio';
  let rotulos = [];
  let apoioAtual = null;
  let som = true;

  const { nome, construtora } = r.empreendimento;
  $('inicio-titulo').textContent = nome;
  $('marca').textContent = nome;
  $('inicio-construtora').textContent = construtora;
  $('inicio-aviso').textContent = r.corretora.aviso;
  $('sobre-aviso').textContent = r.corretora.aviso;
  $('sobre-construtora').textContent = `${nome} é um empreendimento de ${construtora}.`;
  $('indicador-texto').textContent = `Olhar para a ${r.corretora.nome}`;
  painel.setAttribute('aria-label', `Conversa com ${r.corretora.nome}`);
  for (const id of ['selo-topo', 'selo-inicio', 'selo-sobre']) $(id).hidden = !r.exemplo;
  b.duvidas.hidden = !Object.keys(r.duvidas ?? {}).length; // sem dúvidas no roteiro, nada de lista vazia
  // o painel nunca sobe por cima do topo: a altura do topo vira --topo-h
  new ResizeObserver(() => $('visita').style.setProperty('--topo-h', `${$('topo').offsetHeight}px`)).observe($('topo'));

  // O foco só muda sozinho quando o cliente estava agindo no painel (ou o foco sumiu com a troca).
  function focoSolto() {
    const a = document.activeElement;
    return !a || a === document.body || painel.contains(a) || inicio.contains(a) || a === b.pularPassagem || !visivel(a);
  }

  function estado(nome, { focar = false } = {}) {
    const mover = focar && focoSolto();
    estadoAtual = nome;
    $('visita').dataset.estado = nome;
    const falando = nome === 'falando';
    painel.hidden = nome === 'passando';
    $('legenda').hidden = !falando && nome !== 'mesa';
    $('frase').hidden = !falando;
    $('escolha').hidden = nome !== 'escolhendo';
    $('mesa').hidden = nome !== 'mesa';
    b.pausa.hidden = !falando;
    if (!falando) {
      $('fala-titulo').hidden = true;
      b.voltar.hidden = nome === 'mesa'; // na mesa as falas são só texto: não há o que voltar
      b.pular.hidden = true;
      apoio(null);
    }
    if (nome !== 'passando') pularPassagem(false);
    if (nome !== 'escolhendo') ocupar(-1);
    if (nome === 'passando') b.indicador.hidden = true;
    if (!mover) return;
    const alvo = alvoDoEstado();
    if (visivel(alvo)) alvo.focus();
  }

  // Onde o foco fica em cada momento. Na mesa é o título do passo: ler onde se está, sem abrir o teclado do celular.
  function alvoDoEstado() {
    if (estadoAtual === 'falando') return b.pausa;
    if (estadoAtual === 'escolhendo') return saidas.querySelector('button');
    if (estadoAtual === 'mesa') return $('mesa').querySelector('.mesa-titulo') ?? b.voltar;
    if (estadoAtual === 'passando') return b.pularPassagem;
    return null;
  }

  function parada(p) {
    $('titulo-parada').textContent = p.titulo;
    b.planta.hidden = p.modulo !== MODULO_COM_PLANTA || !Object.keys(r.mesa?.tipos ?? {}).length;
    const lista = p.saidas ?? [];
    const pergunta = $('pergunta');
    const comPergunta = lista.length > 1 && !!p.pergunta;
    pergunta.hidden = !comPergunta;
    pergunta.textContent = comPergunta ? p.pergunta : '';
    if (comPergunta) { saidas.setAttribute('role', 'group'); saidas.setAttribute('aria-labelledby', 'pergunta'); }
    else { saidas.removeAttribute('role'); saidas.removeAttribute('aria-labelledby'); }
    rotulos = lista.map((s) => s.rotulo);
    saidas.replaceChildren(...lista.map((s, i) => {
      const botao = criar('button', { type: 'button', className: 'btn primario' }, criar('span', { textContent: s.rotulo }), icone('chevron-right'));
      botao.addEventListener('click', () => acoes.escolher(i));
      return botao;
    }));
  }

  // i < 0 libera os botões; senão trava a escolha e, com `avisar`, mostra "Abrindo…" no botão tocado.
  function ocupar(i, avisar = false) {
    const livre = i < 0;
    saidas.querySelectorAll('button').forEach((botao, j) => {
      botao.disabled = !livre;
      const ocupado = !livre && avisar && j === i;
      botao.toggleAttribute('data-escolhida', !livre && j === i); // a escolhida não esmaece com as outras
      botao.toggleAttribute('aria-busy', ocupado);
      botao.firstChild.textContent = ocupado ? 'Abrindo…' : rotulos[j];
    });
    for (const k of ['duvidas', 'planta', 'voltar']) b[k].disabled = !livre;
  }

  function apoio(a, titulo = '') {
    const img = typeof a === 'string' ? a : a?.img ?? a?.imagem;
    apoioAtual = img ? { img, alt: a?.alt ?? '', titulo } : null;
    b.apoio.hidden = !apoioAtual;
  }

  function indicador(info) {
    const mostrar = !!info?.ancorada && !info.visivel && estadoAtual !== 'passando' && estadoAtual !== 'inicio';
    b.indicador.hidden = !mostrar;
    if (mostrar) b.indicador.dataset.lado = info.lado;
  }

  function pularPassagem(mostrar) {
    const mover = mostrar && focoSolto();
    b.pularPassagem.hidden = !mostrar;
    if (mover) b.pularPassagem.focus();
  }

  // diálogos: Esc e toque fora fecham; o foco volta para quem abriu. Se quem abriu sumiu (o painel trocou enquanto
  // o diálogo estava aberto, ou o Safari não focou o botão tocado), vai para o controle do momento, ou para a cena.
  function abrir(d) {
    d.volta = document.activeElement;
    d.showModal();
  }
  for (const d of Object.values(dlg)) {
    d.addEventListener('close', () => {
      const v = d.volta;
      d.volta = null;
      if (v === null) return; // fechado por uma dúvida escolhida: quem cuida do foco é a fala que começa
      const alvo = [v === document.body ? null : v, alvoDoEstado(), $('palco')].find(visivel);
      alvo?.focus();
    });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    for (const x of d.querySelectorAll('[data-fechar]')) x.addEventListener('click', () => d.close());
  }

  // Duplo clique: o segundo clique cairia no controle que acabou de aparecer no lugar do primeiro
  // (Continuar → as saídas; um passo da mesa → o seguinte). No painel, só o primeiro clique de uma série age.
  painel.addEventListener('click', (e) => {
    if (e.detail > 1 && e.target.closest?.('button, a')) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  function abrirImagem({ titulo, sub = '', src, alt = '' }) {
    $('dlg-imagem-titulo').textContent = titulo;
    $('dlg-imagem-sub').textContent = sub;
    $('dlg-imagem-sub').hidden = !sub;
    Object.assign($('dlg-imagem-img'), { src: `${r.midia}/${src}`, alt });
    abrir(dlg.imagem);
  }

  function abrirPlanta() {
    const tipos = r.mesa.tipos;
    const t = tipos[visita.tipo] ?? Object.values(tipos)[0];
    const area = Number.isFinite(t.area) ? `${m2.format(t.area)} m²` : '';
    abrirImagem({
      titulo: t.titulo,
      sub: area ? `Planta, ${area}` : 'Planta',
      src: t.planta,
      alt: `Planta do apartamento ${t.titulo}${area ? `, ${area}` : ''}`,
    });
  }

  function grupo(titulo, ids, n) {
    const sec = criar('section', { className: 'grupo' });
    if (titulo) {
      sec.append(criar('h3', { className: 'grupo-titulo', id: `grupo-${n}`, textContent: titulo }));
      sec.setAttribute('aria-labelledby', `grupo-${n}`);
    }
    const ul = criar('ul', { className: 'lista' });
    for (const id of ids) {
      const botao = criar('button', { type: 'button', className: 'btn duvida' }, criar('span', { textContent: r.duvidas[id].pergunta }));
      if (visita.duvidas.includes(id)) botao.append(criar('span', { className: 'vista' }, criar('span', { className: 'so-leitor', textContent: ', ' }), icone('check'), 'Respondida'));
      botao.addEventListener('click', () => {
        dlg.duvidas.volta = null;
        dlg.duvidas.close();
        acoes.duvida(id);
      });
      ul.append(criar('li', {}, botao));
    }
    sec.append(ul);
    return sec;
  }

  function abrirDuvidas() {
    const p = r.paradas[visita.atual];
    const daqui = (p.duvidas ?? []).filter((id) => r.duvidas?.[id]);
    const outras = Object.keys(r.duvidas ?? {}).filter((id) => !daqui.includes(id));
    const grupos = [];
    if (daqui.length) grupos.push(grupo(p.titulo, daqui, 1));
    if (outras.length) grupos.push(grupo(daqui.length ? 'Outras dúvidas' : '', outras, 2));
    $('lista-duvidas').replaceChildren(...grupos);
    abrir(dlg.duvidas);
  }

  function mostrarSom() {
    const texto = som ? 'Desativar som' : 'Ativar som';
    b.som.dataset.som = som ? 'on' : 'off';
    b.som.setAttribute('aria-label', texto);
    b.som.querySelector('.dica').textContent = texto;
  }

  // Tela cheia: só dentro de um quadro (iframe) que a permite. Na página sozinha, o navegador já ocupa a tela.
  let emQuadro = true;
  try { emQuadro = window.self !== window.top; } catch { /* quadro de outra origem */ }
  b.tela.hidden = !(document.fullscreenEnabled && emQuadro);
  function mostrarTela() {
    const cheia = !!document.fullscreenElement;
    const texto = cheia ? 'Sair da tela cheia' : 'Ver em tela cheia';
    b.tela.dataset.tela = cheia ? 'cheia' : 'normal';
    b.tela.setAttribute('aria-label', texto);
    b.tela.querySelector('.dica').textContent = texto;
  }
  document.addEventListener('fullscreenchange', mostrarTela);
  b.tela.addEventListener('click', () => {
    const pedido = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    pedido?.catch?.(() => {}); // recusado (sem permissão do quadro): a visita segue como está
  });

  function iniciar({ minutos, temSom }) {
    const semSom = temSom ? ' e dá para seguir sem som' : ''; // sem som no roteiro, não há o que desligar
    const duracao = minutos ? ` Leva cerca de ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}${semSom}.` : '';
    $('inicio-texto').textContent = `${r.corretora.nome} mostra o caminho e responde às suas dúvidas.${duracao}`;
    b.som.hidden = !temSom;
    mostrarSom();
    $('palco').inert = true;
    b.comecar.addEventListener('click', () => {
      inicio.hidden = true;
      $('topo').hidden = false;
      $('palco').inert = false;
      acoes.comecar();
    }, { once: true });
  }

  b.pausa.addEventListener('click', () => acoes.pausa());
  b.voltar.addEventListener('click', () => acoes.voltar());
  b.pular.addEventListener('click', () => acoes.pular());
  b.pularPassagem.addEventListener('click', () => acoes.pularPassagem());
  b.indicador.addEventListener('click', () => acoes.olharCorretora());
  b.duvidas.addEventListener('click', abrirDuvidas);
  b.planta.addEventListener('click', abrirPlanta);
  b.apoio.addEventListener('click', () => abrirImagem({ titulo: apoioAtual.titulo, src: apoioAtual.img, alt: apoioAtual.alt }));
  b.sobre.addEventListener('click', () => abrir(dlg.sobre));
  b.som.addEventListener('click', () => { som = !som; mostrarSom(); acoes.som(som); });

  return {
    iniciar, estado, parada, ocupar, apoio, indicador, pularPassagem,
    naTelaInicial: () => !inicio.hidden,
    dialogoAberto: () => Object.values(dlg).some((d) => d.open),
  };
}
