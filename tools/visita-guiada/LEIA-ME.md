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
| `corretora` | `nome`, `aviso` (por exemplo "Sofia é uma apresentadora virtual, criada com IA."), `retrato`, `ouvindo` (WebM com transparência: a corretora ouvindo, em loop, enquanto responde a uma dúvida) e `ouvindo_hevc` (o mesmo vídeo em HEVC, para o Safari). Os dois são opcionais (`null`); quando existem, o build confere o arquivo. |
| `modulos` | Cada módulo tem `id`, `titulo` e `inicio` (a parada onde começa). O primeiro é o começo da visita completa. Cada um tem link próprio: `…/#<id>`. |
| `paradas` | As paradas da visita (detalhes abaixo). |
| `duvidas` | Respostas prontas: `pergunta`, `fala.texto`, `fala.audio` e `apoio` (`null` ou `{ img, alt }`, uma imagem de apoio como a planta). |
| `mesa` | O fechamento (detalhes abaixo). |

Cada parada tem:

- `titulo` e `modulo`.
- `cena`: `img` (1920×1080), `w`, `h`, `foco` (0 a 1, onde a cena começa olhando), `giro` (`"zoom"` aproxima 1,25× só quando a tela tem a proporção da imagem e sobraria pouco para girar, como no computador; `"largo"` nunca aproxima) e `alt`, a descrição para quem não enxerga.
- `sol`: `null`. A luz por horário (`{ "horarios": [ { "hora": 8, "img": "sol/<parada>-08.webp" } ] }`) ainda não existe no player, e o validador recusa outro valor.
- `fala`:
  - `texto`, que vira a legenda (até 75 palavras, ~30 s);
  - `video_cena` e `video_cena_celular`: o **filme da parada**, a corretora filmada no próprio ambiente (o vídeo inteiro, com cortes e movimentos de câmera). Toca na camada da cena, por cima da imagem, e fica parado no último quadro até o cliente seguir. Com `voz_no_filme` (quantos segundos dura a voz), os arquivos do filme levam a voz dentro e o navegador toca **um arquivo só**: imagem e voz não se separam, e não há o que sincronizar (no celular, sincronizar dois players é o que aparecia como travada). O som do filme é liberado no toque de "Começar a visita". Sem `voz_no_filme`, ou se o navegador recusar o som do filme, ele toca mudo junto da voz do `audio`, e quem espera é a voz: ela só começa quando o filme começa e para enquanto ele carrega. Nos dois casos, se a rede não dá conta (mais de 3 engasgos na fala, ou 4 s parado), a parada segue só com a imagem, a voz do `audio` (do ponto em que o filme parou) e o retrato. `?filme=mudo` no endereço força o filme mudo com a voz à parte, para testar esse caminho. Os vídeos da parada seguinte só começam a baixar quando o filme da atual já tem 6 s baixados à frente ou a fala acabou. O filme em pé é o que toca no celular, então é leve (cerca de 1 Mbps; `montar-filme.py` usa CRF 28 com teto de 1300 kbps). Para ver num aparelho o que o filme e a voz estão fazendo, abra a visita com `?diag=1` no endereço: aparece um quadro com o aparelho, a rede, o modo (um arquivo, ou filme mudo com a voz à parte), a distância entre voz e filme e os engasgos. `video_cena` é o filme deitado (1920×1080); `video_cena_celular`, opcional, é o mesmo trecho em pé (720×1080), reenquadrado na corretora, e entra quando a tela está em pé. A imagem da cena (`cena.img`) é o primeiro quadro do filme, com `giro` `"largo"`. Exige `audio`; não usa `ancora`. No Atlântico, `roteiros/residencial-atlantico/montar-filme.py` corta o filme pronto nas paradas (os cortes e o enquadre em pé ficam em `filme.json`), põe a voz dentro dos dois filmes (parte `som`, sem recodificar) e imprime o `voz_no_filme` de cada parada;
  - `marcas`, opcional: o segundo em que cada trecho da legenda começa a ser dito, um número por trecho (os trechos são os de `dividirLegenda(texto)`). Com elas a legenda segue a voz de verdade; sem elas, o tempo é repartido pelo tamanho de cada trecho. `roteiros/residencial-atlantico/marcas-filme.mjs` calcula as marcas a partir das palavras cronometradas do filme;
  - `video_alfa`: o vídeo da corretora num MP4 comum, com a cor à esquerda e a máscara à direita. Toca com transparência em todo navegador, iPhone incluído, e é o formato recomendado. O jeito preferido é a corretora **dentro da cena**: a imagem da parada já é gerada com ela no lugar (mesma luz, sombra no chão), e só o recorte 9:16 em volta dela vira vídeo falando, desenhado por cima da imagem com as bordas esfumadas. `fala-na-cena.sh recorte` tira esse recorte (a foto que vai para a Fabric, no EditorMF `fal-talk`) e `fala-na-cena.sh montar` monta o `video_alfa`, o `.m4a` e imprime a `ancora`. O caminho antigo, a corretora recortada de um fundo verde e posta sobre a cena, sai de `roteiros/residencial-atlantico/montar-corretora.sh`;
  - `video` (WebM com transparência) e `video_hevc` (o mesmo vídeo para o Safari): o formato antigo, usado só quando não há `video_alfa`;
  - `audio`: a voz. Com o vídeo da avatar (`video`, `video_hevc`, `video_alfa`), ela vai sempre à parte, num arquivo de áudio que o script de mídia extrai do vídeo. Com o filme da parada e `voz_no_filme`, a voz vai dentro do filme e o `audio` é a reserva. Fala com `video` ou `video_hevc` exige `audio` e `ancora`;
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
- `tipos`: `titulo`, `area` (m², número), `preco` ("a partir de", número sem aspas) e `planta`.
- `condicoes`:
  - `entrada_min_pct` (0 a 100), `obra_pct` (0 a menos de 100), `mensais_max` e `reforco_periodicidade_meses` (inteiros de 1 para cima);
  - `desconto_avista_pct` (0 a 100), opcional: sem ele, o à vista mostra só o preço;
  - `financiamento`: `taxa_anual_pct` e `prazo_meses`, os dois maiores que zero. A parcela é estimada pela tabela SAC.
- `corretores`: `nome`, `foto`, `jeito` e `whatsapp` (`55` + DDD + número).
- `pede_nome`: `"opcional"` pede só o nome; `"nao"` não pede nada. O telefone já vai junto na conversa do WhatsApp. `"obrigatorio"` ainda não existe no player.

Limites que o validador confere:

- cada fala de parada com até 75 palavras;
- caminho principal, da primeira parada até a mesa sem abrir dúvidas, de até 240 s;
- toda saída leva a uma parada que existe;
- `slug` só com letras minúsculas, números e hífens;
- `empreendimento.entrega` e `mesa.hoje` (quando não é `null`) no formato `"AAAA-MM"`;
- os números da mesa nas faixas acima, e `pede_nome` com um dos valores aceitos;
- `sol` igual a `null`, e fala com vídeo com `audio` e `ancora`.

Campos com `_` na frente (como `_notas`) não vão para a página: o build os tira antes de embutir o roteiro. Use-os para registrar suposições a confirmar com a construtora.

O texto fixo da visita supõe um empreendimento de nome masculino ("a visita guiada do Residencial Atlântico") e uma apresentadora ("Olhar para a Sofia"). Um nome como "Torre Azul" ou um apresentador pedem ajuste no player.

## 3. Mídias

Gere as mídias com um script por lançamento, como `roteiros/residencial-atlantico/montar-midia.sh`. Ele precisa de um ffmpeg com libx264 e libwebp:

```bash
FF=<caminho do ffmpeg> bash tools/visita-guiada/roteiros/<lançamento>/montar-midia.sh
```

O script do Atlântico lê fontes do site do Residencial Atlântico que ainda não estão no git (a mídia que ele gera está). Numa cópia nova do repositório, ele só roda com estes arquivos no lugar:

- `tools/residencial-atlantico/voo/1b-base-piscina.mp4`, `2-piscina-sacada.mp4` e `3-sacada-estar.mp4`;
- `public/assets/residencial-atlantico/vistas/sacada.webp`;
- `public/assets/residencial-atlantico/vistas/estar-sacada.mp4` e `estar-sacada-m.mp4`;
- `public/assets/residencial-atlantico/vistas/sacada-piscina.mp4` e `sacada-piscina-m.mp4`.

Regras:

- **Cena**: WebP 1920×1080 com até 350 KB.
- **Passagem**: MP4 H.264 1920×1080, mais a versão de celular `-m` (720×1080, o miolo do quadro) com até 2,5 MB.
- **Cena depois de uma passagem**: é o último quadro dessa passagem, para a troca não pular. Uma passagem que sai de uma cena começa no quadro dessa cena. No computador, a passagem é desenhada na altura da cena, com a largura da sua própria proporção, centrada no meio da cena: com a mesma proporção (16:9 e 16:9), cai exatamente sobre a cena; numa cena mais larga (panorâmica), não estica e termina no miolo dela. O `-m` só entra quando a tela mostra no máximo o miolo da cena (celular em pé); em telas mais largas, mesmo em pé, entra a passagem de 1920. As cenas que chegam por passagem ficam com `foco: 0.5`, porque o `-m` é o miolo do quadro.
- **Renders quase quadrados** (hall, lobby): recorte de baixo, para sobrar piso onde a corretora fica de pé.
- **Retratos**: a corretora e os corretores em WebP quadrado.

## 4. Testar, montar e conferir

```bash
npm run test:visita
node tools/visita-guiada/build.mjs <lançamento>
```

O build falha se faltar alguma mídia que o roteiro cita. Crie também um teste do lançamento, como `tests/visita-atlantico.test.mjs`, que confira o roteiro válido, o caminho principal dentro do limite e os ids que o roteiro usa.

Para ver no navegador, sirva `public/` na porta 4198:

```bash
python -m http.server 4198 --bind 127.0.0.1 --directory public
```

e abra `http://127.0.0.1:4198/visitar/<slug>/`. Confira:

- 375 px e 1280 px;
- cada módulo pelo link (`#recepcao`, `#apartamento` …);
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

Troque `#apartamento` pelo módulo que a página da construtora mostra, ou tire o `#` para a visita completa. Se a página da construtora trocar só o `#` do `src` para outro módulo, a visita recomeça nesse módulo. Nada no `vercel.json` nem no `middleware.ts` impede embutir as páginas de `/visitar/`.

Dentro do quadro:

- com `allow="fullscreen"`, aparece no topo um botão "Ver em tela cheia" (o iPhone não oferece tela cheia para páginas, então lá ele não aparece);
- no celular em pé, o arrasto vertical sobre a cena rola a página da construtora, e o horizontal gira a cena.

## 6. Publicar

A Vercel publica a partir do branch `producao`. A página só vai ao ar depois do OK do usuário.
