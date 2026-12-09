import {supabase,openVisit} from './session.js';
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createHouse} from './casa.js';
const $ = id => document.getElementById(id);
const stage = $('stage'), status = $('status'), start = $('start');
const logout = $('logout');
logout.onclick = async () => {
  logout.disabled = true;
  try {
    const clear = await fetch('/sessao-visita',{method:'DELETE'});
    if (!clear.ok) throw Error();
    const result = await supabase.auth.signOut({scope:'local'});
    if (result.error) throw result.error;
    location.replace('/conta-visita/');
  } catch { logout.disabled=false; status.textContent='Não foi possível sair. Tente novamente.'; }
};
supabase?.auth.onAuthStateChange((event, session)=>{
  if (event==='SIGNED_OUT' || (event==='INITIAL_SESSION' && !session)) {
    void fetch('/sessao-visita',{method:'DELETE'}).finally(()=>location.replace('/conta-visita/'));
  } else if (event==='TOKEN_REFRESHED' && session) {
    void openVisit(session).catch(()=>location.replace('/conta-visita/'));
  }
});
const steps = [...$('steps').children];
const appleLink = $('apple-ar');
const quickLook = appleLink.relList.supports('ar') &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
if (quickLook) {
  appleLink.hidden = false;
  $('apple-mini').hidden = false;
  start.hidden = true;
  $('placement').textContent = 'Na sala, posicione a miniatura de 30 × 25 cm no chão. No terreno, escolha a casa em tamanho real, de 6 × 5 m. Na câmera do iPhone ou iPad, a iluminação acompanha o ambiente.';

}
const wood = $('wood'), fabric = $('fabric');
const studio = $('studio');
const studioHome = studio.parentElement;
const openingIds = ['doorOpen','frontOpen','sideOpen'];
const appleLinks = [appleLink,$('apple-mini')];
let applyToHouse, prepareApple;
function choices() {
  return Object.fromEntries([
    ...openingIds.map(id=>[id,Number($(id).checked)]),
    ['seating',$('seating').value], ['table',$('table').value]
  ]);
}
function updateSelection() {
  const variant = wood.value === 'freijo' && fabric.value === 'linho' ? '' : '-' + wood.value + '-' + fabric.value;
  const urls = ['casa','casa-miniatura'].map(name=>'/visita-modelos/'+name+variant+'.usdz?v=7#allowsContentScaling=0');
  applyToHouse?.(wood.value,fabric.value);
  if (quickLook && prepareApple) prepareApple(choices(),urls);
  else appleLinks.forEach((link,i)=>link.href=urls[i]);
}
for (const id of ['wood','fabric','table','seating',...openingIds]) $(id).addEventListener('change',updateSelection);
window.addEventListener('pageshow',updateSelection);
function init() {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  stage.append(renderer.domElement);
  const manager = new T.LoadingManager();
  let textureError = false;
  const loaded = new Promise(resolve=>{manager.onLoad=resolve;});
  manager.onError = ()=>{textureError=true;};
  const loader = new T.TextureLoader(manager);
  const textures = {};
  for (const name of ['freijo','cal','calcario','linho','tapete','nogueira','bucle','travertino','travertino-normal']) {
    const texture = loader.load(new URL(`./materiais/${name}.jpg`,import.meta.url).href);
    texture.userData.mimeType = 'image/jpeg';
    texture.colorSpace = name.endsWith('-normal') ? T.NoColorSpace : T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
    textures[name] = texture;
  }
  const scene = new T.Scene(), house = createHouse(textures);
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room,.04).texture;
  scene.environmentIntensity = .55;
  room.dispose(); pmrem.dispose();
  applyToHouse = house.userData.applyFinishes;
  if (quickLook) {
    let revision=0, timer, activeUrls=[];
    const release = urls=>urls.forEach(url=>URL.revokeObjectURL(url));
    prepareApple = (config,defaults)=>{
      const version=++revision;
      clearTimeout(timer);
      release(activeUrls);
      activeUrls=[];
      const custom = !config.doorOpen || config.frontOpen || config.sideOpen || config.seating!=='sofa' || config.table!=='oak';
      appleLinks.forEach((link,i)=>{
        if(custom) {link.removeAttribute('href');link.setAttribute('aria-disabled','true');}
        else {link.href=defaults[i];link.removeAttribute('aria-disabled');}
      });
      status.textContent = custom ? 'Preparando a casa com suas escolhas…' : '';
      if(!custom) return;
      timer=setTimeout(async()=>{
        const urls=[];
        try {
          await loaded;
          if(version!==revision) return;
          if(textureError) throw Error();
          const {USDZExporter} = await import('three/addons/exporters/USDZExporter.js');
          const model=createHouse(textures), exportScene=new T.Scene();
          model.userData.applyFinishes(wood.value,fabric.value);
          model.userData.configure(config);
          exportScene.add(model);
          try {
            for(const scale of [1,.05]) {
              if(version!==revision) return;
              model.scale.setScalar(scale);
              exportScene.updateMatrixWorld(true);
              const bytes=await new USDZExporter().parseAsync(exportScene,{quickLookCompatible:true,maxTextureSize:1024});
              urls.push(URL.createObjectURL(new Blob([bytes],{type:'model/vnd.usdz+zip'})));
            }
            if(version!==revision) return;
            activeUrls=urls.splice(0);
            appleLinks.forEach((link,i)=>{link.href=activeUrls[i]+'#allowsContentScaling=0';link.removeAttribute('aria-disabled');});
            status.textContent='Modelo pronto para abrir na câmera.';
          } finally {
            release(urls);
            model.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();});
          }
        } catch {
          if(version===revision) status.textContent='Falha ao preparar a casa. Altere uma opção para tentar novamente.';
        }
      },180);
    };
  }
  updateSelection();
  const sky = new T.Color(0xe7e8df);
  scene.background = sky;
  const ground = new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshStandardMaterial({color:0x9da68f}));
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -.105;
  const path = new T.Mesh(new T.BoxGeometry(1.35,.04,6),new T.MeshStandardMaterial({color:0xd3cbb9}));
  path.position.set(2.3,-.06,2.95);
  scene.add(house,ground,path,new T.HemisphereLight(0xfffae9,0xc3b7a1,1.35));
  const sun = new T.DirectionalLight(0xffe9cc,2.28);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.2,far:32});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.018;
  house.traverse(object=>{if(object.isMesh && !object.material.transparent){object.castShadow=true;object.receiveShadow=true;}});
  ground.receiveShadow=path.receiveShadow=true;
  sun.position.set(-4,8,6);
  const lightRig = new T.Group();
  scene.add(lightRig);
  lightRig.add(sun,sun.target);
  sun.target.position.set(3,0,-2.5);
  const solarPresets = [...$('solar-presets').children];
  for (const preset of solarPresets) {
    preset.onclick = () => {
      $('az').value = preset.dataset.az;
      $('alt').value = preset.dataset.alt;
      sunlight();
    };
  }
  function sunlight() {
    const degrees=T.MathUtils.degToRad;
    const az=Number($('az').value), alt=Number($('alt').value);
    const radius=12*Math.cos(degrees(alt));
    sun.position.set(3+radius*Math.sin(degrees(az)),12*Math.sin(degrees(alt)),-2.5+radius*Math.cos(degrees(az)));
    sun.color.set(0xffc190).lerp(new T.Color(0xfff4e3),Math.min(1,alt/55));
    $('az-value').value=az+'°';
    $('alt-value').value=alt+'°';
    for (const preset of solarPresets) {
      preset.setAttribute('aria-pressed',String(Number(preset.dataset.az)===az && Number(preset.dataset.alt)===alt));
    }
  }
  $('az').oninput=$('alt').oninput=sunlight;
  sunlight();
  const camera = new T.PerspectiveCamera(58,1,.025,180);
  const views = [
    [[7.2,1.98,5.9],[3.0,1.57,-.85]],
    [[2.50,1.58,1.55],[2.18,1.53,-2.35]],
    [[2.3,1.6,-1.25],[4.25,1,-3.85]]
  ];
  let view = 0, session = null, hitSource = null, left = null, placed = false;
  let orbitAngle = 0, drag = null;
  const center = new T.Vector3(3,1.57,-2.5);
  const vertical = new T.Vector3(0,1,0);
  function rotateBy(radians) {
    if (view !== 0 || session) return;
    orbitAngle = (orbitAngle+radians) % (2*Math.PI);
    preview();
  }
  $('orbit-left').onclick = () => rotateBy(-Math.PI/8);
  $('orbit-right').onclick = () => rotateBy(Math.PI/8);
  stage.addEventListener('pointerdown',event=>{
    if(view!==0 || session || !event.isPrimary || event.button!==0) return;
    drag = {id:event.pointerId,x:event.clientX};
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId) return;
    rotateBy((drag.x-event.clientX)*Math.PI*2/Math.max(320,stage.clientWidth));
    drag.x=event.clientX;
  });
  stage.addEventListener('lostpointercapture',()=>{drag=null;});
  function preview() {
    camera.position.fromArray(views[view][0]);
    if(view===0 && camera.aspect<1.25) {
      const target = new T.Vector3(...views[0][1]);
      camera.position.sub(target).multiplyScalar(1.25/Math.max(.55,camera.aspect)).add(target);
    }
    if(view===0) {
      camera.position.sub(center).applyAxisAngle(vertical,orbitAngle).add(center);
      const target = new T.Vector3(...views[0][1]).sub(center).applyAxisAngle(vertical,orbitAngle).add(center);
      camera.lookAt(target);
    } else camera.lookAt(...views[view][1]);
    $('orbit-tools').hidden = view!==0;
    stage.classList.toggle('can-orbit',view===0);
    steps.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===view)));
  }
  steps.forEach((button,i)=>button.onclick=()=>{view=i;orbitAngle=0;preview()});
  function resize() {
    if(session) return;
    renderer.setSize(stage.clientWidth,stage.clientHeight,false);
    camera.aspect = stage.clientWidth/stage.clientHeight;
    camera.updateProjectionMatrix();
    preview();
  }
  new ResizeObserver(resize).observe(stage);
  resize(); preview();
  const aim = new T.Mesh(new T.RingGeometry(.06,.085,36).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x55ffbf,side:T.DoubleSide}));
  aim.visible = false; scene.add(aim);
  function closeStudio() {
    studioHome.append(studio);
    $('customize').setAttribute('aria-expanded','false');
  }
  $('customize').onclick=()=>{
    if(studio.parentElement===$('panel')) closeStudio();
    else {
      $('panel').append(studio);
      $('customize').setAttribute('aria-expanded','true');
    }
  };
  function reset() {
    closeStudio();
    $('customize').hidden=true;
    left=null; placed=false; house.visible=false; aim.visible=false;
    $('confirm').hidden=false; $('confirm').disabled=true;
    $('guide').textContent='Mire no chão, no canto esquerdo da fachada visto da rua.';
  }
  $('reset').onclick=reset;
  $('confirm').onclick=()=>{
    if(!aim.visible || placed) return;
    if(!left) {
      left=aim.position.clone();
      $('guide').textContent='Agora marque o canto direito, a 6 m do primeiro.';
      return;
    }
    const dx=aim.position.x-left.x, dz=aim.position.z-left.z;
    const distance=Math.hypot(dx,dz);
    if(Math.abs(distance-6)>.3 || Math.abs(aim.position.y-left.y)>.2) {
      $('guide').textContent='Distância medida: '+distance.toFixed(2)+' m. Confira o canto direito no mesmo nível, a 6 m.';
      return;
    }
    house.position.copy(left); house.rotation.y=Math.atan2(-dz,dx);
    lightRig.position.copy(house.position);lightRig.rotation.copy(house.rotation);
    $('customize').hidden=false;
    house.visible=true; placed=true; aim.visible=false;
    $('confirm').hidden=true; $('guide').textContent='Casa posicionada. Caminhe pela entrada até a sala.';
  };
  // Keep the hit-test source alive for recalibration throughout the visit.
  $('exit').onclick=()=>session?.end();
  $('overlay').addEventListener('beforexrselect',e=>e.preventDefault());
  const ready='No terreno, autorize a câmera para iniciar.';
  function finish() {
    hitSource?.cancel(); hitSource=null; session=null; placed=false; left=null;
    scene.background=sky; ground.visible=path.visible=house.visible=true; aim.visible=false;
    closeStudio();lightRig.position.set(0,0,0);lightRig.rotation.set(0,0,0);
    house.position.set(0,0,0); house.rotation.y=0; $('panel').hidden=true;
    start.disabled=false; status.textContent=ready; preview(); resize();
  }
  start.onclick=async()=>{
    start.disabled=true;
    try {
      session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','dom-overlay'],domOverlay:{root:$('overlay')}});
      session.addEventListener('end',finish,{once:true});
      await renderer.xr.setSession(session);
      hitSource=await session.requestHitTestSource({space:await session.requestReferenceSpace('viewer')});
      scene.background=null; renderer.setClearColor(0x000000,0);
      ground.visible=path.visible=false; camera.position.set(0,0,0); camera.quaternion.identity();
      $('panel').hidden=false; reset();
    } catch(error) {
      if(session) await session.end().catch(()=>{});
      start.disabled=false; status.textContent=error.name==='NotAllowedError'?'Acesso à câmera cancelado. Você pode tentar novamente.':'O aparelho não conseguiu iniciar a visita. A prévia continua disponível.';
    }
  };
  const current=choices(), reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let target=choices(), previousTime=0;
  studio.addEventListener('change',()=>{target=choices();});
  window.addEventListener('pageshow',()=>{target=choices();sunlight();});
  renderer.setAnimationLoop((time,frame)=>{
    const blend=reducedMotion.matches ? 1 : 1-Math.exp(-12*Math.min(.1,(time-previousTime)/1000));
    previousTime=time;
    for(const id of openingIds) current[id]=T.MathUtils.lerp(current[id],target[id],blend);
    current.seating=target.seating;current.table=target.table;
    house.userData.configure(current);
    if(frame && hitSource && !placed) {
      const ref=renderer.xr.getReferenceSpace();
      const pose=ref && frame.getHitTestResults(hitSource)[0]?.getPose(ref);
      aim.visible=Boolean(pose && pose.transform.matrix[5]>.92);
      if(aim.visible) aim.position.copy(pose.transform.position);
      $('confirm').disabled=!aim.visible;
    }
    renderer.render(scene,camera);
  });
  async function check() {
    let supported=false;
    try { supported=await navigator.xr?.isSessionSupported('immersive-ar'); } catch {}
    start.disabled=!supported;
    if (!supported) {
      start.hidden=true;
      $('placement').textContent='Abra este link no celular compatível com realidade aumentada para posicionar a casa no terreno.';
      status.textContent='';
    }
  }
  if (!quickLook) check();
}
try { init(); } catch {
  $('orbit-tools').hidden=true;
  studio.hidden=true;
  steps.forEach(button=>button.disabled=true);
  stage.textContent='A prévia 3D está indisponível neste navegador.';
  if (!quickLook) status.textContent='O navegador não conseguiu iniciar a visualização 3D.';
}