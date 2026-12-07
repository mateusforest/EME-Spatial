// Interior do apartamento em volume: paredes extraídas da planta humanizada (final01.json) e móveis
// simples no lugar dos que a planta desenha no piso. Tudo em metros, num referencial local em que
// 1 px da planta recortada (planta-01.webp a partir de 370,290) = 1/46,2 m: x para a direita, z para baixo
// na planta (a sacada, de frente para o mar, fica em z pequeno). O Final 02 é este grupo com scale.x = -1.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PX = 46.2;               // px da planta por metro
export const RECORTE = [370, 290];    // canto do recorte em planta-01.webp
const m = (px) => px / PX;

// ambientes do Final 01, em px da planta recortada
export const AMBIENTES = [
  { id: 'sacada', nome: 'Sacada com churrasqueira', x: 90, y: 70 },
  { id: 'living', nome: 'Living', x: 290, y: 225 },
  { id: 'jantar', nome: 'Jantar', x: 140, y: 230 },
  { id: 'cozinha', nome: 'Cozinha', x: 130, y: 340 },
  { id: 'suite1', nome: 'Suíte 1', x: 140, y: 700 },
  { id: 'suite2', nome: 'Suíte 2', x: 110, y: 840 },
  { id: 'suite3', nome: 'Suíte 3', x: 320, y: 940 },
];

function materiais(clip) {
  const mk = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, clippingPlanes: clip, ...extra });
  return {
    parede: mk('#efe6d8', 0.95),
    tecido: mk('#e6dfd3', 0.95),
    almofada: mk('#d9ccb6', 0.95),
    couro: mk('#a8703f', 0.6),
    madeira: mk('#9a7350', 0.55),
    madeiraClara: mk('#c8a679', 0.6),
    pedra: mk('#efebe4', 0.35),
    escuro: mk('#2a2826', 0.5),
    branco: mk('#f7f5f1', 0.3),
    lencol: mk('#f4f1ec', 0.9),
    manta: mk('#bfae95', 0.95),
  };
}

/** Grupo com paredes e móveis. dados = final01.json; altura = pé-direito das paredes (m); clip = planos de corte. */
export function construirInterior(dados, { altura = 2.7, clip = [], sombras = true } = {}) {
  const M = materiais(clip);
  const g = new THREE.Group();

  // paredes: um único geometry com todas as caixas
  const caixas = dados.paredes.map(([x, y, w, h]) => new THREE.BoxGeometry(m(w), altura, m(h)).translate(m(x + w / 2), altura / 2, m(y + h / 2)));
  const paredes = new THREE.Mesh(mergeGeometries(caixas), M.parede);
  caixas.forEach((c) => c.dispose());
  g.add(paredes);

  // peças: caixa arredondada pelo retângulo em px, da cota y0 até y0 + h (m)
  const pecas = [];
  const caixa = (x0, z0, x1, z1, h, mat, y0 = 0, r = 0.03) => {
    const w = m(x1 - x0), d = m(z1 - z0), rr = Math.min(r, w / 2 - 0.001, d / 2 - 0.001, h / 2 - 0.001);
    const geo = rr > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, rr) : new THREE.BoxGeometry(w, h, d);
    const k = new THREE.Mesh(geo, mat); k.position.set(m((x0 + x1) / 2), y0 + h / 2, m((z0 + z1) / 2)); pecas.push(k); return k;
  };
  const cilindro = (cx, cz, rpx, h, mat, y0 = 0, rTopo) => {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(rTopo ?? m(rpx), m(rpx), h, 32), mat);
    k.position.set(m(cx), y0 + h / 2, m(cz)); pecas.push(k); return k;
  };
  // cadeira de jantar: assento + encosto do lado indicado ('n','s','l','o' = encosto em z-, z+, x+, x-)
  const cadeira = (cx, cz, encosto, mat = M.madeiraClara, t = 9) => {
    caixa(cx - t, cz - t, cx + t, cz + t, 0.06, mat, 0.42, 0.02);
    for (const [dx, dz] of [[-t + 2, -t + 2], [t - 2, -t + 2], [-t + 2, t - 2], [t - 2, t - 2]]) caixa(cx + dx - 1, cz + dz - 1, cx + dx + 1, cz + dz + 1, 0.42, M.escuro, 0, 0);
    const e = { n: [cx - t, cz - t, cx + t, cz - t + 2.5], s: [cx - t, cz + t - 2.5, cx + t, cz + t], o: [cx - t, cz - t, cx - t + 2.5, cz + t], l: [cx + t - 2.5, cz - t, cx + t, cz + t] }[encosto];
    caixa(...e, 0.42, mat, 0.46, 0.015);
  };
  // cama: base, colchão, travesseiros e cabeceira do lado indicado
  const cama = (x0, z0, x1, z1, cabeceira) => {
    caixa(x0, z0, x1, z1, 0.3, M.madeira, 0, 0.02);
    caixa(x0 + 1, z0 + 1, x1 - 1, z1 - 1, 0.24, M.lencol, 0.3, 0.06);
    const pe = { n: [x0 + 1, z1 - (z1 - z0) * 0.32, x1 - 1, z1 - 1], s: [x0 + 1, z0 + 1, x1 - 1, z0 + (z1 - z0) * 0.32], l: [x0 + 1, z0 + 1, x0 + (x1 - x0) * 0.32, z1 - 1] }[cabeceira];
    caixa(...pe, 0.05, M.manta, 0.53, 0.02);
    if (cabeceira === 'n') {
      caixa(x0 - 2, z0 - 4, x1 + 2, z0, 1.1, M.tecido, 0, 0.03);
      const n = (x1 - x0) > 60 ? 2 : 1, w = (x1 - x0 - 8) / n;
      for (let i = 0; i < n; i++) caixa(x0 + 4 + i * w + 1, z0 + 3, x0 + 4 + (i + 1) * w - 1, z0 + 14, 0.12, M.branco, 0.54, 0.05);
    } else {
      caixa(x1, z0 - 2, x1 + 4, z1 + 2, 1.0, M.tecido, 0, 0.03);
      caixa(x1 - 14, z0 + 4, x1 - 3, z1 - 4, 0.12, M.branco, 0.54, 0.05);
    }
  };
  const vaso = (cx, cz) => { caixa(cx - 6, cz - 8, cx + 6, cz + 8, 0.4, M.branco, 0, 0.05); caixa(cx - 6, cz - 9, cx + 6, cz - 5, 0.75, M.branco, 0, 0.03); };

  // ----- sacada: mesa redonda com 4 cadeiras e bancada da churrasqueira
  cilindro(80, 65, 26, 0.04, M.madeira, 0.72);
  cilindro(80, 65, 3, 0.72, M.escuro);
  cadeira(57, 44, 'n', M.escuro); cadeira(103, 44, 'n', M.escuro); cadeira(57, 87, 's', M.escuro); cadeira(103, 87, 's', M.escuro);
  caixa(176, 40, 210, 146, 0.9, M.pedra, 0, 0.01);
  caixa(178, 78, 208, 108, 0.02, M.escuro, 0.9, 0); // grelha

  // ----- living: sofá em L, duas poltronas, mesinha, poltronas redondas
  caixa(306, 56, 372, 92, 0.42, M.tecido, 0, 0.05);
  caixa(332, 92, 372, 150, 0.42, M.tecido, 0, 0.05);
  caixa(306, 56, 372, 65, 0.8, M.tecido, 0, 0.05);
  caixa(363, 56, 372, 150, 0.8, M.tecido, 0, 0.05);
  for (const [x0, z0] of [[312, 66], [334, 66], [336, 96], [336, 120]]) caixa(x0, z0, x0 + 22, z0 + 22, 0.12, M.almofada, 0.42, 0.05);
  for (const cx of [263, 318]) { caixa(cx - 16, 162, cx + 16, 198, 0.4, M.couro, 0, 0.05); caixa(cx - 16, 190, cx + 16, 198, 0.78, M.couro, 0, 0.04); caixa(cx - 16, 162, cx - 12, 198, 0.6, M.couro, 0, 0.02); caixa(cx + 12, 162, cx + 16, 198, 0.6, M.couro, 0, 0.02); }
  caixa(336, 165, 350, 179, 0.5, M.madeira, 0, 0.01);
  for (const [cx, cz] of [[283, 257], [345, 260]]) { cilindro(cx, cz, 17, 0.42, M.branco, 0, m(16)); cilindro(cx, cz, 17, 0.32, M.branco, 0.4, m(17)).scale.set(1, 1, 1); }
  cilindro(313, 247, 8, 0.45, M.pedra);

  // ----- jantar: mesa para 8
  caixa(70, 209, 196, 249, 0.05, M.madeira, 0.71, 0.08);
  caixa(96, 224, 100, 234, 0.71, M.escuro, 0, 0); caixa(166, 224, 170, 234, 0.71, M.escuro, 0, 0);
  for (const cx of [112, 142, 172]) { cadeira(cx, 197, 'n'); cadeira(cx, 261, 's'); }
  cadeira(76, 229, 'o'); cadeira(205, 229, 'l');

  // ----- cozinha: bar de madeira, bancada com cooktop, bancada lateral, banquetas e armários
  caixa(50, 316, 216, 338, 1.05, M.madeira, 0, 0.01);
  caixa(50, 338, 218, 372, 0.9, M.pedra, 0, 0.01);
  caixa(100, 343, 132, 362, 0.012, M.escuro, 0.9, 0);
  caixa(50, 372, 78, 452, 0.9, M.pedra, 0, 0.01);
  caixa(128, 418, 218, 452, 0.9, M.madeiraClara, 0, 0.01);
  for (const cx of [87, 118, 150, 182]) { cilindro(cx, 302, 8, 0.05, M.couro, 0.68); cilindro(cx, 302, 1.5, 0.68, M.escuro); }

  // ----- lavabo e serviço
  vaso(175, 478);
  caixa(68, 513, 92, 537, 0.85, M.branco, 0, 0.03);

  // ----- suíte 1: cama de casal, escrivaninha, armário, banheiro
  cama(88, 673, 168, 760, 'n');
  caixa(62, 622, 152, 640, 0.75, M.madeira, 0, 0.01);
  cadeira(106, 652, 's', M.escuro);
  caixa(200, 668, 229, 772, 2.2, M.madeiraClara, 0, 0.01);
  vaso(120, 563);
  caixa(140, 550, 196, 568, 0.85, M.pedra, 0, 0.01);

  // ----- suíte 2: cama king e armário
  cama(62, 791, 152, 882, 'n');
  caixa(200, 822, 229, 912, 2.2, M.madeiraClara, 0, 0.01);

  // ----- suíte 3: duas camas de solteiro (cabeceira na parede leste), poltronas e banco
  cama(287, 897, 345, 945, 'l'); cama(287, 957, 345, 1006, 'l');
  for (const cz of [915, 975]) { caixa(356, cz - 11, 376, cz + 11, 0.4, M.tecido, 0, 0.05); caixa(370, cz - 11, 376, cz + 11, 0.75, M.tecido, 0, 0.03); }
  caixa(354, 852, 380, 893, 0.45, M.madeiraClara, 0, 0.02);

  // ----- banheiros das suítes 2 e 3
  vaso(60, 1008); vaso(150, 965);

  for (const k of [paredes, ...pecas]) { k.castShadow = sombras; k.receiveShadow = sombras; }
  for (const k of pecas) g.add(k);
  return g;
}
