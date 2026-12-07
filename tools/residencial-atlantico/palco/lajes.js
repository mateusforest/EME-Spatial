// Laje que fecha o apartamento não escolhido na Planta. 0 = aberto, 1 = fechado.
// estadoLajes interpola de onde as lajes estão (de) até o alvo, com t de 0 a 1 limitado e suavizado.
export function estadoLajes(final, t, de) {
  const alvo = { '01': final === '01' ? 0 : 1, '02': final === '02' ? 0 : 1 };
  const k = Math.min(1, Math.max(0, t));
  if (k >= 1) return alvo;
  const e = k * k * (3 - 2 * k);
  return { '01': de['01'] + (alvo['01'] - de['01']) * e, '02': de['02'] + (alvo['02'] - de['02']) * e };
}

// Núcleo de escadas, elevadores e hall, medido em planta-01.webp (46,2 px/m, eixo do prédio em x = 758 px,
// frente da sacada em y = 300 px): paredes do núcleo entre x ≈ 660 px e o eixo, e entre y ≈ 656 e 1110 px.
// A laje deixa esse retângulo aberto, para as áreas comuns continuarem à vista.
export const NUCLEO = { meiaLargura: (758 - 660) / 46.2 + 0.05, z0: (656 - 300) / 46.2 - 0.05, z1: (1110 - 300) / 46.2 + 0.05 };
