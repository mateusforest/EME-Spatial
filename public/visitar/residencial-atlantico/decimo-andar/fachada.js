// Limites projetados das lajes sobre a perspectiva da Sonego (base 640 × 640).
// Cada linha passa pelo canto esquerdo, pela quina frontal e pelo canto direito.
const edges = [
  [208,522,293,527,438,539], [208,497,293,490,438,509],
  [208,466,293,452,438,478], [208,438,294,415,438,448],
  [208,408,294,377,438,418], [208,377,295,339,438,388],
  [208,347,295,301,438,357], [208,318,295,262,438,325],
  [208,289,295,224,438,294], [208,260,296,185,438,262],
  [208,231,296,147,438,230], [209,202,296,108,438,198],
  [257,119,296,18,437,129]
];
const svg = document.querySelector('#floor-map');
const highlight = svg.querySelector('#highlight');
const sheet = document.querySelector('#floor-sheet');
const title = sheet.querySelector('h2');
const open = sheet.querySelector('.enter');
const limit = edges.length - 1;
let selected = 10;
let current, target, frame;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function outline(n) {
  const lower = edges[n-1], upper = edges[n];
  return [...upper,lower[4],lower[5],lower[2],lower[3],lower[0],lower[1]];
}
function draw() {
  current = current.map((value,i) => value + (target[i]-value)*.23);
  const done = current.every((value,i) => Math.abs(value-target[i])<.12);
  if (done) current = [...target];
  highlight.setAttribute('points',current.join(' '));
  frame = done ? 0 : requestAnimationFrame(draw);
}
function choose(n) {
  if (n<1 || n>limit || (target && n===selected)) return;
  selected = n;
  target = outline(n);
  if (!current || reducedMotion.matches) current = [...target];
  if (!frame) draw();
  const penthouse = n===limit;
  title.textContent = penthouse ? 'Cobertura duplex' : n+'º andar';
  sheet.querySelector('.area').textContent = penthouse ? '269,11 m²' : 'A partir de 156,52 m²';
  sheet.querySelector('.details').textContent = penthouse ? 'Terraço e piscina privativa de frente para o mar.' : '3 suítes · 2 com sacada. Living integrado e churrasqueira a carvão.';
  open.textContent = penthouse ? 'Ver a vista da cobertura →' : 'Abrir planta · Final 01 →';
  open.href = n===10 ? '#planta' : '../3d/?andar='+(penthouse?13:n)+'&final=01#'+(penthouse?'vista':'planta');
  sheet.querySelector('[data-step="-1"]').disabled = n===1;
  sheet.querySelector('[data-step="1"]').disabled = n===limit;
  sheet.style.setProperty('--position',Math.max(24,Math.min(72,edges[n][3]/6.4))+'%');
  if (!reducedMotion.matches) title.animate([{opacity:.65,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:150});
}
for(let n=1;n<=limit;n++) {
  const band=document.createElementNS(svg.namespaceURI,'polygon');
  band.dataset.floor=n;band.setAttribute('points',outline(n).join(' '));
  svg.querySelector('#bands').append(band);
}
function floorAt(event) {
  return Number(document.elementFromPoint(event.clientX,event.clientY)?.dataset.floor)||0;
}
let gesture=null, lastTap=0;
svg.addEventListener('pointerdown',e=>{
  const n=floorAt(e); if(!n)return;
  gesture={id:e.pointerId,n,x:e.clientX,y:e.clientY,moved:false};
  svg.setPointerCapture(e.pointerId);choose(n);
});
svg.addEventListener('pointermove',e=>{
  if (e.pointerType!=='mouse' && !gesture) return;
  const n=floorAt(e);
  if(gesture && Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>6)gesture.moved=true;
  if(n)choose(n);
});
svg.addEventListener('pointercancel',()=>{gesture=null;lastTap=0;});
svg.addEventListener('pointerup',e=>{
  if(!gesture || e.pointerId!==gesture.id)return;
  const n=floorAt(e);
  if(n===gesture.n && !gesture.moved) {
    if(e.pointerType==='mouse' || lastTap===n) open.click();
    lastTap=n;
  } else lastTap=0;
  gesture=null;
});
sheet.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>choose(selected+Number(b.dataset.step)));
choose(selected);
