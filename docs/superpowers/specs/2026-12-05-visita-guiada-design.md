# Visita guiada com corretora virtual — design do formato

Data: 2026-12-05 · Nome de trabalho: **Visita guiada** (o nome comercial ainda não foi escolhido)
Primeiro uso (validação): Residencial Atlântico, Sonego Empreendimentos, Balneário Rincão (SC)

---

## 1. Intenção e porquê

Hoje, um lançamento imobiliário se mostra com fotos e vídeos renderizados, plantas e, cada vez mais, 3D interativo. O 3D livre é novidade, mas tem dois problemas: deixa o cliente sozinho, sem ninguém para conduzir, e pesa (a cena precisa ser baixada da nuvem).

O formato é uma **visita guiada em primeira pessoa**. O cliente é a câmera, e uma **corretora virtual** o conduz como numa visita de verdade. Ela recebe o cliente **na frente do prédio** (calçada, fachada, porta) e conta onde fica, o que tem perto, para que lado está virado e onde bate o sol. Passa pelo hall quando houver material dele e, com uma transição, já leva ao apartamento, **sem elevador**. Pelo caminho abre **perguntas prontas**: umas escolhem o caminho ("final 01 ou 02?"), outras respondem às dúvidas mais comuns.

A visita é **curta e dinâmica**. Não pode ser demorada nem enrolada: cada fala vai direto ao que vende, e o que é detalhe fica nas dúvidas, para quem quiser abrir.

O formato é **uma ferramenta de fechamento de venda**, não uma vitrine. No fim, o cliente precisa ter visto tudo o que precisa saber e ter tido suas dúvidas respondidas, com os olhos brilhando. A visita termina numa **mesa de negociação**, onde a corretora monta uma pré-simulação com ele e o entrega como **lead quente** a um corretor humano que ele mesmo escolhe.

É um **formato próprio da EME Spatial**, para vender a várias construtoras e montar de novo a cada lançamento. O Atlântico serve para validá-lo.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Uma visita que encanta e vende. Termina num lead com contexto: o que viu, o que escolheu, que dúvidas abriu e a pré-simulação.
- Leve: abre rápido no celular com 4G, sem baixar cena 3D.
- Montável de novo por lançamento sem reescrever código. O que muda entre empreendimentos fica num **roteiro** (um arquivo de dados) e nas mídias.
- Modular: a construtora publica a visita inteira ou só um trecho (só o apartamento, só o hall, só o lazer).

**Não-objetivos (por agora)**
- Andar livre pelo prédio. O caminho é fixo, um trilho definido pelo cenário.
- Corretora que responde a perguntas digitadas livremente (IA conversando ao vivo). As respostas são prontas.
- Editor visual para a construtora montar o roteiro. Na primeira fase, o roteiro é editado pela EME.
- Painel da construtora com leads e métricas. Fica para a fase 2 (ver §9).
- Substituir o 3D da página do Atlântico. Ele continua como peça à parte.

**Anti-objetivos** (o que seria fracasso mesmo funcionando)
- Parecer um tour 360 de imobiliária comum, ou uma apresentação de slides com uma moça falando.
- Corretora que muda de rosto, roupa ou voz entre trechos, ou que soa robótica a ponto de tirar a confiança.
- Pré-simulação que parece proposta firme. Ela é sempre estimativa, e um número errado queima a venda.
- Pedir nome e telefone antes de o cliente ver o valor da visita.
- Visita longa ou enrolada, que o cliente abandona antes da mesa. Isso inclui deslocamentos que não mostram nada, como elevador, corredor e porta.

## 3. Restrições

- **Pt-BR** em tudo. A acessibilidade segue o perfil do projeto (`.ux-profile.md`: WCAG 2.1 AAA, alvos de 48 px, ícones Lucide). Toda fala tem **legenda/texto**, e a visita funciona sem som.
- **Celular primeiro**: 375 px e 1280 px (regra `viewports` do projeto).
- **Site estático** como os outros do repositório: fonte em `tools/<projeto>/`, build gera `public/visitar/<projeto>/` e a publicação é na Vercel pelo branch `producao`.
- **Créditos de IA**: todo gasto novo (Lupa ou outro serviço) precisa de aprovação prévia do usuário com estimativa. Saldo atual do Lupa: ~1.795 créditos.
- **Material de terceiros**: tudo o que não vier da construtora é marcado como ilustrativo. A corretora é apresentada como virtual, criada com IA.
- **LGPD**: nome e telefone só no fim, com aceite explícito e finalidade dita em uma linha.

## 4. Abordagens consideradas

A decisão se dividiu em duas: como a **cena** é feita (onde entra o "virar a câmera para olhar para o lado") e como a **corretora** é feita.

**Cena**
1. **Filme com escolhas.** Cada trecho é um vídeo comum com a corretora já dentro. É o mais leve e o mais realista, mas não deixa virar a câmera, qualquer mudança de texto refaz o vídeo inteiro, e manter a mesma pessoa em 20 a 30 trechos gerados é arriscado.
2. **Andar em vídeo, parar em panorama.** *(escolhida)* O deslocamento entre lugares é um vídeo curto com a câmera conduzida. Em cada parada, a cena vira uma imagem panorâmica parada, em que o cliente arrasta para olhar em volta enquanto a corretora fala e as perguntas abrem. A corretora é uma camada separada por cima. É leve, dá o "olhar para o lado enquanto ela explica", e cena e corretora se refazem de forma independente.
3. **3D ao vivo no trilho** (Three.js, como o 3D atual do Atlântico). O olhar é livre e o sol é real, mas volta o peso da cena, o interior fica menos realista e celular fraco engasga.

**Corretora**
- **A. Avatar de IA falando sobre fundo verde ou transparente.** *(escolhida)* Sem gravação, e trocar o texto é gerar de novo. O custo é por minuto de fala. Serve para validar.
- **B. Pessoa real gravada em fundo verde** (pode ser corretora da própria construtora). Rosto sempre igual e mais realista, mas exige uma diária de gravação por lançamento. Fica como **versão premium** do formato.

**Escolha do usuário: cena 2 com corretora A.** O 3 foi descartado por peso e realismo. O 1, por não deixar olhar em volta e por ser frágil a mudanças.

## 5. A visita, do ponto de vista do cliente

### 5.1 Estrutura

A visita é um **grafo de lugares**:

- **Parada**: um lugar onde a visita para. Tem um panorama, falas da corretora e perguntas. O cliente arrasta para olhar em volta.
- **Passagem**: um vídeo curto (~4–8 s) que leva de uma parada a outra, com a câmera conduzida. O cliente não controla a passagem, só a pula se quiser.
- **Módulo**: um conjunto de paradas que funciona sozinho (Recepção, Hall, Apartamento, Lazer, Mesa). Cada módulo tem um link próprio.

Ordem padrão (o roteiro de cada lançamento pode mudar):

```
Recepção na frente do prédio (calçada/fachada/porta: entorno, orientação e sol)
   → Hall de entrada (só se houver material do hall)
   → [pergunta de caminho: qual apartamento?]
   → transição direta para dentro do apartamento (sem elevador nem corredor)
        → Apartamento A: sala → cozinha → suíte → sacada …
        → Apartamento B: …
   → [pergunta: quer ver o lazer?] → Lazer (piscina, academia …)
   → Mesa (fechamento)
```

**Ritmo**: a recepção é sempre o começo, porque todo empreendimento tem fachada. A ida da recepção ou do hall ao apartamento é uma **transição de efeito**, curta, que entra direto na sala, e não um deslocamento realista. Cada fala de parada tem no máximo ~20–30 s. O caminho principal (recepção → apartamento → mesa, sem abrir dúvidas) leva **~3–4 minutos**.

### 5.2 A corretora na cena

- Ela aparece **dentro do quadro**, um pouco à frente, de corpo inteiro ou da cintura para cima, e se vira para falar com o cliente.
- Nas paradas, ela fica **ancorada num ponto do panorama**. Quando o cliente vira para olhar para o lado, ela sai de quadro como uma pessoa real sairia. Um indicador discreto mostra para que lado ela está, e um toque volta o olhar para ela.
- Nas passagens, ela **não aparece andando**: a passagem é só a câmera, com a voz dela continuando por cima. Em cada parada, ela já está no lugar. *(Decisão de design: gerar a corretora andando junto com uma câmera em movimento é caro e é onde a IA mais erra.)*
- Cada fala tem **legenda**. O cliente pode pausar, voltar a fala ou pular.
- Há uma sombra suave no chão sob ela, para não parecer recortada e colada.

### 5.3 Perguntas

Há dois tipos, e os dois aparecem como **botões na tela**, nunca como campo livre de texto:

- **De caminho**: decidem para onde a visita vai ("Final 01 ou 02?", "Quer ver o lazer agora ou ir para a mesa?").
- **De dúvida**: respondem sem sair do lugar. Cada resposta é uma fala curta da corretora (~10–20 s) e, quando ajuda, um apoio visual: planta, imagem ou ficha. Exemplos: "Qual a metragem?", "Aceita financiamento?", "Quando entrega?", "Tem vaga de garagem?", "Qual o condomínio?".

As dúvidas ficam **disponíveis na parada onde fazem sentido**, como "Qual o acabamento?" na sala. Há também uma lista **"Outras dúvidas"** sempre acessível. O roteiro registra quais o cliente abriu (ver §5.6).

### 5.4 Sol

Na parada de orientação (Recepção) e em pelo menos uma parada interna (sala/sacada), o cliente desliza um controle de **horário do dia**. O panorama troca, num esmaecimento suave, entre 4 ou 5 versões da mesma cena feitas em horários diferentes (por exemplo 8 h, 11 h, 14 h, 17 h e 19 h). A corretora explica ("à tarde o sol entra pela sacada"). A precisão depende da fonte da cena (ver §7.2). Quando for aproximada, aparece o aviso "luz ilustrativa".

### 5.5 Mesa (fechamento)

A última parada é uma mesa. A corretora senta do outro lado e conduz a conversa, e os campos aparecem **sobre a mesa** conforme ela pergunta:

1. "Gostou do [apartamento]?" → [Gostei muito] [Quero ver outras opções], que volta à pergunta de caminho.
2. "Como você pensa em pagar?" → [À vista] [Entrada + parcelas] [Financiamento].
3. Campos conforme a escolha: valor de entrada (digitável), número de parcelas, reforços. A regra de cálculo está logo abaixo.
4. "Prefere o imóvel pronto ou personalizar?" → [Pronto] [Personalizar]. A data prevista de entrega aparece do roteiro. "Personalizar" **não muda o número**: vai para o lead como interesse.
5. **Pré-simulação**: resumo com o rótulo "estimativa, sujeita à tabela vigente e à aprovação de crédito".

**Regra da pré-simulação** (decisão do usuário: fluxo de pagamento de lançamento)
- **Preço**: "a partir de", **por tipo de apartamento**, vindo do roteiro. Não há escolha de andar nem disponibilidade de unidades na fase 1.
- **Fluxo**: entrada + parcelas mensais até a entrega + reforços (periodicidade e número vindos do roteiro) + **saldo na entrega das chaves**.
  - As mensais são mostradas a valor de hoje.
  - A correção pelo INCC é só citada no texto ("parcelas corrigidas pelo INCC até a entrega"), sem ser calculada.
  - O número de mensais sai dos meses entre hoje e a data de entrega, limitado pelo roteiro.
- **À vista**: mostra o preço e um desconto, se o roteiro tiver um. Sem desconto no roteiro, mostra só o preço.
- **Financiamento**: mostra o **saldo a financiar** nas chaves e uma **parcela estimada de banco** pela **tabela SAC**, com a taxa anual e o prazo definidos no roteiro. Mostra a primeira e a última parcela, com o rótulo "estimativa; depende da aprovação do banco".
- **Limites e erros**: os mesmos cuidados do simulador do Club Vêneto (`tools/club-veneto/src/ui.js`, `simulate`). Faixas válidas, mensagem clara quando o valor sai da faixa, e reforços que não ultrapassam o saldo. A conta é nova; o que se aproveita de lá é o tratamento de campo e de erro.
6. "Quem você quer que te atenda?" → cartões dos corretores (foto, nome, uma linha sobre o jeito de atender, por exemplo "calma, explica cada número"). Um toque abre o contato.
7. Antes de abrir o contato: nome e telefone (opcional ou obrigatório, conforme o roteiro), com o aceite da LGPD.

### 5.6 Lead quente

O toque no corretor abre o **WhatsApp dele com a mensagem pronta**. A mensagem traz:
- o empreendimento e o apartamento escolhido;
- o que o cliente visitou (módulos e paradas) e as dúvidas que abriu;
- a preferência (pronto ou personalizar) e a forma de pagamento;
- a pré-simulação (entrada, parcelas, valor estimado);
- o nome do cliente, se informado.

O cliente pode editar antes de enviar, porque é o WhatsApp dele. Sem backend na fase 1.

## 6. As peças do formato

### 6.1 Roteiro (um por empreendimento)

Um arquivo de dados (JSON) descreve o empreendimento inteiro. O player não tem nada específico de um lançamento. Esboço:

```json
{
  "empreendimento": { "nome": "Residencial Atlântico", "construtora": "Sonego", "entrega": "2028-12" },
  "corretora": { "nome": "Sofia", "aviso": "Apresentadora virtual, criada com IA." },
  "modulos": [
    { "id": "recepcao", "titulo": "Recepção", "inicio": "fachada" },
    { "id": "apartamento", "titulo": "O apartamento", "inicio": "sala" }
  ],
  "paradas": {
    "fachada": {
      "panorama": { "img": "fachada.webp", "horarios": { "08": "...", "17": "..." } },
      "corretora": { "video": "fachada-fala.webm", "legenda": "fachada-fala.vtt", "ancora": { "yaw": 0, "pitch": -5 } },
      "duvidas": ["entrega", "localizacao"],
      "saidas": [ { "rotulo": "Entrar no hall", "passagem": "fachada-hall.mp4", "destino": "hall" } ]
    }
  },
  "caminhos": {
    "qual-apto": { "fala": "...", "opcoes": [ { "rotulo": "Final 01", "destino": "sala-01" } ] }
  },
  "duvidas": {
    "entrega": { "pergunta": "Quando entrega?", "fala": "...", "apoio": null }
  },
  "mesa": {
    "precos": { "final-01": null },
    "condicoes": { "entrada_min": 20, "parcelas_max": 60 },
    "corretores": [ { "nome": "...", "foto": "...", "jeito": "...", "whatsapp": "55..." } ],
    "pede_contato": "opcional"
  }
}
```

O formato exato do arquivo é decisão do construtor. O que importa é que **tudo o que muda por lançamento esteja nele**.

### 6.2 Player

Página web estática, como os outros projetos do repositório (`tools/visita-guiada/` como base reutilizável; cada lançamento tem seu roteiro e mídias).

- Mostra o panorama, que o cliente arrasta com toque ou mouse; no teclado, as setas giram. A rotação vertical é limitada.
- Toca a passagem e, no último quadro, troca para o panorama da parada seguinte **sem pulo visível**: o panorama começa exatamente onde a passagem termina, a mesma regra que as vistas do Atlântico já seguem em `tools/residencial-atlantico/vistas/montar-vistas.sh`.
- Compõe a corretora (vídeo com transparência) ancorada no panorama.
- Carrega **só a parada seguinte provável** e as passagens que saem dela. Nada de baixar a visita inteira.
- Mostra legenda, botões de pergunta, controle de horário e a mesa.
- Aceita **link por módulo** (`…/#apartamento`) e **reduzir movimento**: com a preferência do sistema ligada, as passagens viram esmaecimento.

### 6.3 Linha de produção (por lançamento)

1. **Insumos da construtora**: plantas, **renders 2D** de cada ambiente (a fonte padrão das cenas, ver §6.5), memorial, tabela e condições, data de entrega, lista de corretores (foto, perfil, WhatsApp) e dúvidas frequentes que os corretores ouvem. O modelo 3D é opcional e só melhora o resultado.
2. **Roteiro**: a EME escreve o caminho, as paradas, as falas e as respostas. A construtora aprova o texto.
3. **Cenas**: panoramas de cada parada (e por horário, onde houver sol) e passagens entre paradas.
4. **Corretora**: gerar cada fala em vídeo com transparência, sempre com a mesma identidade (rosto, roupa, voz) e com legenda.
5. **Montagem**: roteiro + mídias → build → página.
6. **Conferência**: viewports (375/1280), acessibilidade (`ux-audit`), peso por parada, ensaio da visita inteira e de cada módulo, e a mensagem do lead chegando certa no WhatsApp.
7. **Publicação**: branch `producao`.

### 6.5 Cenas a partir dos renders 2D (padrão do formato)

**Decisão do usuário**: a fonte padrão das cenas são os **renders 2D** que toda construtora já tem. O formato não depende de modelo 3D.

- **Parada = um render largo.** O render aparece maior que a tela, e o cliente arrasta para olhar para os lados.
  - **No celular em pé**, um render 16:9 já dá bastante espaço: a tela mostra cerca de um terço dele, e arrastar revela o resto. É o "virar um pouco" de graça.
  - **No computador**, a tela tem quase a proporção do render. Para sobrar espaço de giro, as **laterais do render são estendidas** com IA e conferidas parada a parada. Se a extensão não ficar boa, entra um leve zoom (~1,2–1,3×), que dá um giro pequeno.
  - O panorama 360 completo fica só para quando houver modelo 3D (upgrade, não padrão).
- **Passagem = vídeo gerado por IA ligando dois renders.** Usa o quadro inicial e o final, como as tomadas do Atlântico já fizeram no Lupa (`tools/residencial-atlantico/voo/`). O panorama da parada é o quadro exato onde a passagem termina, para a troca não pular.
- **Transição para o apartamento**: uma passagem de efeito, por exemplo a câmera indo da fachada até uma sacada e entrando na sala. Nada de elevador ou corredor.
- **Sol = o mesmo render reiluminado por horário** (IC-Light, local e sem custo de créditos), com a direção do sol coerente com a orientação real do prédio e o aviso "luz ilustrativa".
- **Âncora da corretora**: uma posição e uma escala sobre o render, com sombra suave no chão.

### 6.4 Proposta comercial (rascunho para o usuário refinar)

- **Visita completa**: todos os módulos + mesa.
- **Módulo avulso**: só o apartamento, só o hall, só o lazer (cada um termina na mesa ou num contato simples).
- **Premium**: corretora real gravada em fundo verde, a da construtora ou uma atriz.
- **Fase 2 (opcional)**: painel com leads e métricas (onde o cliente desistiu, que apartamento mais escolheram, que dúvidas mais abriram).

Preços e pacotes são decisão do usuário. O documento não os define.

## 7. Validação no Atlântico

### 7.1 Escopo mínimo da validação

Material disponível: renders da Sonego em `tools/residencial-atlantico/source/` e `public/assets/residencial-atlantico/`, e plantas dos finais 01 e 02.

- **Recepção**: na frente da torre, com a fachada e o letreiro na base. Entorno, orientação e sol (com reiluminação por horário).
- **Hall** (há render do hall e do lobby).
- **Transição** direta para a sala do apartamento.
- **Apartamento tipo, 156 m², 3 suítes**. Paradas: estar com vista mar (com sol), cozinha/jantar, sacada com churrasqueira.
  - Os renders são os mesmos para os dois finais. A pergunta "Final 01 ou 02?" muda a planta mostrada e as falas, não as cenas.
  - Não há render de suíte; as suítes aparecem pela planta.
- **Lazer**: piscina, academia.
- **Mesa**: a **mesa de jantar do próprio apartamento**, de frente para o mar (render do jantar), em vez de um estande de vendas (confirmado pelo usuário). Lead pelo WhatsApp.
- **Dúvidas**: ~8 a 10 respostas.
- **Coberturas duplex**: fora da validação, citadas só numa resposta.

**Medida de sucesso da validação**: o usuário consegue mostrar a visita a construtoras (a começar pela Sonego) como amostra do formato. Ela roda liso num celular com 4G, e o caminho principal leva ~3–4 minutos.

### 7.2 Fonte das cenas no Atlântico

Resolvido: **renders 2D da Sonego** (§6.5). Risco conhecido: o outpaint do Lupa já devolveu faixas cinza e pretas, e a IA deformou a torre. Por isso a extensão lateral é testada **numa parada antes de fazer todas**, e quem aprova a parada de teste é o usuário. O critério é não haver emenda, faixa ou deformação visível ao arrastar até a borda. Se não passar, o computador fica com o leve zoom, e o projeto segue igual.

### 7.4 Dados do Atlântico: amostra fechada

Decisão do usuário: o Atlântico é uma **amostra feita com o material público da Sonego**, sem participação dela por enquanto.

- **Link fechado**: publicado, mas não divulgado e fora da página atual do Atlântico (sem link de lá), com `noindex`.
- **Preços, condições, taxa do banco e corretores**: valores **de exemplo**, marcados como exemplo na própria tela ("valores de exemplo para demonstração"). Os cartões de corretor também são de exemplo, com fotos claramente ilustrativas e o selo "exemplo".
- **WhatsApp do lead**: (54) 99990-2688 (`5554999902688`), número de demonstração indicado pelo usuário. Nunca vai para o da Sonego sem confirmação.
- **Respostas às dúvidas**: só com o que a Sonego já publicou (site e material em `tools/residencial-atlantico/source/`). O que não se sabe vira "o corretor te confirma esse detalhe".
- Quando a Sonego entrar, troca-se só o roteiro.

### 7.5 Entrega em etapas

Para ter algo mostrável cedo:
1. **Primeiro corte**: Recepção → Apartamento → Mesa, com 3 a 4 dúvidas.
2. **Segundo corte**: Hall, Lazer e o restante das dúvidas.

### 7.3 Corretora no Atlântico

- Manter a **Sofia** como identidade, se o serviço de avatar escolhido aceitar a referência dela. Se não, uma nova corretora, sempre a mesma em todos os trechos.
- **Como fica o orçamento** (decisão do usuário): no preço da Sofia (~36 créditos/s), 5 a 7 minutos de fala custariam 11 a 15 mil créditos, e o saldo do Lupa é de ~1.795. Para caber:
  - **Corretora em vídeo só nas paradas e na mesa**: ~2 minutos de fala no total.
  - **Respostas às dúvidas**: a voz dela (mesma voz sintetizada), com legenda, sobre um trecho curto dela em loop, ouvindo ou assentindo. Sem vídeo novo por resposta.
  - **Passagens**: aproveitam as tomadas do voo já feitas, onde o caminho bater. As que faltarem são geradas com orçamento aprovado. Se não houver orçamento, viram esmaecimento.
  - **Serviço de avatar**: pesquisar um avatar falante mais barato por minuto que o preset do Lupa (o HeyGen, por exemplo). O usuário aceitou considerar outro serviço. Se for preciso abrir conta, **quem abre é o usuário**.
  - **Todo gasto** (créditos ou assinatura) vem antes com estimativa e só acontece com a aprovação do usuário. Não há teto fixo: cada lote é aprovado.
- As passagens do Atlântico podem aproveitar as tomadas já feitas (`tools/residencial-atlantico/voo/`: nuvens → fachada → piscina → sacada → estar), onde o caminho bater.

## 8. Decisões tomadas por mim (conferir)

- A corretora não anda nas passagens: aparece já posicionada em cada parada (§5.2).
- As perguntas são só botões, sem campo livre, exceto os campos numéricos da mesa.
- O lead sai pelo WhatsApp com a mensagem pronta, sem backend na fase 1.
- O roteiro é um JSON editado pela EME, sem editor visual na fase 1.
- O render largo basta para "virar um pouco". O 360 completo fica só onde houver modelo 3D.
- A ida ao apartamento entra direto na sala. Paradas internas: sala, cozinha/jantar, sacada.
- A mesa do Atlântico é a mesa de jantar do apartamento.
- A pasta base do formato fica em `tools/visita-guiada/`, separada do Atlântico.
- **Pronto para embutir**: a visita (ou um módulo) pode abrir por link ou dentro do site da construtora num quadro (iframe). Isso já entra planejado: cabeçalhos que permitam o quadro, tela cheia e toque funcionando dentro dele.
- Entrega do Atlântico em etapas (§7.5).

## 9. Deixado para o construtor

- O serviço de avatar (critérios: transparência ou fundo verde, sincronia labial em pt-BR, identidade estável entre trechos, custo por minuto) e o serviço de voz.
- A técnica do panorama no navegador (esfera ou cilindro em WebGL, ou CSS) e o codec do vídeo com transparência, com conferência no Safari do iPhone, que trata vídeo com transparência de outro jeito.
- O formato exato do roteiro e a validação dele no build.
- A política de pré-carregamento e o peso-alvo por parada.
- Como o indicador "a corretora está para lá" aparece.

## 10. Perguntas em aberto

Nenhuma.
