import { test } from 'node:test';
import assert from 'node:assert/strict';
import { category, maxSize } from '../shared/materials.ts';
import { validatePayload } from '../shared/portal-documents.ts';
const valid = {
  id: 'mat-' + crypto.randomUUID(),
  name: 'Bloco A',
  filename: 'planta.pdf',
  company: 'Empresa',
  project: 'residencial',
  sector: 'Arquitetura',
  category: 'Plantas',
  size: 12345,
  kind: 'material',
  archived: false,
  createdAt: new Date().toISOString(),
};
test('classifica plantas, logos, mídia, documentos e arquivos técnicos', () => {
  for (const [name, want] of Object.entries({
    'planta-01.pdf': 'Plantas',
    'logo.svg': 'Logos',
    'LIVING.JPG': 'Imagens',
    'video.mov': 'Vídeos',
    'minuta.docx': 'Documentos',
    'apartamento.glb': 'Arquivos',
    'Implantação.webp': 'Plantas',
  }))
    assert.equal(category(name), want);
});
test('material pode ser institucional, de projeto ou arquivado', () => {
  for (const row of [valid, { ...valid, project: '' }, { ...valid, archived: true }])
    assert.deepEqual(validatePayload('media', row), row);
});
test('metadados inválidos e tamanhos fora do limite são recusados', () => {
  for (const patch of [
    { project: '../p' },
    { sector: '' },
    { id: 'foo' },
    { size: maxSize + 1 },
    { size: 0 },
    { category: 'não reconhecida' },
    { company: '   ' },
  ])
    assert.throws(() => validatePayload('media', { ...valid, ...patch }));
});
