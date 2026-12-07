import * as T from 'three';

// The front-left corner is the survey origin. All dimensions are in metres.
export function createHouse() {
  const house = new T.Group();
  const materials = new Map();
  function box(x,y,z,w,h,d,color) {
    if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:0.87}));
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),materials.get(color));
    mesh.position.set(x,y,z);
    house.add(mesh);
    return mesh;
  }
  const plaster = 0xe2d8c3, wood = 0x985c38, trim = 0x4f5347;
  box(3,-.05,-2.5,6,.1,5,0xc0ac91);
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
  box(4.45,.35,-.08,3.1,.7,.16,plaster);
  box(4.45,2.67,-.08,3.1,.46,.16,plaster);
  for (const x of [2.97,4.44,5.93]) box(x,1.57,-.08,.075,1.74,.12,trim);
  for (let x=.08;x<1.7;x+=.13) box(x,1.44,.045,.065,2.87,.09,wood);
  box(3,2.98,-2.46,6.38,.16,5.54,trim);
  box(3,2.875,-2.46,6.23,.045,5.45,0xb4865f);
  // A projecting timber portal frames the recessed entrance.
  box(1.71,1.21,.08,.075,2.42,.29,wood);
  box(2.89,1.21,.08,.075,2.42,.29,wood);
  box(2.3,2.43,.08,1.26,.09,.29,wood);
  box(2.3,-.038,.24,1.42,.074,.52,0xb5aa93);
  const foliage = new T.IcosahedronGeometry(1,1);
  const leaves = [0x576b4c,0x73855c,0x4c674f].map(color => new T.MeshStandardMaterial({color,roughness:1}));
  box(.85,.16,.17,1.4,.32,.36,0xa69a82);
  box(.85,.323,.17,1.29,.008,.27,0x524637);
  for (let i=0;i<7;i++) {
    const plant = new T.Mesh(foliage,leaves[i%leaves.length]);
    plant.position.set(.31+i*.18,.42,.18);
    plant.scale.set(.13,.17+.045*(i%3),.12);
    plant.rotation.y=i;
    house.add(plant);
  }
  // Living room furniture, with a clear path through the front opening.
  box(4.7,.23,-3.8,1.85,.44,.83,0x79836c);
  box(4.7,.60,-4.16,1.85,.5,.16,0x79836c);
  for (const x of [4.25,5.15]) box(x,.465,-3.75,.86,.10,.65,0x95a188);
  for (const x of [3.8,5.6]) box(x,.45,-3.78,.13,.31,.82,0x79836c);
  box(4.15,.70,-4,.37,.36,.12,0xb77752).rotation.z=.12;
  box(4.1,.32,-2.55,1.12,.09,.64,wood);
  for(const x of [3.65,4.55]) box(x,.15,-2.55,.09,.3,.48,trim);
  box(4.1,.012,-2.9,2.8,.02,2.45,0xd7c5a7);
  box(2.2,1.62,-4.81,1.26,.92,.05,wood);
  box(2.2,1.62,-4.77,1.1,.76,.03,0x8d9d83);
  return house;
}