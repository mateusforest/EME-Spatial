# Atlântico 3D: palco com Prédio e Planta (etapa 1) — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: usar superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar tarefa a tarefa. Os passos usam caixas `- [ ]`.

**Objetivo:** criar a página `/visitar/residencial-atlantico/3d/`, um palco que carrega um cenário por vez (Prédio e Planta nesta etapa) e libera o anterior. Na Planta, escolher um final fecha o outro com uma laje.

**Arquitetura:**
- Um módulo de palco cuida de rota (hash), barra de cenários, fade, carregamento e descarte.
- Cada cenário é um módulo carregado com `import()` dinâmico.
- Prédio e Planta usam o `startViewer` atual com perfis leves. Para isso, `startViewer` ganha opções e um `dispose()`. Os defaults não mudam, para a página principal e o filme não mudarem.

**Tecnologia:** Three.js 0.186, rolldown (ESM com divisão em pedaços), `node --test` para a lógica pura, painel do navegador (`preview`, porta 4198) para o visual.

**Desenho:** `docs/superpowers/specs/2026-12-07-atlantico-3d-cenas-design.md`.

## Restrições globais

- Respostas e textos de interface em pt-BR. Copy curta, verbo primeiro. Seguir `.ux-profile.md`.
- Layout sem rolagem lateral em 375 px e correto em 1280 px. `ux-audit` antes de dar como pronto.
- Por cenário: no máximo ~8 MB baixados e ~150 mil triângulos (`renderer.info.render.triangles`).
- Pixel ratio máximo: 1,5 em `pointer: coarse` e 2 no resto.
- `prefers-reduced-motion`: sem voos de câmera (duração 0,001 s) e troca só com fade.
- Final 01 em x < 0 e Final 02 espelho em x > 0. Andar da Planta: 10º (`floorY(10)`).
- **A página principal fica como está.** Só o link "Ver a planta em 3D" (`#plan-3d`) muda para o palco.
- `startViewer` sem as opções novas deve se comportar exatamente como hoje (página principal e filme).
- **Commits:** só dos arquivos da tarefa, nunca `git add -A`. A mensagem termina com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Publicação:** nada vai para `producao` sem o usuário dizer "publica".
- **Proibido ler:** `data/*.json` com chaves.

## Decisões (rulings) deste plano

- **Cada cenário cria o próprio canvas e o próprio renderer** dentro do palco e os destrói ao sair: `renderer.dispose()` e `renderer.forceContextLoss()`.
  - O desenho falava em "um renderer". Assim se reaproveita `startViewer` sem reescrevê-lo, e a perda de contexto garante que a memória da placa volta de fato.
  - Custo se errado: ~100 ms a mais por troca.
- **"Ver por dentro" da página principal continua cortando a torre ali mesmo**, porque escolhe o andar e o palco só tem o 10º. Só `#plan-3d` passa a apontar para o palco. O desenho, em "Fora do escopo", manda não mexer na página principal.
- **A barra só mostra os cenários que existem.** Nesta etapa são Prédio e Planta; Apartamento, Lazer e Vista entram nas etapas deles. Sem "Entrar" na Planta até existir o Apartamento.
- **A Planta mantém a torre inteira abaixo do corte**, porque a geometria é barata e aparece no enquadramento. O peso sai assim: sem cidade, sem bloom, sombra de 2048 px, mar com malha de 220. Se passar de 150 mil triângulos, esconder os andares abaixo do 7º.
- **Sem desenho sob demanda no Prédio e na Planta:** o mar anima sem parar, e parar o laço congelaria a água. O laço já pausa quando o canvas sai da tela. O desenho sob demanda entra nos cenários do Blender (etapas 2 a 4).
- **Rota:**
  - `3d/#predio` (padrão) e `3d/#planta`;
  - o final vai na query (`3d/?final=02#planta`);
  - hash desconhecido abre o Prédio.

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `tools/residencial-atlantico/src/viewer.js` (modificar) | Opções `cidade`, `sombra`, `bloom`, `mar`; método `dispose()`; expõe `lados` |
| `tools/residencial-atlantico/palco/rota.js` (criar) | Puro: lê e escreve a rota |
| `tools/residencial-atlantico/palco/descartar.js` (criar) | Puro: libera geometrias, materiais e texturas de uma árvore Three |
| `tools/residencial-atlantico/palco/trocador.js` (criar) | Puro: troca de cenário à prova de cliques rápidos |
| `tools/residencial-atlantico/palco/palco.js` (criar) | Entrada da página: DOM, barra, fade, carregamento, hashchange |
| `tools/residencial-atlantico/palco/cenas/predio.js` (criar) | Cenário Prédio |
| `tools/residencial-atlantico/palco/cenas/planta.js` (criar) | Cenário Planta (porta `planta3d/planta3d.js` + laje) |
| `tools/residencial-atlantico/palco/pagina.html` (criar) | Casca HTML e CSS do palco |
| `tools/residencial-atlantico/palco/build.mjs` (criar) | Gera `public/visitar/residencial-atlantico/3d/` (index.html + pedaços JS) |
| `public/visitar/residencial-atlantico/planta-3d/index.html` (substituir) | Redireciona para `../3d/` preservando `final` |
| `tools/residencial-atlantico/src/ui.js:216` (modificar) | `#plan-3d` → `3d/?final=NN#planta` |
| `tests/atlantico-palco.test.mjs` (criar) | Testes de rota, descarte e trocador |

`planta3d/` (pagina.html, planta3d.js, build.mjs) deixa de ser usado. `interior.js` continua, importado por `viewer.js`. Não apagar `planta3d/` nesta etapa.

## Foco de revisão

1. **Cliques rápidos durante o carregamento** (Planta → Prédio antes de a Planta terminar). Só o último cenário fica ativo, e o que terminou de carregar atrasado recebe `sair()`. Teste na Tarefa 2.
2. **Ir e voltar muitas vezes** (10 trocas). Não pode acumular contextos WebGL ("Too many active WebGL contexts") nem canvases no DOM. Verificação na Tarefa 5.
3. **Voltar do navegador** muda o hash e precisa trocar de cenário. Teste de rota na Tarefa 2 e verificação na Tarefa 5.
4. **Link antigo `planta-3d/?final=02`** tem de chegar à Planta no Final 02. Verificação na Tarefa 5.
5. **Trocar de final várias vezes seguidas** durante a animação da laje. Termina no estado do último clique, sem laje nos dois lados nem apartamento sumido dos dois. Teste da função pura `estadoLajes` na Tarefa 4.

---

### Tarefa 1: `startViewer` com perfis leves, `dispose()` e lados

**Arquivos:**
- Modificar: `tools/residencial-atlantico/src/viewer.js`

**Interfaces:**
- Produz:
  - `startViewer(canvas, { …existentes, cidade = true, sombra = 4096, bloom = true, mar = null, prMax = null })`. `prMax` substitui o teto de pixel ratio; `null` mantém o teto atual (1,6 ou 1,8), e os cenários passam `coarse ? 1.5 : 2`. `mar` é o número de segmentos; `null` mantém a regra atual `coarse && !film ? 220 : 420`. `sombra` é o tamanho do mapa em desktop; em `coarse` continua 1024. `bloom=false` nunca cria o composer. `cidade=false` nunca cria nem adiciona `makeCity()`, e o código que liga e desliga a cidade passa a ser tolerante a `city` nulo.
  - `v.dispose(): void`:
    - para o laço (guardar o id do `requestAnimationFrame` e chamar `cancelAnimationFrame`);
    - desconecta o ResizeObserver e o IntersectionObserver;
    - remove os listeners do canvas;
    - chama `controls.dispose()`;
    - percorre a cena com `descartar` (Tarefa 2; até lá, pode ser inline e depois trocado pelo import);
    - descarta `scene.environment`, o PMREM e o composer;
    - chama `renderer.dispose()` e `renderer.forceContextLoss()`.
  - `v.lados: { '01': { piso: Mesh, interior: Group|null }, '02': { … } }`:
    - `piso` é a malha da planta-textura daquele lado (`sgn = -1` → `'01'`);
    - `interior` é o grupo de `construirInterior` daquele lado (`sgn = 1` → `'01'`, porque `x0 < 0`), preenchido quando `interiorPronto` resolve.

- [ ] **Passo 1:** implementar as opções, o `dispose()` e `lados` como acima. Os defaults ficam idênticos ao comportamento atual.
- [ ] **Passo 2:** remontar a página principal com `node tools/residencial-atlantico/build.mjs`. Abrir `http://127.0.0.1:4198/visitar/residencial-atlantico/` no preview e conferir:
  - nenhum erro no console;
  - o 3D da página aparece;
  - "Ver por dentro" ainda corta a torre.
- [ ] **Passo 3:** no console da página principal, criar uma `div` de 400 × 300 px com um `canvas` dentro, rodar `SpatialAtl.startViewer(canvas, {cidade:false, bloom:false}).dispose()` e depois remover a `div`. Esperado: sem exceção e sem aviso no console.
- [ ] **Passo 4:** commit de `src/viewer.js` e `public/visitar/residencial-atlantico/index.html`, com a mensagem "Atlântico 3D: perfis leves e dispose no visualizador".

### Tarefa 2: rota, descarte e trocador (lógica pura, com testes)

**Arquivos:**
- Criar: `tools/residencial-atlantico/palco/rota.js`, `palco/descartar.js`, `palco/trocador.js`
- Teste: `tests/atlantico-palco.test.mjs`

**Interfaces:**
- `lerRota(hash: string, search: string, disponiveis: string[]) → { cena: string, final: '01'|'02' }`. Cena desconhecida ou vazia vira `disponiveis[0]`. `final` é `'02'` só se `?final=02`.
- `escreverRota({ cena, final }) → { hash: string, search: string }`. `final '01'` dá search vazio.
- `descartar(raiz: THREE.Object3D) → { geometrias: number, materiais: number, texturas: number }`:
  - percorre a árvore e chama `dispose()` uma vez por objeto único;
  - materiais em array são aceitos;
  - texturas são as propriedades de material que são `THREE.Texture`.
- `criarTrocador({ cenas: Record<string, () => Promise<{ criar(alvo, params, aoProgresso) => Promise<Cena> }>>, alvo, aoMudar?(estado) }) → { ir(id, params): Promise<void>, atual(): string|null }`:
  - `Cena = { sair(): void, aplicar?(params): void }`;
  - `ir` para o mesmo id já ativo chama `aplicar(params)` e não recria;
  - `aoMudar` recebe `{ fase: 'carregando'|'pronto'|'erro', id, progresso? }`.

- [ ] **Passo 1:** escrever os testes que falham:

```js
test('rota: hash vazio abre o primeiro disponível', () =>
  assert.deepEqual(lerRota('', '', ['predio', 'planta']), { cena: 'predio', final: '01' }));
test('rota: planta no final 02', () =>
  assert.deepEqual(lerRota('#planta', '?final=02', ['predio', 'planta']), { cena: 'planta', final: '02' }));
test('rota: cena que ainda não existe cai no prédio', () =>
  assert.equal(lerRota('#lazer', '', ['predio', 'planta']).cena, 'predio'));
test('rota: ida e volta', () =>
  assert.deepEqual(escreverRota({ cena: 'planta', final: '02' }), { hash: '#planta', search: '?final=02' }));
test('descartar: libera cada geometria, material e textura uma vez', () => {
  // dois meshes compartilhando geometria; um material com map; um com array de 2 materiais
  // espiar dispose() de cada um e conferir contagens { geometrias: 2, materiais: 3, texturas: 1 }
});
test('trocador: clique rápido deixa só o último ativo', async () => {
  // cena 'planta' resolve criar() depois de 50 ms; 'predio' resolve na hora
  // ir('planta'); ir('predio') sem await; aguardar 80 ms
  // atual() === 'predio'; sair da planta chamado 1 vez; sair do prédio 0 vezes
});
test('trocador: trocar sai do anterior antes de criar o próximo', async () => {
  // ordem registrada: ['criar:predio', 'sair:predio', 'criar:planta']
});
test('trocador: mesma cena com outro final só aplica', async () => {
  // ir('planta', {final:'01'}); ir('planta', {final:'02'}) → criar 1 vez, aplicar 1 vez com {final:'02'}
});
test('trocador: erro ao carregar avisa e não deixa cena ativa', async () => {
  // criar rejeita → aoMudar recebe fase 'erro'; atual() === null
});
```

- [ ] **Passo 2:** rodar `node --test tests/atlantico-palco.test.mjs`. Esperado: FAIL (módulos inexistentes).
- [ ] **Passo 3:** implementar os três módulos.
  - O trocador usa um contador de pedidos: cada `ir` incrementa; quando um `criar` resolve com um número de pedido antigo, chama `sair()` naquela cena e a descarta.
  - O `sair()` do anterior é chamado antes do `import()` do próximo, para liberar memória primeiro.
- [ ] **Passo 4:** rodar `node --test tests/atlantico-palco.test.mjs`. Esperado: PASS.
- [ ] **Passo 5:** commit dos três módulos e do teste: "Atlântico 3D: rota, descarte e trocador do palco".

### Tarefa 3: cenário Prédio

**Arquivos:**
- Criar: `tools/residencial-atlantico/palco/cenas/predio.js`

**Interfaces:**
- Consome: `startViewer` (Tarefa 1).
- Produz: `export async function criar(alvo: HTMLElement, params, aoProgresso) → { sair(), aplicar() }`, mais o evento `palco:ir` com `detail { cena: 'planta' }`, disparado em `alvo` pelo botão "Ver a planta".
- Detalhes:
  - cria um `<canvas>` que ocupa `alvo` e chama `startViewer(canvas, { sombra: 2048, bloom: !coarse })`;
  - `setMoment('entardecer', true)`, vista inicial `VIEWS.praia`;
  - zoom ligado;
  - um botão "Ver a planta" sobre o canvas;
  - `sair()` chama `v.dispose()` e remove o canvas e o botão.

- [ ] **Passo 1:** implementar.
- [ ] **Passo 2:** a verificação visual fica na Tarefa 5, que monta a página. Aqui basta o rolldown resolver o import sem erro: `node -e "import('rolldown').then(async r=>{const b=await r.rolldown({input:'tools/residencial-atlantico/palco/cenas/predio.js'});await b.generate({format:'es'});console.log('ok')})"`.
- [ ] **Passo 3:** commit: "Atlântico 3D: cenário Prédio".

### Tarefa 4: cenário Planta com a laje que fecha o outro final

**Arquivos:**
- Criar: `tools/residencial-atlantico/palco/cenas/planta.js`, `tools/residencial-atlantico/palco/lajes.js` (puro)
- Teste: acrescentar em `tests/atlantico-palco.test.mjs`

**Interfaces:**
- Consome: `startViewer` com `{ cidade: false, bloom: false, sombra: 2048, mar: 220, cutAt: 1.3 }` e `v.lados` (Tarefa 1); `AMBIENTES`, `PX`, `RECORTE` de `planta3d/interior.js`.
- Produz:
  - `estadoLajes(final: '01'|'02', t: number, de: {'01': number, '02': number}) → {'01': number, '02': number}`. Cada valor vai de 0 (aberto) a 1 (fechado). O alvo é 1 para o final não escolhido e 0 para o escolhido. Interpola de `de` até o alvo com suavização em `t ∈ [0,1]`.
  - Cenário: `criar(alvo, { final }, aoProgresso) → { sair(), aplicar({ final }) }`.
- Laje de cada lado:
  - `ExtrudeGeometry` de 0,22 m de espessura sobre a metade da laje (`plateHalf()`, espelhada para o 01), cortada em |x| ≥ `NUCLEO`;
  - `NUCLEO` = meia largura do núcleo de escadas e elevadores, medida em `planta-01.webp` (46,2 px/m, eixo em x = 758 px) e escrita como constante com comentário de onde veio;
  - material cinza-claro `#d9d4cc`, sem `clippingPlanes`.
- Fechamento:
  - a laje fica em `y = floorY(10) + 1.3 + 3 * (1 - k)` com opacidade `k`;
  - quando `k ≥ 0.98`, aquele lado esconde `piso` e `interior`; quando `k < 0.98`, mostra;
  - duração 0,5 s, ou instantânea com movimento reduzido.
- O resto é a interface atual de `planta3d/planta3d.js`, levada para dentro do cenário:
  - os botões Final 01 / Final 02 (`aria-pressed`) e o título "Apartamento Final NN";
  - os rótulos e chips de ambiente com `irPara`, "Ver tudo" e a visão geral;
  - o aviso de maquete ilustrativa;
  - "Montando o andar…" até `interiorPronto`.
- Trocar de final:
  - atualiza a rota via evento `palco:rota` com `detail { final }`;
  - chama `aplicar`, que move a câmera para a visão geral do lado escolhido e anima as lajes.
- Antes de `sair()`, cancelar o laço dos rótulos.

- [ ] **Passo 1:** escrever os testes que falham:

```js
test('lajes: escolher 01 fecha o 02', () =>
  assert.deepEqual(estadoLajes('01', 1, { '01': 0, '02': 0 }), { '01': 0, '02': 1 }));
test('lajes: troca no meio da animação parte de onde estava', () => {
  const meio = estadoLajes('02', 0.5, { '01': 0, '02': 1 });
  assert.ok(meio['01'] > 0 && meio['01'] < 1 && meio['02'] > 0 && meio['02'] < 1);
  assert.deepEqual(estadoLajes('01', 1, meio), { '01': 0, '02': 1 });
});
test('lajes: t fora de 0..1 é limitado', () =>
  assert.deepEqual(estadoLajes('02', 7, { '01': 0, '02': 1 }), { '01': 1, '02': 0 }));
```

- [ ] **Passo 2:** `node --test tests/atlantico-palco.test.mjs`. Esperado: FAIL nos três testes de lajes.
- [ ] **Passo 3:** implementar `lajes.js` e o cenário.
- [ ] **Passo 4:** `node --test tests/atlantico-palco.test.mjs`. Esperado: PASS.
- [ ] **Passo 5:** commit: "Atlântico 3D: cenário Planta com o outro final fechado".

### Tarefa 5: página do palco, build, redirecionamento e link da página principal

**Arquivos:**
- Criar: `tools/residencial-atlantico/palco/palco.js`, `palco/pagina.html`, `palco/build.mjs`
- Substituir: `public/visitar/residencial-atlantico/planta-3d/index.html`
- Modificar: `tools/residencial-atlantico/src/ui.js:216`
- Gerados: `public/visitar/residencial-atlantico/3d/**`, `public/visitar/residencial-atlantico/index.html`

**Interfaces:**
- Consome: `lerRota`, `escreverRota`, `criarTrocador` (Tarefa 2), os cenários (Tarefas 3 e 4) e os eventos `palco:ir` e `palco:rota`.
- `palco.js`:
  - registra `{ predio: () => import('./cenas/predio.js'), planta: () => import('./cenas/planta.js') }`;
  - lê a rota, monta a barra (um link por cenário: `href="#id"` e `aria-current="page"` no atual) e escuta `hashchange`;
  - troca com fade de opacidade de 300 ms num véu sobre o alvo (só opacidade);
  - mostra o progresso em "Carregando…";
  - em erro: "Não deu para abrir este cenário. Tente de novo." com o botão "Tentar de novo".
- `pagina.html`:
  - a mesma linguagem visual de `planta3d/pagina.html` (cores, fontes, "Voltar à página" → `../`);
  - `<main id="alvo">` em tela cheia;
  - `<nav aria-label="Cenários">` fixa embaixo, que rola na horizontal no celular;
  - no celular, os controles de cada cenário ficam acima da barra.
- `build.mjs`:
  - rolldown com `input: palco/palco.js`, `format: 'es'`, `minify: true`, `dir: public/visitar/residencial-atlantico/3d/js`, `entryFileNames: 'palco-[hash].js'`, `chunkFileNames: '[name]-[hash].js'`;
  - apaga o `3d/js` anterior antes;
  - escreve `3d/index.html` com `<script type="module" src="js/palco-HASH.js">`;
  - imprime o tamanho de cada pedaço.
- Redirecionamento em `planta-3d/index.html`: HTML mínimo com `<meta http-equiv="refresh">` e um script que leva para `../3d/` + (`?final=02` se houver) + `#planta`, com um link visível como alternativa.
- `ui.js:216`: `p3d.href = '3d/' + (p === '02' ? '?final=02' : '') + '#planta'`. Em `src/body.html:167`, o `href` inicial vira `3d/#planta`. Remontar a página principal.

- [ ] **Passo 1:** implementar `palco.js`, `pagina.html` e `build.mjs`. Rodar `node tools/residencial-atlantico/palco/build.mjs`. Esperado:
  - os tamanhos impressos;
  - o pedaço da Planta separado do palco;
  - o three.js num pedaço compartilhado.
- [ ] **Passo 2:** redirecionamento e link da página principal; `node tools/residencial-atlantico/build.mjs`.
- [ ] **Passo 3:** verificar no preview (`http://127.0.0.1:4198/visitar/residencial-atlantico/3d/`). Com o painel escondido, o rAF fica lento; esperar em blocos de 10 s ou pôr a câmera direto. Conferir:
  - abre no Prédio; "Ver a planta" leva à Planta e o hash vira `#planta`;
  - na Planta, Final 02 fecha o 01 com a laje, o núcleo continua à vista e a URL ganha `?final=02`; voltar a Final 01 fecha o 02;
  - `history.back()` volta ao Prédio;
  - `planta-3d/?final=02` cai em `3d/?final=02#planta` com o 02 aberto;
  - 10 trocas Prédio ↔ Planta: `document.querySelectorAll('canvas').length === 1` e o console sem "Too many active WebGL contexts";
  - na Planta, `renderer.info.render.triangles ≤ 150000`; se passar, aplicar a regra dos andares abaixo do 7º;
  - em `read_network_requests`, a entrada na Planta baixa ≤ 8 MB e não baixa o pedaço do Prédio de novo;
  - 375 × 812: `scrollWidth === 375`, a barra rola sem rolar a página e os botões têm ≥ 44 px; 1280 × 800: tudo legível;
  - movimento reduzido emulado: troca sem voo.
- [ ] **Passo 4:** rodar `ux-audit` sobre `palco/pagina.html` e os dois cenários. Corrigir as falhas de regra obrigatória.
- [ ] **Passo 5:** fazer capturas em 1280 e 375 (Prédio, Planta 01, Planta 02) para mostrar ao usuário.
- [ ] **Passo 6:** commit dos arquivos de `palco/`, de `public/visitar/residencial-atlantico/3d/`, de `planta-3d/index.html`, de `src/ui.js`, de `src/body.html` e da página principal remontada: "Atlântico 3D: palco com Prédio e Planta". **Não publicar.** Mostrar ao usuário e esperar o "publica".
