const message = document.querySelector('#message');
const floor = Number(new URLSearchParams(location.search).get('andar'));
if (Number.isInteger(floor) && floor >= 1 && floor <= 12) {
  document.querySelector('#back').href = '../?andar=' + floor + (floor === 12 ? '#cobertura' : '#sacada');
}
async function loadCoast() {
  const C = window.Cesium;
  C.Ion.defaultServer = location.origin + '/atlantico-ion/';
  C.Ion.defaultAccessToken = 'entorno';
  let imagery,terrain,ionAvailable=true;
  try {
    [imagery,terrain]=await Promise.all([
      C.IonImageryProvider.fromAssetId(2), C.CesiumTerrainProvider.fromIonAssetId(1)
    ]);
  } catch {
    ionAvailable=false;
    imagery=await C.ArcGisMapServerImageryProvider.fromUrl(
      'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',
      {credit:'Esri, Vantor, Earthstar Geographics e GIS User Community'}
    );
    terrain=new C.EllipsoidTerrainProvider();
  }
  const viewer = new C.Viewer('map', {
    terrainProvider:terrain, baseLayer:new C.ImageryLayer(imagery),
    animation:false, timeline:false, geocoder:false, homeButton:false,
    sceneModePicker:false, baseLayerPicker:false, navigationHelpButton:false,
    fullscreenButton:false, infoBox:false, selectionIndicator:false, requestRenderMode:true
  });
  // Origem da maquete na testada: aproximadamente 12 m para dentro a partir do pin da avenida.
  const lot = C.Cartographic.fromDegrees(-49.239382,-28.840653);
  if (ionAvailable) await C.sampleTerrainMostDetailed(terrain,[lot]);
  const height = lot.height || 0;
  const anchor = C.Cartesian3.fromRadians(lot.longitude,lot.latitude,height);
  const heading=C.Math.toRadians(137);
  const matrix=C.Transforms.headingPitchRollToFixedFrame(anchor,new C.HeadingPitchRoll(heading,0,0));
  const tower=await C.Model.fromGltfAsync({url:'./torre.glb',modelMatrix:matrix,forwardAxis:C.Axis.X});
  viewer.scene.primitives.add(tower);
  const target=C.Cartesian3.fromRadians(lot.longitude,lot.latitude,height+21);
  function overview(){
    viewer.camera.lookAt(target,new C.HeadingPitchRange(C.Math.toRadians(195),C.Math.toRadians(-31),175));
    viewer.camera.lookAtTransform(C.Matrix4.IDENTITY);
  }
  overview();
  document.querySelector('#overview').onclick=overview;
  document.querySelector('#balcony').onclick=()=>{
    const level=floor>=1 && floor<=12 ? floor : 10;
    const position=C.Matrix4.multiplyByPoint(matrix,new C.Cartesian3(-4,1.6,8.4+(level-1)*3.06+1.55),new C.Cartesian3());
    viewer.camera.setView({destination:position,orientation:{heading,pitch:C.Math.toRadians(-18),roll:0}});
  };
  document.querySelector('#cameras').hidden=false;
  message.textContent='';
  if (!ionAvailable) return;
  try {
    viewer.scene.primitives.add(await C.Cesium3DTileset.fromIonAssetId(96188));
    viewer.scene.requestRender();
  } catch { message.textContent='Edificações indisponíveis. Exibindo terreno e imagem aérea.'; }
}
loadCoast().catch(()=>{message.textContent='Não foi possível carregar o entorno. Tente atualizar a página.'});
