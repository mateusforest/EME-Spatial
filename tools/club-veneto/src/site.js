// Dados do Residencial Club Vêneto usados pela página e pelo 3D.
// Planta: pavimento tipo (3º, 4º e 5º pavimentos) do Bloco A, TBR Construções, prancha 09 de 30/07/2025.
// Eixos da planta: x para a direita (21,52 m), y para baixo (18,93 m).
import { PLAN } from './plan-data.js';
export { PLAN };

// contorno externo da torre, conforme as paredes da planta
export const FOOT = [
  [1.62, 0.6], [10.8, 0.6], [10.8, 0], [13.2, 0], [13.2, 0.6], [17.1, 0.6], [17.1, 0.25], [21.52, 0.25],
  [21.52, 18.68], [17.1, 18.68], [17.1, 18.33], [13.2, 18.33], [13.2, 18.93], [10.8, 18.93], [10.8, 18.33], [1.62, 18.33],
  [1.62, 15.6], [0, 15.6], [0, 3.33], [1.62, 3.33],
];

// modelos de planta do material de venda
export const TIPOS = {
  I: { nome: 'Planta I', titulo: '2 dormitórios', area: '49,50', img: 'planta-i', resumo: 'Sala e cozinha integradas, churrasqueira, 2 dormitórios e banheiro. Modelo adaptável.', cor: '#d0974a' },
  III: { nome: 'Planta III', titulo: '1 dormitório', area: '32,71', img: 'planta-iii', resumo: 'Sala e cozinha integradas, churrasqueira, 1 dormitório e banheiro.', cor: '#6f9488' },
  IV: { nome: 'Planta IV', titulo: 'Suíte e 1 dormitório', area: '55,85', img: 'planta-iv', resumo: 'Sala e cozinha integradas, churrasqueira, suíte, mais 1 dormitório e banheiro social.', cor: '#8b7fa8' },
};

// os 7 apartamentos do andar: final, modelo de planta e contorno na planta
export const UNITS = [
  { final: 1, tipo: 'I', poly: [[1.62, 0.6], [8.3, 0.6], [8.3, 7.05], [0, 7.05], [0, 3.33], [1.62, 3.33]] },
  { final: 2, tipo: 'III', poly: [[8.3, 0.6], [10.8, 0.6], [10.8, 0], [13.2, 0], [13.2, 7.05], [8.3, 7.05]] },
  { final: 3, tipo: 'IV', poly: [[13.2, 0.6], [17.1, 0.6], [17.1, 0.25], [21.52, 0.25], [21.52, 7.05], [13.2, 7.05]] },
  { final: 4, tipo: 'IV', poly: [[13.2, 11.88], [21.52, 11.88], [21.52, 18.68], [17.1, 18.68], [17.1, 18.33], [13.2, 18.33]] },
  { final: 5, tipo: 'III', poly: [[8.3, 11.88], [13.2, 11.88], [13.2, 18.93], [10.8, 18.93], [10.8, 18.33], [8.3, 18.33]] },
  { final: 6, tipo: 'I', poly: [[0, 11.88], [8.3, 11.88], [8.3, 18.33], [1.62, 18.33], [1.62, 15.6], [0, 15.6]] },
  { final: 7, tipo: 'III', poly: [[0, 7.05], [7.3, 7.05], [7.3, 11.88], [0, 11.88]] },
];
export const CORE = { hall: [[7.3, 7.05], [14.7, 7.05], [14.7, 11.88], [7.3, 11.88]], nucleo: [[14.7, 7.05], [21.52, 7.05], [21.52, 11.88], [14.7, 11.88]] };
export const ANDARES = [3, 4, 5]; // pavimentos desta planta
export const PE_DIREITO = 2.80;   // piso a piso, conforme a escada da planta

export function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// ambientes de cada apartamento, com as áreas da planta
export const roomsOf = u => PLAN.rooms.filter(r => inside(u.poly, r[0], r[1]) && r[3]).map(([x, y, nome, area]) => ({ x, y, nome, area }));
export const centroid = poly => { let x = 0, y = 0; for (const p of poly) { x += p[0]; y += p[1]; } return [x / poly.length, y / poly.length]; };

// Inventário ilustrativo do seletor. A chave inclui andar e final.
export const ESTOQUE = {
  demonstrativo: true,
  unidades: Object.fromEntries([3,4,5].flatMap(andar => [1,2,3,4,5,6,7].map(final => {
    const numero = String(andar) + final;
    return [numero, numero==='33' ? 'Disponível' : numero==='34' ? 'Reservado' : 'Vendido'];
  }))),
};
