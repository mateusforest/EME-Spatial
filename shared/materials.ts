export const categories = ['Imagens', 'Vídeos', 'Logos', 'Plantas', 'Documentos', 'Arquivos'] as const;
export type Category = (typeof categories)[number];
export const sectors = [
  'Marketing',
  'Comercial',
  'Identidade visual',
  'Arquitetura',
  'Produção 3D',
  'Engenharia',
  'Financeiro',
  'Jurídico',
  'Administrativo',
];
export const maxSize = 500 * 1024 * 1024;
export const types: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  pdf: 'application/pdf',
};
export const ext = (name: string) => name.split('.').pop()?.toLowerCase() || '';
export function category(name: string): Category {
  if (/logo|logotipo|assinatura|marca[-_ ]/i.test(name)) return 'Logos';
  if (/planta|implanta[çc][ãa]o|pavimento|\.(dwg|dxf|rvt)$/i.test(name)) return 'Plantas';
  if (/\.(mp4|webm|mkv|avi|mov|m4v)$/i.test(name)) return 'Vídeos';
  if (/\.(png|jpe?g|avif|gif|tiff?|webp|svg|heic|bmp)$/i.test(name)) return 'Imagens';
  if (/\.(pdf|docx?|xlsx?|pptx?|od[tsp]|txt|csv|rtf)$/i.test(name)) return 'Documentos';
  return 'Arquivos';
}
export type Material = {
  kind: 'material';
  id: string;
  name: string;
  filename: string;
  company: string;
  project: string;
  sector: string;
  category: Category;
  size: number;
  createdAt: string;
  archived: boolean;
};
export function validateMaterial(m: Material) {
  if (
    !/^mat-[a-f0-9-]{36}$/.test(m.id) ||
    m.kind !== 'material' ||
    ![m.name, m.filename, m.company, m.sector].every(
      (x) => typeof x === 'string' && x.trim() && x.length <= 255,
    ) ||
    typeof m.project !== 'string' ||
    !/^[-\w]{0,100}$/.test(m.project) ||
    !categories.includes(m.category) ||
    typeof m.archived !== 'boolean' ||
    !Number.isFinite(Date.parse(m.createdAt)) ||
    !Number.isSafeInteger(m.size) ||
    m.size < 1 ||
    m.size > maxSize
  )
    throw Error('Confira nome, empresa, setor e tamanho do material.');
  return m;
}
