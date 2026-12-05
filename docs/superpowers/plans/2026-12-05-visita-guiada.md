# Visita guiada — plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir o player reutilizável da "Visita guiada" (roteiro em JSON → página estática) e a amostra do Residencial Atlântico: primeiro corte (Recepção → Apartamento → Mesa) e depois o segundo (Hall, Lazer, demais dúvidas).

**Architecture:** A lógica pura fica em módulos `.mjs` testados com `node --test`: roteiro, estado da visita, giro e âncora, simulação e lead. A interface do navegador fica em `player/`, que importa esses módulos e é empacotada com rolldown num IIFE, como em `tools/residencial-atlantico/build.mjs`. Um `build.mjs` genérico lê o roteiro de um lançamento, confere se toda mídia existe e grava `public/visitar/<slug>/index.html`. A mídia do Atlântico sai de renders da Sonego e de tomadas já existentes (ffmpeg, IC-Light local). Mídia paga (extensão lateral, avatar) só entra depois da aprovação do usuário.

**Tech Stack:** Node 26 (ESM, `node:test`), rolldown (já usado no repositório), HTML/CSS/JS sem framework no player, ffmpeg, IC-Light (skill `iluminacao-ic-light`), Vercel (site estático).

**Spec:** `docs/superpowers/specs/2026-12-05-visita-guiada-design.md`

## Global Constraints

- Todo texto visível em pt-BR. Tom e regras em `.ux-profile.md`: WCAG 2.1 AAA, alvos ≥ 48 px, contraste ≥ 7:1, ícones Lucide como SVG inline (mesmo esquema de `icon()` do build do Atlântico).
- Layout passa em 375 px e 1280 px (skill `viewports`). Antes de escrever markup, ler `.ux-profile.md`, `page-patterns` (nomear o padrão), `forms`, `surfaces`, `motion`, `reduced-motion`. Antes de terminar UI, rodar `ux-audit`.
- Toda fala tem legenda. A visita funciona inteira sem som.
- Cada fala de parada tem no máximo **75 palavras** (~30 s). O caminho principal estimado leva **≤ 240 s**.
- A amostra do Atlântico tem `"exemplo": true`. Preços, condições, taxa do banco, data de entrega e corretores aparecem com o selo **"Valores de exemplo para demonstração"**. Todos os corretores levam ao WhatsApp **`5554999902688`**.
- As respostas às dúvidas usam só fatos publicados pela Sonego: 156,52 m², 3 suítes (2 com sacada), 2 vagas cobertas com depósito, frente-mar na Avenida Beira-Mar de Balneário Rincão, piscina com vista mar, academia, hall mobiliado, coberturas duplex de 269,11 m² com piscina. O que não se sabe vira "o corretor te confirma esse detalhe".
- A corretora é apresentada como virtual: "Sofia é uma apresentadora virtual, criada com IA."
- Página `noindex, nofollow`, sem link da página atual do Atlântico. Slug: `visita-residencial-atlantico`. Saída em `public/visitar/visita-residencial-atlantico/index.html`, mídia em `public/assets/visita-residencial-atlantico/`.
- **Nenhum gasto de créditos ou assinatura** sem estimativa apresentada e "sim" do usuário no chat. Conta nova em serviço externo é aberta pelo usuário.
- **Git**: trabalhar no branch `visita-guiada` (criar a partir de `main`). O working tree tem mudanças do Atlântico que não são deste plano: em cada commit, `git add` só os arquivos da tarefa. Publicar (levar ao branch `producao`) só com confirmação do usuário.
- Testes: `npm run test:visita` (script criado na Tarefa 1) roda `node --test "tests/visita-*.test.mjs"`.

## Review Focus

1. **Valor digitado no formato brasileiro** ("300.000", "R$ 300.000,50", "300000"): a mesa precisa ler certo e recusar texto inválido sem travar. Teste em `lerReais` (Tarefa 4).
2. **Girar o celular ou redimensionar a janela no meio da visita**: o enquadramento é recalculado, e a posição atual volta para dentro dos novos limites, sem mostrar borda vazia. Teste em `reajustar` (Tarefa 3).
3. **Rede lenta na hora da passagem**: se o vídeo não ficar pronto em 4 s, a troca vira esmaecimento em vez de travar. Teste em `escolherTransicao` (Tarefa 3).
4. **Vídeo da corretora que não carrega** (Safari sem HEVC com transparência, erro de rede): aparece o retrato parado com a legenda, e a visita segue. Conferido na Tarefa 8, passo de verificação no navegador.
5. **Mensagem do lead longa demais** (cliente abriu muitas dúvidas): no máximo 8 dúvidas listadas, depois "e mais N". O link do WhatsApp continua válido. Teste em `mensagemLead` (Tarefa 4).

---

## Formato do roteiro (usado por todas as tarefas)

Um JSON por lançamento em `tools/visita-guiada/roteiros/<lançamento>/roteiro.json`. Caminhos de mídia são relativos a `midia`.

```json
{
  "versao": 1,
  "slug": "visita-residencial-atlantico",
  "exemplo": true,
  "midia": "/assets/visita-residencial-atlantico",
  "publicacao": { "indexar": false, "url": "https://www.emespatial.com/visitar/visita-residencial-atlantico/" },
  "empreendimento": { "nome": "Residencial Atlântico", "construtora": "Sonego Empreendimentos", "entrega": "2028-12" },
  "corretora": { "nome": "Sofia", "aviso": "Sofia é uma apresentadora virtual, criada com IA.", "retrato": "corretora/sofia.webp", "ouvindo": null },
  "modulos": [ { "id": "recepcao", "titulo": "Recepção", "inicio": "recepcao" } ],
  "paradas": {
    "recepcao": {
      "titulo": "Recepção", "modulo": "recepcao",
      "cena": { "img": "cenas/recepcao.webp", "w": 1920, "h": 1080, "alt": "…", "foco": 0.5, "giro": "zoom" },
      "sol": null,
      "fala": { "texto": "…", "video": null, "video_hevc": null, "audio": null, "ancora": { "x": 0.62, "y": 0.96, "altura": 0.62 } },
      "duvidas": ["localizacao"],
      "pergunta": "Qual apartamento você quer ver?",
      "saidas": [ { "rotulo": "Final 01", "destino": "sala", "passagem": "passagens/fachada-sala.mp4", "passagem_celular": "passagens/fachada-sala-m.mp4", "define": { "tipo": "final-01" } } ]
    }
  },
  "duvidas": { "localizacao": { "pergunta": "Onde fica?", "fala": { "texto": "…", "audio": null }, "apoio": null } },
  "mesa": {
    "parada": "mesa",
    "falas": { "gostou": "…", "pagamento": "…", "preferencia": "…", "corretor": "…" },
    "hoje": null,
    "tipos": { "final-01": { "titulo": "Final 01", "area": 156.52, "preco": 1500000, "planta": "plantas/final-01.webp" } },
    "condicoes": { "entrada_min_pct": 20, "obra_pct": 30, "mensais_max": 60, "reforco_periodicidade_meses": 6, "desconto_avista_pct": 5, "financiamento": { "taxa_anual_pct": 12, "prazo_meses": 360 } },
    "corretores": [ { "nome": "…", "foto": "corretores/a.webp", "jeito": "…", "whatsapp": "5554999902688" } ],
    "pede_nome": "opcional"
  }
}
```

Regras: `saidas` com mais de uma opção é uma **pergunta de caminho** e usa o texto `pergunta`. `passagem: null` significa esmaecimento. `define` grava valores no estado da visita (hoje só `tipo`). `sol` é `null` ou `{ "horarios": [ { "hora": 8, "img": "sol/recepcao-08.webp" } ] }`. `mesa.hoje` é `null` (usa o mês atual) ou `"AAAA-MM"` (fixo, para teste). A parada da mesa tem `saidas: []`.

---

### Task 1: Validação do roteiro e ritmo

**Files:**
- Create: `tools/visita-guiada/core/roteiro.mjs`
- Create: `tests/visita-roteiro.test.mjs`
- Create: `tests/fixtures/visita-minima.json`: roteiro válido com 3 paradas, `a` → `b` → `mesa`.
  - `a → b` por passagem; `b → mesa` por esmaecimento.
  - Falas de `a`, `b` e `mesa` com 25 palavras cada; as quatro `mesa.falas` com 5 palavras cada.
  - 1 dúvida, 1 tipo, 1 corretor com `5554999902688`.
- Modify: `package.json` (script `"test:visita": "node --test \"tests/visita-*.test.mjs\""`)

**Interfaces:**
- Produces: `validarRoteiro(r) -> string[]` (lista vazia = válido; mensagens em pt-BR), `palavras(texto) -> number`, `duracaoFala(texto) -> number` (segundos = palavras / 2,5), `duracaoCaminhoPrincipal(r) -> number`, `MAX_PALAVRAS_FALA = 75`.

- [ ] **Step 0:** `git switch -c visita-guiada` a partir de `main` (sem levar mudanças alheias para o commit).
- [ ] **Step 1: Escrever os testes que falham**

```js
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
```

- [ ] **Step 2:** `npm run test:visita` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar em `core/roteiro.mjs`. `duracaoCaminhoPrincipal` = fala de cada parada visitada + 6 s por passagem ou 1 s por esmaecimento + soma de `duracaoFala` das quatro `mesa.falas`. O caminho parte de `modulos[0].inicio` e segue `saidas[0]` até `mesa.parada`.
- [ ] **Step 4:** `npm run test:visita` → PASS.
- [ ] **Step 5:** Commit `Visita guiada: validação do roteiro e ritmo`.

### Task 2: Estado da visita, link por módulo e pré-carregamento

**Files:**
- Create: `tools/visita-guiada/core/visita.mjs`
- Create: `tests/visita-estado.test.mjs`

**Interfaces:**
- Consumes: fixture `tests/fixtures/visita-minima.json`.
- Produces:
  - `paradaInicial(r, hash) -> string`: `'#apartamento'` dá o `inicio` desse módulo; hash vazio ou desconhecido dá `modulos[0].inicio`.
  - `criarVisita(r, inicio) -> { atual, visitadas: string[], duvidas: string[], tipo: string|null, preferencia: null|'pronto'|'personalizar', ir(id), escolher(i) -> { destino, passagem, passagemCelular }, abrirDuvida(id) }`.
  - `recursosSeguintes(r, paradaId, celular) -> string[]`.

- [ ] **Step 1: Testes que falham**
  - `visitadas` sem repetição e em ordem.
  - `abrirDuvida` duas vezes conta uma.
  - `escolher(1)` aplica `define.tipo` e devolve a passagem.
  - `ir('x')` com id inexistente lança erro.
  - `paradaInicial` com `'#mesa'`, `''` e `'#zzz'`.
  - `recursosSeguintes` lista, em ordem e sem repetir, as passagens das saídas (a de celular quando `celular=true`, caindo na normal se não houver), as imagens das cenas de destino e o vídeo/áudio da fala do destino. Todas as URLs são prefixadas com `r.midia + '/'`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `Visita guiada: estado da visita`.

### Task 3: Giro, âncora da corretora e escolha da transição

**Files:**
- Create: `tools/visita-guiada/core/giro.mjs`
- Create: `tests/visita-giro.test.mjs`

**Interfaces:**
- Produces:
  - `limitesGiro({ imgW, imgH, telaW, telaH, modo }) -> { escala, maxX, maxY }`:
    - `escala = max(telaW/imgW, telaH/imgH) × (modo === 'zoom' ? 1.25 : 1)`;
    - `maxX = (imgW·escala − telaW)/2`;
    - `maxY = (imgH·escala − telaH)/2`.
  - `posInicial(foco, lim, dims) -> { x, y: 0 }`: põe a fração `foco` da largura no centro da tela, limitado.
  - `arrastar(pos, dx, dy, lim) -> pos` e `reajustar(pos, lim) -> pos`: os dois limitam a `[-maxX, maxX]` e `[-maxY, maxY]`.
  - `ancoraNaTela(ancora, pos, lim, dims) -> { left, top, altura, visivel, lado: null|'esquerda'|'direita' }`.
  - `escolherTransicao({ temPassagem, pronta, esperouMs, reduzirMovimento }) -> 'passagem'|'esmaecer'|'esperar'`.
- Convenções:
  - `pos.x` é o deslocamento do centro da imagem em relação ao centro da tela, em px de tela. Olhar para a direita = `pos.x` negativo.
  - Borda esquerda da imagem = `telaW/2 − imgW·escala/2 + pos.x`.
  - Âncora: `x, y` são frações da imagem; `y` é a linha dos pés; `altura` é a fração da altura da imagem.

- [ ] **Step 1: Testes que falham** (valores exatos)
  - 1920×1080 em 375×812, `largo`: `escala ≈ 0.7519`, `maxX ≈ 534.28`, `maxY = 0`.
  - 1920×1080 em 1280×720, `largo`: `maxX = 0`. Em `zoom`: `escala ≈ 0.8333`, `maxX = 160`, `maxY = 90`.
  - 3840×1080 em 1280×720, `largo`: `maxX = 640`.
  - `arrastar({x:0,y:0}, -9999, 0, lim).x === -lim.maxX`.
  - `reajustar({x:500,y:0}, limitesGiro({imgW:1920,imgH:1080,telaW:1280,telaH:720,modo:'zoom'})).x === 160` (Review Focus 2).
  - Âncora `x = 0.5`, `pos.x = 0`: `left === telaW/2` e `visivel`. Depois de `arrastar` até `-maxX` no celular, uma âncora em `x = 0.1` fica `visivel: false` e `lado: 'esquerda'`.
  - `escolherTransicao`:
    - `{ temPassagem: false }` → `'esmaecer'`;
    - `{ reduzirMovimento: true }` → `'esmaecer'`;
    - `{ temPassagem: true, pronta: false, esperouMs: 3999 }` → `'esperar'`;
    - o mesmo com `esperouMs: 4000` → `'esmaecer'` (Review Focus 3);
    - `{ temPassagem: true, pronta: true }` → `'passagem'`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `Visita guiada: giro e âncora`.

### Task 4: Simulação de lançamento e mensagem do lead

**Files:**
- Create: `tools/visita-guiada/core/simulacao.mjs`
- Create: `tools/visita-guiada/core/lead.mjs`
- Create: `tests/visita-simulacao.test.mjs`
- Create: `tests/visita-lead.test.mjs`

**Interfaces:**
- Produces (`simulacao.mjs`):
  - `mesesAte(hoje, entrega) -> number` (`'AAAA-MM'`, mínimo 0).
  - `lerReais(texto) -> number`: aceita "R$" e espaços, trata ponto sempre como separador de milhar e vírgula como decimal. Devolve `NaN` se o texto for inválido ou negativo.
  - `reais(v) -> string` (Intl pt-BR BRL; atenção: o espaço depois de "R$" é U+00A0).
  - `simularLancamento({ preco, forma, entrada, parcelas, reforcos: { quantidade, valor }, hoje, entrega, condicoes })`, que devolve:
    - `{ ok: true, forma, preco, entrada, mensais: { quantidade, valor }, reforcos: { quantidade, valor }, saldoChaves, banco: null | { primeira, ultima, prazo, taxaAnual }, total }`, ou
    - `{ ok: false, erro }`.
- Produces (`lead.mjs`):
  - `mensagemLead({ r, visita, sim, corretor, nome }) -> string`;
  - `linkWhatsApp(numero, texto) -> string`, que lança erro se `numero` não casar com `/^55\d{10,11}$/`.
- **Regra da simulação** (spec §5.5), com todo dinheiro arredondado a centavos:
  - **À vista**: `total = preco × (1 − desconto_avista_pct/100)`. Mensais, reforços e saldo ficam em zero; `entrada = total`.
  - **Período de obra**:
    - `meses = mesesAte(hoje, entrega)`.
    - `parcelas` é inteiro de 1 até `min(meses, mensais_max)`. Quando esse máximo é 0, `parcelas` vira 0.
    - Reforços: no máximo `floor(meses / reforco_periodicidade_meses)`.
    - Entrada entre `preco × entrada_min_pct/100` e `preco`.
    - `pagoObra = max(preco × obra_pct/100, entrada + reforcosTotal)`; se `entrada + reforcosTotal > preco`, é erro.
    - Com `parcelas = 0`, `pagoObra = entrada + reforcosTotal`.
    - `mensais.valor = (pagoObra − entrada − reforcosTotal) / parcelas`.
    - `saldoChaves = preco − pagoObra`.
  - **Financiamento** (SAC sobre `saldoChaves`):
    - `i = (1 + taxa_anual_pct/100)^(1/12) − 1`;
    - `amort = saldo / prazo_meses`;
    - `primeira = amort + saldo·i`;
    - `ultima = amort·(1 + i)`;
    - `banco: null` se o saldo for 0.
  - `total = preco` nas formas a prazo (sem juros do banco).
- **Mensagem do lead** (uma linha por item; omitir a linha quando o dado não existe):

```
Olá, {corretor.nome}! Fiz a visita guiada do {empreendimento.nome}.
Apartamento: {tipo.titulo} ({area} m²)
Vi: {títulos das paradas visitadas, separados por ", "}
Dúvidas que abri: {perguntas, separadas por "; ", no máximo 8, depois "e mais N"}
Prefiro: imóvel pronto | personalizar
Pagamento: À vista | Entrada + parcelas | Financiamento
Pré-simulação (estimativa): entrada {R$}, {n} mensais de {R$}, {q} reforços de {R$}, saldo nas chaves {R$}[; parcela do banco de {R$} a {R$} (SAC, {prazo} meses)]
Meu nome: {nome}
(Visita de demonstração: valores de exemplo.)   ← só se r.exemplo
```

- [ ] **Step 1: Testes que falham** (fixture com as condições do formato do roteiro acima e `preco = 1500000`)
  - Parcelado, `hoje '2026-12'`, `entrega '2028-12'`, `entrada 300000`, `parcelas 24`, reforços 4 × 25000: `mensais.valor === 2083.33`, `saldoChaves === 1050000`, `total === 1500000`.
  - Financiamento com os mesmos dados: `banco.primeira === 12879.9`, `banco.ultima === 2944.34`, `banco.prazo === 360`.
  - À vista com desconto de 5%: `total === 1425000`.
  - `entrada 200000` → `{ ok:false }` com erro que contém "20%" e `reais(300000)`.
  - Reforços 5 × 25000 em 24 meses com periodicidade 6 → erro "Até 4 reforços".
  - `parcelas 25` → erro "Até 24 parcelas".
  - Entrega já passada (`hoje '2029-01'`) → `mensais.quantidade === 0` e o saldo absorve o resto.
  - `lerReais`: `'300.000'` → 300000; `'R$ 300.000,50'` → 300000.5; `'300000'` → 300000; `'3,5'` → 3.5; `''` → NaN; `'-5'` → NaN; `'abc'` → NaN (Review Focus 1).
  - Lead:
    - a mensagem contém "Apartamento: Final 01 (156,52 m²)", "Vi: Recepção, Sala" e "(Visita de demonstração: valores de exemplo.)";
    - com 10 dúvidas abertas, lista 8 e termina em "e mais 2" (Review Focus 5);
    - sem nome, não há linha "Meu nome";
    - `linkWhatsApp('5554999902688', 'a b')` começa com `https://wa.me/5554999902688?text=a%20b`;
    - `linkWhatsApp('54999902688', …)` lança erro.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar os dois módulos. Mensagens de erro em pt-BR, curtas, dizendo o que ajustar (no estilo de `tools/club-veneto/src/ui.js`, `simulate`).
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `Visita guiada: simulação de lançamento e lead`.

### Task 5: Build genérico

**Files:**
- Create: `tools/visita-guiada/build.mjs`
- Create: `tools/visita-guiada/player/main.js` (por enquanto só lê o roteiro e escreve `document.title`; a Tarefa 8 preenche)
- Create: `tools/visita-guiada/player/body.html`, `tools/visita-guiada/player/style.css` (esqueleto)
- Create: `tests/visita-build.test.mjs`

**Interfaces:**
- Consumes: `validarRoteiro`.
- Produces:
  - `verificarMidia(r, publicDir) -> string[]`: caminhos citados no roteiro que não existem em `publicDir + r.midia`. Cobre cenas, sol, passagens, falas, retrato, ouvindo, plantas, corretores e apoios das dúvidas.
  - `montarHtml(r, { js, css, body, icones }) -> string`.
  - CLI `node tools/visita-guiada/build.mjs <lançamento>`: lê `tools/visita-guiada/roteiros/<lançamento>/roteiro.json`, valida, verifica a mídia (para com a lista de erros, código de saída 1), empacota `player/main.js` com rolldown (IIFE, minify, como em `tools/residencial-atlantico/build.mjs`) e grava `public/visitar/<slug>/index.html`.
- O HTML contém:
  - `<html lang="pt-BR">` e `<meta name="robots" content="noindex, nofollow">` quando `publicacao.indexar` for falso;
  - `og:` e `canonical` com `publicacao.url`;
  - o roteiro em `<script type="application/json" id="roteiro">`, com `<` escapado como `<`;
  - o CSS inline e o JS inline, com `</script` escapado.

- [ ] **Step 1: Testes que falham**
  - `montarHtml` com a fixture: tem `noindex, nofollow` e `id="roteiro"`. Um texto de fala com `</script>` não fecha a tag: o HTML gerado tem exatamente 2 ocorrências de `</script>`.
  - `verificarMidia` com um diretório temporário (`fs.mkdtempSync`) onde só existe uma das imagens: lista as faltantes.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `Visita guiada: build`.

### Task 6: Roteiro do Atlântico (primeiro corte)

**Files:**
- Create: `tools/visita-guiada/roteiros/residencial-atlantico/roteiro.json`
- Create: `tests/visita-atlantico.test.mjs`

**Interfaces:**
- Consumes: formato do roteiro, `validarRoteiro`, `duracaoCaminhoPrincipal`.
- Produces: o roteiro que as Tarefas 7 a 11 usam. Ids das paradas: `recepcao`, `sala`, `sacada`, `cozinha`, `mesa`. Ids das dúvidas: `localizacao`, `metragem`, `vagas`, `entrega`.

Conteúdo:
- **Módulos**: `recepcao` (início `recepcao`), `apartamento` (início `sala`), `mesa` (início `mesa`).
- **Recepção**:
  - Cena `cenas/recepcao.webp` (de `public/assets/residencial-atlantico/vistas/fachada.webp`).
  - A fala apresenta a torre frente-mar na Avenida Beira-Mar de Balneário Rincão e diz que a frente dá para o mar, a leste: sol da manhã na sacada.
  - Pergunta "Qual apartamento você quer ver?" com as saídas Final 01 e Final 02. As duas usam a passagem `passagens/fachada-sala.mp4` (`-m` no celular) e definem `tipo`.
- **Sala**:
  - Cena `cenas/sala.webp` (de `vistas/estar.webp`).
  - A fala fala do living integrado, das janelas de piso a teto e das 3 suítes, 2 com sacada, que aparecem na planta.
  - Saída "Ir para a sacada" pela passagem `passagens/sala-sacada.mp4` (de `vistas/estar-sacada.mp4`).
- **Sacada**: cena `cenas/sacada.webp` (de `vistas/sacada.webp`), churrasqueira a carvão e mesa de frente para o mar. Saída "Ver a cozinha" por esmaecimento.
- **Cozinha**: cena `cenas/cozinha.webp` (de `cozinha.webp`), integrada, bancada e cooktop voltados para a vista. Saída "Sentar à mesa" por esmaecimento.
- **Mesa**: cena `cenas/mesa.webp` (de `jantar.webp`), `saidas: []`.
- **Tipos**: `final-01` e `final-02`, os dois com 156,52 m². Preço de exemplo `1500000` e `1520000`. Plantas de `planta-01.webp` e `planta-02.webp`.
- **Condições**: as do bloco de formato. `entrega: "2028-12"` (exemplo).
- **Corretores**: 2 de exemplo, "Ana Ribeiro" (*"Calma, explica cada número"*) e "Rafael Costa" (*"Direto ao ponto"*), os dois com o WhatsApp `5554999902688` e fotos ilustrativas.
- **Dúvidas**:
  - `localizacao`;
  - `metragem` (156,52 m², 3 suítes, 2 com sacada);
  - `vagas` (2 vagas cobertas e depósito privativo);
  - `entrega`: "A data de entrega e as condições quem te confirma é o corretor; os valores desta visita são de exemplo."
- **Falas da mesa**: as quatro chaves do formato, no tom caloroso do perfil.
- Todas as falas sem `video`/`audio` (`null`) até a Tarefa 12.

- [ ] **Step 1: Testes que falham**
  - `validarRoteiro(atlantico)` → `[]`.
  - `duracaoCaminhoPrincipal(atlantico) <= 240`.
  - `exemplo === true`.
  - Todo `corretores[].whatsapp === '5554999902688'`.
  - `publicacao.indexar === false`.
  - Nenhuma fala contém "R$" (preço só aparece na mesa, com selo).
- [ ] **Step 2:** Rodar → FAIL (arquivo não existe).
- [ ] **Step 3:** Escrever o roteiro e as falas (≤ 75 palavras cada, frases curtas, nada de enrolação).
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `Visita guiada: roteiro do Atlântico (primeiro corte)`.

### Task 7: Mídia gratuita do primeiro corte

**Files:**
- Create: `tools/visita-guiada/roteiros/residencial-atlantico/montar-midia.sh`
- Output: `public/assets/visita-residencial-atlantico/{cenas,passagens,plantas,corretora,corretores}/…`

O que o script faz (ffmpeg; mesmo padrão de `tools/residencial-atlantico/vistas/montar-vistas.sh`; `FF=${FF:-ffmpeg}`):
- **Cenas**:
  - `scale=1920:1080:flags=lanczos` (renders quadrados ou 1672×941 sobem para 1920 de largura, com *cover* e corte central em 1080 de altura);
  - WebP com qualidade 86;
  - meta de ≤ 350 KB por cena.
- **`passagens/fachada-sala.mp4`**:
  - junção de `tools/residencial-atlantico/voo/1b-base-piscina.mp4`, `2-piscina-sacada.mp4` e `3-sacada-estar.mp4`, acelerada 3× (`setpts=PTS/3`, ~8 s);
  - libx264 CRF 21, sem áudio;
  - versão `-m`: `crop=720:1080:600:0`, CRF 22;
  - o último quadro precisa ser igual a `cenas/sala.webp`: extrair `cenas/sala.webp` desse último quadro, como faz a função `quadro` de `montar-vistas.sh`.
- **`passagens/sala-sacada.mp4`** e `-m`: copiados de `public/assets/residencial-atlantico/vistas/estar-sacada{,-m}.mp4`.
- **Plantas**: copiadas de `planta-01.webp` e `planta-02.webp`.
- **`corretora/sofia.webp`**: provisório, retrato quadrado de 256 px recortado do rosto em `corretora-poster.webp`, exibido em círculo. A Tarefa 12 substitui.
- **`corretores/*.webp`**: fotos ilustrativas, silhuetas desenhadas em SVG e exportadas, sem pessoas reais.

- [ ] **Step 1:** Escrever o script e rodar com `FF=<ffmpeg>`.
- [ ] **Step 2:** `node tools/visita-guiada/build.mjs residencial-atlantico` → imprime `ok …` sem mídia faltando.
- [ ] **Step 3:** Conferir peso: `du -k public/assets/visita-residencial-atlantico/cenas/*` com todas ≤ 350 KB, e passagens `-m` ≤ 2,5 MB.
- [ ] **Step 4:** Conferir a emenda: extrair o último quadro de `fachada-sala.mp4` e comparar com `cenas/sala.webp` (`ffmpeg … -lavfi psnr` ≥ 35 dB).
- [ ] **Step 5:** Commit do script e da mídia gerada `Visita guiada: mídia do primeiro corte`.

### Task 8: Player — a visita

**Files:**
- Modify: `tools/visita-guiada/player/main.js`
- Create: `tools/visita-guiada/player/cena.js`: imagem + vídeo de passagem + esmaecimento, arrasto com ponteiro, setas do teclado (±60 px), `resize` com `reajustar`.
- Create: `tools/visita-guiada/player/fala.js`:
  - Corretora em vídeo WebM VP9 com transparência, com `video_hevc` primeiro no Safari, ancorada na cena.
  - **Sem vídeo, ou se o vídeo der erro**: retrato circular (`corretora.retrato`) junto da legenda, sem âncora na cena.
  - Legenda com `aria-live="polite"`, áudio e os controles "Pausar"/"Continuar", "Voltar a fala" e "Pular".
  - Sem áudio nem vídeo, a legenda fica na tela até o cliente tocar em "Continuar".
- Create: `tools/visita-guiada/player/interface.js`: tela de início, saídas/pergunta de caminho, diálogo "Dúvidas", diálogo da planta, indicador "Sofia está para lá", botão de som, selo de exemplo e aviso da corretora.
- Modify: `tools/visita-guiada/player/body.html`, `tools/visita-guiada/player/style.css`

**Interfaces:**
- Consumes: `paradaInicial`, `criarVisita`, `recursosSeguintes` (Tarefa 2); `limitesGiro`, `posInicial`, `arrastar`, `reajustar`, `ancoraNaTela`, `escolherTransicao` (Tarefa 3).
- Produces: `abrirMesa(r, visita)` é chamada quando `visita.atual === r.mesa.parada`. Até a Tarefa 9, ela mostra só "Mesa em construção".

Comportamento fixado:
- **Começo**: a tela de início mostra o nome do empreendimento e o botão **"Começar a visita"**. O toque desbloqueia o áudio. Depois do início vem a parada de `paradaInicial(r, location.hash)`.
- **Hash**: ao mudar de módulo, atualiza o hash com `history.replaceState`, sem empilhar histórico.
- **Passagem**: usa `escolherTransicao`, esperando no máximo 4 s. O vídeo de passagem usa a mesma `escala` da cena de destino, para não dar pulo de zoom. Com `prefers-reduced-motion: reduce`, tudo vira esmaecimento de 300 ms.
- **Pré-carregamento**: ao chegar numa parada, carrega `recursosSeguintes` (`<link rel="preload">` para imagens; `preload="auto"` em vídeo oculto).
- **Corretora**: posicionada por `ancoraNaTela`, com sombra elíptica suave sob os pés. Quando `visivel === false`, aparece o indicador na borda (`lado`); um toque nele recentra em `posInicial`.
- **Planta**: o botão "Ver a planta" aparece nas paradas do módulo apartamento e usa a planta do `tipo` escolhido.
- **Dúvidas**: o botão "Dúvidas" lista primeiro as da parada e depois todas as outras ("Outras dúvidas"). Tocar numa dúvida toca a fala dela e chama `abrirDuvida`.

- [ ] **Step 1:** Ler `.ux-profile.md`, `page-patterns` (nomear o padrão: tela cheia imersiva com controles sobrepostos), `viewports`, `surfaces`, `motion`, `reduced-motion`, `icon-buttons`.
- [ ] **Step 2:** Implementar os arquivos acima.
- [ ] **Step 3:** `npm run test:visita` → PASS (nada quebrou).
- [ ] **Step 4:** Build e verificação no navegador (`preview_start` com uma entrada `visita` em `.claude/launch.json` rodando o Vite em `/visitar/visita-residencial-atlantico/`). Em 375×812 e 1280×800, conferir:
  1. Início → recepção. O arrasto gira e para na borda sem mostrar vazio.
  2. Final 02 → a passagem termina sem pulo na sala, e a planta mostrada é a do final 02.
  3. Dúvidas: "Quantas vagas?" toca e aparece na lista.
  4. `#apartamento` abre direto na sala.
  5. Girar 375×812 → 812×375 → a posição continua dentro dos limites.
  6. Com reduzir movimento ligado, não toca vídeo de passagem.
  7. Rede "Slow 3G" → a passagem vira esmaecimento em até ~4 s.
  8. Forçar erro no vídeo da corretora (URL inválida no roteiro de teste) → aparece o retrato com a legenda (Review Focus 4).
  9. Console sem erros.
- [ ] **Step 5:** Commit `Visita guiada: player da visita`.

### Task 9: Player — a mesa

**Files:**
- Create: `tools/visita-guiada/player/mesa.js`
- Modify: `tools/visita-guiada/player/style.css`, `tools/visita-guiada/player/body.html`

**Interfaces:**
- Consumes: `simularLancamento`, `lerReais`, `reais`, `mesesAte` (Tarefa 4); `mensagemLead`, `linkWhatsApp` (Tarefa 4); estado `visita`.
- Produces: `abrirMesa(r, visita)` completa.

Passos na tela, na ordem do spec §5.5. Cada um entra com a fala correspondente de `mesa.falas`:
1. **"Gostou?"**: [Gostei muito] [Quero ver outras opções]. A segunda volta para a pergunta de caminho da recepção, mantendo `visitadas` e `duvidas`.
2. **Forma**: [À vista] [Entrada + parcelas] [Financiamento].
3. **Campos**:
   - Entrada (texto com `inputmode="decimal"`, lido por `lerReais`; valor inicial = mínimo).
   - Parcelas (número; inicial = máximo permitido).
   - Reforços (quantidade e valor; iniciais 0).
   - À vista não mostra campos.
4. **Preferência**: [Pronto] [Personalizar], mais a data de entrega do roteiro ("dez/2028") com o selo de exemplo.
5. **Resultado**: entrada, mensais, reforços, saldo nas chaves e, no financiamento, a parcela do banco (primeira → última, SAC, prazo). Rótulos fixos:
   - "Estimativa, sujeita à tabela vigente e à aprovação de crédito.";
   - "Parcelas corrigidas pelo INCC até a entrega.";
   - no financiamento: "Estimativa; depende da aprovação do banco."
   - O erro aparece ao sair do campo e some quando o valor fica válido, como no Club Vêneto.
6. **Corretores**: cartões com foto, nome e jeito, mais o selo de exemplo.
7. **Antes de abrir o WhatsApp**:
   - campo "Seu nome (opcional)", quando `pede_nome === 'opcional'`;
   - caixa obrigatória **"Concordo em enviar ao corretor escolhido o resumo desta visita para ser atendido."**;
   - botão **"Falar com {nome do corretor}"** abre `linkWhatsApp(corretor.whatsapp, mensagemLead(…))` em nova aba.

Decisão de construção: o telefone do cliente não é pedido, porque já vai com a mensagem do WhatsApp. Por isso só o nome, que é opcional.

- [ ] **Step 1:** Ler a skill `forms`.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** `npm run test:visita` → PASS.
- [ ] **Step 4:** Verificação no navegador em 375 e 1280, conferindo:
  1. **Financiamento** com entrada "300.000", 24 parcelas e 4 reforços de "25.000": os valores batem com a Tarefa 4. Para isso, roteiro de teste com `mesa.hoje: "2026-12"`.
  2. **Entrada "200.000"**: ao sair do campo, aparece o erro dos 20%.
  3. **Link do WhatsApp**: o `href` gerado (lido com `read_page`, sem enviar nada) começa com `https://wa.me/5554999902688?text=` e decodifica para a mensagem esperada.
  4. **Navegação**: tudo funciona só com teclado.
  5. **Leitor de tela**: rótulos lidos com `read_page`.
- [ ] **Step 5:** Commit `Visita guiada: mesa de fechamento`.

### Task 10: Sol por horário

**Files:**
- Create: `tools/visita-guiada/player/sol.js`
- Create: `tools/visita-guiada/roteiros/residencial-atlantico/sol/` (prompts e script de reiluminação)
- Modify: roteiro (`sol.horarios` em `recepcao` e `sala`)
- Output: `public/assets/visita-residencial-atlantico/sol/{recepcao,sala}-{08,11,14,17,19}.webp`

Comportamento:
- **Controle deslizante** com os horários do roteiro: rótulo "Horário: 17 h" e aviso "Luz ilustrativa". A troca de imagem é por esmaecimento de 400 ms, que vira instantâneo com reduzir movimento.
- **Iluminação**: frente para o mar, a leste. Sol direto na fachada e na sala às 8 h e 11 h, luz difusa às 14 h, fachada em sombra e céu quente às 17 h, noite com janelas acesas às 19 h.
- **Hipótese a confirmar**: a orientação a leste vem da geografia do litoral e não de dado da Sonego. Registrar em comentário no roteiro.

- [ ] **Step 1:** Usar a skill `iluminacao-ic-light` (local, sem créditos) para gerar as 10 imagens a partir de `cenas/recepcao.webp` e `cenas/sala.webp`.
- [ ] **Step 2:** **Portão do usuário**: mostrar as 10 imagens lado a lado (enviar arquivo) e só seguir com o "sim". Se reprovar, `sol: null` nas duas paradas e o passo acaba aqui.
- [ ] **Step 3:** Implementar `sol.js` e ligar ao roteiro. Rodar o build → sem mídia faltando.
- [ ] **Step 4:** Verificar no navegador em 375 e 1280: o controle funciona com toque e com as setas do teclado.
- [ ] **Step 5:** Commit `Visita guiada: sol por horário`.

### Task 11: Extensão lateral das cenas (portão de gasto)

**Files:**
- Modify: `public/assets/visita-residencial-atlantico/cenas/*.webp` (versões estendidas a 3840×1080) e roteiro (`giro: "largo"`, `w: 3840`)

- [ ] **Step 1:** Estimar o custo de estender uma cena com a ferramenta de expandir imagem do Lupa (`lupa_estimate_cost`) e apresentar ao usuário: custo de 1 cena de teste e das 5.
- [ ] **Step 2:** **Portão de gasto**: só com "sim" do usuário. Estender `cenas/sala.webp` para 3840×1080, mantendo o miolo intacto.
- [ ] **Step 3:** **Portão de qualidade**: o usuário aprova a cena de teste no navegador em 1280 px, arrastando até as duas bordas, sem emenda, faixa ou deformação (spec §7.2). Se reprovar, mantém `giro: "zoom"` e encerra a tarefa.
- [ ] **Step 4:** Com aprovação, estender as demais (gasto já aprovado no passo 1) e ajustar as âncoras. A passagem continua terminando no miolo, com `foco: 0.5`.
- [ ] **Step 5:** Build e verificação em 1280 (`maxX = 640` no lugar de 160) e 375. Commit `Visita guiada: cenas estendidas`.

### Task 12: Corretora em vídeo (portão de gasto)

**Files:**
- Create: `tools/visita-guiada/roteiros/residencial-atlantico/corretora/` (textos por fala, lista de geração, script de conversão)
- Output: `public/assets/visita-residencial-atlantico/falas/<id>.{webm,mov,mp3}`, `corretora/ouvindo.{webm,mov}`, `corretora/sofia.webp`
- Modify: roteiro (`video`, `video_hevc`, `audio`, `ancora`, `ouvindo`, `retrato`)

- [ ] **Step 1:** Pesquisar dois serviços de avatar falante em pt-BR. Comparar fundo verde ou transparente, sincronia labial, identidade estável e custo por minuto, entre o preset do Lupa e uma alternativa (por exemplo, HeyGen pela skill `media-use`). Pesquisar também um serviço de voz para as respostas das dúvidas.
- [ ] **Step 2:** **Portão de gasto**: apresentar ao usuário a escolha recomendada, a lista de falas com duração (paradas + mesa, ~2 min, e mais o trecho "ouvindo" em loop de ~6 s) e o custo total. Se for preciso abrir conta, quem abre é o usuário. Só seguir com "sim".
- [ ] **Step 3:** Gerar com a mesma identidade em todas as falas (a Sofia, se o serviço aceitar a referência). Gerar a voz das dúvidas (`audio`).
- [ ] **Step 4:** Converter cada fala:
  - **WebM VP9 com transparência**: chroma key do verde com `colorkey` e `despill` no ffmpeg, saída `-c:v libvpx-vp9 -pix_fmt yuva420p`.
  - **HEVC com transparência para o Safari**: gerar no Mac, se houver; se não houver, o Safari usa o retrato e o áudio, já cobertos pelo Review Focus 4.
  - Extrair `corretora/sofia.webp` de um quadro limpo.
- [ ] **Step 5:** Ajustar `ancora` de cada parada vendo no navegador: pés na linha do piso e tamanho de pessoa a ~2 m.
- [ ] **Step 6:** Build, verificação em 375 e 1280 (Chrome e o motor WebKit do pane, se disponível) e commit `Visita guiada: corretora em vídeo`.

### Task 13: Segundo corte (Hall, Lazer, demais dúvidas)

**Files:**
- Modify: roteiro do Atlântico, `montar-midia.sh`, `tests/visita-atlantico.test.mjs`

Mudanças no roteiro:
- **Hall**: entra entre a recepção e o apartamento.
  - Paradas `hall` (de `hall.webp`) e `lobby` (de `lobby.webp`), com esmaecimento.
  - A pergunta do apartamento passa a ser feita no `lobby`.
  - A transição `lobby → sala` é por esmaecimento com leve aproximação.
  - A recepção ganha uma saída única "Entrar no hall".
- **Lazer**: a sacada passa a perguntar "Seguimos para a cozinha ou quer ver o lazer?".
  - 1ª saída: "Ver a cozinha" (esmaecimento, caminho principal sem mudança).
  - 2ª saída: "Ver o lazer", pela passagem `passagens/sacada-piscina.mp4` (e `-m`, copiadas de `vistas/sacada-piscina{,-m}.mp4`), até `piscina` (cena de `vistas/piscina.webp`).
  - Depois: `piscina` → `academia` (esmaecimento) → "Voltar ao apartamento" → `cozinha` (esmaecimento) → mesa.
- **Dúvidas novas** (total ~10, só fatos publicados ou "o corretor te confirma"): `coberturas`, `lazer`, `hall`, `financiamento`, `condominio`, `acabamento` (porcelanato, persianas automatizadas, fechadura digital, esquadrias em PVC).
- **Módulos novos**: `hall` e `lazer`, cada um com link próprio.

- [ ] **Step 1:** Atualizar o teste:
  - `validarRoteiro → []`;
  - caminho principal ≤ 240 s, agora passando pelo hall;
  - existem os módulos `hall` e `lazer`;
  - a 2ª saída da `sacada` leva a `piscina`;
  - `academia` tem uma saída para `cozinha`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Atualizar o roteiro e o script de mídia. As falas novas, se a Tarefa 12 já tiver rodado, passam pelo portão de gasto da Tarefa 12 com uma estimativa própria. Sem aprovação, ficam como legenda com retrato.
- [ ] **Step 4:** Rodar os testes → PASS. Build e verificação no navegador (`#hall`, `#lazer`, ida ao lazer e volta à mesa).
- [ ] **Step 5:** Commit `Visita guiada: segundo corte`.

### Task 14: Auditoria, quadro embutido e publicação

**Files:**
- Create: `tools/visita-guiada/LEIA-ME.md` (como montar um lançamento novo, com o código para embutir)
- Modify: `vercel.json`, só se a conferência abaixo achar um bloqueio

- [ ] **Step 1:** Rodar a skill `ux-audit` na página e corrigir o que ela apontar.
- [ ] **Step 2:** Confirmar que nada impede embutir a página. `vercel.json` e `middleware.ts` não definem `X-Frame-Options` nem `frame-ancestors` para `/visitar/`. Testar uma página local com `<iframe src="/visitar/visita-residencial-atlantico/#apartamento" allow="fullscreen; autoplay">` em 375 e 1280: arrasto, botões e WhatsApp funcionam dentro do quadro.
- [ ] **Step 3:** Escrever o `LEIA-ME.md`:
  - os insumos da construtora (spec §6.3);
  - a estrutura do roteiro;
  - os comandos (`montar-midia.sh`, `build.mjs`, `npm run test:visita`);
  - o código do iframe.
- [ ] **Step 4:** `npm run test:visita` e `npm run build` → PASS. Commit `Visita guiada: auditoria e instruções`.
- [ ] **Step 5:** **Portão de publicação**: perguntar ao usuário se pode levar ao `producao`. Só com "sim", seguir o fluxo de [[vercel-producao-branch]] e conferir a URL publicada no navegador.
