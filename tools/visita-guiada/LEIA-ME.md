# Visita guiada: como montar um lançamento

Formato próprio da EME. Uma corretora virtual recebe o cliente na frente do prédio, leva pelo hall e pelo apartamento, responde às dúvidas mais comuns e termina na mesa. Na mesa ela faz uma pré-simulação e passa o cliente, com o resumo da visita, para o WhatsApp do corretor que ele escolher.

Desenho completo: `docs/superpowers/specs/2026-12-05-visita-guiada-design.md`.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `core/` | Lógica pura, sem navegador: validação do roteiro, estado da visita, giro da cena, simulação e mensagem do lead. Coberta por `tests/visita-*.test.mjs`. |
| `player/` | A página: cena, passagens, falas, dúvidas e mesa. Não sabe nada de um lançamento específico. |
| `build.mjs` | Junta o roteiro, o player e os ícones num HTML único em `public/visitar/<slug>/index.html`. |
| `roteiros/<lançamento>/` | `roteiro.json` e o script que gera as mídias. O Atlântico é o exemplo completo. |

## 1. O que pedir à construtora

- Plantas de cada tipo de apartamento.
- Renders 2D de cada ambiente (fachada, hall, sala, cozinha, sacada, lazer). São a fonte das cenas, e o modelo 3D não é necessário.
- Memorial descritivo e a lista de itens publicada.
- Tabela de preços e condições: entrada mínima, quanto se paga durante a obra, número de mensais, reforços e financiamento.
- Data de entrega.
- Corretores: foto, nome, o jeito de atender (uma linha) e WhatsApp.
- As dúvidas que os corretores mais ouvem.

O texto das falas é escrito pela EME e aprovado pela construtora. Só entra fato publicado. O que não está publicado vira "o corretor te confirma".

## 2. Roteiro

Copie `roteiros/residencial-atlantico/roteiro.json` para `roteiros/<lançamento>/roteiro.json` e troque o conteúdo. Tudo o que muda de um lançamento para outro está nesse arquivo.

| Campo | Para que serve |
|---|---|
| `slug` | Nome da página: `public/visitar/<slug>/`. |
| `exemplo` | `true` quando os valores são de demonstração. Mostra o selo "Valores de exemplo para demonstração". |
| `midia` | Pasta das mídias, por exemplo `/assets/visita-<lançamento>`. |
| `publicacao` | `indexar` (aparece no Google ou não) e `url` final. |
| `empreendimento` | `nome`, `construtora` e `entrega` (`"AAAA-MM"`). |
| `corretora` | `nome`, `aviso` (por exemplo "Sofia é uma apresentadora virtual, criada com IA."), `retrato` e `ouvindo`. |
| `modulos` | Cada módulo tem `id`, `titulo` e `inicio` (a parada onde começa). O primeiro é o começo da visita completa. Cada um tem link próprio: `…/#<id>`. |
| `paradas` | As paradas da visita (detalhes abaixo). |
| `duvidas` | Respostas prontas: `pergunta`, `fala.texto`, `fala.audio` e `apoio` (`null` ou `{ img, alt }`, uma imagem de apoio como a planta). |
| `mesa` | O fechamento (detalhes abaixo). |

Cada parada tem:

- `titulo` e `modulo`.
- `cena`: `img` (1920×1080), `w`, `h`, `foco` (0 a 1, onde a cena começa olhando), `giro` (`"zoom"` aproxima 1,25× só quando a tela tem a proporção da imagem e sobraria pouco para girar, como no computador; `"largo"` nunca aproxima) e `alt`, a descrição para quem não enxerga.
- `sol`: `null` ou `{ "horarios": [ { "hora": 8, "img": "sol/<parada>-08.webp" } ] }`.
- `fala`:
  - `texto`, que vira a legenda (até 75 palavras, ~30 s);
  - `video` (WebM com transparência) e `video_hevc` (o mesmo vídeo para o Safari);
  - `audio`;
  - `ancora` `{ x, y, altura }`: onde ficam os pés da corretora, em frações da imagem.
- `duvidas`: os ids das dúvidas que aparecem primeiro nessa parada.
- `pergunta`: obrigatória quando há mais de uma saída.
- `saidas`: cada saída tem
  - `rotulo` (começa por verbo: "Ver a cozinha");
  - `destino`;
  - `passagem` e `passagem_celular` (vídeos, ou `null` para esmaecer);
  - `define` (por exemplo `{ "tipo": "final-01" }`, que diz qual apartamento o cliente escolheu).

A mesa (`mesa`) tem:

- `parada`: a parada da mesa, que não tem saídas.
- `falas`: `gostou`, `pagamento`, `preferencia` e `corretor`.
- `hoje`: `null` usa o mês atual; `"AAAA-MM"` fixa o mês, só para teste.
- `tipos`: `titulo`, `area`, `preco` ("a partir de") e `planta`.
- `condicoes`:
  - `entrada_min_pct`, `obra_pct`, `mensais_max`, `reforco_periodicidade_meses` e `desconto_avista_pct`;
  - `financiamento`: `taxa_anual_pct` e `prazo_meses`. A parcela é estimada pela tabela SAC.
- `corretores`: `nome`, `foto`, `jeito` e `whatsapp` (`55` + DDD + número).
- `pede_nome`: `"opcional"` pede só o nome. O telefone já vai junto na conversa do WhatsApp.

Limites que o validador confere:

- cada fala de parada com até 75 palavras;
- caminho principal, da primeira parada até a mesa sem abrir dúvidas, de até 240 s;
- toda saída leva a uma parada que existe.

Campos com `_` na frente (como `_notas`) são ignorados. Use-os para registrar suposições a confirmar com a construtora.

## 3. Mídias

Gere as mídias com um script por lançamento, como `roteiros/residencial-atlantico/montar-midia.sh`. Ele precisa de um ffmpeg com libx264 e libwebp:

```bash
FF=<caminho do ffmpeg> bash tools/visita-guiada/roteiros/<lançamento>/montar-midia.sh
```

Regras:

- **Cena**: WebP 1920×1080 com até 350 KB.
- **Passagem**: MP4 H.264 1920×1080, mais a versão de celular `-m` (720×1080, o miolo do quadro) com até 2,5 MB.
- **Cena depois de uma passagem**: é o último quadro dessa passagem, para a troca não pular. Uma passagem que sai de uma cena começa no quadro dessa cena. Passagem e cena têm a mesma proporção (16:9), e as cenas que chegam por passagem ficam com `foco: 0.5`, porque o `-m` do celular é o miolo do quadro.
- **Renders quase quadrados** (hall, lobby): recorte de baixo, para sobrar piso onde a corretora fica de pé.
- **Retratos**: a corretora e os corretores em WebP quadrado.

## 4. Testar, montar e conferir

```bash
npm run test:visita
node tools/visita-guiada/build.mjs <lançamento>
```

O build falha se faltar alguma mídia que o roteiro cita. Crie também um teste do lançamento, como `tests/visita-atlantico.test.mjs`, que confira o roteiro válido, o caminho principal dentro do limite e os ids que o roteiro usa.

Para ver no navegador, use a configuração `visita` de `.claude/launch.json` (servidor estático de `public/` na porta 4198) e abra `http://127.0.0.1:4198/visitar/<slug>/`. Confira:

- 375 px e 1280 px;
- cada módulo pelo link (`#recepcao`, `#apartamento` …), abrindo a página de novo a cada link;
- só com teclado;
- com "reduzir movimento" ligado;
- a mensagem do WhatsApp, lendo o link sem enviar;
- a skill `ux-audit`.

## 5. Embutir no site da construtora

```html
<iframe
  src="https://www.emespatial.com/visitar/<slug>/#apartamento"
  title="Visita guiada · <nome do empreendimento>"
  allow="fullscreen; autoplay"
  loading="lazy"
  style="display:block;width:100%;height:min(100svh,820px);border:0">
</iframe>
```

Troque `#apartamento` pelo módulo que a página da construtora mostra, ou tire o `#` para a visita completa. Nada no `vercel.json` nem no `middleware.ts` impede embutir as páginas de `/visitar/`.

## 6. Publicar

A Vercel publica a partir do branch `producao`. A página só vai ao ar depois do OK do usuário.
