// Configuração da página de venda (/incorporadoras) e da proposta (/proposta).
// Edite aqui e publique. Nada aqui é segredo: tudo aparece no site.
window.SPATIAL_VENDA = {
  // Número do WhatsApp comercial da EME Spatial, só dígitos com DDI e DDD (ex.: '5554999999999').
  // Vazio: o botão "Falar no WhatsApp" vira "Pedir uma conversa" e abre o formulário do site.
  whatsapp: '',
  mensagem: 'Olá! Vi o site da EME Spatial e quero saber como apresentar meu empreendimento em 3D.',

  // true = mostra a faixa "Prévia interna: preços sugeridos, a confirmar". Mude para false antes de publicar.
  rascunho: true,

  // Preços e prazos SUGERIDOS, a confirmar pelo dono. Valores em reais.
  pacotes: [
    {id: 'lancamento', nome: 'Lançamento 3D', preco: 7900, unidade: 'por empreendimento', prazo: '15 dias úteis',
      para: 'Para apresentar um empreendimento na planta.',
      itens: ['Página própria do empreendimento, aberta por um link', 'Visita 3D da fachada, implantação e áreas comuns', 'Plantas de cada tipologia, com áreas', 'Ficha de cada unidade e simulação de pagamento', 'Botão de WhatsApp que distribui os contatos entre os corretores', '6 imagens para divulgação', 'Contagem de acessos e de cliques no WhatsApp', 'Hospedagem por 12 meses e 2 rodadas de ajustes']},
    {id: 'decorado', nome: 'Lançamento 3D + decorado', preco: 14900, unidade: 'por empreendimento', prazo: '25 dias úteis', destaque: true,
      para: 'Para quem quer que o cliente entre no apartamento.',
      itens: ['Tudo do Lançamento 3D', 'Apartamento decorado para percorrer por dentro', 'Troca de acabamentos e móveis pelo próprio cliente', '12 imagens internas e externas', '1 vídeo de 30 a 45 segundos para redes sociais']},
    {id: 'mensal', nome: 'Incorporadora', preco: 3500, unidade: 'por mês, mínimo de 6 meses', prazo: 'contínuo',
      para: 'Para quem lança mais de um empreendimento por ano.',
      itens: ['Todos os empreendimentos no ar, com hospedagem', 'Atualização de tabela e disponibilidade', '1 novo Lançamento 3D a cada 3 meses', '4 imagens e 2 vídeos curtos por mês', 'Relatório mensal de acessos e cliques']},
  ],
  condicao: '50% na aprovação da proposta e 50% na entrega.',
  validadeDias: 15,
};
