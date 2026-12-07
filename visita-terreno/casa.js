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
  box(5.92,1.45,-2.5,.16,2.9,5,plaster);
  box(.85,1.45,-.08,1.7,2.9,.16,plaster);
  box(2.3,2.65,-.08,1.2,.5,.16,plaster);
  box(4.45,.35,-.08,3.1,.7,.16,plaster);
  box(4.45,2.67,-.08,3.1,.46,.16,plaster);
  for (const x of [2.97,4.44,5.93]) box(x,1.57,-.08,.075,1.74,.12,trim);
  for (let x=.08;x<1.7;x+=.13) box(x,1.44,.045,.065,2.87,.09,wood);
  box(3,2.98,-2.46,6.38,.16,5.54,trim);
  // Living room furniture, with a clear path through the front opening.
  box(4.7,.23,-3.8,1.85,.44,.83,0x79836c);
  box(4.7,.60,-4.16,1.85,.5,.16,0x79836c);
  box(4.1,.32,-2.55,1.12,.09,.64,wood);
  for(const x of [3.65,4.55]) box(x,.15,-2.55,.09,.3,.48,trim);
  box(4.1,.012,-2.9,2.8,.02,2.45,0xd7c5a7);
  box(2.2,1.62,-4.81,1.26,.92,.05,wood);
  box(2.2,1.62,-4.77,1.1,.76,.03,0x8d9d83);
  return house;
}