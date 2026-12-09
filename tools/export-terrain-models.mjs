import {mkdir, writeFile} from 'node:fs/promises';
import {Image, createCanvas, loadImage} from '@napi-rs/canvas';
import {Texture, Scene, SRGBColorSpace, RepeatWrapping} from 'three';
import {USDZExporter} from 'three/addons/exporters/USDZExporter.js';
import {createHouse} from '../visita-terreno/casa.js';

globalThis.HTMLImageElement = Image;
globalThis.document = {createElement: () => createCanvas(1, 1)};
const textures = {};
for (const name of ['cal', 'calcario', 'freijo', 'nogueira', 'linho', 'bucle', 'tapete','travertino','travertino-normal']) {
  const image = await loadImage(new URL('../visita-terreno/materiais/' + name + '.jpg', import.meta.url).pathname);
  const texture = new Texture(image);
  if (!name.endsWith('-normal')) texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.userData.mimeType = 'image/jpeg';
  textures[name] = texture;
}
const scene = new Scene();
const house = createHouse(textures);
scene.add(house);
await mkdir('dist/visita-modelos', {recursive: true});
for (const wood of ['freijo', 'nogueira']) {
  for (const fabric of ['linho', 'bucle']) {
    house.userData.applyFinishes(wood, fabric);
    const suffix = wood === 'freijo' && fabric === 'linho' ? '' : '-' + wood + '-' + fabric;
    for (const miniature of [false, true]) {
      house.scale.setScalar(miniature ? 0.05 : 1);
      scene.updateMatrixWorld(true);
      const model = await new USDZExporter().parseAsync(scene, {quickLookCompatible: true, maxTextureSize: 1024});
      await writeFile('dist/visita-modelos/casa' + (miniature ? '-miniatura' : '') + suffix + '.usdz', model);
    }
  }
}
