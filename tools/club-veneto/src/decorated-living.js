import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Origem junto à cozinha, eixo longitudinal em direção ao estar, largura livre da sala.
const layouts = {
  1: [7.95, 4.51, -1, 0, 0, 1, 2.21],
  2: [11.14, 0.42, 0, 1, 1, 0, 1.83],
  3: [13.62, 4.52, 1, 0, 0, 1, 2.21],
  4: [13.62, 14.41, 1, 0, 0, -1, 2.21],
  5: [11.14, 18.51, 0, -1, 1, 0, 1.83],
  6: [7.95, 14.42, -1, 0, 0, -1, 2.21],
  7: [0.32, 9.84, 1, 0, 0, 1, 1.77],
};

// Mesmo eixo da marcenaria e do sofá usado para compor a vista aproximada.
export function livingView(final, point, aspect, fov) {
  const [x,y,ux,uy,vx,vy,width] = layouts[final];
  const center = point(x+3.12*ux+width*vx/2, y+3.12*uy+width*vy/2);
  const side = point(x+vx,y+vy).sub(point(x,y)).normalize();
  const direction = side.multiplyScalar(0.44);
  direction.y = 1;
  const distance = Math.max(8.2, 4.6/(Math.tan(fov*Math.PI/360)*Math.min(1.1,aspect)));
  return [center.clone().addScaledVector(direction.normalize(),distance).toArray(), center.toArray()];
}

export function decoratedLiving(final, toPoint, add) {
  const [x,y,ux,uy,vx,vy,width] = layouts[final];
  const origin = toPoint(x,y), u = toPoint(x+ux,y+uy).sub(origin), v = toPoint(x+vx,y+vy).sub(origin);
  const basis = new THREE.Matrix4().makeBasis(u, new THREE.Vector3(0,1,0),v).setPosition(origin);
  // A planta é espelhada entre unidades. Corrigir a ordem dos triângulos mantém as faces externas.
  const mirrored = basis.determinant() < 0;
  function put(g, a, h, b, color, tilt = 0) {
    g.rotateX(tilt); g.translate(a,h,b); g.applyMatrix4(basis);
    if (mirrored) {
      if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count}, (_,i)=>i));
      const indices = g.index.array;
      for (let i=0;i<indices.length;i+=3) [indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
    }
    add(g,color);
  }
  const box = (a,h,b,w,t,d,color,r=0,tilt=0) => put(r ? new RoundedBoxGeometry(w,t,d,2,r) : new THREE.BoxGeometry(w,t,d),a,h,b,color,tilt);
  const disc = (a,h,b,r,t,color) => put(new THREE.CylinderGeometry(r,r,t,16),a,h,b,color);
  const base = 0.15;
  // Geladeira com puxadores, gaveteiro, cuba, fogão e armários suspensos.
  box(.36,base+.86,.33,.64,1.72,.61,'#a4a7a6',.022);
  box(.36,1.36,.644,.62,.018,.02,'#4e5150');
  box(.59,.98,.657,.031,.42,.029,'#494b49');
  box(1.41,.59,.32,1.41,.84,.60,'#c8c2b7');
  box(1.41,1.035,.34,1.46,.06,.65,'#e3d9c9');
  for(let i=0;i<3;i++) {
    box(1.04,.37+i*.242,.632,.63,.217,.025,'#dedad2');
    box(1.04,.45+i*.242,.651,.43,.018,.022,'#494844');
  }
  box(1.74,1.073,.32,.48,.016,.30,'#9a9fa0',.007);
  box(1.74,1.083,.32,.40,.014,.23,'#707d80',.006);
  box(1.74,1.17,.13,.025,.22,.025,'#adb4b5');
  box(1.74,1.27,.19,.025,.025,.14,'#adb4b5');
  box(2.45,.62,.32,.59,.90,.59,'#999b99',.013);
  box(2.45,.57,.625,.48,.46,.025,'#333638',.01);
  box(2.45,1.09,.32,.60,.05,.59,'#353638');
  for(const da of [-.14,.14]) for(const db of [-.14,.14]) disc(2.45+da,1.125,.32+db,.092,.019,'#676968');
  for(const a of [.99,1.55,2.11]) box(a,1.84,.21,.54,.48,.33,'#bfb9af',.009);
  box(2.44,1.65,.23,.60,.07,.41,'#686968');
  // Bancada de refeições com assentos redondos e pés de metal.
  box(3.18,1.045,.57,.48,.07,1.07,'#e3dacc');
  box(3.18,.59,.10,.43,.85,.09,'#bdb5a7');
  for(const b of [.38,.92]) {
    disc(3.62,.80,b,.166,.07,'#2e2c2a');
    for(const da of [-.098,.098]) for(const db of [-.095,.095]) box(3.62+da,.47,b+db,.022,.61,.022,'#343336');
    box(3.62,.42,b+.093,.21,.024,.024,'#48484a');
  }
  // Estofado grafite em dois módulos, com chaise e almofadas de linho.
  box(5.05,.37,.48,1.92,.27,.76,'#484747',.07);
  for(const [a,d] of [[4.62,.70],[5.48,.90]]) {
    box(a,.49,.18+d/2,.82,.22,d,'#565554',.085);
    box(a,.72,.21,.84,.43,.23,'#514f50',.075,-.12);
  }
  for(const a of [4.10,6.0]) box(a,.55,.51,.17,.44,.82,'#494849',.065);
  for(const [a,c] of [[4.42,'#c4bfb6'],[5.57,'#e4ddd1']]) box(a,.76,.42,.36,.36,.13,c,.063,-.29);
  // Rack com nichos, tela fina e vaso baixo.
  const back=width-.17;
  box(5.05,.27,back,1.64,.055,.30,'#baab94');
  box(5.05,.56,back,1.64,.055,.30,'#d1c3ae');
  for(const a of [4.25,4.96,5.85]) box(a,.415,back,.038,.26,.29,'#baad99');
  box(5.1,.69,back,.09,.25,.08,'#494847');
  box(5.1,1.08,back,1.05,.60,.05,'#25292b',.015);
  box(5.1,1.08,back-.032,1.00,.55,.01,'#384552');
  disc(4.41,.65,back,.095,.13,'#988a7d');
  put(new THREE.IcosahedronGeometry(.105,1),4.41,.76,back,'#607550');
}
