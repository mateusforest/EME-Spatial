import { put } from '@vercel/blob/client';
import { category, ext, types, maxSize, validateMaterial } from '../../shared/materials';
import type { Material } from '../../shared/materials';
import { key, norm } from '../../shared/management';
import type { Entry } from '../../shared/management';
import { pageOf, realProjects } from '../../shared/portal-projects';
import { workspace, supabase } from './cloud';
import { readBlob74 } from './media-cloud';
import type { Media74 } from './production74';

export type Item = Omit<Material, 'kind'> & {
  url?: string;
  poster?: string;
  legacy?: Media74;
  version: number;
};
type Project = { id: string; name: string; company: string };
const brand = 'EME Spatial';
export function projectList(entries: Entry[]) {
  const projects = new Map<string, Project>();
  const linked = new Set(entries.filter((e) => e.type === 'contratos').map((e) => pageOf(e)?.slug));
  for (const s of realProjects.filter((s) => !linked.has(s.slug)))
    projects.set(s.slug, { id: s.slug, name: s.name, company: s.client || s.name });
  for (const r of workspace.list('operation'))
    if (!projects.has(r.document_id))
      projects.set(r.document_id, {
        id: r.document_id,
        name: (r.payload as { name: string }).name,
        company: brand,
      });
  for (const e of entries)
    if (e.type === 'contratos') projects.set(key(e), { id: key(e), name: e.name, company: e.client });
  return [...projects.values()];
}
const sources = [
  [
    'residencial-atlantico',
    'residencial-atlantico',
    'torre.webp aerea.webp piscina.webp living.webp cozinha.webp academia.webp hall.webp sacada.webp estar-mar.webp lobby.webp acesso.webp jantar.webp mare-sacada.webp sol-no-living.webp planta-01.webp planta-02.webp planta-corte.webp planta-frente-mar.webp planta-luz-natural.webp implantacao.webp sonego.png sonego-claro.png filme.mp4 filme-4k.mp4 visita-sofia.mp4 voo.mp4 abertura-15s.mp4 3d/apartamento/planta-mobiliada.glb',
  ],
  [
    'residencial-club-veneto',
    'club-veneto',
    'capa.webp apartamento-decorado.webp torres-aereo.webp sala-integrada.webp dormitorio-casal.webp piscina.webp cozinha.webp sala-tv.webp lazer-aereo.webp garagem.webp entrada.webp entre-torres.webp frente.webp deck.webp bar.webp banheiro.webp planta-i.webp planta-iii.webp planta-iv.webp pavimento-decorado.webp logo-club-veneto.png logo-club-veneto-branco.png assinatura-club-veneto.svg capa-filme.mp4 capa-suave.mp4',
  ],
  [
    'casa-bernardi-feliciano',
    'bernardi-feliciano/oficial',
    'render-frente.webp render-aerea.webp render-entardecer.webp render-esquina.webp render-quintal.webp render-sala.webp projeto-fachada.webp projeto-aerea.webp projeto-frente.webp terreno.webp planta-casas.webp implantacao.webp logo.png',
  ],
  [
    'de-container',
    'de-container',
    'capa.webp uso-casa.webp uso-escritorio.webp uso-loja.webp uso-terraco.webp',
  ],
  ['food-park-vacaria', 'food-park', 'capa.webp compartilhar.jpg'],
  ['', '', 'eme-spatial-logo.png'],
];
const posters: Record<string, string> = {
  'filme.mp4': 'torre.webp',
  'filme-4k.mp4': 'aerea.webp',
  'visita-sofia.mp4': 'visita-sofia-poster.webp',
  'voo.mp4': 'voo-poster.webp',
  'abertura-15s.mp4': 'abertura-15s-parado.webp',
  'capa-filme.mp4': 'capa.webp',
  'capa-suave.mp4': 'torres-aereo.webp',
};
export function assets(projects: Project[]): Item[] {
  const originals = sources.flatMap(([project, folder, files]) =>
    files.split(' ').map((file) => {
      const base = '/assets/' + (folder ? folder + '/' : '');
      const filename = file.split('/').pop()!;
      const type = filename.startsWith('sonego')
        ? 'Logos'
        : filename.endsWith('.glb')
          ? 'Arquivos'
          : category(filename);
      const label = filename
        .replace(/\.[^.]+$/, '')
        .replaceAll('-', ' ')
        .replace('aerea', 'aérea')
        .replace('aereo', 'aéreo')
        .replace('implantacao', 'implantação')
        .replace('sonego', 'Sônego')
        .replace('dormitorio', 'dormitório')
        .replace('eme spatial logo', 'EME Spatial')
        .replace('club veneto', 'Club Vêneto')
        .replace(/planta (i+)$/i, (m) => m.replace(/i+$/, (v) => v.toUpperCase()));
      return {
        id: base + file,
        name: label[0].toUpperCase() + label.slice(1),
        filename,
        project,
        company: projects.find((p) => p.id === project)?.company || brand,
        category: type,
        sector:
          type === 'Plantas'
            ? 'Arquitetura'
            : type === 'Logos'
              ? 'Identidade visual'
              : type === 'Arquivos'
                ? 'Produção 3D'
                : 'Marketing',
        size: 0,
        createdAt: '',
        archived: false,
        url: base + file,
        poster: posters[filename] ? base + posters[filename] : undefined,
        version: 0,
      };
    }),
  );
  const stored = workspace.list('media').map(({ payload, version }) => {
    const row = payload as Material | Media74;
    if (row.kind === 'material') return { ...row, version };
    const p = projects.find(
      (p) => p.id === row.origin.projectId || norm(p.name) === norm(row.origin.projectName),
    );
    return {
      id: row.id,
      name: row.name,
      filename: row.name,
      project: p?.id || row.origin.projectId,
      company: p?.company || brand,
      category: category(row.name),
      sector: 'Produção 3D',
      size: 0,
      createdAt: row.createdAt,
      archived: false,
      legacy: { ...row, blob: new Blob() },
      version,
    };
  });
  return [...stored, ...originals];
}
async function access(action: 'read' | 'upload', id: string, mime?: string) {
  const session = (await supabase?.auth.getSession())?.data.session;
  if (!session || session.user.id !== workspace.userId) throw Error('Entre novamente na conta.');
  const res = await fetch('/api/materiais', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
    body: JSON.stringify({ action, id, mime }),
  });
  if (!res.ok || workspace.userId !== session.user.id)
    throw Error('Acesso ao arquivo indisponível. Confira sua sessão.');
  return res.json();
}
export async function sendFile(
  file: File,
  info: Pick<Material, 'project' | 'company' | 'sector' | 'category'>,
  onProgress: (n: number) => void,
) {
  const owner = workspace.userId,
    id = 'mat-' + crypto.randomUUID();
  const m: Material = {
    ...info,
    id,
    kind: 'material',
    filename: file.name,
    name: file.name,
    createdAt: new Date().toISOString(),
    size: file.size,
    archived: false,
  };
  if (!file.size || file.size > maxSize) throw Error('Selecione um arquivo entre 1 byte e 500 MB.');
  validateMaterial(m);
  const mime = types[ext(file.name)] || 'application/octet-stream';
  const { token, pathname } = await access('upload', id, mime);
  await put(pathname, file, {
    access: 'private',
    token,
    contentType: mime,
    multipart: file.size > 8 * 1024 * 1024,
    onUploadProgress: (p) => onProgress(Math.round(p.percentage)),
  });
  await workspace.save('media', id, m, 0, owner);
  return id;
}
export async function updateItem(item: Item, patch: Partial<Material>) {
  if (item.url || item.legacy) throw Error('Edite este arquivo na origem.');
  const { version, ...rest } = item;
  await workspace.save('media', item.id, { ...rest, ...patch }, version);
}
export async function urlFor(item: Item) {
  if (item.url) return item.url;
  if (item.legacy) return URL.createObjectURL(await readBlob74(item.legacy));
  return (await access('read', item.id)).url as string;
}
export async function downloadItem(item: Item) {
  const source = await urlFor(item);
  let url = source;
  try {
    if (!item.url && !item.legacy) {
      const res = await fetch(source);
      if (!res.ok) throw Error('Não foi possível baixar este arquivo.');
      url = URL.createObjectURL(await res.blob());
    }
    const link = document.createElement('a');
    link.download = item.filename;
    link.href = url;
    link.click();
  } finally {
    if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
