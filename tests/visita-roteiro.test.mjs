import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarRoteiro, duracaoFala, duracaoCaminhoPrincipal, palavras, MAX_PALAVRAS_FALA } from '../tools/visita-guiada/core/roteiro.mjs';

const min = () => JSON.parse(readFileSync(new URL('./fixtures/visita-minima.json', import.meta.url), 'utf8'));

test('roteiro mínimo é válido', () => assert.deepEqual(validarRoteiro(min()), []));
test('destino inexistente', () => { const r = min(); r.paradas.a.saidas[0].destino = 'x'; assert.match(validarRoteiro(r).join('\n'), /parada "a".*destino "x" não existe/); });
test('dúvida citada e não definida', () => { const r = min(); r.paradas.a.duvidas = ['nada']; assert.match(validarRoteiro(r).join(), /dúvida "nada"/); });
test('módulo aponta para parada inexistente', () => { const r = min(); r.modulos[0].inicio = 'x'; assert.match(validarRoteiro(r).join(), /módulo .*"x"/); });
test('parada inalcançável', () => { const r = min(); r.paradas.c = structuredClone(r.paradas.b); assert.match(validarRoteiro(r).join(), /parada "c" não é alcançável/); });
test('fala acima de 75 palavras', () => { const r = min(); r.paradas.a.fala.texto = 'palavra '.repeat(76); assert.match(validarRoteiro(r).join(), /75 palavras/); });
test('WhatsApp fora do padrão 55 + DDD + número', () => { const r = min(); r.mesa.corretores[0].whatsapp = '54999902688'; assert.match(validarRoteiro(r).join(), /WhatsApp/); });
test('mesa sem tipos', () => { const r = min(); r.mesa.tipos = {}; assert.match(validarRoteiro(r).join(), /tipos/); });
test('parada da mesa inexistente', () => { const r = min(); r.mesa.parada = 'x'; assert.match(validarRoteiro(r).join(), /mesa/); });
test('duracaoFala: 25 palavras = 10 s', () => assert.equal(duracaoFala('a '.repeat(25)), 10));
test('caminho principal: 10 + 6 + 10 + 1 + 10 + 4×2 = 45 s', () => assert.equal(duracaoCaminhoPrincipal(min()), 45));
test('caminho com ciclo sem mesa lança erro', () => { const r = min(); r.paradas.b.saidas[0].destino = 'a'; assert.throws(() => duracaoCaminhoPrincipal(r), /ciclo/); });

test('palavras ignora espaços extras e vazio', () => {
  assert.equal(palavras('  um   dois\ntrês '), 3);
  assert.equal(palavras(''), 0);
  assert.equal(palavras(null), 0);
  assert.equal(MAX_PALAVRAS_FALA, 75);
});
test('saída com define de tipo inexistente', () => { const r = min(); r.paradas.a.saidas[0].define = { tipo: 'zzz' }; assert.match(validarRoteiro(r).join(), /tipo "zzz"/); });
test('várias saídas exigem pergunta', () => { const r = min(); delete r.paradas.a.pergunta; assert.match(validarRoteiro(r).join(), /pergunta/); });
test('parada da mesa não pode ter saídas', () => { const r = min(); r.paradas.mesa.saidas = structuredClone(r.paradas.b.saidas); assert.match(validarRoteiro(r).join(), /parada "mesa".*saídas/); });
test('mesa com fala de 76 palavras', () => { const r = min(); r.mesa.falas.gostou = 'x '.repeat(76); assert.match(validarRoteiro(r).join(), /75 palavras/); });
test('roteiro malformado não lança', () => {
  assert.ok(validarRoteiro(null).length > 0);
  assert.ok(validarRoteiro({}).length > 0);
});
test('caminho principal acima de 240 s é reportado', () => {
  const r = min();
  let anterior = 'b';
  for (let i = 0; i < 8; i++) {
    const id = `x${i}`;
    r.paradas[id] = structuredClone(r.paradas.b);
    r.paradas[id].fala.texto = 'x '.repeat(75);
    r.paradas[id].saidas[0].destino = 'mesa';
    r.paradas[anterior].saidas[0].destino = id;
    anterior = id;
  }
  assert.ok(duracaoCaminhoPrincipal(r) > 240);
  assert.match(validarRoteiro(r).join(), /240 s/);
});

// Revisão final: os campos com que a mesa faz contas, o slug e a mídia que o player ainda não usa.
const erros = (mudar) => { const r = min(); mudar(r); return validarRoteiro(r).join('\n'); };
const cond = (r) => r.mesa.condicoes;

test('slug só com minúsculas, números e hífens', () => {
  assert.match(erros((r) => { r.slug = 'Visita Teste'; }), /"slug".*minúsculas/);
  assert.match(erros((r) => { r.slug = '../fora'; }), /"slug"/);
  assert.equal(erros((r) => { r.slug = 'visita-2-teste'; }), '');
});

test('preço de cada tipo: número maior que zero', () => {
  assert.match(erros((r) => { r.mesa.tipos['final-01'].preco = '1500000'; }), /tipo "final-01".*"preco"/);
  assert.match(erros((r) => { r.mesa.tipos['final-01'].preco = 0; }), /tipo "final-01".*"preco"/);
});

test('área de cada tipo: número maior que zero', () => {
  assert.match(erros((r) => { r.mesa.tipos['final-01'].area = -1; }), /tipo "final-01".*"area"/);
  assert.match(erros((r) => { delete r.mesa.tipos['final-01'].area; }), /tipo "final-01".*"area"/);
});

test('entrega no formato AAAA-MM', () => {
  assert.match(erros((r) => { r.empreendimento.entrega = '2028-13'; }), /"empreendimento.entrega".*AAAA-MM/);
  assert.match(erros((r) => { delete r.empreendimento.entrega; }), /"empreendimento.entrega".*AAAA-MM/);
});

test('mesa.hoje: null ou AAAA-MM', () => {
  assert.match(erros((r) => { r.mesa.hoje = '2027-3'; }), /"hoje".*AAAA-MM/);
  assert.equal(erros((r) => { r.mesa.hoje = '2027-03'; }), '');
  assert.equal(erros((r) => { r.mesa.hoje = null; }), '');
});

test('entrada mínima de 0 a 100%', () => {
  assert.match(erros((r) => { cond(r).entrada_min_pct = 120; }), /"entrada_min_pct".*0 a 100/);
  assert.match(erros((r) => { delete cond(r).entrada_min_pct; }), /"entrada_min_pct"/);
});

test('parte da obra de 0 a menos de 100%', () => {
  assert.match(erros((r) => { cond(r).obra_pct = 100; }), /"obra_pct"/);
  assert.match(erros((r) => { cond(r).obra_pct = -5; }), /"obra_pct"/);
  assert.equal(erros((r) => { cond(r).obra_pct = 0; }), '');
});

test('mensais_max: inteiro de 1 para cima', () => {
  assert.match(erros((r) => { delete cond(r).mensais_max; }), /"mensais_max"/);
  assert.match(erros((r) => { cond(r).mensais_max = 0; }), /"mensais_max"/);
  assert.match(erros((r) => { cond(r).mensais_max = 12.5; }), /"mensais_max"/);
});

test('reforco_periodicidade_meses: inteiro de 1 para cima', () => {
  assert.match(erros((r) => { cond(r).reforco_periodicidade_meses = 0; }), /"reforco_periodicidade_meses"/);
});

test('financiamento com taxa e prazo positivos', () => {
  assert.match(erros((r) => { delete cond(r).financiamento; }), /"financiamento.taxa_anual_pct"[\s\S]*"financiamento.prazo_meses"/);
  assert.match(erros((r) => { cond(r).financiamento.taxa_anual_pct = 0; }), /"financiamento.taxa_anual_pct"/);
  assert.match(erros((r) => { delete cond(r).financiamento.prazo_meses; }), /"financiamento.prazo_meses"/);
});

test('desconto à vista: ausente, ou de 0 a 100%', () => {
  assert.equal(erros((r) => { delete cond(r).desconto_avista_pct; }), '');
  assert.match(erros((r) => { cond(r).desconto_avista_pct = 150; }), /"desconto_avista_pct"/);
  assert.match(erros((r) => { cond(r).desconto_avista_pct = '5'; }), /"desconto_avista_pct"/);
});

test('pede_nome: "opcional" ou "nao"; "obrigatorio" ainda não existe', () => {
  assert.equal(erros((r) => { r.mesa.pede_nome = 'nao'; }), '');
  assert.match(erros((r) => { r.mesa.pede_nome = 'obrigatorio'; }), /"pede_nome".*"obrigatorio" ainda não/);
  assert.match(erros((r) => { r.mesa.pede_nome = 'sim'; }), /"pede_nome"/);
});

test('fala com vídeo exige o áudio da voz', () => {
  assert.match(erros((r) => { r.paradas.a.fala.video = 'falas/a.webm'; }), /parada "a".*vídeo.*"audio"/);
  assert.match(erros((r) => { r.paradas.a.fala.video_hevc = 'falas/a.mov'; }), /parada "a".*vídeo.*"audio"/);
  assert.match(erros((r) => { r.paradas.a.fala.video_alfa = 'falas/a-alfa.mp4'; }), /parada "a".*vídeo.*"audio"/);
  assert.equal(erros((r) => { Object.assign(r.paradas.a.fala, { video: 'falas/a.webm', audio: 'falas/a.m4a' }); }), '');
});

test('fala com vídeo exige a âncora da corretora', () => {
  assert.match(erros((r) => { Object.assign(r.paradas.a.fala, { video: 'falas/a.webm', audio: 'falas/a.m4a', ancora: null }); }), /parada "a".*vídeo.*"ancora"/);
});

test('sol precisa ser null: a luz por horário ainda não existe no player', () => {
  assert.match(erros((r) => { r.paradas.a.sol = { horarios: [{ hora: 8, img: 'sol/a-08.webp' }] }; }), /parada "a".*Luz por horário ainda não existe no player/);
});

test('filme da parada (video_cena): exige o áudio da voz, e o filme em pé não vale sozinho', () => {
  assert.match(erros((r) => { r.paradas.a.fala.video_cena = 'filme/a.mp4'; }), /parada "a".*"video_cena".*"audio"/);
  assert.match(erros((r) => { Object.assign(r.paradas.a.fala, { video_cena_celular: 'filme/a-m.mp4', audio: 'filme/a.m4a' }); }), /parada "a".*"video_cena_celular".*falta o "video_cena"/);
  assert.equal(erros((r) => { Object.assign(r.paradas.a.fala, { video_cena: 'filme/a.mp4', video_cena_celular: 'filme/a-m.mp4', audio: 'filme/a.m4a' }); }), '');
});

test('voz_no_filme: a duração da voz que vai dentro do filme; exige o filme e um número maior que zero', () => {
  const comFilme = { video_cena: 'filme/a.mp4', audio: 'filme/a.m4a' };
  assert.equal(erros((r) => { Object.assign(r.paradas.a.fala, comFilme, { voz_no_filme: 15.04 }); }), '');
  assert.match(erros((r) => { r.paradas.a.fala.voz_no_filme = 15.04; }), /parada "a".*"voz_no_filme".*falta o "video_cena"/);
  assert.match(erros((r) => { Object.assign(r.paradas.a.fala, comFilme, { voz_no_filme: 0 }); }), /parada "a".*"voz_no_filme".*maior que zero/);
  assert.match(erros((r) => { Object.assign(r.paradas.a.fala, comFilme, { voz_no_filme: '15' }); }), /parada "a".*"voz_no_filme".*maior que zero/);
});

test('marcas da legenda: uma por trecho, em ordem', () => {
  const com = (marcas) => erros((r) => { Object.assign(r.paradas.a.fala, { texto: 'Uma frase. Outra frase. E a última.', marcas }); });
  assert.equal(com([0.5, 2, 3.5]), '');
  assert.match(com([0.5, 2]), /parada "a".*"marcas".*3 nesta fala/);
  assert.match(com([2, 0.5, 3.5]), /"marcas"/);
});
