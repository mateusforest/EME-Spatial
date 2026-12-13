const $=s=>document.getElementById(s),v=$('film'),app=$('app'),caps=[[0.63,2.72,"Faz uma foto minha com o Senna Tower?"],[3.45,4.9,"Quero a torre inteira, hein!"],[5.67,6.88,"Mais pra trás…"],[7.15,8.38,"Mais um pouquinho…"],[10.26,11.72,"Agora deu!"],[15.707,17.547,"Que dia da semana tem essa cor?"],[18.597,19.937,"Domingo, né?"],[22.572,23.952,"Quando o Senna corria,"],[24.002,25.642,"quem sentava do seu lado?"],[27.382,29.872,"Imagina um domingo aqui com essa pessoa."],[32.715,33.925,"Tá vendo a piscina?"],[34.195,35.055,"A outra."],[35.335,36.455,"Olha pra cima."],[39.785,41.005,"O almoço é aqui."],[41.205,43.225,"Agora, pra chamar as crianças…"],[44.585,45.985,"Boa sorte!"],[48.893,51.403,"Minha desculpa era que a academia ficava longe."],[51.703,52.893,"Agora complicou."],[54.263,56.133,"Aqui eu vou ficar quietinha."],[62.355,64.335,"Tá vendo aquele pedacinho do calçadão?"],[64.605,66.185,"Foi lá que você tirou a minha foto."],[70.165,72.055,"Eu ia servir o café ali fora."],[72.215,73.535,"Aí eu vim até aqui…"],[75.105,76.465,"É a mesma casa."],[76.545,77.835,"Só mudei de lado."],[80.915,82.295,"Lembrou de alguém?"],[82.905,84.995,"Manda aquela foto com uma pergunta só."],[85.735,87.305,"Domingo lá em casa?"]];
const paths={play:'M7 4L20 12 7 20Z',pause:'M7 4V20M17 4V20',arrow:'M3 12H21M14 5L21 12 14 19',volume:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19',quiet:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',wide:'M3 9V4H9M15 4H21V9M21 15V20H15M9 20H3V15',skip:'M5 5L16 12 5 19ZM19 5V19',tower:'M3 21H21M8 21V6L16 2V21M12 7V17'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'" style="'+(k==='play'?'fill:currentColor':k==='pause'?'stroke-width:3':'')+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon));

const sections=[0.0,5.208333,13.416667,21.291667,30.875,39.125,46.916667,53.041667,59.125,67.5,73.666667,80.208333,90], names=['Calçadão','Vista aérea','Capacete','Hall de entrada','Piscinas','Quiosque e parque','Academia','Pilates e sauna','Terraço','Sala de jantar','Mata Atlântica','O convite'];
const routes=['orla','aerea','capacete','hall','piscina','quiosque','academia','spa','terraco','cozinha','mata','convite'];
const position=[0,.98,.02,.012,.07,.077,.415,.409,.13,.13,.13,.13],end=sections[12];
let screen='start',ch=0,muted=false,cc=false,timer,seen=new Set(),hover=-1,scrub=false,wasPlaying=false,resumeAt=0,ending='mar',opening=0;
const bar=$('seek'),about=$('about'),plan=$('plan');
const endclip=$('reaction'),shorts={mar:'/sennatower/v7/mar.mp4',mata:'/sennatower/v7/mata.mp4'},shortlines={"mar": [[1.79, 3.01, "Puxa a cadeira."], [3.07, 4.88, "Hoje o café é aqui fora."]], "mata": [[1.62, 3.18, "Senta aqui do meu lado."], [3.41, 5.13, "Dá pra ouvir os passarinhos."]]};
function show(id){
 screen=id;clearTimeout(timer);app.classList.remove('sleep');
 if(id!=='player'){v.pause();scrub=false;wasPlaying=false;}
 document.querySelectorAll('.screen').forEach(el=>{const on=id===el.id;el.classList.toggle('active',on);el.inert=!on});
 $('cover').style.opacity=id==='start'?1:0;v.classList.toggle('active',id==='player');
 if(id!=='answer')endclip.pause();
 endclip.classList.toggle('on',id==='answer');
 document.querySelector('footer').hidden=id==='player'||id==='answer';
 const saved=['final','homes'].includes(id);
 document.querySelector('footer').classList.toggle('withphoto',saved);
 $('photoLink').hidden=!saved;
 $('photoLink').href=$('photo').src;
 $('sub').hidden=$('sound').hidden=!['player','start','answer'].includes(id);
 $('other').textContent=({homes:'Explorar a torre',map:'Voltar ao início',final:'Rever o filme'})[id]||'Sobre a visita';
 if(id==='map'){
   hover=-1;loadTower();resize();document.querySelectorAll('#stops button').forEach(el=>el.classList.toggle('seen',seen.has(+el.dataset.id)));
   $('resume').querySelector('span').textContent=resumeAt?'Continuar filme':'Assistir ao filme';
   requestAnimationFrame(draw)
 }
}
function clock(t){const s=Math.max(0,Math.floor(t+.001));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function pos(t){
 ch=Math.max(0,Math.min(11,sections.filter(x=>x<=t+.001).length-1));
 if($('step').textContent!==names[ch]){$('step').textContent=$('portraitTitle').textContent=names[ch]}
 $('time').textContent=clock(t)+' / '+clock(end);
 if(!scrub)bar.value=Math.round(1000*t/end);
 bar.style.setProperty('--pos',Math.min(100,t/end*100)+'%');
 const line=cc?(caps.find(x=>t>=x[0]&&t<x[1])?.[2]||''):'';
 if($('cc').textContent!==line)$('cc').textContent=line;
}
function tick(){if(screen!=='player'||scrub||v.seeking)return;pos(v.currentTime);seen.add(ch)}
function playAt(t){
 show('player');$('status').hidden=true;
 t=Math.max(0,Math.min(t,end-.07));pos(t);
 v.currentTime=t;
 v.play().catch(e=>{if(screen==='player'&&e.name!=='AbortError')state()});wake()
}
function start(i=0){playAt(sections[i]+.002)}
function next(){if(ch<11)start(ch+1);else finish()}
function finish(){resumeAt=0;show('homes')}
function state(){
 $('pause').innerHTML=icon(v.paused?'play':'pause');
 $('pause').setAttribute('aria-label',v.paused?'Reproduzir':'Pausar');
 $('player').classList.toggle('paused',v.paused&&!scrub);
 wake()
}
function toggle(){if(screen==='player')v.paused?v.play().catch(state):v.pause()}
function wake(){clearTimeout(timer);app.classList.remove('sleep');if(!v.paused&&screen==='player'&&!scrub)timer=setTimeout(()=>{if(!v.paused&&!scrub&&!document.querySelector('#player :focus-visible'))app.classList.add('sleep')},2900)}
v.onerror=()=>{$('status').textContent='Não foi possível abrir o filme. Abra o arquivo no navegador.';$('status').hidden=false};
v.onended=()=>{if(screen==='player')finish()};v.onpause=state;v.onplay=state;v.onseeked=tick;v.ontimeupdate=tick;
setInterval(tick,75);
v.onclick=()=>{if(app.classList.contains('sleep'))wake();else toggle()};app.onpointermove=wake;app.onfocusin=wake;
bar.onpointerdown=()=>{scrub=true;wasPlaying=!v.paused;v.pause()};
bar.oninput=()=>{const t=Math.min(end-.09,bar.value*end/1000);pos(t);v.currentTime=t};
function release(){if(scrub){scrub=false;if(wasPlaying&&screen==='player')v.play().catch(state);state()}}
window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
$('pause').onclick=$('playcentre').onclick=toggle;$('skip').onclick=next;
$('go').onclick=()=>{resumeAt=0;seen.clear();start(opening)};
$('resume').onclick=()=>playAt(resumeAt);
$('explore').onclick=()=>{resumeAt=0;show('map')};
$('floor').onclick=()=>{resumeAt=v.currentTime;show('map')};
$('cafe').onclick=()=>show('homes');
function home(){opening=0;resumeAt=0;$('entrylabel').textContent='Assistir ao filme';show('start');try{if(location.hash)history.replaceState(null,'',location.href.split('#')[0])}catch{}}
$('back').onclick=home;
$('other').onclick=()=>screen==='homes'?show('map'):screen==='map'?home():screen==='final'?start(0):about.showModal();
$('credits').onclick=()=>about.showModal();$('close').onclick=()=>about.close();
$('sound').innerHTML=icon('volume');$('sound').onclick=()=>{muted=!muted;v.muted=endclip.muted=muted;$('sound').innerHTML=icon(muted?'quiet':'volume');$('sound').title=muted?'Ativar som':'Silenciar'};
$('sub').onclick=()=>{cc=!cc;$('sub').setAttribute('aria-pressed',String(cc));tick();shortTick()};
$('wide').innerHTML=icon('wide');$('wide').hidden=!document.fullscreenEnabled&&!document.webkitFullscreenEnabled;
$('wide').onclick=async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement)await(document.exitFullscreen||document.webkitExitFullscreen).call(document);else await(app.requestFullscreen||app.webkitRequestFullscreen).call(app)}catch{}};
window.onkeydown=e=>{
 if(about.open||plan.open)return;
 if(e.key==='Escape'&&!document.fullscreenElement)home();
 if(screen!=='player'||e.target.tagName==='BUTTON')return;
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.target!==bar&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();v.currentTime=Math.max(0,Math.min(end-.1,v.currentTime+(e.key==='ArrowRight'?5:-5)));wake()}
};
for(const [i,name] of names.entries()){
 const b=document.createElement('button');b.dataset.id=i;
 b.innerHTML='<small>'+String(i+1).padStart(2,'0')+'</small><span>'+name+'</span>'+icon('arrow');
 b.onclick=()=>start(i);b.onpointerenter=b.onfocus=()=>hover=i;b.onpointerleave=b.onblur=()=>hover=-1;$('stops').appendChild(b)
}
function choose(key){
 ending=key;const sea=key==='mar';
 const img=$('endphoto');img.src=$(key).querySelector('img').src;img.alt=sea?'Terraço com piscina de frente pro mar':'Estar com vista para a Mata Atlântica';
 $('endtitle').innerHTML=sea?'De frente <em>pro mar.</em>':'De frente <em>pra mata.</em>';
 $('endingline').textContent=sea?'Puxa a cadeira. Hoje o café é aqui fora.':'Senta aqui do meu lado. Dá pra ouvir os passarinhos.';
 $('newview').textContent=sea?'Ver a mata':'Ver o mar';$('plantitle').textContent=sea?'Terraço frente mar':'Estar frente mata';
 $('pointMar').setAttribute('aria-pressed',String(sea));$('pointMata').setAttribute('aria-pressed',String(!sea));
 $('otherplan').innerHTML=(sea?'Ver o estar':'Ver o terraço')+icon('arrow');
 if(screen!=='final')show('final');
 else if(!still&&img.animate)img.animate([{opacity:.45},{opacity:1}],{duration:450});
}
function shortTick(){
 if(screen!=='answer')return;
 const t=endclip.currentTime,line=cc?(shortlines[ending].find(x=>t>=x[0]&&t<x[1])?.[2]||''):'';
 const txt=$('shortline');if(txt.textContent!==line){txt.replaceChildren();if(line){const s=document.createElement('span');s.textContent=line;txt.append(s)}}
}
function shortPlay(key){
 ending=key;show('answer');$('shortline').replaceChildren();endclip.src=shorts[key];endclip.muted=muted;
 endclip.play().catch(e=>{if(screen==='answer'&&e.name!=='AbortError')shortState()});
}
function shortState(){$('playShort').innerHTML=icon(endclip.paused?'play':'pause');$('playShort').setAttribute('aria-label',endclip.paused?'Reproduzir':'Pausar')}
endclip.onpause=endclip.onplay=shortState;endclip.ontimeupdate=shortTick;
endclip.onended=endclip.onerror=()=>{if(screen==='answer')choose(ending)};
$('skipShort').onclick=()=>choose(ending);
$('playShort').onclick=()=>endclip.paused?endclip.play().catch(shortState):endclip.pause();
$('answer').onclick=e=>{if(e.target===$('answer'))$('playShort').click()};
$('mar').onclick=()=>shortPlay('mar');$('mata').onclick=()=>shortPlay('mata');
$('switch').onclick=()=>shortPlay(ending==='mar'?'mata':'mar');
$('seeagain').onclick=()=>shortPlay(ending);
$('otherplan').onclick=()=>choose(ending==='mar'?'mata':'mar');
$('pointMar').onclick=()=>choose('mar');$('pointMata').onclick=()=>choose('mata');
$('viewplan').onclick=()=>plan.showModal();$('closeplan').onclick=()=>plan.close();
for(const d of [plan,about])d.addEventListener('click',e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()});
let cvs=$('tower'),ctx=cvs.getContext('2d'),angle=.56,drag=null,last=0,pixels,spin=.002,glow,raf=0;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let points=new Int16Array(0),loadingTower=false;
async function loadTower(){
 if(points.length||loadingTower)return;
 loadingTower=true;
 try{
  const response=await fetch('/sennatower/v7/torre.bin');
  if(!response.ok)throw Error('Torre');
  const data=await response.arrayBuffer();
  if(data.byteLength!==368000)throw Error('Torre');
  points=new Int16Array(data);
  $('turn').hidden=false
 }catch{$('turn').hidden=true}
 finally{loadingTower=false}
}
function resize(){if(screen!=='map')return;let f=Math.min(devicePixelRatio,1.55,1230/cvs.clientHeight);cvs.width=cvs.clientWidth*f;cvs.height=cvs.clientHeight*f;pixels=ctx.createImageData(cvs.width,cvs.height)}
window.addEventListener('resize',resize);
cvs.onpointerdown=e=>{drag=e.clientX;cvs.setPointerCapture(e.pointerId)};cvs.onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)*.014;drag=e.clientX}};cvs.onpointerup=cvs.onpointercancel=()=>drag=null;
cvs.onkeydown=e=>{if(e.key==='ArrowLeft')angle-=.14;if(e.key==='ArrowRight')angle+=.14};
function draw(time){
 if(screen!=='map')return;cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);if(time-last<34)return;last=time;
 if(drag===null&&!still)angle+=.0036;
 if(!points.length)return;
 let w=cvs.width,h=cvs.height,p=pixels.data,s=Math.sin(angle),c=Math.cos(angle),r=Math.min(h*.9,w*3.06),mid=hover>=0?position[hover]:-1;
 p.fill(0);
 for(let i=0;i<points.length;i+=4){
 let x=points[i]/30000,y=points[i+1]/30000,z=points[i+2]/30000,d=x*s+z*c,k=r/(1-d*.9);
 let a=Math.round((x*c-z*s)*k+w/2),b=Math.round(h/2-(y-.49)*k);if(a<0||a>=w-1||b<0||b>=h-1)continue;
 let j=(b*w+a)*4,L=points[i+3]/147*(.69+d*6)*(Math.abs(y-mid)<.012?4:1);
 p[j]=255;p[j+1]=212;p[j+2]=147;p[j+3]+=L;p[j+4]=255;p[j+5]=204;p[j+6]=140;p[j+7]+=L*.45;
 }
 ctx.putImageData(pixels,0,0);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.29;ctx.filter='blur(3px)';ctx.drawImage(cvs,0,0);ctx.restore();
 if(hover>=0){let y=h/2-(mid-.49)*r;let g=ctx.createLinearGradient(0,0,w,0);g.addColorStop(0,'transparent');g.addColorStop(.5,'#fff1b9');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(0,y,w,2)}
}

v.src='/sennatower/v7/filme.mp4';
function entry(){
 if(plan.open)plan.close();if(about.open)about.close();resumeAt=0;
 const key=location.hash.slice(1).toLowerCase(),idx=routes.indexOf(key);
 opening=Math.max(0,idx);
 $('entrylabel').textContent=idx<0?'Assistir ao filme':'Ver '+names[idx].toLowerCase();
 if(key==='cafe')show('homes');
 else if(key==='torre'||key==='capitulos')show('map');
 else if(key==='final-mar'||key==='final-mata')choose(key.slice(6));
 else show('start')
}
entry();window.addEventListener('hashchange',entry);
