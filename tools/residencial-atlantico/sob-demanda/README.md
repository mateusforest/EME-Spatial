# Visita Unreal do Atlântico sob demanda

O endereço compartilhado é a raiz HTTPS do controlador. Ele funciona em uma máquina OCI pequena, independente da GPU, e encaminha o visitante ao player quando o Unreal começa a produzir vídeo. O build atual oferece uma sessão interativa por vez. A visualização estática de um link no WhatsApp pode ler a página sem iniciar a máquina. Abrir a página visível em um navegador solicita a partida.

## Instalação no ambiente de teste

1. Disponibilize a VM dedicada `VM.GPU.A10.1` e a máquina do controlador. O controlador precisa continuar disponível quando a GPU parar. A conta precisa de cota e capacidade física para iniciar a A10. O disco e o controlador têm cobrança própria conforme a franquia.
2. Na GPU, instale o projeto Unreal original do Atlântico com seu gateway, produtor, dependências e driver NVIDIA. Na cópia com o gateway antigo, aplique `git apply /caminho/gateway.patch` a partir de `AtlanticoLiving`. A cópia de desenvolvimento que já fornece `/_atlantico/ocupacao` contém essa alteração. Configure os serviços para iniciar no boot e obter vídeo sem login interativo. No ambiente Windows do projeto, a entrada é `Servidor-Internet.ps1 -OrigemHTTPS https://<host-do-player>`. Use o mapa `/Game/Atlantico/VisitaAoVivo` do projeto `AtlanticoConteudo`. Valide o driver, o render e o produtor após um boot frio.
3. No proxy HTTPS do player, encaminhe HTTP e WebSocket ao gateway na porta local 8611. Configure o mesmo segredo aleatório `ATLANTICO_HEALTH_TOKEN` nos processos do gateway e do controlador (32 a 256 caracteres de letras, algarismos, hífen ou sublinhado). Restrinja o endpoint de ocupação ao controlador no proxy quando disponível. O endereço do player deve permanecer válido depois de parar e iniciar a GPU.
4. Associe somente a máquina do controlador a um grupo dinâmico com as permissões OCI `INSTANCE_READ` e `INSTANCE_POWER_ACTIONS` para o compartimento dedicado ao teste. Configure o controlador com os valores abaixo. [Permissões OCI por operação](https://docs.oracle.com/en-us/iaas/Content/Identity/policyreference/corepolicyreference_topic-Permissions_Required_for_Each_API_Operation.htm)

| Variável | Valor |
| --- | --- |
| `ATLANTICO_INSTANCE_OCID` | OCID da VM A10 do Atlântico |
| `ATLANTICO_ORIGEM` | Origem HTTPS pública do controlador |
| `ATLANTICO_PLAYER_URL` | URL completa da visita Unreal no host HTTPS do player |
| `ATLANTICO_HEALTH_URL` | URL HTTPS do gateway com caminho `/_atlantico/ocupacao` |
| `ATLANTICO_HEALTH_TOKEN` | Segredo de monitoramento compartilhado com o gateway |
| `ATLANTICO_ESTADO_DB` | Caminho para SQLite em disco persistente do controlador |
| `ATLANTICO_PORTA` | Porta local do serviço, por padrão 8620 |

5. Instale `python -m pip install -r requirements.txt` em um ambiente virtual. Execute `python servidor.py` como serviço iniciado no boot, com reinício automático. Aponte o proxy HTTPS da origem pública para `127.0.0.1:8620`. Use um único processo controlador para essa VM. Compartilhe a origem pública após validar com o celular em rede móvel.

## Comportamento

A cada cinco segundos o controlador consulta a Oracle e, quando a máquina está ligada, o gateway. Um pedido de entrada inicia a GPU parada. A página aguarda a primeira imagem e a disponibilidade da sessão. Uma saída confirmada abre uma tolerância de três minutos. Uma reconexão cancela a parada. O controlador pede `SOFTSTOP` à Oracle quando a tolerância termina. Uma partida sem vídeo tem prazo de dez minutos assim que a Oracle permite parar a máquina. Um pedido durante a parada pode iniciar uma nova sessão quando a VM terminar de parar.

O banco persiste a decisão de ligar ou parar. Uma máquina ligada manualmente continua sob controle do operador. Uma perda de telemetria depois de a sessão estar pronta não prova que a sala esvaziou. Nesse caso o controlador preserva a sessão e retoma a contagem quando volta a receber dados. Uma indisponibilidade prolongada do controlador ou dessa telemetria pode manter a GPU ligada e deve ser monitorada.

## Verificação

Execute `python -B -m unittest discover -p "test_*.py"` neste diretório para validar o ciclo sem iniciar recursos na Oracle. No teste com a VM real, abra o link no celular, confirme imagem e controle, feche a visita e verifique a transição `RUNNING → STOPPING → STOPPED` no painel. Reabra o mesmo link para validar a segunda partida.
