import * as THREE from 'three';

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
  const direction = side.multiplyScalar(0.27);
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
  // Silhuetas para a escala do pavimento. O acabamento de perto pertence à cena do modelo.
  const box = (a,h,b,w,t,d,color) => put(new THREE.BoxGeometry(w,t,d),a,h,b,color);
  box(.36,1.0,.33,.64,1.72,.61,'#a4a7a6');
  box(1.41,.59,.32,1.41,.84,.60,'#c8c2b7');
  box(1.41,1.035,.34,1.46,.06,.65,'#e3d9c9');
  box(1.74,1.08,.32,.45,.02,.28,'#85918e');
  box(2.45,.62,.32,.59,.90,.59,'#999b99');
  box(2.45,1.09,.32,.60,.05,.59,'#353638');
  box(3.18,1.045,.57,.48,.07,1.07,'#e3dacc');
  box(3.18,.59,.10,.43,.85,.09,'#bdb5a7');
  for (const b of [.38,.92]) {
    put(new THREE.CylinderGeometry(.16,.16,.07,8),3.62,.8,b,'#322f2b');
    box(3.62,.48,b,.06,.58,.06,'#484747');
  }
  box(5.05,.39,.48,1.92,.38,.76,'#565554');
  box(5.05,.71,.20,1.92,.36,.20,'#484747');
  box(5.05,.40,width-.17,1.64,.30,.30,'#baab94');
  box(5.05,.92,width-.17,1.05,.58,.05,'#333b3e');
}
