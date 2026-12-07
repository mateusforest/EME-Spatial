# Residencial Atlântico: 3D em cenários separados

Data: 2026-12-07. Pedido do usuário, com as escolhas dele: "tudo em 3D", "Palco + Blender".

## Intenção

O 3D da apresentação do Residencial Atlântico (Sonego) é aberto pelo cliente final, muitas vezes no celular. Hoje ele é um cenário único: torre inteira, cidade, mar animado, céu, sombras em 4096 px e brilho pós-processado carregam juntos. Isso acontece tanto na página principal quanto na planta 3D (`/visitar/residencial-atlantico/planta-3d/`), e o celular trava.

O usuário quer duas coisas:
- **Leveza:** cada parte vira um cenário próprio, que só carrega quando o visitante entra nele.
- **Mais realismo:** a maquete atual tem cara de maquete. O usuário quer o apartamento, o lazer e a vista em 3D de verdade, com cara de render.

Nas palavras dele: "quando eu seleciono a parte de dividir o prédio e ver a planta, é um outro cenário. Quando eu vejo o prédio como um todo, é um cenário. Quando eu acesso o apartamento, é outro cenário. Quando eu vou na área de lazer, é outro cenário. Quando eu vou para ver a vista da varanda, é outro cenário."

Ele também pediu que, ao escolher o Final 01 (tipo 1), o Final 02 "se feche ou se apague", e o contrário.

## Metas

1. **Um palco só.** Uma página com cinco cenários: Prédio, Planta, Apartamento, Lazer e Vista. Cada cenário:
   - baixa os próprios arquivos só quando o visitante entra nele;
   - libera geometrias, texturas e materiais da memória ao sair.
2. **Troca com fade curto.** Cada cenário tem link próprio (`#predio`, `#planta`, `#apartamento`, `#lazer`, `#vista`), para o corretor mandar ao cliente.
3. **Final 01 / Final 02 na Planta.** O final escolhido fica em destaque.
   - O outro se fecha: uma laje desce por cima dele e os móveis e paredes dele somem.
   - O botão do outro final continua visível para trocar.
4. **Apartamento, Lazer e Vista modelados no Blender** com luz assada (Cycles, GPU local) e exportados em GLB comprimido. O navegador só exibe, sem sombra em tempo real.
5. **Funcionar no celular:**
   - 375 px sem rolagem lateral;
   - meta de 30 fps ou mais num Android intermediário;
   - por cenário, no máximo cerca de 8 MB baixados e cerca de 150 mil triângulos.

## Fora do escopo

- **Página principal:** o 3D embutido continua como está. Só os botões "Ver por dentro" e "Ver a planta em 3D" passam a abrir o palco no cenário certo. Trocar o 3D da página principal pelo palco fica para depois, se o usuário pedir.
- **Coberturas duplex:** não têm cenário próprio.
- **Andares:** a Planta usa o andar tipo (10º). Não há seletor de andar.
- **Visita guiada da Sofia:** não muda.

## O que seria fracasso

- Travar ou esquentar o celular, ou ficar mais de ~5 s em branco ao entrar num cenário.
- Arquitetura que contradiz os renders e a planta da Sonego: paredes em outro lugar, piscina do lado errado, acabamento oposto ao dos renders. O que não vem do material da Sonego é aproximado e marcado como ilustrativo.
- Cara de jogo barato: cores chapadas, luz plana, móveis de caixa.
- Texto demais na tela.
- Gastar crédito ou assinatura sem orçamento e "sim" do usuário. O Blender é local e não custa nada.

## Restrições

- **Pasta do código:** `tools/residencial-atlantico/`. A página publicada fica em `public/visitar/residencial-atlantico/3d/`.
  - `planta-3d/` passa a redirecionar para `3d/#planta`, preservando `?final=02`.
- **Biblioteca:** Three.js 0.186 (já no `package.json`). Empacotamento com rolldown, como em `planta3d/build.mjs`.
  - Diferente da planta atual, o JS dos cenários sai em arquivos separados, carregados com `import()` dinâmico, e não embutido num HTML único.
- **Arquivos de cada cenário:** `public/assets/residencial-atlantico/3d/<cenario>/`.
- **Blender:** 5.3 local, controlado pelo MCP. As cenas são geradas por scripts Python versionados em `tools/residencial-atlantico/blender/cenas/`, um por cenário, para dar para refazer.
  - As bibliotecas de assets do addon (Poly Haven etc.) estão desligadas hoje. Ver "Decisões minhas".
- **Fontes de verdade da arquitetura:**
  - planta humanizada do tipo: `public/assets/residencial-atlantico/planta-01.webp` e `planta3d/final01.json` (paredes já extraídas, 46,2 px/m);
  - implantação do térreo e do lazer: `implantacao.webp`;
  - renders da Sonego: `living`, `jantar`, `cozinha`, `estar-mar`, `sacada`, `piscina`, `academia`, `hall`, `lobby`, todos `.webp` em `public/assets/residencial-atlantico/`;
  - torre: `src/tower.js`.
- **Identidade visual:** "Oceano ao entardecer" (azul-petróleo escuro, Cormorant itálica + Hanken Grotesk). UI segundo `.ux-profile.md`. Viewports de 375 e 1280 px. `ux-audit` antes de dar como pronto.
- **Publicação:** só quando o usuário disser "publica". Commit apenas dos arquivos da tarefa.

## Caminhos considerados

**Como separar os cenários**
- **Palco único com troca de cenário (escolhido pelo usuário):** um renderer e um canvas. Cada cenário é um módulo carregado sob demanda e descartado ao sair. A troca é contínua, com fade, e cada cenário tem link por hash.
- **Uma página por cenário:** isolamento máximo, mas cada troca recarrega a página (pisca e espera) e a experiência deixa de ser contínua.
- **Continuar com um cenário só, escondendo partes:** não resolve o peso do carregamento. Descartado.

**Como fazer os ambientes**
- **Blender com luz assada (escolhido pelo usuário):** cara de render e leve no celular. Custa mais tempo de produção.
- **Código Three.js procedural, como a `interior.js` atual:** rápido, mas com cara de maquete, que é justamente o que o usuário achou fraco.

## Desenho

### Palco (`tools/residencial-atlantico/palco/`)

- **Moldura:** cuida do renderer, do redimensionamento, do limite de pixel ratio (1,5 no celular, 2 no desktop) e do laço de quadros.
  - Quando a câmera está parada e nada anima, ela para de desenhar, para poupar bateria.
- **Interface de cada cenário:** `export async function criar(palco, params) → { cena, camera, atualizar(dt), sair() }`.
  - O palco chama `sair()` e depois descarta tudo: percorre a cena e chama `dispose` em geometrias, materiais e texturas.
- **Carregadores compartilhados:** GLTFLoader com MeshoptDecoder, e KTX2Loader se o builder escolher KTX2.
- **Barra de cenários:** fixa embaixo (Prédio · Planta · Apartamento · Lazer · Vista), mais o link "Voltar à página".
  - O cenário atual fica marcado com `aria-current`.
  - No celular, a barra rola na horizontal sem rolar a página.
- **Carregamento:** a primeira vez num cenário mostra o progresso real do download. Depois disso, o navegador usa o cache.
- **Movimento reduzido** (`prefers-reduced-motion`): sem voos de câmera, troca só com fade.

### Cenário Prédio

- A torre de `src/tower.js` por fora, com mar, praia, céu e cidade. É o que existe hoje, mais leve:
  - sombra de 2048 px;
  - brilho pós-processado só no desktop.
- Órbita livre e um botão "Ver a planta" que leva à Planta.

### Cenário Planta

- **O que carrega:** só o 10º andar cortado e uns poucos andares abaixo dele, com chão, praia e mar simples. Não carrega a torre inteira, a cidade nem o céu com nuvens.
- **Móveis:** volumes de `interior.js`.
- **Final 01 / Final 02:**
  - o escolhido fica normal;
  - no outro, uma laje cinza-clara desce em ~0,5 s sobre a projeção dele e paredes e móveis somem;
  - trocar inverte;
  - `?final=02` abre no 02.
- **Ambientes:** botões de ambiente (Sacada, Living, Jantar, Cozinha, Suítes) aproximam a câmera, como hoje.
  - Cada ambiente ganha "Entrar", que abre o Apartamento já naquele ambiente.

### Cenário Apartamento (Blender)

- **Modelo:** o Final 01 completo, modelado sobre as paredes de `final01.json` com pé-direito de 2,75 m: sacada com churrasqueira, living, jantar, cozinha, lavabo, as 3 suítes e os banhos.
  - Acabamentos e móveis seguem os renders `living`, `jantar`, `cozinha`, `estar-mar` e `sacada`.
  - Onde não há render (suítes, banhos), o builder escolhe no mesmo padrão e isso fica marcado como ilustrativo.
- **Luz:** assada no entardecer, sem sol direto (ver "Decisões minhas").
- **Janelas:** mostram a vista por um panorama do entorno (o mesmo da Vista), não por geometria.
- **Navegação:**
  - câmera na altura dos olhos (1,60 m);
  - arrastar gira a cabeça;
  - tocar num ponto marcado no chão caminha até ele com um voo curto;
  - há um ponto por ambiente e uma lista dos ambientes para pular direto.
- **Final 02:** o mesmo modelo espelhado (`scale.x = -1`). O apartamento é espelho na planta da Sonego.

### Cenário Lazer (Blender)

- **Modelo:** o pavimento de lazer segundo `implantacao.webp`: piscina com deck e área gourmet voltadas para o mar, academia, salão de festas e lavabos.
  - Acabamentos seguem os renders `piscina` e `academia`.
  - O salão de festas não tem render. Fica aproximado e marcado como ilustrativo.
- **Luz e navegação:** luz assada no fim da tarde, mesma navegação por pontos do Apartamento, com um ponto em cada espaço.

### Cenário Vista (Blender)

- **Modelo:** a sacada do 10º andar do Final 01, reaproveitada do modelo do Apartamento, com o guarda-corpo de vidro.
- **Entorno:** um panorama 360° renderizado no Cycles a partir daquele ponto, com mar, praia, orla e céu de fim de tarde. Ele vira o fundo, o que é leve e realista.
- **Navegação:** só olhar em volta, e um botão para alternar entre fim de tarde e manhã se o builder achar viável.

### Fluxo

- Abrir `3d/` sem hash começa no Prédio.
- A barra leva a qualquer cenário.
- "Entrar" na Planta leva ao Apartamento.
- A página principal liga:
  - "Ver por dentro" → `3d/#planta`;
  - "Ver a planta em 3D" → `3d/#planta` com o final escolhido;
  - a seção de lazer → `3d/#lazer`.

### Ordem de entrega

Cada etapa é mostrada ao usuário antes de publicar.

1. Palco, Prédio e Planta, com o Final 01/02 se fechando. Usa só código existente; é a vitória rápida.
2. Apartamento.
3. Vista.
4. Lazer.

## Decisões minhas (o usuário pode corrigir)

- **Página principal:** fica como está nesta rodada, para não arriscar o que já está no ar.
- **Andar do tipo:** 10º.
- **Bibliotecas de assets do Blender:** começo modelando móveis e materiais por script, sem elas. Se o realismo ficar aquém, proponho ligar o Poly Haven, que é gratuito e CC0, no addon do Blender (o usuário liga nas preferências).
- **Final 02:** espelho do 01, sem modelo próprio.
- **Aviso ilustrativo:** cada cenário Blender tem o aviso "Maquete ilustrativa: acabamentos e móveis aproximados dos renders da Sonego."

- **Luz real, não forçada.** O mar fica a leste (`src/viewer.js`), então o sol de fim de tarde fica atrás da torre e não entra pela fachada do mar. Para Apartamento, Lazer e Vista:
  - céu de entardecer sobre o mar, luz suave e sem sol direto;
  - luminárias internas acesas e quentes.

  Isso é fiel ao lote e combina com "Oceano ao entardecer". Se o usuário quiser sol entrando na sala, a alternativa real é a manhã.
- **Paredes do Apartamento:** redesenhadas limpas a partir de `planta-01.webp`, com portas, janelas e peitoris. `final01.json` (blocos de 3 px extraídos da imagem) serve só de guia de posição. Desvios de poucos centímetros são aceitáveis. Medidas de janelas e peitoris que a planta não dá são aproximadas e ficam como ilustrativas.
- **Lazer:** distribuição tirada de `implantacao.webp`, com a escala calibrada pela projeção da torre já medida em `src/tower.js`. Não há outra fonte da Sonego.
- **Espelho do Final 02:** como o sol não entra direto, assar uma vez e espelhar não cria luz contraditória. Regras:
  - corrigir o lado das faces ao espelhar;
  - não pôr texto legível em texturas (placas, quadros com letras) para nada sair invertido.
- **Laje da Planta:** cobre só a projeção do apartamento não escolhido. Escadas, elevadores e circulação comum continuam visíveis.
- **Vista:** sem alternar manhã e entardecer nesta rodada, só o entardecer.
- **Teste de desempenho:** Chrome emulando celular com a CPU 4× mais lenta. Depois, o usuário abre no próprio celular antes de publicar.

## Fica a cargo do builder

- Ferramenta de compressão: gltf-transform, meshopt, KTX2 ou WebP.
- Resolução dos lightmaps.
- Posição exata dos pontos de caminhada.
- Escolha de cada móvel e material dentro do padrão dos renders.
- Detalhe da transição.
- Como medir os 30 fps (por exemplo, `performance.now` num celular emulado com CPU reduzida, mais um teste real quando possível).
