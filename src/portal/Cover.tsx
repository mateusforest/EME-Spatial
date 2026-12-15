import { useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import type { Entry } from '../../shared/management';
import type { RealProject } from '../../shared/portal-projects';

// O endereço de um arquivo privado vence em 15 minutos; guardamos por 10.
const cache = new Map<string, { url: string; at: number }>();
export async function coverUrl(deal?: Pick<Entry, 'cover'>, site?: RealProject) {
  const id = deal?.cover;
  if (!id) return site?.cover || '';
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 600000) return hit.url;
  try {
    const { urlFor } = await import('./material-data');
    const url = await urlFor({ id } as Parameters<typeof urlFor>[0]);
    cache.set(id, { url, at: Date.now() });
    return url;
  } catch {
    return site?.cover || '';
  }
}
export function Cover({ deal, site }: { deal?: Pick<Entry, 'cover'>; site?: RealProject }) {
  const [url, setUrl] = useState(deal?.cover ? '' : site?.cover || '');
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    let active = true;
    setBroken(false);
    void coverUrl(deal, site).then((next) => active && setUrl(next));
    return () => {
      active = false;
    };
  }, [deal?.cover, site?.cover]);
  return url && !broken ? (
    <img loading="lazy" src={url} alt="" onError={() => setBroken(true)} />
  ) : (
    <span className="cover-empty" aria-hidden="true">
      <Building2 strokeWidth={1.4} />
    </span>
  );
}
// Reduz a foto no navegador antes de enviar: a capa abre rápido mesmo a partir de um render pesado.
export async function shrink(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw Error('Não foi possível abrir essa imagem. Use um arquivo JPG, PNG ou WebP.');
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.84));
  if (!blob) throw Error('Não foi possível preparar essa imagem. Tente outro arquivo.');
  return new File([blob], 'capa-' + file.name.replace(/\.[^.]+$/, '').slice(0, 80) + '.jpg', {
    type: 'image/jpeg',
  });
}
