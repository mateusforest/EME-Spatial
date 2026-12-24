// Visita 360° do Residencial Atlântico: o manifesto bate com os arquivos publicados e a página traz o essencial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// PASTA_360 aponta o teste para outra pasta (a entrega, antes de publicar)
const raiz = process.env.PASTA_360 || join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'visitar', 'residencial-atlantico', '360');
const dados = JSON.parse(readFileSync(join(raiz, 'pontos.json'), 'utf8'));
const html = readFileSync(join(raiz, 'index.html'), 'utf8');
const nomes = Object.keys(dados.pontos);

test('todo panorama do manifesto existe em disco: seis faces no tamanho médio e, onde o ponto anuncia, no nítido', () => {
  assert.equal(dados.formato, 'cubo');
  const faltando = [];
  for (const [nome, p] of Object.entries(dados.pontos)) {
    for (const [hora, luzes] of Object.entries(p.horas)) {
      for (const luz of luzes) {
        for (const tam of Object.keys(dados.tamanhos)) {
          if (tam === 'g' && !p.g) continue;
          for (let f = 0; f < 6; f++) {
            // usa: hora que mostra a imagem de outra (18h de inverno ja e noite; na garagem o sol nao entra)
            const arq = join(raiz, 'img', tam, `${nome}__${p.usa?.[hora] || hora}__${luz}__${f}.webp`);
            if (!existsSync(arq) || statSync(arq).size < 500) faltando.push(`${tam}/${nome}__${hora}__${luz}__${f}`);
          }
        }
      }
    }
  }
  assert.deepEqual(faltando, []);
});

test('mar e distância: o que o ponto anuncia existe em disco, e todo ponto tem posição', () => {
  assert.equal(typeof dados.mar_z, 'number');
  for (const [nome, p] of Object.entries(dados.pontos)) {
    assert.ok(Array.isArray(p.pos) && p.pos.length === 3, nome);
    if (p.mar) assert.ok(existsSync(join(raiz, 'img', 'apoio', `${nome}__mar.png`)), `${nome}: mar`);
    if (p.prof) assert.ok(existsSync(join(raiz, 'img', 'apoio', `${nome}__prof.png`)), `${nome}: distância`);
    // o passeio pede a versão leve do mapa de distância: 1024 no computador, 512 no celular (prof_leve.py)
    if (p.prof) for (const n of [1024, 512]) assert.ok(existsSync(join(raiz, 'img', 'apoio', `${nome}__prof${n}.png`)), `${nome}: distância leve ${n}`);
  }
});

test('cada ponto tem a luz acesa em toda hora que anuncia, e a hora é uma das do manifesto', () => {
  for (const [nome, p] of Object.entries(dados.pontos)) {
    assert.ok(Object.keys(p.horas).length > 0, nome);
    for (const [hora, luzes] of Object.entries(p.horas)) {
      assert.ok(dados.horas.includes(hora), `${nome}: ${hora}`);
      assert.ok(luzes.includes('on'), `${nome}: ${hora} sem luz acesa`);
      for (const l of luzes) assert.ok(l === 'on' || l === 'off', `${nome}: ${l}`);
    }
  }
});

test('ordem, grupos e marcas só apontam para pontos que existem', () => {
  // a sacada dos outros andares fica fora da ordem do passeio: chega-se a ela pelo seletor de andar
  assert.deepEqual([...dados.ordem].sort(), nomes.filter(n => !dados.pontos[n].base).sort());
  const grupos = dados.grupos.map(g => g.id);
  for (const [nome, p] of Object.entries(dados.pontos)) {
    assert.ok(p.nome && grupos.includes(p.grupo), nome);
    for (const m of p.marcas) {
      assert.ok(dados.pontos[m.para], `${nome} -> ${m.para}`);
      assert.notEqual(m.para, nome);
      assert.ok(m.yaw >= -180 && m.yaw <= 180 && m.pitch >= -90 && m.pitch <= 90, `${nome} -> ${m.para}`);
    }
  }
});

test('só o apartamento tem luz interna e ponto na planta, e os pontos caem dentro da planta', () => {
  for (const [nome, p] of Object.entries(dados.pontos)) {
    const temOff = Object.values(p.horas).some(l => l.includes('off'));
    if (!p.grupo.startsWith('apto')) { assert.equal(temOff, false, nome); assert.equal(p.planta, undefined, nome); continue; }
    if (p.base) assert.equal(temOff, false, nome);
    assert.ok(Array.isArray(p.planta), nome);
    for (const v of p.planta) assert.ok(v > 0.02 && v < 0.98, `${nome}: ${p.planta}`);
  }
  assert.ok(existsSync(join(raiz, 'planta.webp')));
});

test('a barra do sol: toda parada de hora e estação existe em todos os pontos', { skip: !dados.sol }, () => {
  const { estacoes, horarios, padrao } = dados.sol;
  assert.ok(estacoes.length >= 1 && horarios.length >= 2);
  const todas = estacoes.flatMap(e => horarios.map(h => e.id + String(h).padStart(2, '0')));
  assert.deepEqual([...dados.horas].sort(), [...todas].sort());
  assert.ok(todas.includes(padrao));
  for (const [nome, p] of Object.entries(dados.pontos)) for (const h of todas) assert.ok(p.horas[h], `${nome}: falta ${h}`);
});

test('os dois finais se espelham e a sacada sobe e desce de andar', { skip: !dados.sol }, () => {
  for (const [nome, p] of Object.entries(dados.pontos)) {
    if (p.par) {
      const q = dados.pontos[p.par];
      assert.ok(q && q.par === nome, `${nome} <-> ${p.par}`);
      assert.notEqual(q.grupo, p.grupo, nome);
      assert.equal(q.andar, p.andar, nome);
    }
    const b = p.base && dados.pontos[p.base];
    if (b && b.andares) { assert.ok(b.andares[p.andar] === nome, nome); assert.deepEqual(p.marcas, b.marcas, nome); }      // de qualquer andar se entra no apartamento decorado pelo piso
    else if (p.base) assert.ok(b && p.marcas.length >= 1, `${nome}: ponto de passagem sem saida`);
    if (p.andares) assert.ok(!p.andares['1'], `${nome}: o 1º pavimento é o do lazer, os apartamentos começam no 2º`);
    if (p.andares) assert.deepEqual(Object.keys(p.andares).map(Number).sort((x, y) => x - y), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], `${nome}: são 11 andares de apartamento tipo, do 2º ao 12º`);
    if (p.andares) for (const [a, n] of Object.entries(p.andares)) assert.ok(dados.pontos[n] && (n === nome || dados.pontos[n].andar === Number(a)), `${nome}: ${a}`);
  }
  for (const g of dados.grupos.filter(x => x.final)) assert.ok(nomes.some(n => dados.pontos[n].grupo === g.id), g.id);
});

test('a página carrega seus arquivos, não é indexada e avisa que a perspectiva é ilustrativa', () => {
  for (const arq of ['passeio.css', 'passeio.js', 'motor.js']) {
    assert.ok(existsSync(join(raiz, arq)), arq);
  }
  assert.match(html, /src="\.\/motor\.js/);
  assert.doesNotMatch(html, /pannellum/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /Perspectiva ilustrativa/);
  assert.match(html, /href="\.\.\/"/);
  assert.match(html, /role="switch"/);
  assert.match(html, /id="hora-campo" role="radiogroup"/);       // a hora do sol: uma parada por horário, um toque por hora
  assert.match(html, /id="andar"/);
});

test('filmes do caminho, planta do Final 02 e sons: o que a visita chama existe em disco', () => {
  for (const f of dados.filmes || []) assert.ok(existsSync(join(raiz, 'img', 'anda', f + '.mp4')) && statSync(join(raiz, 'img', 'anda', f + '.mp4')).size > 20000, f);
  if (dados.planta?.f2) assert.ok(existsSync(join(raiz, 'planta_f2.webp')));
  const js = readFileSync(join(raiz, 'passeio.js'), 'utf8');
  if (js.includes("'./som/'")) for (const s of ['mar', 'rua', 'dentro', 'garagem', 'buzina']) assert.ok(existsSync(join(raiz, 'som', s + '.mp3')), s);
});
