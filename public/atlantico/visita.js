(() => {
  'use strict';
  const get = s => document.querySelector(s);
  const guide = get('#guide'), player = get('video'), start = get('#begin');
  const retry = get('#retry'), caption = get('#subtitle');
  const chapters = [
    {file:'escolha', cover:'cafe', name:'As duas plantas', cues:[
      [0.38,2.25,'Senta aqui comigo.'],
      [2.6,5.16,'São dois apartamentos por andar.'],
      [5.38,8.63,'Olhando pro mar, o final 01 fica à esquerda.'],
      [8.65,10.63,'E o final 02, à direita.'],
      [10.75,13.25,'Qual você quer conhecer primeiro?']
    ]},
    {file:'final-01',cover:'sala',name:'Final 01',room:'living',cues:[
      [0,1.4,'Final 01.'],[1.47,3.57,'Olha o espaço desse living.'],
      [3.7,5.79,'E o café? É ali fora.'],[5.95,8,'Guardei esse lugar pra você.'],
      [8.18,10.86,'Agora me diz, com essa vista,'],
      [10.9,13.57,'quem é que vai ter pressa de terminar o café?']
    ]},
    {file:'final-02',cover:'sala2',name:'Final 02',room:'living_f2',cues:[
      [0,1.3,'Final 02.'],[1.43,4,'Aqui, a sala fica à esquerda.'],
      [4.23,7.95,'E olha só, da cozinha você já vê o mar.'],
      [8,10.91,'É só passar pela mesa e você chega na sacada.'],
      [10.94,12.15,'Com churrasqueira.'],[12.28,14.7,'Acho que a gente chegou bem na hora!']
    ]}
  ];
  let active = 0, ticket = 0;
  function update() {
    const t = player.currentTime;
    const current = chapters[active].cues.find(([from,to]) => t >= from && t < to);
    caption.textContent = current ? current[2] : '';
  }
  function play(id) {
    const turn = ++ticket;
    active = id;
    const chapter = chapters[id];
    player.pause();
    get('#choices').hidden = id !== 0;
    get('#explore').hidden = id === 0;
    get('.player').classList.toggle('room',id !== 0);
    if (id) {
      get('#room').href = 'https://www.emespatial.com/visitar/residencial-atlantico/360/#'+chapter.room+'/v08/on';
      get('#room').firstChild.nodeValue = 'Entrar no 3D do final 0'+id+' ';
      get('#alternate').textContent = 'Ver final 0'+(3-id);
    }
    get('.host p').textContent = id ? 'Residencial Atlântico · '+chapter.name : 'Residencial Atlântico';
    retry.hidden = true;
    player.setAttribute('aria-label',chapter.name+' com a Yara');
    player.poster = '/atlantico/'+chapter.cover+'.webp';
    player.src = '/atlantico/'+chapter.file+'.mp4';
    caption.textContent = '';
    guide.scrollTop = 0;
    player.play().catch(() => {
      if (turn !== ticket || !guide.open) return;
      retry.textContent = player.error ? 'Tentar de novo' : 'Reproduzir vídeo';
      retry.hidden = false;
      if (player.error) caption.textContent = 'O vídeo não carregou. Você ainda pode escolher uma planta ou entrar no 3D.';
    });
  }
  player.addEventListener('timeupdate',update);
  player.addEventListener('playing',()=>{ retry.hidden = true; });
  player.addEventListener('ended',()=>{ caption.textContent = ''; });
  retry.onclick = () => play(active);
  function open() {
    if (guide.open) return;
    guide.showModal();
    play(0);
  }
  function close() {
    ++ticket;
    player.pause();
    player.removeAttribute('src');
    player.load();
    guide.close();
    start.focus({preventScroll:true});
  }
  function leave() {
    if (history.state?.atlYara) history.back();
    else close();
  }
  start.addEventListener('click', e=>{
    if (!guide.showModal || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    history.pushState({atlYara:true},'', '#yara');
    open();
  });
  get('.back').onclick = leave;
  guide.addEventListener('cancel',e=>{e.preventDefault();leave();});
  window.addEventListener('popstate',()=>location.hash==='#yara'?open():close());
  window.addEventListener('pagehide',()=>player.pause());
  document.querySelectorAll('[data-final]').forEach(b=>b.onclick=()=>play(Number(b.dataset.final)));
  get('#plans').onclick = ()=>play(0);
  get('#alternate').onclick = ()=>play(3-active);
  if (location.hash==='#yara' && guide.showModal) open();
})();
