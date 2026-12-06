import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { criarVisita } from '../tools/visita-guiada/core/visita.mjs';
import { simularLancamento, reais } from '../tools/visita-guiada/core/simulacao.mjs';
import { mensagemLead, linkWhatsApp, trocarMeioPar } from '../tools/visita-guiada/core/lead.mjs';

const base = JSON.parse(readFileSync(new URL('./fixtures/visita-minima.json', import.meta.url), 'utf8'));
const corretor = base.mesa.corretores[0];

function visitaPronta(r) {
  const v = criarVisita(r, 'a');
  v.escolher(0);
  v.abrirDuvida('vagas');
  return v;
}
const simular = (forma) =>
  simularLancamento({
    preco: 1500000, forma, entrada: 300000, parcelas: 24,
    reforcos: { quantidade: 4, valor: 25000 },
    hoje: '2026-12', entrega: '2028-12', condicoes: base.mesa.condicoes,
  });

test('mensagem completa', () => {
  const r = structuredClone(base);
  const m = mensagemLead({ r, visita: visitaPronta(r), sim: simular('financiamento'), corretor, nome: 'Carla' });
  assert.match(m, /^Olá, Ana Ribeiro! Fiz a visita guiada do Residencial Teste\./);
  assert.ok(m.includes('Apartamento: Final 01 (156,52 m²)'));
  assert.ok(m.includes('Vi: Recepção, Sala'));
  assert.ok(m.includes('Dúvidas que abri: Quantas vagas?'));
  assert.ok(m.includes('Pagamento: Financiamento'));
  assert.ok(m.includes(`entrada ${reais(300000)}, 24 mensais de ${reais(2083.33)}, 4 reforços de ${reais(25000)}, saldo nas chaves ${reais(1050000.08)}`));
  assert.ok(m.includes(`parcela do banco de ${reais(12879.9)} a ${reais(2944.34)} (SAC, 360 meses)`));
  assert.ok(m.includes('Meu nome: Carla'));
  assert.ok(m.endsWith('(Visita de demonstração: valores de exemplo.)'));
});

test('à vista e preferência', () => {
  const r = structuredClone(base);
  const v = visitaPronta(r);
  v.preferencia = 'pronto';
  const m = mensagemLead({ r, visita: v, sim: simular('avista'), corretor, nome: '' });
  assert.ok(m.includes('Prefiro: imóvel pronto'));
  assert.ok(m.includes('Pagamento: À vista'));
  assert.ok(m.includes(`Pré-simulação (estimativa): à vista ${reais(1425000)}`));
  assert.ok(!m.includes('mensais'));
});

test('sem simulação e sem nome: omite as linhas', () => {
  const r = structuredClone(base);
  r.exemplo = false;
  const m = mensagemLead({ r, visita: visitaPronta(r), sim: null, corretor, nome: '   ' });
  assert.ok(!m.includes('Meu nome'));
  assert.ok(!m.includes('Pagamento:'));
  assert.ok(!m.includes('Pré-simulação'));
  assert.ok(!m.includes('demonstração'));
});

test('dez dúvidas: lista 8 e "e mais 2"', () => {
  const r = structuredClone(base);
  const v = criarVisita(r, 'a');
  for (let i = 1; i <= 10; i++) {
    r.duvidas[`d${i}`] = { pergunta: `Pergunta ${i}?`, fala: { texto: 'x', audio: null }, apoio: null };
    v.abrirDuvida(`d${i}`);
  }
  const m = mensagemLead({ r, visita: v, sim: null, corretor, nome: '' });
  const linha = m.split('\n').find((l) => l.startsWith('Dúvidas que abri:'));
  assert.ok(linha.includes('Pergunta 8?'));
  assert.ok(!linha.includes('Pergunta 9?'));
  assert.ok(linha.endsWith('e mais 2'));
  assert.ok(linkWhatsApp(corretor.whatsapp, m).startsWith('https://wa.me/'));
});

test('linkWhatsApp', () => {
  assert.ok(linkWhatsApp('5554999902688', 'a b').startsWith('https://wa.me/5554999902688?text=a%20b'));
  assert.throws(() => linkWhatsApp('54999902688', 'x'));
});

test('nome muito longo: entra cortado e sem quebras, e o link segue válido', () => {
  const r = structuredClone(base);
  const nome = `  Maria\n${'Fernanda '.repeat(40)}  `;
  const m = mensagemLead({ r, visita: visitaPronta(r), sim: null, corretor, nome });
  const linha = m.split('\n').find((l) => l.startsWith('Meu nome: '));
  assert.ok(linha.startsWith('Meu nome: Maria Fernanda Fernanda'));
  assert.ok(linha.length <= 'Meu nome: '.length + 80);
  assert.ok(linkWhatsApp(corretor.whatsapp, m).startsWith('https://wa.me/'));
});

test('mensal zerado não aparece na pré-simulação', () => {
  const r = structuredClone(base);
  const sim = simularLancamento({
    preco: 1500000, forma: 'parcelado', entrada: 450000, parcelas: 24,
    reforcos: { quantidade: 0, valor: 0 }, hoje: '2026-12', entrega: '2028-12', condicoes: base.mesa.condicoes,
  });
  const m = mensagemLead({ r, visita: visitaPronta(r), sim, corretor, nome: '' });
  assert.ok(!m.includes('mensais'));
  assert.ok(!m.includes('R$ 0,00'));
});

test('nome cortado no limite não parte um emoji: o link continua válido', () => {
  const r = structuredClone(base);
  const nome = `${'a'.repeat(79)}😀😀`; // o corte em 80 cai no meio do par UTF-16 do primeiro emoji
  const m = mensagemLead({ r, visita: visitaPronta(r), sim: null, corretor, nome });
  const linha = m.split('\n').find((l) => l.startsWith('Meu nome: '));
  assert.equal(linha, `Meu nome: ${'a'.repeat(79)}😀`);
  assert.ok(!/[\uD800-\uDFFF]/.test(linha.replace(/😀/g, '')), 'sem meio par solto');
  assert.doesNotThrow(() => linkWhatsApp(corretor.whatsapp, m));
});

test('meio par UTF-16 solto no nome (texto colado) não derruba o link', () => {
  const r = structuredClone(base);
  const m = mensagemLead({ r, visita: visitaPronta(r), sim: null, corretor, nome: 'Ana \uD83D Lima' });
  assert.ok(m.includes('Meu nome: Ana � Lima'));
  assert.doesNotThrow(() => linkWhatsApp(corretor.whatsapp, m));
});

// Revisão final: o substituto de toWellFormed (navegador sem ele) não usa lookbehind, que o Safari < 16.4 não lê.

test('trocarMeioPar: meio par solto vira U+FFFD, par inteiro fica (como toWellFormed)', () => {
  assert.equal(trocarMeioPar('Ana \uD83D Lima'), 'Ana � Lima');
  assert.equal(trocarMeioPar('a\uDE00b'), 'a�b');
  assert.equal(trocarMeioPar('\uDE00\uD83D'), '��'); // par invertido: os dois soltos
  assert.equal(trocarMeioPar('ok 😀 \uD83D'), 'ok 😀 �');
  assert.equal(trocarMeioPar('sem nada'), 'sem nada');
  for (const t of ['x\uD800', '\uDC00𐀀', 'a😀\uDBFFz']) assert.equal(trocarMeioPar(t), t.toWellFormed());
});

test('linkWhatsApp sem texto: só o número (antes do aceite)', () => {
  assert.equal(linkWhatsApp('5554999902688'), 'https://wa.me/5554999902688');
  assert.equal(linkWhatsApp('5554999902688', ''), 'https://wa.me/5554999902688');
  assert.throws(() => linkWhatsApp('54999902688'));
});

test('"Vi:" não lista a parada da mesa', () => {
  const r = structuredClone(base);
  const v = visitaPronta(r);
  v.escolher(0); // b -> mesa
  const m = mensagemLead({ r, visita: v, sim: null, corretor, nome: '' });
  assert.ok(m.includes('Vi: Recepção, Sala\n'));
  assert.doesNotMatch(m, /Vi:.*Mesa/);
});

test('"Vi:" some quando só a mesa foi vista (link direto #mesa)', () => {
  const r = structuredClone(base);
  const m = mensagemLead({ r, visita: criarVisita(r, 'mesa'), sim: null, corretor, nome: '' });
  assert.ok(!m.includes('Vi:'));
});
