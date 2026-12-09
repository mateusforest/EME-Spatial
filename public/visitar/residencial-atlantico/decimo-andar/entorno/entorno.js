const message = document.querySelector('#message');
const floor = Number(new URLSearchParams(location.search).get('andar'));
if (Number.isInteger(floor) && floor >= 1 && floor <= 13) {
  const final = new URLSearchParams(location.search).get('final') === '02' ? '02' : '01';
  document.querySelector('#back').href = '../../3d/?andar=' + (floor === 12 ? 13 : floor) + '&final=' + final + '#vista';
}
async function loadCoast() {
  const C = window.Cesium;
  C.Ion.defaultServer = location.origin + '/atlantico-ion/';
  C.Ion.defaultAccessToken = 'entorno';
  const google = new URLSearchParams(location.search).get('camada') === 'google';
  let imagery,terrain,ionAvailable=true;
  if (google) {
    terrain = await C.CesiumTerrainProvider.fromIonAssetId(1);
  } else {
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
  }
  const viewer = new C.Viewer('map', {
    terrainProvider:terrain, baseLayer:google ? false : new C.ImageryLayer(imagery),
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
  if (google) {
    viewer.scene.globe.show=false;
    const tiles=await C.Cesium3DTileset.fromIonAssetId(2275207,{showCreditsOnScreen:true});
    viewer.scene.primitives.add(tiles);
    document.querySelector('header small').textContent='Google 3D Tiles · torre com implantação aproximada';
  } else {
  const neighborhood = await C.Model.fromGltfAsync({
    url:'./vizinhos.glb', modelMatrix:C.Transforms.eastNorthUpToFixedFrame(anchor), forwardAxis:C.Axis.X
  });
  viewer.scene.primitives.add(neighborhood);
  viewer.creditDisplay.addStaticCredit(new C.Credit('<a href="https://docs.overturemaps.org/attribution/">Overture Maps</a> · <a href="./contornos.geojson">Contornos e fontes (ODbL)</a>',false));
  }
  overview();
  document.querySelector('#overview').onclick=overview;
  function fromBalcony(bearing,pitch){
    const level=floor>=1 && floor<=13 ? floor : 10;
    const position=C.Matrix4.multiplyByPoint(matrix,new C.Cartesian3(-7.5,2.0,8.4+(level-1)*3.06+1.55),new C.Cartesian3());
    viewer.camera.setView({destination:position,orientation:{heading:C.Math.toRadians(bearing),pitch:C.Math.toRadians(pitch),roll:0}});
  };
  document.querySelector('#balcony').onclick=()=>fromBalcony(137,-18);
  document.querySelector('#neighbors').onclick=()=>fromBalcony(33,-30);
  if(new URLSearchParams(location.search).get('vista')==='casas') fromBalcony(33,-30);
  document.querySelector('#cameras').hidden=false;
  message.textContent='';

}
loadCoast().catch(()=>{message.textContent='Não foi possível carregar o entorno. Tente atualizar a página.'});
