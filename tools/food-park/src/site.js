// Implantação ilustrativa do food park de Vacaria, em metros. Usada pelo 3D e pela planta da página.
// Eixos: x para a direita de quem olha da rua, z para a rua (a frente do terreno fica em z = 0).
// Terreno e posições são um estudo: o local ainda será definido com a Prefeitura.

export const LOT = { x0: -18, x1: 18, z0: -30, z1: 0 };          // 36 × 30 m = 1.080 m²
export const LOT_AREA = (LOT.x1 - LOT.x0) * (LOT.z1 - LOT.z0);

// containers marítimos padrão ISO (medidas externas)
export const ISO = {
  20: { L: 6.058, W: 2.438, H: 2.591 },
  40: { L: 12.192, W: 2.438, H: 2.591 },
};

// face: para onde o balcão abre (+x, -x ou +z). x, z: centro do container no chão.
export const CONTAINERS = [
  { id: 1, pes: 20, x: -14.4, z: -17.2, face: '+x', cor: '#9e2a22', nome: 'Container 1', uso: 'Para locação', papel: 'loja' },
  { id: 2, pes: 20, x: -14.4, z: -9.4, face: '+x', cor: '#c7922f', nome: 'Container 2', uso: 'Para locação', papel: 'loja' },
  { id: 3, pes: 20, x: 14.4, z: -17.2, face: '-x', cor: '#4d6a4a', nome: 'Container 3', uso: 'Para locação', papel: 'loja' },
  { id: 4, pes: 20, x: 14.4, z: -9.4, face: '-x', cor: '#2f5868', nome: 'Container 4', uso: 'Para locação', papel: 'loja' },
  { id: 5, pes: 40, x: 0, z: -25.6, face: '+z', cor: '#26282b', nome: 'Container 5', uso: 'Dos idealizadores', papel: 'casa' },
];
export const dims = c => ISO[c.pes];
// retângulo ocupado no chão: [x0, x1, z0, z1]
export function footprint(c) {
  const { L, W } = dims(c), along = c.face === '+z';
  const hx = (along ? L : W) / 2, hz = (along ? W : L) / 2;
  return [c.x - hx, c.x + hx, c.z - hz, c.z + hz];
}
export const area = c => +(dims(c).L * dims(c).W).toFixed(1);

// praça
export const DECK = [-12, 12, -23.4, -4.2];             // piso de madeira
export const PERGOLA = [-8.4, 8.4, -20.4, -6.4];        // pergolado com varal de luzes
// mesas compartilhadas: 3 × 3 sob o pergolado, 8 lugares cada
export const TABLES = [];
for (const x of [-5.4, 0, 5.4]) for (const z of [-17.4, -13.4, -9.4]) TABLES.push({ x, z, L: 2.4, W: 0.8, seats: 8 });
// terraço sobre o container 5: mesas altas de 4 lugares
export const ROOF_TABLES = [{ x: -3.6, seats: 4 }, { x: 0, seats: 4 }, { x: 3.6, seats: 4 }];
export const STAIR = [-10.4, -6.2, -26.6, -25.4];       // escada metálica até o terraço (sobe em direção a +x)
export const KIDS = [-17.4, -10.4, -5.6, -1.0];          // espaço kids na grama da frente
export const BIKES = [10.4, 15.4, -3.4, -2.4];           // bicicletário
export const TOTEM = { x: 3.2, z: -1.0 };                // placa na entrada
export const ENTRY = [-2.6, 2.6];                        // abertura da cerca na frente

export const SEATS = TABLES.reduce((n, t) => n + t.seats, 0) + ROOF_TABLES.reduce((n, t) => n + t.seats, 0);
export const DECK_AREA = Math.round((DECK[1] - DECK[0]) * (DECK[3] - DECK[2]));
