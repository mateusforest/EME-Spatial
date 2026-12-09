const tower = document.querySelector('#torre');
const plan = document.querySelector('#planta');
const tour = document.querySelector('#tour');
const panorama = document.querySelector('#panorama');
const fallback = document.querySelector('#fallback');
const hint = document.querySelector('#hint');
const next = document.querySelector('#next');
const hours = document.querySelectorAll('[data-hour]');
const directions = {living: [-27,-13], sacada: [-100,-13]};
let hour = 9;
let viewer;
let room;

function pin(element, destination) {
  const link = document.createElement('a');
  link.href = '#' + destination;
  link.textContent = destination === 'sacada' ? 'Sacada →' : 'Living →';
  element.append(link);
}
function scene(name, time) {
  const other = name === 'living' ? 'sacada' : 'living';
  return {
    type: 'cubemap',
    cubeMap: Array.from({length:6}, (_, i) => './vistas/' + name + '-' + time + '-' + i + '.webp'),
    yaw: directions[name][0], pitch: directions[name][1], hfov: 95,
    hotSpots: [{pitch:-7, yaw:name === 'living' ? -98 : 56, cssClass:'room-link', createTooltipFunc:pin, createTooltipArgs:other}]
  };
}
const scenes = {};
for (const name of Object.keys(directions)) {
  for (const time of [9,16]) scenes[name+time] = scene(name,time);
}
function showFallback() {
  panorama.hidden = true;
  fallback.src = './vistas/' + room + '-' + hour + '-' + (room === 'sacada' ? 3 : 0) + '.webp';
  fallback.hidden = false;
  hint.textContent = 'Vista fixa neste navegador';
}
function openView(keepAngle) {
  const id = room + hour;
  if (viewer && !panorama.hidden) {
    if (keepAngle) viewer.loadScene(id,viewer.getPitch(),viewer.getYaw(),viewer.getHfov());
    else viewer.loadScene(id);
  } else if (fallback.hidden) {
    try {
      viewer = pannellum.viewer('panorama',{default:{firstScene:id,autoLoad:true,showControls:false,showFullscreenCtrl:false,minHfov:45,maxHfov:115,strings:{loadingLabel:'Carregando a vista…'}},scenes});
      viewer.on('error',showFallback);
    } catch { showFallback(); }
  } else showFallback();
  for (const button of hours) button.setAttribute('aria-pressed',String(Number(button.dataset.hour)===hour));
}
function navigate() {
  const page = location.hash.slice(1);
  tower.hidden = ['planta','living','sacada'].includes(page);
  plan.hidden = page!=='planta';
  tour.hidden = !Object.hasOwn(directions,page);
  if (tour.hidden) {
    if (viewer) viewer.destroy();
    viewer = null; panorama.hidden = false; fallback.hidden = true;
  } else {
    room = page;
    document.querySelector('#room-name').textContent = room === 'living' ? 'Living' : 'Sacada';
    next.href = room === 'living' ? '#sacada' : '#living';
    next.textContent = room === 'living' ? 'Ir à sacada →' : 'Voltar ao living →';
    hint.textContent = 'Arraste para olhar ao redor';
    openView(false);
  }
  scrollTo(0,0);
}
for (const button of hours) button.onclick = () => {
  const value = Number(button.dataset.hour);
  if (hour === value) return;
  hour = value;
  openView(true);
};
window.addEventListener('hashchange',navigate);
navigate();
