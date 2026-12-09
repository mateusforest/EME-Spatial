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
    travertino: {map:textures.travertino,normalMap:textures['travertino-normal'],roughness:.72},
    calcario: {map:textures.calcario,roughness:.76},
    base: {map:textures.linho,color:0x637459,roughness:.97},
    assento: {map:textures.linho,color:0x899578,roughness:.97},
    almofada: {map:textures.linho,color:0xb66443,roughness:.96},
    tapete: {map:textures.tapete,roughness:1}
  };
  const upholsteredFinish = finish => ['base','assento','almofada'].includes(finish);
  function box(x,y,z,w,h,d,finish) {
    if (!materials.has(finish)) {
      const surface = finishes[finish] || {color:finish,roughness:.87};
      const material = new T.MeshStandardMaterial(surface);
      if (surface.map && !surface.normalMap) {
        material.bumpMap = surface.map;
        material.bumpScale = upholsteredFinish(finish) ? .0018 : finish === stone ? .003 : .002;
      }
      materials.set(finish,material);
    }
    const upholstered = upholsteredFinish(finish);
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
        const period = upholstered ? .46 : finish==='travertino' ? 1.85 : finish===stone ? 1.6 : 1;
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
  const glazing = new T.MeshStandardMaterial({color:0xc1dcd9,transparent:true,opacity:.19,roughness:.08,metalness:.12,depthWrite:false});
  function pane(x,y,z,w,h,d) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),glazing);
    mesh.position.set(x,y,z);
    house.add(mesh);
  }
  pane(5.92,1.66,-2.5,.014,1.48,2.78);
  // The lounge opens beneath a taller stone frame. The entrance sits under its own lower canopy.
  const travertine = 'travertino';
  box(.85,1.45,-.19,1.7,2.9,.16,0x433c31);
  for (let x=.07;x<1.68;x+=.105) box(x,1.43,-.065,.048,2.86,.10,'fachada');
  box(2.3,2.64,-.16,1.2,.52,.16,plaster);
  box(2.3,-.038,.26,1.45,.074,.57,travertine);
  box(1.71,1.19,-.08,.075,2.38,.21,'fachada');
  box(2.89,1.19,-.08,.075,2.38,.21,'fachada');
  box(2.3,2.40,-.08,1.26,.075,.21,'fachada');
  box(1.45,2.91,-2.45,3.06,.14,5.12,trim);
  box(1.45,2.64,.39,3.12,.12,1.10,trim);
  box(1.45,2.568,.39,3.05,.032,1.02,'fachada');
  box(1.45,2.548,.75,2.74,.012,.018,0xffdeb1);
  // A low sill and full-height glazing keep the living room visible from the pavement.
  box(4.45,.11,-.19,3.1,.22,.24,travertine);
  pane(4.45,1.62,-.19,3.0,2.78,.014);
  for (const x of [2.96,4.43,5.92]) box(x,1.62,-.19,.048,2.82,.085,trim);
  for (const height of [.23,2.54,3.02]) box(4.44,height,-.19,3.05,.04,.085,trim);
  box(4.45,3.10,-2.5,3.1,.37,4.99,plaster);
  box(4.45,3.32,-2.35,3.52,.16,5.85,trim);
  box(4.45,3.16,.42,3.54,.28,.34,travertine);
  box(4.45,3.04,.10,3.35,.036,.66,'fachada');
  for (const x of [2.80,6.10]) box(x,1.54,.31,.23,3.08,.59,travertine);
  box(6.1,1.54,-.53,.23,3.08,1.10,travertine);
  for (let i=0;i<5;i++) {
    const fin=box(6.05,1.67,-3.78+i*.20,.25,1.53,.042,'fachada');
    fin.rotation.y=-.32;
  }
  box(4.7,.075,-3.8,1.68,.15,.70,wood);
  // Folded leaves share one mesh, including in the native AR exports.
  box(.85,.16,.17,1.4,.32,.36,stone);
  box(.85,.323,.17,1.29,.008,.27,0x524637);
  const vertices = [];
  for (let plant=0;plant<5;plant++) {
    for (let leaf=0;leaf<10;leaf++) {
      const angle = leaf*2.39996 + plant*.83;
      const x=.32+plant*.26, z=.17, length=.19+.10*Math.sin(leaf*7+plant);
      const dx=Math.cos(angle), dz=Math.sin(angle);
      const root=[x,.326,z], tip=[x+dx*length,.49+.15*Math.abs(Math.sin(angle)),z+dz*length];
      const mid=[x+dx*length*.45,.53,z+dz*length*.45];
      const l=[mid[0]+dz*.035,.48,mid[2]-dx*.035], r=[mid[0]-dz*.035,.48,mid[2]+dx*.035];
      for (const [a,b,c] of [[root,l,mid],[l,tip,mid],[root,mid,r],[mid,tip,r]]) {
        vertices.push(...a,...b,...c,...c,...b,...a);
      }
    }
  }
  const leaves=new T.BufferGeometry();
  leaves.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  leaves.computeVertexNormals();
  house.add(new T.Mesh(leaves,new T.MeshStandardMaterial({color:0x657754,roughness:.7})));
  // Open pivot door and handle leave the approach unobstructed.
  box(1.8,1.15,-.59,.065,2.30,1.05,'fachada');
  box(1.87,1.15,-.96,.034,.56,.034,trim);
  box(1.45,2.82,-2.5,2.8,.025,4.7,plaster);

  for (const x of [1.4,4.6]) {
    box(x,x<3 ? 2.797 : 2.90,-2.7,.44,.025,.055,trim);
    box(x,x<3 ? 2.781 : 2.884,-2.7,.39,.008,.028,0xffe6ae);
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
  // A textured feature wall and oak picture ledge behind the seating.
  for (let i=0;i<3;i++) box(3.59+i*.89,1.46,-4.806,.883,2.88,.065,travertine);
  box(4.55,1.35,-4.69,2.60,.052,.22,wood);
  box(4.86,1.90,-4.705,.85,1.04,.05,trim);
  box(4.86,1.90,-4.669,.80,.99,.03,0xc9b89e);
  const relief=new T.Mesh(new T.CircleGeometry(.29,48,0,Math.PI),new T.MeshStandardMaterial({color:0x906349,roughness:.94}));
  relief.position.set(4.87,1.91,-4.65);
  relief.rotation.z=.42;
  house.add(relief);
  // Travertine side table and a turned ceramic vase, in metres.
  function round(geometry,material,x,y,z) {
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    house.add(mesh);
  }
  round(new T.CylinderGeometry(.26,.26,.055,40),materials.get(stone),3.25,.49,-3.95);
  round(new T.CylinderGeometry(.095,.14,.46,32),materials.get(trim),3.25,.23,-3.95);
  const vaseProfile=[[.07,0],[.12,.05],[.14,.16],[.115,.24],[.06,.29],[.058,.34],[.047,.34],[.047,.29]];
  round(new T.LatheGeometry(vaseProfile.map(([r,y])=>new T.Vector2(r,y)),36),
    new T.MeshStandardMaterial({color:0xb87755,roughness:.72}),3.25,.52,-3.95);
  box(4.32,.382,-2.52,.29,.027,.21,0xd8d0ba).rotation.y=.18;
  box(4.31,.405,-2.50,.24,.021,.18,0x5a685a).rotation.y=.12;
  house.userData.applyFinishes = (woodType, fabric) => {
    const timber = materials.get('fachada');
    timber.map = timber.bumpMap = textures[woodType];
    for (const [part, sand] of [['base',0xc3a989], ['assento',0xdac8af]]) {
      const material = materials.get(part);
      material.map = material.bumpMap = textures[fabric];
      material.color.set(fabric === 'bucle' ? sand : finishes[part].color);
    }
  };
  return house;
}