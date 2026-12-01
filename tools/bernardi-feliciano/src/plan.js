// Medidas tiradas do vetor da "planta lote.pdf" (lote 132, 216,40 m²).
// Coordenadas do lote em metros: x ao longo da Rua Taquari a partir da esquina com a Rua Carlos Schuler,
// y para dentro do lote a partir do alinhamento da Rua Taquari. A casa 2 é o espelho da casa 1 em x = 7,545.

export const LOT = {
  front: 15.30,       // testada na Rua Taquari
  leftDepth: 14.15,   // lado da Rua Carlos Schuler
  rightDepth: 14.07,
  divide: 7.50,       // divisa entre as duas unidades (7,50 m + 7,80 m)
  area: 216.40,
};

export const MIRROR_X = 15.09; // x da casa 2 = MIRROR_X - x da casa 1

// Volumes externos da casa 1
export const SALA = { x0: 1.005, x1: 3.696, y0: 4.916, y1: 9.462 };     // sala e cozinha
export const QUARTOS = { x0: 3.696, x1: 6.591, y0: 3.421, y1: 11.268 }; // dormitórios, banheiro e circulação
export const RIDGE_X = 3.774;  // cumeeira sobre a junção dos dois volumes
export const SLOPE = 0.47;     // caimento do telhado (≈ 25°), telha de barro
export const EAVE_Y = 2.80;    // altura do topo da parede externa no beiral do lado dos quartos
export const RIDGE_Y = EAVE_Y + SLOPE * (QUARTOS.x1 - RIDGE_X); // face inferior da estrutura na cumeeira
export const FLOOR_Y = 0.15;   // piso interno acima do terreno
export const CEIL_Y = FLOOR_Y + 2.60; // forro
export const OVERHANG = 0.50;  // beiral lateral
export const RAKE = 0.40;      // beiral nas empenas
export const WALL = 0.15;

// Paredes da casa 1 como retângulos em planta (x0, x1, y0, y1) com aberturas ao longo do eixo maior.
// tipo: 'porta' (do piso), 'janela', 'passagem'. Alturas medidas a partir do piso interno.
export const WALLS = [
  // sala: frente com as duas janelas estreitas e a porta de entrada
  { id: 'sala-frente', x0: 1.005, x1: 3.696, y0: 4.916, y1: 5.072, ext: 'frente', openings: [
    { a: 1.232, b: 1.591, sill: 0.45, head: 1.75, kind: 'fixa' },
    { a: 1.794, b: 2.153, sill: 0.85, head: 2.10, kind: 'fixa' },
    { a: 2.297, b: 3.098, sill: 0, head: 2.10, kind: 'entrada' },
  ] },
  { id: 'sala-lateral', x0: 1.005, x1: 1.148, y0: 4.916, y1: 9.462, ext: 'lado' },
  { id: 'sala-fundos', x0: 1.005, x1: 3.696, y0: 9.306, y1: 9.462, ext: 'fundos', openings: [
    { a: 1.447, b: 2.404, sill: 1.10, head: 2.10, kind: 'correr' },
  ] },
  // parede da junção: externa na frente e nos fundos, interna entre sala e circulação
  { id: 'juncao', x0: 3.696, x1: 3.852, y0: 3.421, y1: 11.268, ext: 'juncao', openings: [
    { a: 7.213, b: 8.218, sill: 0, head: 2.10, kind: 'interna' },
  ] },
  { id: 'quartos-frente', x0: 3.696, x1: 6.591, y0: 3.421, y1: 3.565, ext: 'frente', openings: [
    { a: 4.617, b: 5.574, sill: 1.00, head: 2.20, kind: 'persiana' },
  ] },
  { id: 'quartos-fundos', x0: 3.696, x1: 6.591, y0: 11.112, y1: 11.268, ext: 'fundos', openings: [
    { a: 4.689, b: 5.646, sill: 1.00, head: 2.20, kind: 'persiana' },
  ] },
  { id: 'quartos-lateral', x0: 6.447, x1: 6.591, y0: 3.421, y1: 11.268, ext: 'lado', openings: [
    { a: 7.44, b: 7.93, sill: 1.55, head: 2.05, kind: 'basculante' },
  ] },
  // internas
  { id: 'dorm1-banho', x0: 4.713, x1: 6.447, y0: 7.069, y1: 7.213 },
  { id: 'dorm1-porta', x0: 3.852, x1: 4.713, y0: 7.069, y1: 7.213, openings: [{ a: 3.852, b: 4.713, sill: 0, head: 2.10, kind: 'interna', swing: -1 }] },
  { id: 'banho-circ', x0: 4.797, x1: 4.952, y0: 7.213, y1: 9.115, openings: [{ a: 7.213, b: 8.014, sill: 0, head: 2.10, kind: 'interna', swing: 1 }] },
  { id: 'banho-dorm2', x0: 4.797, x1: 6.447, y0: 8.959, y1: 9.115 },
  { id: 'dorm2-porta', x0: 3.852, x1: 4.797, y0: 8.30, y1: 8.40, openings: [{ a: 3.852, b: 4.797, sill: 0, head: 2.10, kind: 'interna', swing: 1 }] },
];

export const ROOMS = [
  { id: 'sala', name: 'Sala e cozinha', area: '10,80 m²', x0: 1.148, x1: 3.696, y0: 5.072, y1: 9.306, spot: [2.2, 5.45, -0.35] },
  { id: 'circulacao', name: 'Circulação', area: '1,10 m²', x0: 3.852, x1: 4.797, y0: 7.213, y1: 8.30, spot: [4.3, 7.65, -1.5708] },
  { id: 'dorm1', name: 'Dormitório', area: '9,10 m²', x0: 3.852, x1: 6.447, y0: 3.565, y1: 7.069, spot: [4.1, 3.95, -0.64] },
  { id: 'banho', name: 'Banheiro', area: '2,45 m²', x0: 4.952, x1: 6.447, y0: 7.213, y1: 8.959, spot: [5.2, 7.5, -0.9] },
  { id: 'dorm2', name: 'Dormitório', area: '5,90 m²', x0: 3.852, x1: 6.447, y0: 8.40, y1: 11.112, spot: [4.3, 8.8, -0.5] },
];

// Mobiliário da planta (casa 1): caixas simples em planta com altura.
export const FURNITURE = [
  // sala e cozinha
  { kind: 'sofa', x0: 1.20, x1: 1.98, y0: 5.40, y1: 6.85 },
  { kind: 'rack', x0: 3.36, x1: 3.68, y0: 5.55, y1: 6.75, h: 0.48 },
  { kind: 'tv', x0: 3.66, x1: 3.69, y0: 5.62, y1: 6.68, z0: 1.05, z1: 1.68 },
  { kind: 'bancada', x0: 1.148, x1: 1.75, y0: 7.40, y1: 9.306 },
  { kind: 'bancada', x0: 1.75, x1: 2.75, y0: 8.75, y1: 9.306 },
  { kind: 'geladeira', x0: 3.02, x1: 3.68, y0: 8.66, y1: 9.30 },
  { kind: 'mesa', cx: 2.55, cy: 7.55, r: 0.42 },
  // dormitório de 9,10 m²
  { kind: 'cama', x0: 4.28, x1: 6.44, y0: 4.85, y1: 6.30, casal: true, head: '+x' },
  { kind: 'armario', x0: 4.80, x1: 6.44, y0: 6.47, y1: 7.069 },
  // dormitório de 5,90 m²
  { kind: 'cama', x0: 4.32, x1: 6.30, y0: 10.22, y1: 11.10, casal: false, head: '+x' },
  { kind: 'armario', x0: 4.60, x1: 6.44, y0: 9.115, y1: 9.66 },
  // banheiro
  { kind: 'vaso', cx: 5.10, cy: 8.70 },
  { kind: 'box', x0: 5.62, x1: 6.447, y0: 8.18, y1: 8.959 },
  { kind: 'pia', x0: 6.02, x1: 6.447, y0: 7.40, y1: 7.95 },
];
