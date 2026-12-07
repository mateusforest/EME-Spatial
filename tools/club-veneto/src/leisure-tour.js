import {createWalk} from './tour-walk.js';
// Visita independente ao clube; somente os recursos desta cena são liberados ao sair.
export function createModel(T,surface,invalidate){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.08,140);
  const batches=new Map(),materials=new Map(),geometries=[];
  function material(key,options){
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial(options||{color:key,roughness:.78}));
    return materials.get(key);
  }
  function add(g,key){
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(g);
  }
  function box(x,y,z,w,h,d,key,angle=0){
    const g=new T.BoxGeometry(w,h,d);if(angle)g.rotateX(angle);g.translate(x,y,z);add(g,key);
  }
  let seed=57;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const timber=['#a37959','#b48b67','#a98260','#997354'];
  const wood=T.canvasTex(256,(ctx,n)=>{
    ctx.fillStyle='#ece3d6';ctx.fillRect(0,0,n,n);
    for(let i=0;i<450;i++){const y=rand()*n,x=rand()*n;
      ctx.strokeStyle='rgba(86,56,35,'+(.05+rand()*.14)+')';ctx.beginPath();ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x+40,y+rand()*4-2,x+90,y);ctx.stroke();}
  });
  for(const c of timber)material(c,{color:c,map:wood,bumpMap:wood,bumpScale:.002,roughness:.66});
  const blocked=[];
  const block=(x,z,w,d)=>blocked.push([x-w/2-.19,x+w/2+.19,z-d/2-.19,z+d/2+.19]);
  // Four strips leave the swimming basin below grade.
  for(const [x,z,w,d] of [[-80,0,143,300],[80,0,143,300],[0,-85.25,17,129.5],[0,79,17,142]])
    box(x,-.18,z,w,.32,d,'#899976');
  box(11,-.008,-2,5.5,.026,36,'#adaba0');
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,r=88+7*Math.cos(3*a);
    const hill=new T.SphereGeometry(1,16,8);
    hill.scale(27,4+3*Math.sin(a*2)**2,23);hill.translate(r*Math.sin(a),-1,r*Math.cos(a));
    add(hill,i%2?'#81937d':'#8a9c85');
  }
  // Calçamento contínuo ao redor do tanque; o fundo da piscina fica abaixo do deck.
  for(const [x,z,w,d] of [[-5.8,-.2,5.4,11.6],[6.2,-.2,4.6,11.6],[0,6.8,17,2.4],[0,-13.25,17,14.5]]){
    box(x,.01,z,w,.20,d,'#b9b5a7');
  }
  const pool={x:.40,z:-.42,w:6.9,d:8.05};
  const left=pool.x-pool.w/2,right=pool.x+pool.w/2,near=pool.z-pool.d/2,far=pool.z+pool.d/2;
  block(pool.x,pool.z,pool.w+.28,pool.d+.28);
  for(let i=0;i<73;i++){
    const z=-5.92+i*.16;
    for(const [a,b] of (z>near-.08 && z<far+.08?[[-5.28,left],[right,7.6]]:[[-5.28,7.6]])){
      const mid=(a+b)/2+(rand()-.5)*(b-a)*.45;
      for(const [l,r] of [[a,mid],[mid,b]])box((l+r)/2,.15,z,r-l-.009,.08,.154,timber[i%4]);
    }
  }
  for(const z of [near,far])for(let i=0;i<12;i++)
    box(left+(i+.5)*pool.w/12,.20,z,pool.w/12-.008,.14,.24,'#ded9cb');
  for(const x of [left,right])for(let i=0;i<14;i++)
    box(x,.20,near+(i+.5)*pool.d/14,.24,.14,pool.d/14-.008,'#ded9cb');
  const tile=T.canvasTex(256,(ctx,n)=>{
    ctx.fillStyle='#bfddd2';ctx.fillRect(0,0,n,n);
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const shade=Math.floor(rand()*16);ctx.fillStyle='rgb('+[103+shade,178+shade,173+shade]+')';
      ctx.fillRect(x*32+1,y*32+1,31,31);}
  });tile.repeat.set(5,6);
  material('liner',{map:tile,roughness:.47});
  box(pool.x,-1.16,pool.z,pool.w,.08,pool.d,'liner');
  for(const x of [left,right])box(x,-.51,pool.z,.12,1.35,pool.d,'liner');
  for(const z of [near,far])box(pool.x,-.51,z,pool.w,1.35,.12,'liner');
  for(let i=0;i<3;i++)box(left+.85,-.84+i*.26,far-.55+i*.22,1.46,.13,1.18-i*.32,'liner');
  const water=T.poolMaps(T.canvasTex);
  const base=T.Reflector.ReflectorShader;
  const shader={...base,uniforms:{...base.uniforms,ripples:{value:null},phase:{value:0},sunLevel:{value:1}},
    vertexShader:base.vertexShader.replace('void main()', 'varying vec2 waveUv; varying vec3 sight; void main()')
      .replace('vUv =','waveUv=uv; sight=cameraPosition-(modelMatrix*vec4(position,1.)).xyz; vUv ='),
    fragmentShader:base.fragmentShader.replace('void main()', 'varying vec2 waveUv; varying vec3 sight; uniform sampler2D ripples; uniform float phase; uniform float sunLevel; void main()')
      .replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',`
        vec2 a=texture2D(ripples,waveUv*vec2(3.,4.)+vec2(phase,0.)).rg-.5;
        vec2 b=texture2D(ripples,waveUv.yx*vec2(5.,4.)+vec2(0.,phase*.6)).gr-.5;
        vec2 ripple=a+b;
        vec3 reflected=texture2D(tDiffuse,clamp(vUv.xy/vUv.w+ripple*.022,.001,.999)).rgb;
        float fresnel=pow(1.-abs(normalize(sight).y),3.);
        vec3 turquoise=vec3(.075,.53,.48)*(.30+.70*sunLevel);
        gl_FragColor=vec4(mix(turquoise,reflected,.19+.78*fresnel),.46+.51*fresnel);` )};
  const surfaceWater=new T.Reflector(new T.PlaneGeometry(pool.w-.10,pool.d-.10),{shader,textureWidth:384,textureHeight:384,multisample:0});
  surfaceWater.material.uniforms.ripples.value=water.normalMap;
  surfaceWater.material.transparent=true;surfaceWater.material.depthWrite=false;
  surfaceWater.rotation.x=-Math.PI/2;surfaceWater.position.set(pool.x,.13,pool.z);scene.add(surfaceWater);
  for(const x of [-2.4,-.85,.70,2.25]){T.lounge(x,4.82,add);block(x,4.82,.76,1.94);}
  for(const z of [-2.9,2.0]){
    for(const dx of [-.19,0,.19])box(-4.66+dx,.67,z,.16,.08,2.72,'#b38a63');
    for(const dz of [-1.04,1.04])box(-4.66,.39,z+dz,.57,.54,.08,'#777d79');
    block(-4.66,z,.56,2.72);
  }
  // No aéreo, o eixo longo da quadra cruza o eixo salão–piscina–quadra.
  box(.55,.085,-11.0,13.9,.16,8.35,'#deccaa');
  for(const z of [-14.76,-7.24])box(.55,.176,z,13.25,.014,.055,'#faf7eb');
  for(const x of [-6.05,7.15])box(x,.176,-11,.055,.014,7.55,'#faf7eb');
  for(const z of [-15.0,-7.0])box(.55,1.24,z,.07,2.48,.07,'#58615a');
  for(let i=0;i<=48;i++)box(.55,1.91,-15+i/6,.012,.84,.012,'#696e66');
  for(let i=0;i<7;i++)box(.55,1.49+i*.14,-11,.012,.012,8,'#696e66');
  box(.55,2.34,-11,.04,.053,8.03,'#fff8ea');block(.55,-11,.07,8.1);
  box(-7,.10,.15,2,.15,10.7,'#81965d');
  for(const [x,z,s] of [[-7.15,-4,.76],[6.88,-5,.78]]){
    T.palmCrown(x,z,s,(g,c)=>{material(c,{color:c,roughness:.86,side:T.DoubleSide});add(g,c);},add,rand);
    block(x,z,.42,.42);
  }
  for(const z of [-1.7,2.6]){
    box(-6.96,.45,z,1.12,.11,.42,'#b95c4d');
    for(const x of [-7.34,-6.59])box(x,.27,z,.11,.3,.35,'#b69953');
    block(-6.96,z,1.12,.42);
  }
  // Coberturas das vagas atrás do jardim, na borda externa da área comum.
  for(let z=-15;z<12;z+=4.7){
    box(10.98,2.68,z,4.9,.105,4.66,'#c2c6c2');
    for(const x of [8.65,13.3])box(x,1.32,z+2.25,.07,2.64,.07,'#727d7d');
  }
  // Folhas agrupadas em ramos com recorte opaco: bordas irregulares sem ordenar transparências.
  const foliage=T.canvasTex(128,(ctx,n)=>{
    for(let j=0;j<12;j++){
      const a=j*2.39996,r=17+rand()*38;
      const x=64+Math.cos(a)*r,y=67+Math.sin(a)*r;
      ctx.strokeStyle='#746d49';ctx.lineWidth=1.7;
      ctx.beginPath();ctx.moveTo(64,86);ctx.quadraticCurveTo(x*.55+30,y+12,x,y);ctx.stroke();
      for(let k=0;k<20;k++){
        const t=rand(),lx=64+(x-64)*t+(rand()-.5)*22,ly=80+(y-80)*t+(rand()-.5)*19;
        ctx.fillStyle=['#94a774','#aebb83','#748958','#809964','#b5bf8e'][k%5];
        ctx.beginPath();ctx.ellipse(lx,ly,2.5+rand()*2.6,4+rand()*4,a+rand(),0,Math.PI*2);ctx.fill();
      }
    }
  });
  const greens=['#e4e0af','#ece8c3','#bfcdb3'];
  for(const tone of greens)material('leaf'+tone,{color:tone,map:foliage,alphaTest:.43,side:T.DoubleSide,roughness:.94});
  function spray(x,y,z,w,h,a,tone){
    const g=new T.PlaneGeometry(w,h);
    g.rotateX((rand()-.5)*.65);g.rotateY(a);g.translate(x,y,z);add(g,'leaf'+tone);
  }
  function branch(x,y,z,length,radius,tilt,angle){
    const g=new T.CylinderGeometry(radius*.56,radius,length,7);
    g.translate(0,length/2,0);g.rotateZ(tilt);g.rotateY(angle);g.translate(x,y,z);add(g,'#72634b');
  }
  function tree(x,z,height){
    const trunk=height*.49;branch(x,0,z,trunk,height*.037,.07,1);
    for(let k=0;k<6;k++)spray(x+(rand()-.5)*height*.18,height*(.89+rand()*.13),z+(rand()-.5)*height*.15,
      height*.68,height*.61,k*Math.PI/6,greens[k%3]);
    for(let j=0;j<7;j++){
      const a=j*2.39996+rand()*.3,reach=(.16+rand()*.13)*height,y=height*(.62+rand()*.21);
      branch(x,trunk*.68,z,height*.39,height*.017,-.72,a);
      const cx=x+Math.cos(a)*reach,cz=z-Math.sin(a)*reach;
      for(let k=0;k<5;k++)spray(cx+(rand()-.5)*.5,y+(rand()-.5)*.65,cz+(rand()-.5)*.5,
        height*.63,height*.63,a+k*Math.PI/5,greens[(k+j)%3]);
    }
  }
  // Cerca viva na divisa das vagas, com massa interna e ramagem nas duas faces.
  box(7.89,.22,-7.2,.25,.40,24.5,'#526d46');
  for(let j=0;j<126;j++){
    const z=5.15-j*.196;
    spray(7.65+rand()*.22,.63+rand()*.19,z,1.1,1.23,Math.PI*.5+(rand()-.5),greens[j%3]);
    spray(8.06,.69,z,1,1.1,Math.PI*.48+rand()*.6,greens[(j+1)%3]);
  }
  function rosette(x,z,size){
    for(let k=0;k<15;k++){
      const a=k*2.39996,h=size*(.52+rand()*.60),length=size*(.40+rand()*.72);
      const g=new T.PlaneGeometry(1,1,2,6),pos=g.attributes.position;
      for(let v=0;v<pos.count;v++){
        const t=pos.getY(v)+.5,across=pos.getX(v);
        pos.setXYZ(v,across*size*.24*(.07+Math.sin(Math.PI*t)**.72),
          h*(1.85*t-1.12*t*t)+.042*(1-2*Math.abs(across))*Math.sin(Math.PI*t),length*t*t);
      }
      g.computeVertexNormals();g.rotateY(a);g.translate(x,.16,z);
      const key=['#749467','#8ba46a','#607f59'][k%3];
      material(key,{color:key,side:T.DoubleSide,roughness:.82});add(g,key);
    }
  }
  box(-7.38,.105,-11.3,1.1,.19,7.4,'#6d7750');block(-7.38,-11.3,1.1,7.4);
  for(let i=0;i<8;i++)rosette(-7.38+(rand()-.5)*.18,-14.5+i*.88,.42+rand()*.22);
  for(let i=0;i<34;i++){
    const x=-7.38+(rand()-.5)*.72,z=-14.5+rand()*6.25,h=.39+rand()*.27;
    box(x,h*.5+.14,z,.016,h,.016,'#839265');
    for(let k=0;k<4;k++){
      const flower=new T.SphereGeometry(.041,6,4);flower.scale(.8,1,.8);
      flower.translate(x+.025*Math.sin(k*2),h+.12+k*.044,z+.018*Math.cos(k*2));add(flower,i%2?'#c4a6c2':'#ded3cb');
    }
  }
  for(const z of [-4.4,-3.7,4.3])rosette(-7.53,z,.40);
  // Salão de dois pavimentos com caixilhos contínuos voltados para a piscina.
  box(0,.045,10.20,14.4,.14,5.25,'#c5b8a3');
  for(const x of [-7.14,7.14])box(x,1.70,10.20,.12,3.22,5.25,'#e1d9c9');
  box(0,1.70,12.76,14.4,3.22,.14,'#e2d9c9');
  material('hallGlass',{color:0xb8d4d1,transparent:true,opacity:.19,roughness:.16,depthWrite:false});
  for(const [l,r] of [[-7.08,2.64],[4.64,7.08]]){
    const n=Math.ceil((r-l)/1.55),width=(r-l)/n;
    for(let i=0;i<n;i++){
      const x=l+i*width;
      box(x,1.68,7.60,.04,3.12,.08,'#444c49');
      box(x+width/2,1.68,7.60,width-.035,3.06,.026,'hallGlass');
    }
    box(r,1.68,7.60,.04,3.12,.08,'#444c49');
  }
  function disk(x,y,z,r,h,key){
    const g=new T.CylinderGeometry(r,r,h,32);g.translate(x,y,z);add(g,key);
  }
  for(const [x,z] of [[-4.65,9.7],[-1.45,9.7],[1.70,10.64]]){
    disk(x,.90,z,.66,.065,timber[1]);disk(x,.49,z,.10,.76,'#535450');
    disk(x,.15,z,.32,.055,'#535450');
    for(const side of [-1,1]){
      const cx=x+side*.84;
      box(cx,.57,z,.46,.10,.45,'#9f8c71');
      box(cx+side*.20,.80,z,.06,.45,.45,timber[2]);
      for(const dx of [-.15,.15])for(const dz of [-.15,.15])box(cx+dx,.33,z+dz,.033,.43,.033,'#514e45');
    }
    block(x,z,2.28,1.35);
    disk(x,2.98,z,.016,.55,'#665c50');disk(x,2.67,z,.26,.09,'#ba9a71');
    disk(x,2.617,z,.23,.012,'lamp');
  }
  material('lamp',{color:0xffe9c1,emissive:0xffce84,emissiveIntensity:.75});
  box(-3,.56,12.32,5.75,.9,.66,timber[0]);box(-3,1.04,12.32,5.86,.075,.74,'#e4d9c8');
  block(-3,12.32,5.86,.74);
  for(const y of [1.54,2.02])box(-3,y,12.55,4.7,.04,.32,timber[1]);
  for(let i=0;i<8;i++)disk(-4.8+i*.15,1.64,12.54,.046,.16,'#e3d9be');
  const hallLight=new T.PointLight(0xffdcab,32,18,1.5);
  hallLight.position.set(-1,2.88,10.4);scene.add(hallLight);
  box(-2.3,4.84,10.2,9.8,3.02,5.25,'#a8a396');
  for(const [x,y,w] of [[0,3.34,14.9],[-2.3,6.44,10.3]])box(x,y,10.1,w,.17,5.75,'#e4dfd2');
  for(const [x,y,count] of [[-6.72,4.86,6]]){
    for(let i=0;i<count;i++)box(x+i*1.45+.65,y,7.55,1.40,2.48,.065,i%3?'#536864':'#687975');
  }
  for(let i=0;i<15;i++)box(6.34,.18+i*.213,6.04+i*.30,1.42,.12,.36,'#cecabe');
  for(let i=0;i<18;i++)box(2.75+i*.24,3.92,7.38,.052,1.02,.06,'#cfc9b9');
  // Copas ao longe dão profundidade além do muro do clube.
  for(let i=0;i<32;i++){
    const a=i*2.39996,r=29+rand()*12;
    tree(r*Math.sin(a),r*Math.cos(a),4.5+rand()*4.3);
  }
  box(0,1.13,-21.55,18,2.26,.16,'#898d89');
  box(-8.16,1.1,-3,.16,2.20,37,'#939591');
  for(const [key,parts] of batches){
    const normalized=parts.map(g=>g.index?g.toNonIndexed():g);
    const geometry=T.mergeGeometries(normalized);geometries.push(geometry);
    const mesh=new T.Mesh(geometry,material(key));mesh.receiveShadow=true;mesh.castShadow=key!=='hallGlass' && !key.startsWith('leaf');scene.add(mesh);
    for(const g of new Set([...parts,...normalized]))g.dispose();
  }
  batches.clear();
  const sky=new T.HemisphereLight(0xfff7e4,0xa09b85,1.4),sun=new T.DirectionalLight(0xffefdb,1.5);
  scene.add(sky,sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-26,right:26,top:27,bottom:-27,near:.5,far:95});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.024;
  scene.background=new T.Color();scene.fog=new T.Fog(0xb8cad0,32,116);let dirty=true;
  block(6.34,8.14,1.42,4.56);
  const eye=1.79;
  const views=[[[5.65,eye,-5.45],[-.25,.48,.8],66],[[-5.77,eye,4.7],[.8,.49,-.9],66],
    [[6.64,eye,-15.72],[-1.1,.86,-10.2],68],[[3.61,eye,9.16],[-2.8,1.18,10.85],70]];
  const navigation=createWalk(T,surface,scene,camera,invalidate,{views,bounds:[-8,7.6,-18.5,12.8],step:.23,floorMax:.23,
    free:(x,z)=>x>-7.92 && x<7.41 && z>-18.4 &&
      (z<7.36 || (x>2.86 && x<4.42 && z<8.0) || (z>7.83 && z<12.47 && x>-6.90 && x<6.9)) &&
      !blocked.some(([l,r,b,t])=>x>l && x<r && z>b && z<t)});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let timer,reflectionDirty=true;
  const lastView=camera.matrixWorld.clone(),lastProjection=camera.projectionMatrix.clone();
  const reflect=surfaceWater.onBeforeRender;
  surfaceWater.onBeforeRender=function(renderer,scene,eye,...rest){
    if(!reflectionDirty && lastView.equals(eye.matrixWorld) && lastProjection.equals(eye.projectionMatrix))return;
    reflect.call(this,renderer,scene,eye,...rest);
    lastView.copy(eye.matrixWorld);lastProjection.copy(eye.projectionMatrix);reflectionDirty=false;
  };
  function solar(dir,elevation){
    const daylight=T.MathUtils.smoothstep(elevation,-5,18);
    scene.background.setRGB(.025+.51*daylight,.04+.65*daylight,.09+.74*daylight);
    scene.fog.color.copy(scene.background);
    surfaceWater.material.uniforms.sunLevel.value=daylight;
    sky.intensity=.4+daylight;sun.intensity=1.64*T.MathUtils.smoothstep(elevation,0,16);
    sun.position.copy(dir).multiplyScalar(44);dirty=true;reflectionDirty=true;invalidate();
  }
  navigation.room(0);
  return {room:navigation.room,solar,draw(renderer){
    navigation.update();
    if(!reduced.matches){surfaceWater.material.uniforms.phase.value=(performance.now()*.000014)%10;
      clearTimeout(timer);timer=setTimeout(invalidate,90);}
    const c=renderer.domElement;camera.aspect=c.clientWidth/c.clientHeight;camera.updateProjectionMatrix();
    if(dirty){renderer.shadowMap.needsUpdate=true;dirty=false;}renderer.render(scene,camera);
  },dispose(){clearTimeout(timer);navigation.dispose();surfaceWater.geometry.dispose();surfaceWater.dispose();wood.dispose();tile.dispose();foliage.dispose();sun.shadow.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());Object.values(water).forEach(tx=>tx.dispose());scene.clear();}};
}
