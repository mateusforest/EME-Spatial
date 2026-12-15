export const featuredProjects = [
  {
    "slug": "residencial-atlantico",
    "cover": "/assets/residencial-atlantico/compartilhar.jpg",
    "kind": "Edifício · Balneário Rincão (SC)",
    "name": "Residencial Atlântico"
  },
  {
    "slug": "residencial-club-veneto",
    "cover": "/assets/club-veneto/compartilhar.jpg",
    "kind": "Edifício · 2 torres com clube",
    "name": "Residencial Club Vêneto"
  },
  {
    "slug": "casa-bernardi-feliciano",
    "cover": "/assets/bernardi-feliciano/oficial/compartilhar.jpg",
    "kind": "Casas · Vacaria (RS)",
    "name": "Casas Bernardi e Feliciano"
  },
  {
    "slug": "de-container",
    "cover": "/assets/de-container/compartilhar.jpg",
    "kind": "Arquitetura em container · Tijucas (SC)",
    "name": "De Container"
  },
  {
    "slug": "food-park-vacaria",
    "cover": "/assets/food-park/compartilhar.jpg",
    "kind": "Comercial · Vacaria (RS)",
    "name": "Food park de Vacaria"
  }
];

// Páginas abertas por link que não entram na vitrine da página inicial. O portal usa capa,
// cliente e unidades para cadastrar o contrato; os acessos são contados como nas demais.
export const unlistedProjects = [
  {
    "slug": "absoluto",
    "cover": "/assets/capas/absoluto.webp",
    "kind": "Loteamento · São Marcos (RS)",
    "name": "Residencial Absoluto",
    "client": "Imobiliária São Marcos",
    "units": 22
  },
  {
    "slug": "primum-residencial",
    "cover": "/assets/capas/primum.webp",
    "kind": "Edifício · Cocal do Sul (SC)",
    "name": "Primum Residencial",
    "client": "Benetton Empreendimentos",
    "units": 120
  }
];

export const services = [
  {
    slug: 'arquitetura-e-urbanismo', title: 'Arquitetura e urbanismo', type: 'architecture',
    description: 'Projetos de edifícios e espaços urbanos. Nesta casa, brises de madeira e um jardim redesenham a fachada.',
    images: ['fachada-base', 'fachada'], labels: ['Fachada original', 'Proposta SPATIAL'], cover: 'pavilhao',
    context: 'A implantação, os percursos e a relação com a rua orientam o desenho. O estudo do pavilhão mostra como o volume, a sombra e a escolha dos materiais se encontram na fachada.',
    deliverables: ['Estudo de implantação', 'Desenvolvimento do projeto', 'Apresentação da proposta arquitetônica']
  },
  {
    slug: '3d-imersivo', title: '3D imersivo', type: 'tour',
    description: 'Compare o modelo de estudo com o ambiente final que o cliente poderá percorrer em primeira pessoa.',
    images: ['sala-modelo', 'sala'], labels: ['Modelo de estudo', 'Ambiente final'], cover: 'sala',
    context: 'O modelo do projeto ganha escala, luz e materiais. O cliente recebe uma experiência navegável por link para entender as relações entre os ambientes.',
    deliverables: ['Preparação do modelo 3D', 'Composição de materiais e iluminação', 'Experiência de navegação por link']
  },
  {
    slug: '3d-ao-vivo', title: '3D ao vivo', type: 'live', developing: true,
    description: 'Em desenvolvimento. Na visita com o corretor, o cliente escaneia o QR Code da placa SPATIAL e aponta a câmera do celular para o lote. A casa aparece no próprio terreno, em realidade aumentada.',
    images: ['lote', 'lote-projeto'], labels: ['Terreno vazio', 'Prévia do projeto'], cover: 'lote-projeto',
    context: 'O cliente e o corretor poderão caminhar pelo lote, entrar nos ambientes virtuais e conferir a posição da casa no terreno. A proposta inclui simular o percurso do sol e ajustar a implantação durante a visita.',
    deliverables: ['Acesso pelo QR Code na placa do lote', 'Visualização do projeto em tempo real pela câmera', 'Percurso pelos ambientes e estudo de insolação', 'Ajustes de posição e orientação da casa']
  },
  {
    slug: 'visita-guiada', title: 'Visita guiada com avatar', heading: 'Spatial Guia', type: 'guide', developing: true,
    description: 'Em desenvolvimento. Uma corretora virtual apresenta o empreendimento em primeira pessoa e responde às perguntas que o visitante seleciona.',
    cover: 'guia', context: 'A visita segue um roteiro pelo empreendimento. Em pontos específicos do vídeo, o visitante pode escolher uma pergunta para ouvir a explicação da corretora virtual.',
    deliverables: ['Roteiro guiado pelos ambientes', 'Avatar de apresentação', 'Perguntas clicáveis ao longo da visita']
  },
  {
    slug: 'imagens-e-videos-com-ia', title: 'Imagens e vídeos com IA', type: 'ai',
    description: 'Uma pessoa gravada em estúdio pode apresentar uma campanha em um cenário criado com IA. Deslize para ver o apresentador sair do fundo neutro e entrar no apartamento.',
    images: ['apresentador-estudio', 'apresentador-campanha'], labels: ['Fundo de estúdio', 'Cenário com IA'], cover: 'apresentador-campanha',
    context: 'Partimos de uma foto ou gravação, recortamos a pessoa e compomos o novo ambiente. Enquadramento, luz e sombras dão continuidade à cena. O mesmo processo atende apresentações de imóveis, lançamentos de produtos e campanhas de marca.',
    deliverables: ['Direção visual da cena', 'Criação e composição de cenários', 'Imagens ou vídeos nos formatos da campanha']
  },
  {
    slug: 'sites-e-materiais', title: 'Sites e materiais comerciais', type: 'sites', cover: 'modelo-mesa-de-cobre',
    description: 'Sites e peças de apresentação para diferentes negócios. Explore um cardápio de restaurante, um catálogo de cerâmica e uma página de lançamento imobiliário.',
    context: 'Cada projeto parte do que o visitante precisa fazer: escolher um prato, consultar uma peça ou conhecer um imóvel. Levamos a mesma identidade visual para catálogos, apresentações e folders de venda.',
    deliverables: ['Sites e landing pages', 'Apresentações de vendas', 'Folders e materiais de divulgação']
  }
];

export const templates = [
  {slug:'mesa-de-cobre', name:'Mesa de Cobre', sector:'Restaurante', feature:'Cardápio por etapa da refeição.'},
  {slug:'forma-sul', name:'Forma Sul', sector:'Design e varejo', feature:'Catálogo com ficha de cada peça.'},
  {slug:'casa-patio', name:'Casa Pátio', sector:'Imobiliário', feature:'Galeria navegável de ambientes.'}
];
