# EME Spatial · pacotes e preços SUGERIDOS (a confirmar pelo dono)

Os valores abaixo estão em `public/venda/config.js` e alimentam a página `/incorporadoras` e a proposta `/proposta`.
Para mudar preço, prazo ou o que cada pacote inclui, edite só esse arquivo.

| Pacote | Preço sugerido | Prazo sugerido | Para quem |
|---|---|---|---|
| Lançamento 3D | R$ 7.900 por empreendimento | 15 dias úteis | Um empreendimento na planta |
| Lançamento 3D + decorado | R$ 14.900 por empreendimento | 25 dias úteis | Quem quer o cliente dentro do apartamento |
| Incorporadora (mensal) | R$ 3.500 por mês, mínimo 6 meses | contínuo | Quem lança mais de um empreendimento por ano |

Condição sugerida: 50% na aprovação, 50% na entrega. Validade da proposta: 15 dias.

## O que cada um inclui
**Lançamento 3D:** página própria com link; visita 3D da fachada, implantação e áreas comuns; plantas de cada tipologia; ficha de cada unidade e simulação de pagamento; botão de WhatsApp que distribui os contatos entre os corretores; 6 imagens; contagem de acessos e cliques; hospedagem por 12 meses; 2 rodadas de ajustes.

**+ decorado:** tudo do anterior + apartamento decorado para percorrer; troca de acabamentos e móveis pelo cliente; 12 imagens; 1 vídeo de 30–45 s.

**Incorporadora:** todos os empreendimentos no ar; atualização de tabela e disponibilidade; 1 novo Lançamento 3D a cada 3 meses; 4 imagens e 2 vídeos curtos por mês; relatório mensal de acessos e cliques.

## Por que esses números (raciocínio, para o dono decidir)
- Entrada acessível para a primeira venda até 25/12: abaixo de R$ 10 mil cabe na verba de marketing de um lançamento pequeno, que costuma gastar mais que isso em estande e folheto.
- O decorado quase dobra o preço porque é o que mais dá trabalho (interiores, materiais, troca pelo cliente).
- O mensal (6 × R$ 3.500 = R$ 21.000) sai mais barato que dois Lançamentos 3D avulsos mais as peças do mês, para prender a incorporadora que lança sempre.
- Depois dos 12 meses, sugerir renovação de hospedagem e acompanhamento (valor a definir).

## Antes de publicar a página
1. Confirmar ou trocar os preços e prazos em `public/venda/config.js`.
2. Colocar o número do WhatsApp comercial em `whatsapp` (só dígitos, com 55 e DDD).
3. Trocar `rascunho: true` por `rascunho: false` (tira a faixa amarela de prévia).
