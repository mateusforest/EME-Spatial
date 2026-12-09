const tower = document.querySelector('#torre');
const apartment = document.querySelector('#ambiente');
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
  link.href = '#sol-' + destination;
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
function floorNumber() {
  const n = Number(new URLSearchParams(location.search).get('andar'));
  return Number.isInteger(n) && n>=1 && n<=12 ? n : 10;
}
const photos = {
  living:['living.webp','Living integrado','Estar e jantar voltados para o mar.'],
  sacada:['sacada.webp','Sacada','Churrasqueira a carvão e mesa de frente para o mar.'],
  planta:['planta-01.webp','Planta · Final 01','3 suítes, 2 com sacada.'],
  cobertura:['torre-base.webp','Cobertura duplex','269,11 m² privativos · Terraço e piscina de frente para o mar.']
};
function navigate() {
  const hash = location.hash.slice(1);
  const n = floorNumber();
  const solar = n===10 && ['sol-living','sol-sacada'].includes(hash);
  const inside = Object.hasOwn(photos, hash) || hash.startsWith('sol-');
  const page = n===12 ? 'cobertura' : (['living','sacada','planta'].includes(hash)?hash:'living');
  tower.hidden = inside;
  apartment.hidden = !inside || solar;
  tour.hidden = !solar;
  if (!solar) {
    if (viewer) viewer.destroy();
    viewer = null; panorama.hidden = false; fallback.hidden = true;
    if (inside) {
      const [file,title,description] = photos[page];
      const photo = document.querySelector('#room-photo');
      photo.src=page==='planta' ? './vistas/planta.webp' : '/assets/residencial-atlantico/'+file;
      photo.alt=page==='cobertura'?'Fachada do Residencial Atlântico':title+' do Residencial Atlântico';
      apartment.dataset.view=page;
      document.querySelector('#unit').textContent=n===12?'Cobertura duplex':n+'º andar · Final 01';
      document.querySelector('#category').textContent=n===12?'Residencial Atlântico':'Apartamento tipo · Residencial Atlântico';
      document.querySelector('#photo-title').textContent=title;
      document.querySelector('#caption').textContent=description;
      document.querySelector('#room-nav').hidden=n===12;
      document.querySelector('#entorno').href='./entorno/?andar='+n;
      document.querySelector('#study').hidden=n!==10;
      document.querySelector('#study').href=page==='sacada'?'#sol-sacada':'#sol-living';
      document.querySelectorAll('#room-nav a').forEach(link=>{
        if(link.hash==='#'+page) link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
      });
    }
  } else {
    room = hash.slice(4);
    document.querySelector('#room-name').textContent = room === 'living' ? 'Living' : 'Sacada';
    next.href = room === 'living' ? '#sol-sacada' : '#sol-living';
    tour.querySelector('.back').href='#'+room;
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
