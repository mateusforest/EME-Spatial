// Libera da memória da placa de vídeo tudo o que uma árvore Three.js usa: geometrias, materiais e as
// texturas presas aos materiais. Cada objeto é liberado uma vez, mesmo quando compartilhado.
export function descartar(raiz) {
  const geometrias = new Set(), materiais = new Set(), texturas = new Set();
  raiz.traverse((o) => {
    if (o.geometry) geometrias.add(o.geometry);
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) materiais.add(m);
  });
  for (const m of materiais) {
    for (const v of Object.values(m)) if (v && v.isTexture) texturas.add(v);
    if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) texturas.add(u.value);
  }
  for (const g of geometrias) g.dispose();
  for (const m of materiais) m.dispose();
  for (const t of texturas) t.dispose();
  return { geometrias: geometrias.size, materiais: materiais.size, texturas: texturas.size };
}
