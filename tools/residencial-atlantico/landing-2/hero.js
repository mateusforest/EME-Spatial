  // abertura (versão 2): o filme de 15 s toca UMA vez, sem som, atrás do texto, e para no último quadro (a fachada à
  // noite, com o letreiro). Não recomeça sozinho: só no botão "Ver o filme de novo". Só toca com a abertura na tela e
  // sem janela aberta por cima. Quem pediu menos movimento ou economia de dados vê a imagem parada e dá o play
  const FILME15 = /*FILME15*/null;
  const hv = $('#hero-video'), ctl = $('#hero-ctl'), bPlay = $('#hv-play'), bSom = $('#hv-som');
  // tela em pé (até 1:1): o vídeo recortado em volta do assunto de cada cena, bem mais leve
  const emPe = matchMedia('(max-aspect-ratio: 1/1)');
  const fonte = () => emPe.matches ? FILME15.m : FILME15.d;
  const economia = !!(navigator.connection && navigator.connection.saveData);
  let quer = !reduce && !economia, som = false, naTela = false, acabou = false;

  // cada botão leva os ícones dos seus estados; data-i diz qual aparece
  const rotulo = (b, t, i) => { b.setAttribute('aria-label', t); b.lastElementChild.textContent = t; b.dataset.i = i; };
  function pintar() {
    if (acabou) rotulo(bPlay, 'Ver o filme de novo', 3);
    else rotulo(bPlay, quer ? 'Pausar o vídeo' : 'Tocar o vídeo', quer ? 1 : 2);
    rotulo(bSom, som ? 'Desligar o som' : 'Ligar o som', som ? 2 : 1);
    bSom.hidden = acabou;   // com o filme parado no fim não há som para ligar
  }
  // um lugar só decide se o vídeo toca: o visitante quer, a abertura está na tela, a aba está à vista e não há janela aberta
  function acertar() {
    if (acabou) return;   // já tocou até o fim: fica no último quadro até alguém pedir de novo
    const toca = quer && naTela && !document.hidden && !$$('dialog').some(d => d.open);
    if (!toca) { hv.pause(); return; }
    if (!hv.getAttribute('src')) hv.src = fonte();
    hv.muted = !som;
    const p = hv.play();
    if (p) p.catch(e => {
      if (e.name !== 'NotAllowedError') return;                      // interrompido por um pause: não é recusa
      if (!hv.muted) { som = false; pintar(); acertar(); return; }   // com som o navegador recusou: segue sem som
      quer = false; pintar();                                         // nem sem som (economia de bateria): fica a imagem, com o play
    });
  }
  // a imagem parada de quem não vê o vídeo é a orla com a torre, não o primeiro quadro (que só faz sentido com o vídeo)
  function mostrarOrla() {
    const im = $('#hero-parado');
    im.parentNode.querySelectorAll('source').forEach(s => s.remove());
    im.src = emPe.matches ? FILME15.paradoM : FILME15.parado;
  }
  // celular em pé: no último quadro o letreiro do prédio cai logo acima do título, atrás do véu. A imagem sobe o
  // bastante para o letreiro ficar à vista (a faixa que sobra embaixo fica atrás do véu, que ali é quase opaco)
  const estreita = matchMedia('(max-width: 860px)');
  function subir() {
    let dy = 0;
    if (acabou && emPe.matches && estreita.matches) {
      const q = $('#inicio').getBoundingClientRect(), c = $('#hero-copy').getBoundingClientRect();
      const alt = Math.max(q.height, q.width * 4 / 3);   // o vídeo em pé (3:4) cobre o quadro
      const base = (q.height - alt) / 2 + alt * 0.735;   // onde termina o letreiro no último quadro do vídeo em pé
      dy = Math.max(0, Math.min(base - (c.top - q.top - 120), c.height - 40));
    }
    hv.style.transform = dy ? `translateY(${-Math.round(dy)}px)` : '';
    hv.classList.toggle('alto', dy > 0);   // a borda de baixo do vídeo some aos poucos, sem deixar uma linha atrás do véu
  }
  hv.addEventListener('playing', () => hv.classList.add('on'), { once: true });
  // chegou ao fim: o vídeo fica parado no último quadro (o elemento não tem loop) e o botão passa a oferecer de novo
  hv.addEventListener('ended', () => { acabou = true; quer = false; pintar(); subir(); });
  addEventListener('resize', subir);
  // o vídeo não chegou: a imagem parada continua na tela e os controles saem
  hv.addEventListener('error', () => { quer = false; acabou = false; hv.classList.remove('on'); ctl.hidden = true; mostrarOrla(); });
  bPlay.addEventListener('click', () => {
    if (acabou) { acabou = false; quer = true; hv.currentTime = 0; subir(); } else quer = !quer;
    pintar(); acertar();
  });
  bSom.addEventListener('click', () => { som = !som; if (som) quer = true; hv.muted = !som; pintar(); acertar(); });
  new IntersectionObserver(es => { naTela = es[es.length - 1].intersectionRatio >= 0.2; acertar(); }, { threshold: 0.2 }).observe($('#inicio'));
  document.addEventListener('visibilitychange', acertar);
  $$('dialog').forEach(d => new MutationObserver(acertar).observe(d, { attributes: true, attributeFilter: ['open'] }));
  // a tela virou: troca para o vídeo que cabe e continua do mesmo ponto. Se o filme já tinha acabado, o outro arquivo
  // abre direto no último quadro (os dois têm a mesma duração), sem tocar
  const virou = () => {
    if (!hv.getAttribute('src') || hv.getAttribute('src') === fonte()) return;
    const t = hv.currentTime;
    if (acabou) hv.preload = 'auto';
    hv.src = fonte();
    hv.addEventListener('loadedmetadata', () => { hv.currentTime = acabou ? Math.max(0, hv.duration - 0.04) : t; }, { once: true });
    subir(); acertar();
  };
  if (emPe.addEventListener) emPe.addEventListener('change', virou);
  if (economia) mostrarOrla();
  ctl.hidden = false; pintar(); acertar();

