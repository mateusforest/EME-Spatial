import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// The front-left corner is the survey origin. All dimensions are in metres.
export function createHouse(textures) {
  const house = new T.Group();
  const materials = new Map();
  const plaster = 'cal', wood = 'freijo', trim = 'bronze', stone = 'calcario';
  const finishes = {
    cal: {map:textures.cal,roughness:.94},
    fachada: {map:textures.freijo,roughness:.48},
    freijo: {map:textures.freijo,roughness:.48},
    bronze: {color:0x53534b,roughness:.38,metalness:.48},
    calcario: {map:textures.calcario,roughness:.76},
    base: {map:textures.linho,color:0x637459,roughness:.97},
    assento: {map:textures.linho,color:0x899578,roughness:.97},
    almofada: {map:textures.linho,color:0xb66443,roughness:.96},
    tapete: {map:textures.tapete,roughness:1}
  };
  function box(x,y,z,w,h,d,finish) {
    if (!materials.has(finish)) {
      const material = new T.MeshStandardMaterial(finishes[finish] || {color:finish,roughness:.87});
      materials.set(finish,material);
    }
    const upholstered = ['base','assento','almofada'].includes(finish);
    const geometry = upholstered
      ? new RoundedBoxGeometry(w,h,d,2,Math.min(.045,h/3))
      : new T.BoxGeometry(w,h,d);
    // Project in metres so joints line up and timber grain follows the long axis.
    const uv = geometry.attributes.uv, pos = geometry.attributes.position, normal = geometry.attributes.normal;
    for (let i=0;i<uv.count;i++) {
      const side = Math.abs(normal.getX(i))>.7, top = Math.abs(normal.getY(i))>.7;
      let u = side ? z+pos.getZ(i) : x+pos.getX(i);
      let v = top ? z+pos.getZ(i) : y+pos.getY(i);
      if ((finish===wood || finish==='fachada') && (top ? w>d : (side?d:w)>h)) [u,v]=[v,u];
      if (finish==='tapete') uv.setXY(i,pos.getX(i)/w+.5,pos.getZ(i)/d+.5);
      else {
        const period = upholstered ? .46 : finish===stone ? 1.6 : 1;
        uv.setXY(i,u/period,v/period);
      }
    }
    const mesh = new T.Mesh(geometry,materials.get(finish));
    mesh.position.set(x,y,z);
    house.add(mesh);
    return mesh;
  }
  box(3,-.05,-2.5,6,.1,5,stone);
  box(3,1.45,-4.92,6,2.9,.16,plaster);
  box(.08,1.45,-2.5,.16,2.9,5,plaster);
  // A recessed side window brings daylight to the sofa.
  box(5.92,1.45,-.55,.16,2.9,1.1,plaster);
  box(5.92,1.45,-4.45,.16,2.9,1.1,plaster);
  box(5.92,.46,-2.5,.16,.92,2.8,plaster);
  box(5.92,2.65,-2.5,.16,.5,2.8,plaster);
  for (const z of [-1.14,-2.5,-3.86]) box(5.92,1.66,z,.12,1.48,.06,trim);
  box(5.92,.94,-2.5,.23,.05,2.84,wood);
  const glazing = new T.MeshStandardMaterial({color:0xc1dcd9,transparent:true,opacity:.16,roughness:.16,depthWrite:false});
  function pane(x,y,z,w,h,d) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),glazing);
    mesh.position.set(x,y,z);
    house.add(mesh);
  }
  pane(5.92,1.66,-2.5,.014,1.48,2.78);
  pane(4.45,1.57,-.08,3,1.73,.014);
  box(.85,1.45,-.08,1.7,2.9,.16,plaster);
  box(2.3,2.65,-.08,1.2,.5,.16,plaster);
  box(4.45,.35,-.08,3.1,.7,.16,stone);
  box(4.45,2.67,-.08,3.1,.46,.16,plaster);
  for (const x of [2.97,4.44,5.93]) box(x,1.57,-.08,.075,1.74,.12,trim);
  for (let x=.08;x<1.7;x+=.13) box(x,1.44,.045,.065,2.87,.09,'fachada');
  box(3,2.98,-2.46,6.38,.16,5.54,trim);
  box(3,2.875,-2.46,6.23,.045,5.45,'fachada');
  // A projecting timber portal frames the recessed entrance.
  box(1.71,1.21,.08,.075,2.42,.29,'fachada');
  box(2.89,1.21,.08,.075,2.42,.29,'fachada');
  box(2.3,2.43,.08,1.26,.09,.29,'fachada');
  box(2.3,-.038,.24,1.42,.074,.52,stone);
  // Reveal lines and a recessed plinth give the glazing and sofa a readable edge at both scales.
  for (const z of [-.13,-.035]) box(4.44,.714,z,3.05,.035,.045,trim);
  box(4.44,2.425,-.08,3.05,.045,.10,trim);
  box(4.7,.075,-3.8,1.68,.15,.70,wood);
  const foliage = new T.IcosahedronGeometry(1,1);
  const leaves = [0x576b4c,0x73855c,0x4c674f].map(color => new T.MeshStandardMaterial({color,roughness:1}));
  box(.85,.16,.17,1.4,.32,.36,stone);
  box(.85,.323,.17,1.29,.008,.27,0x524637);
  for (let i=0;i<7;i++) {
    const plant = new T.Mesh(foliage,leaves[i%leaves.length]);
    plant.position.set(.31+i*.18,.42,.18);
    plant.scale.set(.13,.17+.045*(i%3),.12);
    plant.rotation.y=i;
    house.add(plant);
  }
  // Living room furniture, with a clear path through the front opening.
  box(4.7,.295,-3.8,1.85,.30,.83,'base');
  box(4.7,.60,-4.16,1.85,.5,.16,'base');
  for (const x of [4.25,5.15]) box(x,.465,-3.75,.86,.10,.65,'assento');
  for (const x of [3.8,5.6]) box(x,.45,-3.78,.13,.31,.82,'base');
  box(4.15,.70,-4,.37,.36,.12,'almofada').rotation.z=.12;
  const backCushion = box(5.02,.70,-3.99,.47,.38,.14,'assento');
  backCushion.rotation.x=-.11;
  box(4.1,.32,-2.55,1.12,.09,.64,wood);
  for(const x of [3.65,4.55]) box(x,.15,-2.55,.09,.3,.48,trim);
  box(4.1,.012,-2.9,2.8,.02,2.45,'tapete');
  box(2.2,1.62,-4.81,1.26,.92,.05,wood);
  box(2.2,1.62,-4.77,1.1,.76,.03,0x8d9d83);
  house.userData.applyFinishes = (woodType, fabric) => {
    const timber = materials.get('fachada');
    timber.map = textures[woodType];
    for (const [part, sand] of [['base',0xc3a989], ['assento',0xdac8af]]) {
      const material = materials.get(part);
      material.map = textures[fabric];
      material.color.set(fabric === 'bucle' ? sand : finishes[part].color);
    }
  };
  return house;
}