// Apartamento (Final 01 do andar tipo) no referencial local da planta recortada:
// 1 px de planta-01.webp a partir de (370, 290) = 1/46,2 m; x para a direita, z para baixo (o mar fica em z pequeno).
// É o mesmo referencial de planta3d/interior.js. No Blender: X = x, Y = −z, Z para cima (o glTF volta a este referencial).
import { plateHalf } from '../../src/tower.js';
import { AMBIENTES, PX, RECORTE } from '../../planta3d/interior.js';

/** x local do eixo do prédio (758 px na planta): o Final 01 fica em x <= EIXO_X. */
export const EIXO_X = (758 - RECORTE[0]) / PX;
/** z local da frente da laje (300 px na planta). */
export const FRENTE_Z = (300 - RECORTE[1]) / PX;
export const PE_DIREITO = 2.75;
export const OLHOS = 1.6;

/** Borda da laje do Final 01 (metade de plateHalf, que vai do eixo para fora) no referencial local. */
export function lajeLocal() {
  return plateHalf().map(([px, pz]) => [EIXO_X - px, pz + FRENTE_Z]);
}

// onde se fica de pé em cada ambiente (px da planta recortada, no chão livre, fora dos móveis) e o rumo inicial do olhar:
// 0 = para o mar (−z); positivo gira para a esquerda (−x), como rotation.y no three
const CAMINHO = {
  sacada: [140, 62, 0], // a 1 m do guarda-corpo: o corrimão fica embaixo, fora da linha do mar
  living: [238, 156, -0.43], // do fundo da sala, vendo o estar e o mar
  jantar: [235, 228, Math.PI / 2],
  cozinha: [150, 405, 0],
  suite1: [190, 705, Math.PI / 2],
  suite2: [182, 852, Math.PI / 2],
  suite3: [262, 868, -3 * Math.PI / 4],
};

export const PONTOS = AMBIENTES.map(({ id, nome, x, y }) => {
  const [cx, cy, yaw] = CAMINHO[id] ?? [x, y, 0];
  return { id, nome, x: cx / PX, z: cy / PX, yaw };
});

export function pontoPor(id) {
  return PONTOS.find((p) => p.id === id) ?? PONTOS.find((p) => p.id === 'living');
}

// sacada, living, jantar e cozinha formam um vão só: entre eles a câmera voa. Indo para uma suíte (ou saindo dela)
// o caminho reto atravessaria paredes, então a cena escurece, troca de ponto e clareia.
const SOCIAL = new Set(['sacada', 'living', 'jantar', 'cozinha']);
export function daPraVoar(de, para) {
  return de === para || (SOCIAL.has(de) && SOCIAL.has(para));
}
