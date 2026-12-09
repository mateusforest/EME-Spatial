// Traçado nas coordenadas da perspectiva original, normalizadas para 640 px.
// As cinco primeiras amostras acompanham a curva; as demais seguem a face voltada para a rua.
const columns = [208,231,251,277,297,336,374,402,437];
const slabHeights = [
  [529,528,529,531,530,533,535,536,538],
  [515,511,505,496,490,495,499,503,507],
  [489,484,477,464,451,460,465,469,476],
  [462,454,443,426,413,423,430,436,446],
  [434,425,413,393,373,388,397,403,414],
  [405,396,380,356,335,350,361,371,383],
  [376,364,349,322,296,314,327,338,352],
  [347,334,315,285,256,277,292,304,320],
  [319,304,284,252,218,240,257,270,288],
  [290,273,252,215,179,202,221,237,255],
  [262,243,221,181,139,165,185,202,223],
  [234,212,188,144,100,127,150,169,192]
];
const edges = slabHeights.map(row => row.map((y,i) => [columns[i],y]));
edges.push([[255,124],[264,107],[276,76],[287,46],[297,18],[336,49],[374,80],[402,103],[437,129]]);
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
  return [...upper,...lower.slice().reverse()].flat();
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
  sheet.style.setProperty('--position',Math.max(24,Math.min(72,edges[n][4][1]/6.4))+'%');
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
