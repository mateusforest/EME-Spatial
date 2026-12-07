import {createWalk} from './tour-walk.js';
// Cena exclusiva do decorado. O motor e o contexto WebGL pertencem ao visualizador principal.
export function createModel(T, surface, invalidate) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(65,1,.035,45);
  scene.background = new T.Color('#d4e2e4');
  const materials = new Map(), geometries = new Map(), batches = new Map();
  const obstacles = [];
  let zone = "";
  const matrix = new T.Object3D();
  function finishTexture(textile) {
    const c=document.createElement('canvas');c.width=c.height=128;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#faf8f5';ctx.fillRect(0,0,128,128);
    for(let i=0;i<128;i++) {
      const phase=Math.sin(i*2.37)*3;
      ctx.strokeStyle=textile ? (i%2?'#ddd9d2':'#eeeae4') : '#e6dccf';
      ctx.lineWidth=textile?.6:.85;
      ctx.beginPath();ctx.moveTo(0,i);ctx.bezierCurveTo(36,i+phase,90,i-phase,128,i);ctx.stroke();
      if(textile && i%2===0){ctx.fillStyle='#ebe6dd';ctx.fillRect(i,0,.6,128);}
    }
    const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);return t;
  }
  const fabric=finishTexture(true),grain=finishTexture(false);
  // Veios contínuos sobre a pedra e trama radial dos discos de fibra.
  function surfaceMap(draw) {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    draw(canvas.getContext('2d'),256);
    return new T.CanvasTexture(canvas);
  }
  const marble=surfaceMap((ctx,n)=>{
    ctx.fillStyle='#f4f0e9';ctx.fillRect(0,0,n,n);
    for(let i=0;i<13;i++){
      const x=(i*83)%305-35, y=(i*47)%255;
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+18,y-3,x+14,y+29,x+39,y+32);
      ctx.bezierCurveTo(x+57,y+36,x+53,y+48,x+80,y+63);
      ctx.strokeStyle=i%3?'#d6d1c9':'#bcb7b0';ctx.lineWidth=i%3?.65:1.05;ctx.stroke();
    }
  });
  const weave=surfaceMap((ctx,n)=>{
    ctx.fillStyle='#dec8a3';ctx.fillRect(0,0,n,n);
    for(let r=2;r<n*.73;r+=2.4){
      ctx.beginPath();ctx.arc(n/2,n/2,r,0,Math.PI*2);ctx.strokeStyle=r%5<2?'#af966e':'#c4aa80';ctx.lineWidth=1;ctx.stroke();
    }
  });
  let alive=true;
  // As amostras da pedra, tecido, parede e fibras vêm das imagens do decorado.
  function loadSample(texture,name,repeatX=1,repeatY=1) {
    const image=new Image();
    image.onload=()=>{
      if(!alive)return;
      if(name==='parede'){
        const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
        const ctx=c.getContext('2d');ctx.drawImage(image,0,0);ctx.fillStyle='rgba(239,234,227,.7)';ctx.fillRect(0,0,c.width,c.height);texture.image=c;
      } else texture.image=image;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.repeat.set(repeatX,repeatY);texture.needsUpdate=true;probeDirty=true;invalidate();
    };
    image.src='/assets/club-veneto/materiais-modelo/'+name+'.webp';
  }
  const wallTexture=surfaceMap(ctx=>{ctx.fillStyle='#ece4db';ctx.fillRect(0,0,256,256);});
  const outlook=surfaceMap(ctx=>{ctx.fillStyle='#d1e2e7';ctx.fillRect(0,0,256,256);});
  loadSample(fabric,'tecido',1.4,1.1);loadSample(marble,'pedra');loadSample(weave,'fibra',3,3);
  loadSample(wallTexture,'parede',2,1);loadSample(outlook,'vista');
  // Reflexos largos da janela e das paredes, próprios da iluminação do interior.
  const reflection=surfaceMap((ctx,n)=>{
    const sky=ctx.createLinearGradient(0,0,0,n);
    sky.addColorStop(0,'#b4ada5');sky.addColorStop(.45,'#9a8f80');sky.addColorStop(1,'#5d564e');
    ctx.fillStyle=sky;ctx.fillRect(0,0,n,n);
    ctx.fillStyle='#fffcf3';ctx.fillRect(26,73,53,70);ctx.fillRect(82,73,43,70);
    ctx.fillStyle='#48433e';ctx.fillRect(157,83,31,100);
  });
  reflection.mapping=T.EquirectangularReflectionMapping;
  scene.environment=reflection;scene.environmentIntensity=.52;
  function paddedGeometry(loose, foldDepth=1) {
    const g=new T.BoxGeometry(1,1,1,30,20,24);
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const across=Math.max(0,1-4*x*x), high=Math.max(0,1-4*y*y), deep=Math.max(0,1-4*z*z);
      if(loose) {
        const loft=Math.pow(across*high,.58);
        const base=Math.max(0,-2*y), rim=Math.max(0,2*y);
        const sag=rim*rim*(.075*across+.035*(x+.5));
        // Arredonda o contorno da costura, mantendo o enchimento e as dobras no centro.
        const dx=x-T.MathUtils.clamp(x,-.32,.32), dy=y-T.MathUtils.clamp(y,-.32,.32);
        const rounding=1-Math.max(Math.abs(dx),Math.abs(dy))/(Math.hypot(dx,dy)||1);
        const pinch=Math.exp(-95*(x+.36*y-.21)**2);
        const tuck=Math.sin(26*x+10*y)*Math.exp(-10*Math.abs(y+.29));
        const foldAxis=x-.55*y+.11+.16*y*y;
        const valley=Math.exp(-180*foldAxis*foldAxis);
        const ridge=Math.exp(-125*(foldAxis-.105)**2);
        const folds=foldDepth*high*(.26*ridge-.48*valley)*across;
        const fullness=.21+1.55*loft-.19*high*pinch+.12*tuck*across+folds;
        pos.setXYZ(i,
          (x-dx*rounding)*(1+.07*base-.045*high)+.022*rim*rim,
          y-dy*rounding-sag+.055*base*base+.026*Math.sin(8*x)*base,
          z*fullness+.18*base*base-.10*rim*rim);

      } else {
        // Project the grid onto a rounded core, then compress the upholstery under load.
        const clamp=v=>Math.max(-.32,Math.min(.32,v));
        const cx=clamp(x),cy=clamp(y),cz=clamp(z);
        const r=.18/Math.hypot(x-cx,y-cy,z-cz);
        const folds=.016*Math.sin(36*x+6*z)*Math.exp(-13*Math.abs(z-.33))*across;
        const crown=.09*across*deep-.052*Math.exp(-15*(x*x+(z+.09)**2));
        pos.setXYZ(i,cx+(x-cx)*r,cy+(y-cy)*r+Math.max(0,2*y)*(crown+folds),cz+(z-cz)*r+.045*z*across*high);
      }
    }
    g.computeVertexNormals();return g;
  }
  const tiles=surfaceMap((ctx,n)=>{
    ctx.fillStyle='#d8d3cc';ctx.fillRect(0,0,n,n);
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){
      const shade=229+Math.round(4*Math.sin(x*21+y*9));
      ctx.fillStyle='rgb('+[shade,shade-2,shade-5]+')';ctx.fillRect(x*64+1,y*64+1,63,63);
    }
  });
  const wallpaper=surfaceMap((ctx,n)=>{
    ctx.fillStyle='#f2e9e2';ctx.fillRect(0,0,n,n);
    for(let i=0;i<10;i++){
      const x=(i*97)%n,y=(i*79)%n,tilt=Math.sin(i*7)*.6;
      ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
      ctx.strokeStyle='#b8b09f';ctx.beginPath();ctx.moveTo(0,30);ctx.quadraticCurveTo(1,8,5,-18);ctx.stroke();
      for(let k=0;k<6;k++){const side=k%2?1:-1;ctx.fillStyle=['#bec3af','#d2b8a6','#cdc4ae'][i%3];
        ctx.beginPath();ctx.ellipse(3+side*4,19-k*6,3,6,side*.65,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    }
  });
  wallpaper.wrapS=wallpaper.wrapT=T.RepeatWrapping;wallpaper.repeat.set(4,2);
  const finishes={
    textile:{map:fabric,bumpMap:fabric,bumpScale:.004,roughness:.96},
    tile:{map:tiles,bumpMap:tiles,bumpScale:.005,roughness:.38},
    botanical:{map:wallpaper,roughness:.96},
    pane:{color:0xbddeed,transparent:true,opacity:.10,metalness:.18,roughness:.09,depthWrite:false},
    plaster:{map:wallTexture,roughness:.96},view:{map:outlook,emissiveMap:outlook,emissive:0xffffff,emissiveIntensity:.52,roughness:1},
    satin:{roughness:.43,metalness:.035},upholstery:{map:fabric,bumpMap:fabric,bumpScale:.011,roughness:.97},stone:{map:marble,roughness:.26}, wicker:{map:weave,roughness:.94},
    oven:{metalness:.85,roughness:.085,envMapIntensity:1.4}, brushed:{metalness:.77,roughness:.34}, glass:{metalness:.41,roughness:.24},
    tvBack:{roughness:.94,metalness:0,envMapIntensity:.12},enamel:{roughness:.34}, timber:{map:grain,roughness:.56}
  };
  function piece(shape,x,y,z,w,h,d,color,rx=0,rz=0,finish=null) {
    if(shape==='duvet' && !geometries.has(shape)){
      const g=new T.BoxGeometry(1,1,1,48,6,50),p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const drop=Math.pow(2*Math.abs(x),8)*.72+Math.pow(Math.max(0,2*z),8)*.36;
        p.setY(i,y-drop+.105*Math.sin(x*16+z*11)+.05*Math.cos(z*29-x*9));
      }
      g.computeVertexNormals();geometries.set(shape,g);
    }
    if (!geometries.has(shape)) geometries.set(shape, shape==='pillow'||shape==='foldedPillow'||shape==='seat' ? paddedGeometry(shape!=='seat',shape==='foldedPillow'?1.8:1) : shape==='edge' ? new T.RoundedBoxGeometry(1,1,1,2,.012) : shape==='soft' ? new T.RoundedBoxGeometry(1,1,1,2,.16) : shape==='box' ? new T.BoxGeometry(1,1,1) : shape==='round' ? new T.CylinderGeometry(.5,.5,1,28) : new T.SphereGeometry(.5,18,12));
    const matKey=color+':'+(finish || (shape==='soft'?'fabric':'matte'));
    if (!materials.has(matKey)) {
      const options=finish ? finishes[finish] : {map:shape==='soft'?fabric:['#ae8865','#bfae98'].includes(color)?grain:null};
      materials.set(matKey,new T.MeshStandardMaterial({color,roughness:.78,...options}));
    }
    const key=shape+matKey;
    if (!batches.has(key)) batches.set(key,{shape,matKey,instances:[]});
    let ry=0;
    if(zone==='kitchen'){x=3.27-x;z=11.72-z;ry=Math.PI;}
    
    if(zone==='sofa'){x+=.57;z-=2.89;}
    if(zone==='shelf'){x-=.58;z-=1.95;}
    if(zone==='suiteBed'){
      const localX=x;x=4.56+z;z=6.96-localX;ry=Math.PI/2;
    }
    const spanX=Math.abs(Math.cos(ry))*w+Math.abs(Math.sin(ry))*d;
    const spanZ=Math.abs(Math.sin(ry))*w+Math.abs(Math.cos(ry))*d;
    if(y+h/2>.20 && y-h/2<1.5) obstacles.push([x-spanX/2-.13,x+spanX/2+.13,z-spanZ/2-.13,z+spanZ/2+.13]);
    matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(rx,ry,rz);matrix.updateMatrix();
    batches.get(key).instances.push(matrix.matrix.clone());
  }
  const box=(...a)=>piece('box',...a), round=(...a)=>piece('round',...a), oval=(...a)=>piece('oval',...a);
  const cushion=(...a)=>piece('soft',...a);
  const door=(...a)=>piece('edge',...a,0,0,'satin');
  const seat=(x,y,z,w,h,d,c,rx=0,rz=0)=>piece('seat',x,y,z,w,h,d,c,rx,rz,'upholstery');
  const pillow=(x,y,z,w,h,d,c,rx,rz)=>piece('pillow',x,y,z,w,h,d,c,rx,rz,'upholstery');
  const plaster='#e7dfd4', oak='#ae8865', linen='#eae3d8', charcoal='#484647', steel='#aeb1af';
  // Contorno e divisórias com passagens entre a sala, os dormitórios e os banhos.
  box(3.55,-.07,4.1,7.1,.14,8.2,'#d9cfc1');box(3.55,2.82,4.1,7.1,.1,8.2,'#f6f2eb');
  box(0,1.4,4.1,.12,2.8,8.2,plaster);
  // Aberturas laterais do dormitório e basculantes altos na área dos boxes.
  let previous=0;
  for(const [start,end,sill,head] of [[.52,1.88,1.12,2.20],[2.92,3.63,1.88,2.38],[4.40,5.12,1.88,2.38]]){
    box(7.1,1.4,(previous+start)/2,.12,2.8,start-previous,plaster);
    const z=(start+end)/2,w=end-start;
    box(7.1,sill/2,z,.12,sill,w,plaster);box(7.1,(head+2.8)/2,z,.12,2.8-head,w,plaster);
    for(const h of [sill,head])box(7.1,h,z,.14,.038,w,'#a29e95');
    for(const edge of [start,z,end])box(7.10,(sill+head)/2,edge,.053,head-sill,.028,'#a29e95');
    box(7.115,(sill+head)/2,z,.009,head-sill,w,'#d4e4eb',0,0,'pane');
    previous=end;
  }
  box(7.1,1.4,(previous+8.2)/2,.12,2.8,8.2-previous,plaster);
  function wall(x0,x1,z0,z1) {box((x0+x1)/2,1.4,(z0+z1)/2,x1-x0,2.8,z1-z0,plaster);}
  function windowWall(z) {
    box(3.55,.43,z,7.1,.86,.12,plaster);box(3.55,2.60,z,7.1,.4,.12,plaster);
    for(const x of [.16,3.48,6.94]) box(x,1.62,z,.22,1.55,.15,plaster);
    for(const x of [1.8,5.25]) {
      box(x,.9,z,3.16,.074,.23,'#b1aaa0');
      for(const dx of [-1.55,0,1.55])box(x+dx,1.66,z,.034,1.50,.083,'#9f9990',0,0,'brushed');
      for(const dx of [-.78,.78])box(x+dx,1.66,z+.023,1.51,1.46,.008,'#ccdfec',0,0,'pane');
      box(x+.039,1.47,z-.046,.024,.13,.032,'#535958');
    }
  }
  // Fundo da sala e do quarto infantil. A janela social está na extremidade da cozinha.
  wall(0,7.1,0,.10);
  windowWall(8.2);
  // Entrada lateral da sala, representada fechada para limitar a visita ao apartamento.
  box(.082,1.06,.93,.055,2.12,.88,'#cec5b9');
  for(const z of [.47,1.39]) box(.11,1.08,z,.07,2.16,.043,'#e5ddd2');
  box(.11,2.15,.93,.07,.045,.96,'#e5ddd2');box(.15,1.02,1.23,.07,.035,.14,'#817c74');
  // A circulação íntima começa ao lado da chaise e segue por trás da cozinha.
  wall(3.20,3.30,0,2.42);
  wall(3.20,3.30,3.90,8.2);
  wall(4.18,7.10,2.42,2.52);
  wall(4.18,4.28,2.47,2.70);
  wall(4.18,4.28,3.55,5.55);
  wall(4.18,7.10,4.01,4.11);
  wall(4.18,4.70,5.49,5.59);
  wall(5.59,7.10,5.49,5.59);
  // Vergas sobre os acessos ao quarto infantil, suíte e banheiros.
  box(3.74,2.47,2.47,.88,.66,.10,plaster);
  box(3.74,2.47,5.54,.88,.66,.10,plaster);
  box(4.23,2.47,3.125,.10,.66,.85,plaster);
  box(5.145,2.47,5.54,.89,.66,.10,plaster);
  // Piso com juntas finas e rodapé no estar.
  for(let z=.78;z<8.2;z+=.8) box(3.55,.003,z,7.05,.006,.009,'#c7bcae');
  for(let x=.78;x<7.1;x+=.8) box(x,.003,4.1,.009,.006,8.18,'#c7bcae');
  box(1.62,1.40,.113,3.12,2.78,.014,'#ede3d8',0,0,'plaster');
  // Horizonte distante e telhados em planos distintos dão paralaxe ao caminhar junto ao vidro.
  box(3,5.5,29,77,17,.12,'#ffffff',0,0,'view');
  box(28,5.5,4,.12,17,70,'#ffffff',0,0,'view');
  for(let i=0;i<14;i++){
    const x=-12+i*2.7,z=15+(i%4)*1.45,h=2.4+1.2*Math.sin(i*7);
    box(x,-3.5+h/2,z,1.9,h,2.1,'#dad4c7');box(x,-3.46+h,z,2.08,.10,2.23,'#95897a');
  }
  // Retorno claro da parede junto ao braço da chaise.
  
  box(.082,.065,5.56,.04,.13,5.12,'#f0ece5');
  // Marcenaria, geladeira de duas portas, nicho do micro-ondas, cuba e fogão.
  zone='kitchen';
  
  const stone='#faf5eb', lacquer='#d8cec5', reveal='#69645e';
  // Painel de azulejo acetinado entre bancada e aéreos, com junta desencontrada.
  for(let row=0;row<4;row++) {
    for(let z=4.66-(row%2)*.21;z<7.11;z+=.42){
      const lo=Math.max(4.66,z),hi=Math.min(7.11,z+.416);
      if(hi>lo) box(.075,1.07+row*.174,(lo+hi)/2,.025,.17,hi-lo,'#e9e5df',0,0,'enamel');
    }
  }
  box(.37,.98,7.49,.68,1.92,.77,'#aaaead',0,0,'brushed');
  for(const [y,h] of [[.70,1.29],[1.66,.58]]) piece('edge',.722,y,7.49,.039,h,.75,'#bdc1be',0,0,'brushed');
  box(.754,.97,7.18,.039,.66,.047,'#414341');
  // Frentes com cava horizontal e rodapé recuado.
  box(.34,.46,6.20,.57,.84,1.73,'#aca49a');box(.32,.075,6.20,.50,.15,1.72,reveal);
  for(const [z,w] of [[5.75,.72],[6.58,.88]]) {
    for(const [y,h] of [[.32,.35],[.67,.30]]) {
      door(.64,y,z,.042,h+.013,w-.009,lacquer);box(.635,y+h/2+.017,z,.015,.016,w-.025,reveal);
    }
  }
  box(.36,.936,6.20,.68,.07,1.76,stone,0,0,'stone');
  // Superior contínuo, com portas emolduradas e nichos abertos na linha inferior.
  box(.23,2.36,6.27,.40,.79,3.15,'#aaa297');
  for(let i=0;i<6;i++){
    const z=4.97+i*.52;
    door(.445,2.38,z,.038,.728,.51,'#aa9e93');
    door(.468,2.38,z,.016,.697,.477,'#c3b9b0');
  }
  for(const z of [5.36,6.32,7.10]) box(.25,1.82,z,.42,.36,.045,lacquer);
  box(.25,1.63,6.24,.44,.045,1.78,lacquer);
  box(.255,1.81,6.72,.42,.29,.57,'#383b3e',0,0,'brushed');
  box(.475,1.81,6.76,.018,.224,.38,'#232c30',0,0,'glass');
  for(const y of [1.75,1.83,1.91]) box(.484,y,6.49,.01,.022,.052,'#adb4ad');
  box(.35,.98,6.61,.43,.018,.50,steel,0,0,'brushed');box(.35,.993,6.61,.33,.012,.41,'#6c7776');
  for(let k=0;k<=12;k++){
    const a=k*Math.PI/12;
    round(.15+.094*(1-Math.cos(a)),1.16+.124*Math.sin(a),6.61,.024,.044,.024,steel,0,-a,'brushed');
  }
  round(.15,1.07,6.61,.029,.20,.029,steel,0,0,'brushed');
  box(.36,.48,5.02,.64,.94,.64,steel,0,0,'brushed');
  piece('edge',.688,.53,5.02,.022,.52,.54,'#242323',0,0,'enamel');
  piece('edge',.704,.53,5.02,.012,.405,.466,'#595b5a',0,0,'oven');
  box(.722,.79,5.02,.06,.04,.53,steel,0,0,'brushed');
  for(let i=0;i<5;i++) round(.699,.88,4.79+i*.112,.048,.041,.048,'#323537',0,Math.PI/2);
  box(.36,.969,5.02,.63,.04,.64,'#4b4d4d');
  for(const x of [.21,.50]) for(const z of [4.87,5.17]){
    round(x,1.003,z,.178,.025,.178,'#333536');
    box(x,1.024,z,.211,.019,.019,'#303232');box(x,1.024,z,.019,.019,.211,'#303232');
  }
  door(.27,1.95,5.03,.48,.54,.70,lacquer);
  box(.30,1.65,5.03,.52,.055,.71,'#51514e',0,0,'brushed');
  for(let i=0;i<9;i++) box(.13+i*.044,1.62,5.03,.015,.008,.48,'#8d8b80');
  for(let i=0;i<21;i++) box(.089,1.31+i*.053,4.62,.055,.048,.51,oak,0,0,'timber');
  for(const y of [1.14,1.53,1.93]) box(.17,y,4.62,.29,.06,.55,oak,0,0,'timber');
  // Península em pedra e banquetas com aros de apoio e pés levemente abertos.
  zone='';
  // Torre lateral e bancada baixa que enquadram a mesa no lado da cozinha.
  box(.32,1.34,5.16,.54,2.68,.53,lacquer,0,0,'satin');
  door(.603,1.36,5.16,.032,2.58,.49,'#d3c8bd');
  box(.29,.47,7.81,.48,.91,.63,lacquer,0,0,'satin');
  box(.32,.948,7.81,.58,.052,.63,stone,0,0,'stone');
  const tableZ=4.56;
  box(.71,1.04,tableZ,1.30,.058,.73,stone,0,0,'stone');
  for(const z of [tableZ-.28,tableZ+.28]) box(1.25,.511,z,.048,1.02,.048,'#e4dfd7');
  for(const x of [.42,1.04]) for(const z of [tableZ-.36,tableZ+.36]){
    round(x,.74,z,.34,.07,.34,'#302f2d');
    for(const dx of [-.11,.11]) for(const dz of [-.11,.11]) round(x+dx,.38,z+dz,.018,.70,.018,'#343437',dz*.51,dx*.51);
    for(let i=0;i<24;i++){
      const a=i*2*Math.PI/24;
      oval(x+.14*Math.cos(a),.27,z+.14*Math.sin(a),.038,.014,.038,'#434545');
    }
  }
  // Dois módulos de tecido grafite, chaise à direita, costuras e almofadas soltas.
  zone="";
  
  zone='sofa';
  for(const [x,d,w] of [[.69,.86,.65],[1.35,.86,.65],[2.03,1.22,.70]]){
    const z=3.22+d/2;
    for(const dz of [-1,1]) for(const dx of [-1,1]) round(x+dx*(w/2-.075),.083,z+dz*(d/2-.09),.03,.166,.03,'#343234');
    seat(x,.257,z,w,.225,d,'#535052');
    seat(x,.436,z+.022,w,.254,d+.014,'#635e60');
    seat(x,.707,3.235,w,.49,.262,'#545153',-.105);
  }
  seat(.264,.471,3.63,.232,.54,.94,'#514d4e');
  seat(2.454,.48,3.54,.171,.49,.68,'#514e50');
  pillow(.92,.774,3.49,.46,.51,.21,'#494548',-.40,-.39);
  pillow(1.21,.763,3.54,.36,.49,.16,'#cbc2b9',-.46,.26);
  piece('foldedPillow',2.11,.746,3.51,.438,.48,.225,'#ded5cb',-.39,-.19,'upholstery');
  for(const [x,y,r] of [[.40,1.55,.55],[.91,1.35,.63],[1.08,2.02,.86],[1.48,2.26,.42],[1.58,1.95,.41],[1.44,1.53,.20],[.73,.99,.65]]) {
    round(x+.32,y,3.008,r,.035,r,'#a48b69',Math.PI/2);
    round(x+.32,y,3.030,r*.985,.014,r*.985,'#dac8a7',Math.PI/2,0,'wicker');
  }
  box(1.39,.018,4.06,2.61,.028,1.61,'#c9bdab');
  // Estante divisória da referência: nichos à esquerda, ponte superior e TV em montante fino.
  zone='shelf';
  const shelf='#c6bbae';
  // Fundo liso para a cozinha e prateleira aberta voltada para o sofá.
  for(const y of [.10,.59]) box(3.03,y,4.69,1.37,.042,.35,shelf);
  box(3.03,.344,4.851,1.37,.49,.028,shelf);
  for(const x of [2.36,3.20,3.70]) box(x,.344,4.69,.03,.49,.35,shelf);
  box(2.22,2.43,4.69,3.34,.055,.36,shelf);
  // Nicho lateral junto à geladeira, na mesma extremidade do aparador.
  box(2.22,2.75,4.69,3.34,.05,.36,shelf);
  const nicheCenter=3.53;
  for(const x of [3.35,3.71]) box(x,1.52,4.69,.03,1.82,.34,shelf);
  box(nicheCenter,1.52,4.845,.36,1.82,.03,shelf);
  for(const y of [1.00,1.61,2.08]) box(nicheCenter,y,4.69,.36,.03,.34,shelf);
  for(const x of [1.32,2.55,3.88]) box(x,2.59,4.69,.032,.27,.34,shelf);
  const tvX=2.50,tvY=1.51;
  box(tvX,1.50,4.779,.032,1.81,.029,'#555653');
  piece('edge',tvX,tvY-.037,4.721,.83,.39,.045,'#272725',0,0,'tvBack');
  box(tvX,tvY,4.752,.30,.14,.016,'#373736');
  for(const offset of [-.112,.112]){
    box(tvX+offset,tvY,4.76,.024,.21,.02,'#464644');
    for(const dy of [-.084,.084]) round(tvX+offset,tvY+dy,4.772,.013,.006,.013,'#777773',Math.PI/2);
  }
  for(let i=0;i<24;i++)box(tvX-.36+i*.031,tvY+.169,4.746,.021,.009,.004,'#111211');
  box(tvX+.344,tvY-.102,4.746,.092,.051,.003,'#a39d90');
  piece('edge',tvX,tvY,4.69,.95,.55,.048,'#262624',0,0,'tvBack');
  box(tvX,tvY,4.662,.924,.522,.01,'#334048',0,0,'glass');
  for(let i=0;i<3;i++)box(1.89,2.47+i*.033,4.69,.32,.031,.20,['#b3a596','#c2b193','#e0d4c4'][i]);
  oval(nicheCenter,1.10,4.67,.18,.21,.16,'#b69b74');
  oval(3.13,.17,4.65,.19,.10,.17,'#85735e');
  function plant(x,y,z,s) {
    round(x,y+.1*s,z,.26*s,.2*s,.26*s,'#baad99');
    for(let i=0;i<7;i++){const a=i*2.4;oval(x+Math.cos(a)*.08*s,y+(.23+.025*(i%3))*s,z+Math.sin(a)*.08*s,.13*s,.19*s,.11*s,i%2?'#687d57':'#4f694e');}
  }
  plant(2.60,.613,4.68,.74);plant(2.29,2.46,4.68,.57);
  zone="kitchen";plant(.25,1.65,5.76,.64);plant(.25,1.65,6.05,.58);
  plant(.18,1.965,4.64,.69);
  for(let i=0;i<8;i++) oval(.28+.04*Math.sin(i),2.01-i*.045,4.64+.06*Math.cos(i),.065,.10,.04,'#617950',0,Math.sin(i)*.6);
  // Suíte e quarto infantil, com cabeceiras, armário e detalhes do enxoval.
  zone="";
  function bed(x,z,w,child) {
    box(x,.24,z,w,.34,1.92,child?'#bca99c':'#908781');
    piece('soft',x,.49,z,w,.22,1.90,linen,0,0,'textile');
    piece('duvet',x,.63,z+.20,w+.055,.145,1.55,child?'#e8ccc1':'#eeeae4',0,0,'textile');
    piece('soft',x,.69,z-.40,w+.038,.087,.22,child?'#ecd7cf':'#e7e2da',0,0,'textile');
    for(const dx of (child?[0]:[-.36,.36])) cushion(x+dx,.69,z-.62,child?.63:.68,.18,.43,'#f2eee7');
    for(let i=0;i<8;i++) {
      const xx=x-w/2+(i+.5)*w/8;
      box(xx,.62,z-.99,w/8-.008,1.04,.10,child?'#cda99b':'#bbb0a2');
      if(child) oval(xx,1.14,z-.99,w/8,.15,.1,'#cda99b');
    }
  }
  bed(5.21,1.23,.94,true);
  box(3.68,1.13,1.03,.57,2.26,1.55,'#c0b6a7');
  box(6.73,.48,1.12,.55,.92,1.35,'#d5c3b6');
  for(let i=0;i<3;i++) box(6.44,.22+i*.26,1.12,.024,.025,1.04,'#ae9181');
  box(5.18,1.42,.114,3.69,2.73,.014,'#ffffff',0,0,'botanical');
  zone='suiteBed';
  bed(0,0,1.54,false);
  zone='';
  for(const z of [7.96]){round(3.66,.28,z,.42,.46,.42,'#d6cbbd');plant(3.66,.52,z,.56);}
  box(6.72,1.16,6.94,.62,2.32,2.30,'#555358');
  for(const z of [6.23,6.94,7.65]) box(6.397,1.13,z,.018,2.23,.02,'#aaa6a1');
  // Os lavatórios ficam perto das portas; os boxes ocupam o extremo oposto.
  const mirrors=[];
  for(const z of [3.28,4.77]){
    const wallZ=z===3.28?2.55:4.14;
    box(5.71,1.34,wallZ,2.78,2.66,.034,'#f2ede7',0,0,'tile');
    box(6.99,1.34,z,.028,2.67,1.36,'#e9e6de',0,0,'tile');
    round(4.76,1.53,wallZ+.034,.55,.026,.55,'#937562',Math.PI/2);
    const mirror=new T.Reflector(new T.CircleGeometry(.258,48),{textureWidth:384,textureHeight:384,color:0xe8e6e1,clipBias:.004});
    mirror.position.set(4.76,1.53,wallZ+.052);scene.add(mirror);mirrors.push(mirror);
    round(4.79,1.066,z-.60,.021,.22,.021,steel,0,0,'brushed');
    box(4.79,1.17,z-.54,.024,.022,.13,steel,0,0,'brushed');
    for(const h of [1.31,1.60]) box(5.33,h,wallZ+.09,.47,.026,.15,'#c8c2b6');
    for(let i=0;i<3;i++) round(5.17+i*.10,1.41,wallZ+.11,.056,.17,.056,i%2?'#b6aa8d':'#f1eae1');
    round(6.71,2.12,z-.53,.026,.28,.026,steel,0,0,'brushed');
    round(6.71,2.23,z-.40,.19,.026,.19,steel,0,0,'brushed');
    box(4.76,.53,z-.46,.62,.74,.38,'#a89c8f');
    box(4.76,.925,z-.46,.66,.05,.40,'#eeeae0');
    oval(4.76,.98,z-.46,.34,.10,.28,'#faf8f0');
    box(5.65,.010,z,2.7,.019,1.36,'#e5dfd3',0,0,'tile');
    oval(5.77,.20,z-.31,.29,.38,.41,'#e4e0d9');
    oval(5.77,.35,z-.26,.44,.26,.60,'#eeeae4');
    oval(5.77,.472,z-.25,.43,.05,.59,'#f6f1e9');
    box(5.77,.853,z-.54,.08,.012,.033,steel,0,0,'brushed');
    box(5.77,.64,z-.54,.47,.40,.15,'#eeebe3');
    box(6.64,.022,z,.76,.044,1.37,'#b5afa7');
    box(6.25,1.02,z-.43,.026,2.04,.53,'#cbd6d5',0,0,'pane');
    box(6.25,2.05,z-.43,.032,.027,.54,steel,0,0,'brushed');
  }
  // Lavadora de frente para o corredor social, sob a bancada integrada.
  box(.34,.47,5.82,.55,.88,.68,'#d7d8d1');
  round(.63,.44,5.82,.46,.036,.46,'#475052',0,Math.PI/2);
  round(.65,.44,5.82,.345,.025,.345,'#88999d',0,Math.PI/2);
  box(.34,.955,6.23,.62,.055,1.57,stone,0,0,'stone');
  box(.32,.47,6.64,.55,.89,.78,lacquer,0,0,'satin');
  // Cortineiro e persiana recolhida. A luz atravessa o vão da janela social.
  box(1.79,2.40,8.12,3.15,.15,.09,'#dcd6c9');
  for(const x of [.22,1.79,3.33]) box(x,1.65,8.08,.031,1.49,.045,'#999991');
  // Luz de tarefa embutida no nicho, com difusor abaixo da prateleira.
  box(2.865,1.596,5.50,.024,.009,1.52,'#ffe8bb');
  for (const {shape,matKey,instances} of batches.values()) {
    const mesh=new T.InstancedMesh(geometries.get(shape),materials.get(matKey),instances.length);
    instances.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.receiveShadow=true;
    mesh.castShadow=!matKey.endsWith(':pane') && !matKey.endsWith(':view') && !['#f6f2eb','#a8ccdb','#93ae96'].includes(matKey.split(':')[0]);
    scene.add(mesh);
  }
  // Penumbra de contato contínua nos encontros da marcenaria com o azulejo.
  const shadeMap=surfaceMap((ctx,n)=>{
    const g=ctx.createLinearGradient(0,0,0,n);
    g.addColorStop(0,'#656565');g.addColorStop(.24,'#383838');g.addColorStop(1,'#000');
    ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
  });
  const shadeMat=new T.MeshStandardMaterial({color:'#54493f',alphaMap:shadeMap,transparent:true,opacity:.58,depthWrite:false,roughness:1});
  const shadeGeo=new T.BoxGeometry(.001,1,1);
  const occlusion=new T.InstancedMesh(shadeGeo,shadeMat,2);
  for(const [i,y,z,h,w] of [[0,1.47,6.24,.28,1.79],[1,1.51,5.03,.22,.69]]){
    matrix.position.set(3.179,y,11.72-z);matrix.scale.set(1,h,w);matrix.rotation.set(0,0,0);matrix.updateMatrix();occlusion.setMatrixAt(i,matrix.matrix);
  }
  scene.add(occlusion);
  const skyLight=new T.HemisphereLight(0xf7f4f0,0xae9f93,.93);scene.add(skyLight);
  const sun=new T.DirectionalLight(0xfff4e8,1.08);
  sun.position.set(2.8,3.35,9.85);sun.target.position.set(.90,.50,4.10);
  scene.add(sun,sun.target);
  sun.castShadow=true;sun.shadow.intensity=.32;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-4.3,right:4.3,top:3.6,bottom:-3.6,near:.1,far:13});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.014;
  // Preenchimento amplo na face interna da janela e luz rasante sobre a bancada.
  const daylight=new T.PointLight(0xf4f5ff,8,8);
  daylight.position.set(1.73,1.94,7.91);scene.add(daylight);
  for(const z of [5.92,6.63]) {
    const task=new T.PointLight(0xffecd8,.23,1.60);
    task.position.set(2.88,1.56,11.72-z);scene.add(task);
  }
  for(const [x,z] of [[1.7,1.55],[5.5,1.6],[5.7,4.85]]){
    const lamp=new T.PointLight(0xffe3c5,5,5);lamp.position.set(x,2.46,z);scene.add(lamp);
  }
  const views=[
    [[.84,1.18,2.09],[2.02,1.11,.53],53],[[1.48,1.40,6.64],[2.97,1.18,5.64],66],
    [[1.59,1.35,6.51],[.35,.72,5.93]],[[6.06,1.54,7.74],[4.34,.72,6.94]],
    [[4.31,1.42,2.19],[5.48,1.08,.57],71],[[5.15,1.43,3.80],[5.06,1.21,2.63],78],
    [[5.36,1.48,5.29],[5.01,1.21,4.17],76],[[1.84,1.44,6.34],[1.91,1.10,.54],61]
  ];
  const probeTarget=new T.WebGLCubeRenderTarget(128);
  const probe=new T.CubeCamera(.045,18,probeTarget);
  probe.position.set(2.50,.54,6.70);
  const oven=materials.get('#595b5a:oven');
  let probeDirty=true, probeTimer;
  function solar(direction,elevation) {
    const day=T.MathUtils.smoothstep(elevation,-4,12);
    sun.position.copy(sun.target.position).addScaledVector(direction,7);
    sun.intensity=1.25*T.MathUtils.smoothstep(elevation,0,12);
    sun.color.set(elevation<12?0xffd1a1:0xfff5e7);
    skyLight.intensity=.27+.74*day;daylight.intensity=.15+7.9*day;
    materials.get('#ffffff:view').emissiveIntensity=.06+.40*day;
    scene.environmentIntensity=.18+.38*day;
    bakeShadows=true;clearTimeout(probeTimer);
    probeTimer=setTimeout(()=>{probeDirty=true;invalidate();},160);invalidate();
  }
  const navigation=createWalk(T,surface,scene,camera,invalidate,{
    views,bounds:[0,7.1,0,8.2],step:.12,floorMax:.09,
    free:(x,z)=>x>.13 && x<6.97 && z>.13 && z<8.07 &&
      !obstacles.some(([l,r,b,t])=>x>l && x<r && z>b && z<t)
  });
  navigation.room(7);
  let bakeShadows=true;
  return {room:navigation.room,solar,draw(renderer){
      navigation.update();
      if(probeDirty){oven.visible=false;probe.update(renderer,scene);oven.visible=true;for(const mat of [oven,materials.get('#232c30:glass')]){if(mat.envMap!==probeTarget.texture){mat.envMap=probeTarget.texture;mat.needsUpdate=true;}}probeDirty=false;}
      if(bakeShadows){renderer.shadowMap.needsUpdate=true;bakeShadows=false;}const c=renderer.domElement;camera.aspect=c.clientWidth/c.clientHeight;camera.updateProjectionMatrix();renderer.render(scene,camera);},
    dispose(){alive=false;clearTimeout(probeTimer);navigation.dispose();probeTarget.dispose();for(const mirror of mirrors){mirror.geometry.dispose();mirror.dispose();}tiles.dispose();wallpaper.dispose();wallTexture.dispose();outlook.dispose();sun.shadow.dispose();reflection.dispose();shadeMap.dispose();shadeMat.dispose();shadeGeo.dispose();fabric.dispose();grain.dispose();marble.dispose();weave.dispose();scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();});materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());scene.clear();}};
}
