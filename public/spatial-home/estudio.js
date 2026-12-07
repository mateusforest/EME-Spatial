const services = [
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

const find = selector => document.querySelector(selector);
const stage = find('.sc-stage');
const range = find('.sc-range');
const index = find('.sc-index');
const legend = find('.sc-legend');
const positions = services.map(() => 50);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const asset = name => '/spatial-home/assets/' + name + '.webp';
const templates = [
  {slug:'mesa-de-cobre', name:'Mesa de Cobre', sector:'Restaurante', feature:'Cardápio por etapa da refeição.'},
  {slug:'forma-sul', name:'Forma Sul', sector:'Design e varejo', feature:'Catálogo com ficha de cada peça.'},
  {slug:'casa-patio', name:'Casa Pátio', sector:'Imobiliário', feature:'Galeria navegável de ambientes.'}
];
const templateUrl = slug => '/spatial-home/modelos/' + slug + '.html';
const serviceFromSlug = slug => services.findIndex(service => service.slug === slug);
let current = 0;
let briefChosen = false;
let demonstration = 0;
let pointer = null;
let previousDetail = false;

function animateIn(node) {
  if (reducedMotion.matches || !node.animate) return;
  node.animate([{opacity: 0.55, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}],
    {duration: 430, easing: 'cubic-bezier(.2,.7,.25,1)'});
}

function moveDivider(value, remember = true) {
  const position = Math.max(0, Math.min(100, Math.round(value)));
  if (remember) positions[current] = position;
  stage.style.setProperty('--split', position + '%');
  range.value = position;
  const labels = services[current].labels;
  range.setAttribute('aria-valuetext', position + '% ' + labels[0] + ', ' + (100 - position) + '% ' + labels[1]);
  legend.firstElementChild.style.opacity = position < 19 ? 0 : 1;
  legend.lastElementChild.style.opacity = position > 81 ? 0 : 1;
}

function stopDemonstration() {
  cancelAnimationFrame(demonstration);
  demonstration = 0;
}

function demonstrateDivider() {
  if (reducedMotion.matches || location.hash && location.hash !== '#inicio') return;
  const start = performance.now();
  function frame(now) {
    const progress = Math.min(1, (now - start) / 1500);
    moveDivider(50 + 14 * Math.sin(progress * Math.PI) ** 2, false);
    demonstration = progress < 1 ? requestAnimationFrame(frame) : 0;
  }
  demonstration = requestAnimationFrame(frame);
}

function showService(next, animate = true) {
  stopDemonstration();
  current = next;
  const service = services[next];
  stage.dataset.mode = service.type;
  find('.sc-compare').hidden = !service.images;
  find('.sc-before').hidden = !service.images;
  find('.sc-media').hidden = service.type === 'sites';
  find('.sc-guided').hidden = service.type !== 'guide';
  find('.sc-mock').hidden = service.type !== 'sites';
  if (service.images) {
    find('.sc-before').src = asset(service.images[0]);
    find('.sc-before').alt = service.labels[0];
    find('.sc-final').src = asset(service.images[1]);
    find('.sc-final').alt = service.labels[1];
    legend.firstElementChild.textContent = service.labels[0];
    legend.lastElementChild.textContent = service.labels[1];
    range.setAttribute('aria-label', 'Comparar ' + service.labels.join(' e '));
    moveDivider(positions[next]);
  } else if (service.type === 'guide') {
    find('.sc-final').src = asset('guia');
    find('.sc-final').alt = 'Corretora virtual apresentando a varanda';
  }
  find('.sc-caption h1').textContent = (service.heading || service.title) + '.';
  find('.sc-caption p').textContent = service.description;
  if (!briefChosen) document.forms['brief-form'].elements.service.value = service.slug;
  find('#explore').href = '#solucao/' + service.slug;
  Array.from(index.children).forEach((button, i) => button.setAttribute('aria-pressed', String(i === next)));
  if (animate) {
    animateIn(find('.sc-caption'));
    animateIn(find(service.type === 'sites' ? '.sc-mock' : '.sc-media'));
  }
}

services.forEach((service, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  const text = document.createElement('span');
  text.textContent = service.title;
  const arrow = document.createElement('span');
  arrow.textContent = '↗';
  arrow.setAttribute('aria-hidden', 'true');
  const thumbnail = new Image();
  thumbnail.alt = '';
  thumbnail.src = asset(service.images?.[1] || service.cover);
  button.dataset.type = service.type;
  button.append(thumbnail, text, arrow);
  button.onclick = () => showService(i);
  index.append(button);
  const option = document.createElement('label');
  const radio = document.createElement('input');
  radio.type = 'radio';
  radio.name = 'service';
  radio.value = service.slug;
  radio.checked = i === 0;
  radio.onchange = () => { briefChosen = true; };
  option.append(radio, document.createTextNode(service.title));
  find('#service-options').append(option);
});

function drag(event) {
  const box = range.getBoundingClientRect();
  moveDivider(100 * (event.clientX - box.left) / box.width);
}
range.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  stopDemonstration();
  pointer = event.pointerId;
  range.focus({preventScroll: true});
  range.setPointerCapture(pointer);
  drag(event);
};
range.onpointermove = event => { if (event.pointerId === pointer) drag(event); };
range.onpointerup = event => { if (event.pointerId === pointer) { drag(event); pointer = null; } };
range.onlostpointercapture = () => { pointer = null; };
range.oninput = () => { stopDemonstration(); moveDivider(Number(range.value)); };
range.onkeydown = stopDemonstration;
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches && demonstration) { stopDemonstration(); moveDivider(positions[current]); }
});
find('.sc-guided button').onclick = event => {
  const answer = find('.sc-guided p');
  answer.hidden = !answer.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!answer.hidden));
  find('.sc-guided button span').textContent = answer.hidden ? '＋' : '−';
};

function selectTemplate(position) {
  const template = templates[position];
  const preview = find('.template-cover');
  preview.href = templateUrl(template.slug);
  preview.querySelector('img').src = asset('modelo-' + template.slug);
  preview.querySelector('img').alt = 'Abrir modelo ' + template.name + ' · ' + template.sector;
  find('.template-title').textContent = template.name;
  find('.template-link').href = preview.href;
  find('.template-link').setAttribute('aria-label', 'Abrir modelo ' + template.name);
  find('.template-back').onclick = () => selectTemplate((position + templates.length - 1) % templates.length);
  find('.template-next').onclick = () => selectTemplate((position + 1) % templates.length);
}
selectTemplate(0);

function showLiveConcept(visual) {
  visual.innerHTML = `<section class="live-story"><h2>Como será a visita</h2><div class="live-steps" aria-label="Etapas da visita"></div>
    <figure><img alt=""><figcaption aria-live="polite"></figcaption></figure></section>`;
  const steps = [
    ['Na placa','lote','Placa SPATIAL diante do terreno vazio','No lote, o cliente escaneia o QR Code da placa SPATIAL com o corretor.'],
    ['Pela câmera','lote-projeto','Representação da casa posicionada no lote','Ao apontar o celular, verá o modelo sobreposto ao terreno em tempo real e poderá ajustar a posição da casa.'],
    ['Nos ambientes','sala','Estudo de um ambiente interno da residência','Ao entrar no projeto virtual, poderá percorrer os ambientes e ver como o sol incide ao longo do dia.']
  ];
  const group = visual.querySelector('.live-steps');
  function select(i) {
    const [, image, alt, copy] = steps[i];
    visual.querySelector('img').src = asset(image);
    visual.querySelector('img').alt = alt;
    visual.querySelector('figcaption').textContent = copy;
    Array.from(group.children).forEach((button,j) => button.setAttribute('aria-pressed', String(j === i)));
  }
  steps.forEach(([title],i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = title;
    button.onclick = () => select(i);
    group.append(button);
  });
  select(0);
}
function detailPage(service) {
  const detail = find('#detail');
  detail.innerHTML = `
    <header class="detail-head"><a href="#inicio"><img src="/spatial-home/assets/spatial.png" alt="SPATIAL, início"></a><a href="#inicio">← Todas as soluções</a></header>
    <section class="detail-hero"><div class="eyebrow">${service.developing ? 'Em desenvolvimento' : 'Soluções do estúdio'}</div>
      <h1 tabindex="-1">${service.heading || service.title}.</h1><p class="detail-copy">${service.description}</p>
      <div class="detail-visual"></div></section>
    <section class="detail-body section"><div><h2>O que envolve.</h2><p class="detail-copy">${service.context}</p></div>
      <div><ul>${service.deliverables.map(item => '<li>' + item + '</li>').join('')}</ul>
      <a class="text-link detail-cta" href="#briefing">Preparar meu briefing ↗</a></div></section>`;
  const visual = detail.querySelector('.detail-visual');
  if (service.type === 'sites') {
    visual.innerHTML = `<div class="template-gallery">${templates.map(t => `<a href="${templateUrl(t.slug)}">
      <img src="${asset('modelo-' + t.slug)}" alt="Prévia do modelo ${t.name}">
      <small>${t.sector}</small><h2>${t.name}</h2><p>${t.feature}</p><span>Abrir modelo ↗</span></a>`).join('')}</div>`;
  } else if (service.type === 'live') {
    const visit = document.createElement("a");
    visit.className = "text-link";
    visit.href = "/visita-terreno/";
    visit.textContent = "Abrir a casa no terreno ↗";
    visual.before(visit);
    showLiveConcept(visual);
  } else {
    const image = new Image();
    image.src = asset(service.cover);
    image.className = 'detail-picture ' + service.type;
    image.alt = {architecture:'Estudo conceitual de um pavilhão entre árvores', tour:'Interior da residência em 3D', guide:'Avatar da corretora virtual', ai:'Apresentador em um apartamento criado com IA'}[service.type];
    visual.append(image);
  }
  detail.querySelector('.detail-cta').onclick = () => { document.forms['brief-form'].elements.service.value = service.slug; briefChosen = true; };
}

function route() {
  const hash = location.hash.slice(1);
  const next = hash.startsWith('solucao/') ? serviceFromSlug(hash.slice(8)) : -1;
  find('#home').hidden = next >= 0;
  find('#detail').hidden = next < 0;
  if (next >= 0) {
    showService(next, false);
    detailPage(services[next]);
    document.title = services[next].title + ' · SPATIAL';
    window.scrollTo({top: 0, behavior: 'instant'});
    find('#detail h1').focus({preventScroll: true});
    animateIn(find('.detail-hero'));
  } else {
    document.title = 'SPATIAL · Arquitetura e criação digital';
    const target = document.getElementById(hash || 'inicio');
    if (target) target.scrollIntoView({behavior: previousDetail ? 'instant' : 'auto'});
    if (previousDetail && hash === 'inicio') find('#explore').focus({preventScroll: true});
  }
  previousDetail = next >= 0;
}

find('#brief-form').onsubmit = event => {
  event.preventDefault();
  const idea = find('#idea').value.trim();
  if (!idea) { find('#feedback').textContent = 'Descreva seu projeto para gerar o PDF.'; find('#idea').focus(); return; }
  const selected = services[serviceFromSlug(event.currentTarget.elements.service.value)];
  try {
    downloadBriefing(selected.title, find('#project-name').value.trim(), idea);
    find('#feedback').textContent = 'Seu briefing em PDF está pronto para download.';
  } catch {
    find('#feedback').textContent = 'O PDF não foi gerado. Tente baixar novamente.';
  }
};

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) { animateIn(entry.target); observer.unobserve(entry.target); }
  }
}, {threshold: 0.12});
document.querySelectorAll('.reveal').forEach(node => observer.observe(node));
window.addEventListener('hashchange', route);
showService(0, false);
route();
demonstrateDivider();
