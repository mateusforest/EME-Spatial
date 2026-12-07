// Olhar em volta e caminhar entre pontos no cenário Apartamento. Funções puras: o cenário guarda o estado.
// yaw como rotation.y no three (0 = para −z, positivo gira para a esquerda); pitch positivo olha para cima.
export const PITCH_MAX = Math.PI / 3;

const trava = (v, a, b) => Math.min(b, Math.max(a, v));
const angulo = (a) => Math.atan2(Math.sin(a), Math.cos(a));   // leva para (−π, π]

/** Arrastar o mundo, como no Street View: dx > 0 gira a vista para a esquerda; dy > 0 olha para cima. */
export function arrastar({ yaw, pitch }, dx, dy, sens = 0.005) {
  return { yaw: yaw + dx * sens, pitch: trava(pitch + dy * sens, -PITCH_MAX, PITCH_MAX) };
}

/** Ponto do voo em t (0..1), com smoothstep e o giro pelo menor ângulo. */
export function interpolar(de, para, t) {
  if (t <= 0) return { x: de.x, z: de.z, yaw: de.yaw };
  const k = t >= 1 ? 1 : t * t * (3 - 2 * t);
  return { x: de.x + (para.x - de.x) * k, z: de.z + (para.z - de.z) * k, yaw: de.yaw + angulo(para.yaw - de.yaw) * k };
}
