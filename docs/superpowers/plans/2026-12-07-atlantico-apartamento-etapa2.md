# Atlântico 3D, etapa 2: cenário Apartamento — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Final 01 do 10º andar, modelado no Blender com luz assada de entardecer, aberto no palco em `3d/#apartamento`. Câmera na altura dos olhos e caminhada por pontos. O Final 02 é o espelho.

**Architecture:**
- Scripts versionados geram tudo e rodam no Blender 5.3 sem janela (`blender -b -P`). A sequência é:
  1. Um script Node exporta os dados do apartamento (laje e ambientes) a partir de `tower.js` e `interior.js`.
  2. Um script Python transforma as paredes rasterizadas de `final01.json` em polígonos limpos, com vergas e aberturas.
  3. Um script bpy monta a cena.
  4. Outro script bpy assa a luz em atlas, renderiza o panorama da vista e exporta GLB com Draco e texturas WebP.
- No navegador, o cenário `palco/cenas/apartamento.js` exibe tudo com materiais sem luz (`MeshBasicMaterial` com o atlas assado), o panorama como fundo, e desenha só quando a câmera mexe.

**Tech Stack:**
- Blender 5.3 (Cycles na RTX 4070, exportador glTF com Draco e WebP);
- Python com numpy e cv2 (como `planta3d/extrair.py`);
- Three.js 0.186 com GLTFLoader e DRACOLoader;
- rolldown (`palco/build.mjs`);
- `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-07-atlantico-3d-cenas-design.md` (seção "Cenário Apartamento" e "Decisões minhas").

## Global Constraints

- Por cenário: no máximo ~8 MB baixados e ~150 mil triângulos. Pixel ratio no máximo 1,5 no celular e 2 no desktop.
- 375 px sem rolagem lateral. Meta de 30 fps ou mais com CPU 4× mais lenta no Chrome.
- Pé-direito de 2,75 m. Olhos a 1,60 m. Andar do tipo: 10º.
- Luz de entardecer sem sol direto: o mar fica a leste e o sol está atrás da torre. Luminárias internas acesas e quentes.
- Final 02 = Final 01 espelhado (`scale.x = -1`). Nenhum texto legível em textura.
- Aviso: "Maquete ilustrativa: acabamentos e móveis aproximados dos renders da Sonego."
- Referencial: 46,2 px/m. Recorte de `planta-01.webp` a partir de (370, 290). Eixo do prédio em x = 758 px e frente da sacada em y = 300 px. Local x = px/46,2 para a direita e local z = py/46,2 para baixo (o mar fica em z pequeno). No Blender: X = x, Y = −z, Z para cima. Assim o glTF exportado volta exatamente ao referencial local do three.
- Arquivos públicos em `public/assets/residencial-atlantico/3d/apartamento/`. Scripts em `tools/residencial-atlantico/blender/cenas/`.
- UI segundo `.ux-profile.md`: alvos de 48 px, movimento reduzido, sentence case pt-BR, ícones Lucide.
- Sem gastar crédito. O Blender é local. Publicar só com "publica". Commit só dos arquivos da tarefa.
- **Outra sessão** ("Residencial Atlântico") está editando `palco.js`, `rota.js`, `pagina.html`, `planta.js` e `predio.js` sem commit. As tarefas 1–6 não tocam esses arquivos. A tarefa 7 só começa depois que essas mudanças estiverem commitadas.

## Review Focus

1. **Final 02 espelhado:** com `scale.x = -1`, as faces precisam continuar visíveis (sem culling invertido), e os pontos de caminhada e o voo precisam cair nos lugares espelhados.
2. **Toque num ponto durante um voo:** o voo novo substitui o anterior sem salto, e o giro escolhe o caminho mais curto do ângulo.
3. **Sair do cenário no meio do download:** `cancelado()` interrompe o resto e nada fica na memória nem no DOM.
4. **Arrastar para olhar no celular:** a página não rola e não dá zoom, e o pitch fica limitado a ±60°.
5. **Movimento reduzido:** o voo vira corte seco.

---

### Task 1: Dados do apartamento (laje e ambientes no referencial local)

**Files:**
- Create: `tools/residencial-atlantico/palco/apartamento/pontos.js`
- Create: `tools/residencial-atlantico/blender/cenas/dados-apartamento.mjs` (grava `blender/cenas/apartamento-dados.json`)
- Test: `tests/atlantico-apartamento.test.mjs`

**Interfaces:**
- Produces:
  - `EIXO_X = (758-370)/46.2`;
  - `lajeLocal() → [[x,z],...]`: metade do Final 01 de `plateHalf()`, convertida por `x = EIXO_X − px` e `z = pz + (300-290)/46.2`;
  - `PONTOS: [{ id, nome, x, z, yaw }]` em metros. Os ids vêm de `interior.js` (`sacada, living, jantar, cozinha, suite1, suite2, suite3`). `yaw` é o rumo inicial do olhar em radianos, com 0 = olhando para −z (o mar);
  - `pontoPor(id) → ponto | PONTOS[1]` (living como padrão).
- `apartamento-dados.json = { eixoX, laje, pontos, peDireito: 2.75, olhos: 1.6 }`.

- [ ] **Step 1: Testes que falham.**
  - `lajeLocal()`: todos os pontos com `x <= EIXO_X + 1e-6`. Um vértice em x = EIXO_X − 7.6, porque a laje chega a 7,6 m do eixo.
  - `PONTOS.length === 7`. O living fica em `(290/46.2, 225/46.2)` com erro abaixo de 1e-9.
  - `pontoPor('xyz').id === 'living'`.
- [ ] **Step 2:** rodar `node --test tests/atlantico-apartamento.test.mjs`. Esperado: FAIL, módulo não existe.
- [ ] **Step 3:** implementar `pontos.js`, importando `plateHalf` de `../../src/tower.js` e `AMBIENTES`/`PX`/`RECORTE` de `../../planta3d/interior.js`, e o `dados-apartamento.mjs`, que grava o JSON.
- [ ] **Step 4:** testes PASS. Rodar `node blender/cenas/dados-apartamento.mjs` e conferir que o JSON foi gravado.
- [ ] **Step 5:** commit.

### Task 2: Paredes limpas a partir de final01.json

**Files:**
- Create: `tools/residencial-atlantico/blender/cenas/paredes.py` (grava `blender/cenas/apartamento-paredes.json`)
- Test: `tools/residencial-atlantico/blender/cenas/test_paredes.py` (unittest)

**Interfaces:**
- `extrair(mascara: np.ndarray[bool], fora: callable(x,y)->bool, px=46.2) -> {paredes, vergas, aberturas}`. Cada item é um polígono `[[x,z],...]` em metros, já simplificado com `approxPolyDP` e tolerância de 1,5 px.
  - **Vergas:** vãos internos fechados por `closing` direcional (kernels 1×K e K×1, K = 2,2 m) menos as paredes, mantendo só as tiras finas: `região − opening(região, quadrado de 0,4 m)`.
  - **Aberturas:** as mesmas tiras, quando tocam a área de fora (flood fill a partir da borda do recorte).
- O JSON é `{ paredes, vergas, aberturas }`. Tudo é cortado em `x <= eixoX`.

- [ ] **Step 1: Teste que falha.** Uma máscara sintética de 200×120 px:
  - dois quartos separados por uma parede com um vão de 40 px;
  - um vão de 60 px na parede externa.
  - Esperado: 1 verga e 1 abertura, com o centro da verga a ±3 px do vão.
- [ ] **Step 2:** `python -m unittest tools/residencial-atlantico/blender/cenas/test_paredes.py`. Esperado: FAIL.
- [ ] **Step 3:** implementar `extrair` e o `main`, que lê `final01.json`, monta a máscara a partir dos retângulos, corta no eixo e grava.
- [ ] **Step 4:** teste PASS. Gerar a prévia `paredes-previa.png` (paredes pretas, vergas laranja, aberturas azuis sobre a planta) e conferir a olho contra `planta-01.webp`.
- [ ] **Step 5:** commit.

### Task 3: Cena no Blender

**Files:**
- Create: `tools/residencial-atlantico/blender/cenas/apartamento.py` (gera `blender/cenas/apartamento.blend`, que não é versionado)

**Interfaces:**
- Consumes: `apartamento-dados.json` e `apartamento-paredes.json`.
- Produces: coleções `Assar/<grupo>`, com grupos `social` (sacada, living, jantar, cozinha), `intimo` (suítes e circulação), `banhos` e `casca` (laje, teto, paredes, vergas). A coleção `Vidro` fica fora da assadura. A coleção `Luzes` também.
- Contém:
  - laje e teto pelo polígono da laje;
  - paredes extrudadas de 0 a 2,75 m e vergas de 2,20 a 2,75 m;
  - nas aberturas: vidro do piso a 2,20 m, com caixilho escuro fino;
  - guarda-corpo de vidro de 1,10 m na borda da laje, fora das paredes;
  - móveis por ambiente seguindo os renders, com chanfro e materiais procedurais:
    - living: sofá em L claro, poltronas de couro caramelo, painel de madeira com TV e as duas arandelas redondas;
    - jantar: mesa oval de madeira com cadeiras de palha;
    - cozinha: ilha de pedra clara, cooktop, armários cinza-quente e banquetas;
    - sacada: churrasqueira em pedra, mesa redonda com cadeiras de palha, plantas;
    - suítes: cama com cabeceira e criados;
    - banhos: bancada, louça e box;
  - luzes: plafon circular com LED quente, pendentes de palha com luz quente, spots e fita de LED sob o painel e o rack;
  - mundo: céu de entardecer sem sol direto (Sky Texture com o sol abaixo do horizonte a oeste, −Y) e um plano de mar a leste para a luz refletida.
- [ ] **Step 1:** rodar `blender -b -P apartamento.py -- --previa`, que renderiza 3 câmeras (living para o mar, jantar e cozinha, sacada) em `blender/cenas/previa-*.jpg` com 64 amostras.
- [ ] **Step 2:** comparar as prévias com `living`, `jantar`, `cozinha` e `sacada.webp`. Ajustar o que contradiz os renders (cor, material, posição) até não haver contradição grosseira.
- [ ] **Step 3:** commit do script e das prévias.

### Task 4: Assar, panorama e exportar

**Files:**
- Create: `tools/residencial-atlantico/blender/cenas/apartamento-assar.py`
- Create (gerados): `public/assets/residencial-atlantico/3d/apartamento/apartamento.glb` e `vista.webp`

**Interfaces:**
- Produces:
  - GLB em que cada grupo é uma malha, ou poucas, com UV única de lightmap e material com `baseColorTexture` = atlas assado (WebP), mais as malhas de `Vidro` com material transparente;
  - nós nomeados `ponto:<id>` (Empty) na posição de cada ponto, a 0 m;
  - `vista.webp`: panorama equirretangular de 4096×2048 visto do living a `floorY(10)+1.6`, com mar, areia, avenida e céu de entardecer.
- [ ] **Step 1:** rodar o script. Ele aplica modificadores, junta por grupo, cria a UV `lightmap` (Smart UV com margem de 4 px), assa COMBINED sem glossy com 512 amostras em atlas de 2048 (4096 para `social`), passa pelo denoise e exporta.
- [ ] **Step 2:** o script imprime triângulos e tamanhos. Esperado: ≤ 150 000 triângulos e GLB + vista ≤ 8 MB. Se passar, baixar o tamanho dos atlas ou a geometria e repetir.
- [ ] **Step 3:** abrir o GLB num visualizador simples, `public/.../apartamento/teste.html`, que é descartável e fica fora do commit, e conferir que não há manchas nem costuras grosseiras.
- [ ] **Step 4:** commit do script e dos arquivos públicos.

### Task 5: Olhar e voo (funções puras)

**Files:**
- Create: `tools/residencial-atlantico/palco/apartamento/olhar.js`
- Test: `tests/atlantico-apartamento.test.mjs` (acrescentar)

**Interfaces:**
- `arrastar(estado: {yaw, pitch}, dx, dy, sens=0.005) → {yaw, pitch}`. O pitch fica limitado a ±π/3.
- `interpolar(de: {x,z,yaw}, para: {x,z,yaw}, t) → {x,z,yaw}`. Usa smoothstep e o ângulo pelo caminho mais curto.
- O espelho não tem função própria: o grupo inteiro espelha no three e o voo lê a posição de mundo dos nós `ponto:<id>`.
- [ ] **Step 1: Testes que falham.**
  - `arrastar({yaw:0,pitch:0},0,-10000).pitch === -Math.PI/3`;
  - `interpolar({yaw: 3.0}, {yaw: -3.0}, 0.5)` com yaw perto de ±π, e não perto de 0;
  - `interpolar(a, b, 1)` igual a `b`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS. **Step 5:** commit.

### Task 6: Cenário `apartamento.js`

**Files:**
- Create: `tools/residencial-atlantico/palco/cenas/apartamento.js`
- Create: `public/assets/residencial-atlantico/3d/draco/` (decodificador copiado de `three/examples/jsm/libs/draco/gltf/` por `palco/build.mjs`; a cópia entra na tarefa 7)

**Interfaces:**
- `criar(alvo, params = { final, ambiente, ui }, aoProgresso, cancelado) → { sair(), aplicar({final, ambiente}), info() }`, o mesmo contrato do trocador da etapa 1.
- Contém:
  - canvas próprio, com PR limitado (1,5/2) e FOV de 70;
  - fundo `vista.webp`;
  - GLB com progresso real (`onProgress` com o tamanho do arquivo);
  - materiais trocados por `MeshBasicMaterial({ map })`;
  - grupo com `scale.x = −1` no Final 02;
  - pontos como anéis no chão (raio de 0,28 m, alvo de 48 px garantido por um raycast tolerante);
  - lista de ambientes (chips);
  - setas do teclado giram e Enter/Espaço nos chips caminha;
  - `touch-action: none` no canvas;
  - desenho sob demanda;
  - aviso ilustrativo.
- [ ] **Step 1:** página de teste local carregando só o cenário (descartável). Conferir 1280 e 375, os dois finais, o voo e o movimento reduzido.
- [ ] **Step 2:** medir com CPU 4× e `info()`: triângulos ≤ 150k. Esperado: ≥ 30 fps arrastando.
- [ ] **Step 3:** commit.

### Task 7: Ligar ao palco (só depois do commit da outra sessão)

**Files:**
- Modify: `palco/rota.js` (`ambiente` na query, só quando `cena === 'apartamento'`), `palco/palco.js` (`CENAS.apartamento`), `palco/cenas/planta.js` (botão "Entrar" em cada ambiente → `palco:ir {cena:'apartamento', ambiente}`), `palco/build.mjs` (copia o Draco).
- Test: `tests/atlantico-palco.test.mjs` (rota com `ambiente`).
- [ ] **Step 1: Teste que falha.** `lerRota('#apartamento', '?ambiente=cozinha', [...]).ambiente === 'cozinha'`, e um ambiente desconhecido dá `null`. `escreverRota` preserva o ambiente.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `node --test tests/atlantico-*.test.mjs` PASS. Build OK.
- [ ] **Step 5:** commit.

### Task 8: Verificação e entrega

- [ ] Viewports de 375 e 1280 nos dois finais: sem rolagem lateral, alvos de 48 px, foco visível.
- [ ] `ux-audit` no cenário.
- [ ] Revisão final do ramo por um revisor novo.
- [ ] Mostrar ao usuário, com capturas. Publicar só com "publica".
