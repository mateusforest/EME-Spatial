// Fim da mesa: o resumo da pré-simulação, os corretores e, antes de abrir o WhatsApp, o nome
// (opcional) e o aceite. O telefone do cliente não é pedido: ele já vai com a mensagem do WhatsApp.
import { reais } from '../core/simulacao.mjs';
import { mensagemLead, linkWhatsApp, MAX_NOME } from '../core/lead.mjs';
import { criar, icone } from './interface.js';

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const plural = (n, um, varios) => (n === 1 ? um : varios);
const ACEITE = 'Concordo em enviar ao corretor escolhido o resumo desta visita para ser atendido.';
const OBRA_PAGA = 'Com essa entrada, a parte da obra já está paga, então não há mensais.';

function linha(rotulo, valor, nota = null) {
  const filhos = [criar('dt', { textContent: rotulo }), criar('dd', {}, valor)];
  if (nota) filhos.push(criar('dd', { className: 'nota', textContent: nota }));
  return criar('div', { className: 'linha' }, ...filhos);
}

// "R$ 12.879,90 → R$ 2.944,34"; o leitor de tela ouve "R$ 12.879,90 a R$ 2.944,34".
function faixa(de, ate) {
  const seta = criar('span', { textContent: ' → ' });
  seta.setAttribute('aria-hidden', 'true');
  return criar('span', {}, reais(de), seta, criar('span', { className: 'so-leitor', textContent: ' a ' }), reais(ate));
}

function foto(r, c) {
  return criar('img', { src: `${r.midia}/${c.foto}`, alt: '', width: 56, height: 56, loading: 'lazy', decoding: 'async' });
}

export function montarResultado({ r, sim, signal, selo, aoEscolher }) {
  const c = r.mesa.condicoes;
  const linhas = [];
  if (sim.forma === 'avista') {
    const desconto = c.desconto_avista_pct > 0 ? `${NUMERO.format(c.desconto_avista_pct)}% de desconto sobre ${reais(sim.preco)}` : null;
    linhas.push(linha('À vista', reais(sim.total), desconto));
  } else {
    const { mensais, reforcos, banco } = sim;
    linhas.push(linha('Entrada', reais(sim.entrada)));
    if (mensais.quantidade > 0) linhas.push(linha(`${mensais.quantidade} ${plural(mensais.quantidade, 'mensal', 'mensais')} de`, reais(mensais.valor)));
    if (reforcos.quantidade > 0) linhas.push(linha(`${reforcos.quantidade} ${plural(reforcos.quantidade, 'reforço', 'reforços')} de`, reais(reforcos.valor)));
    linhas.push(linha('Saldo nas chaves', reais(sim.saldoChaves)));
    if (banco) {
      linhas.push(linha('Parcela do banco', faixa(banco.primeira, banco.ultima),
        `Da primeira à última, tabela SAC, ${banco.prazo} meses, ${NUMERO.format(banco.taxaAnual)}% ao ano.`));
    }
  }

  const notas = ['Estimativa, sujeita à tabela vigente e à aprovação de crédito.'];
  if (sim.forma !== 'avista') notas.push('Parcelas corrigidas pelo INCC até a entrega.');
  if (sim.banco) notas.push('Estimativa; depende da aprovação do banco.');

  const corretores = r.mesa.corretores ?? [];
  const titulo = criar('h3', { className: 'mesa-subtitulo', id: 'mesa-corretores', textContent: 'Quem você quer que te atenda?' });
  const escolha = corretores.length
    ? criar('ul', { className: 'lista' }, ...corretores.map((k) => {
      const b = criar('button', { type: 'button', className: 'btn cartao' }, foto(r, k),
        criar('span', { className: 'cartao-texto' },
          criar('span', { className: 'so-leitor', textContent: 'Escolher ' }),
          criar('strong', { textContent: k.nome }),
          criar('span', { className: 'so-leitor', textContent: ', ' }),
          criar('span', { className: 'cartao-sub', textContent: k.jeito })),
        icone('chevron-right'));
      b.addEventListener('click', () => aoEscolher(k), { signal });
      return criar('li', {}, b);
    }))
    : criar('p', { className: 'mesa-sub', textContent: 'Os corretores deste lançamento ainda não estão disponíveis aqui.' });
  if (corretores.length) escolha.setAttribute('aria-labelledby', titulo.id);

  return [
    criar('dl', { className: 'resumo' }, ...linhas),
    // o cliente pediu parcelas e elas sumiram: diz por quê
    sim.obraJaPaga ? criar('p', { className: 'mesa-sub', textContent: OBRA_PAGA }) : '',
    criar('ul', { className: 'notas' }, ...notas.map((t) => criar('li', { textContent: t }))),
    selo(), titulo, escolha, corretores.length ? selo() : '',
  ];
}

// d guarda nome e aceite, para quando o cliente volta um passo e avança de novo.
export function montarContato({ r, visita, sim, corretor: c, d, signal }) {
  const o = { signal };
  const pessoa = criar('div', { className: 'pessoa' }, foto(r, c),
    criar('div', { className: 'cartao-texto' }, criar('strong', { textContent: c.nome }), criar('span', { className: 'cartao-sub', textContent: c.jeito })));

  const form = criar('form', { className: 'campos', noValidate: true });
  form.setAttribute('aria-labelledby', 'mesa-titulo');
  let nome = null;
  if (r.mesa.pede_nome === 'opcional') {
    nome = criar('input', { type: 'text', id: 'mesa-nome', name: 'nome', autocomplete: 'name', maxLength: MAX_NOME, value: d.nome });
    form.append(criar('div', { className: 'campo' }, criar('label', { htmlFor: nome.id, textContent: 'Seu nome (opcional)' }), nome));
  }
  const aceite = criar('input', { type: 'checkbox', id: 'mesa-aceite', name: 'aceite', required: true, checked: d.aceite });
  const erro = criar('p', { className: 'erro', id: 'mesa-aceite-erro', hidden: true });
  erro.setAttribute('role', 'alert');
  aceite.setAttribute('aria-labelledby', 'mesa-aceite-texto');
  form.append(criar('div', { className: 'campo' }, criar('label', { className: 'aceite', htmlFor: aceite.id }, aceite, criar('span', { id: 'mesa-aceite-texto', textContent: ACEITE })), erro));

  const link = criar('a', { className: 'btn primario', target: '_blank', rel: 'noopener noreferrer' },
    icone('message-circle'), criar('span', { textContent: `Falar com ${c.nome}` }),
    criar('span', { className: 'so-leitor', textContent: ' (abre o WhatsApp em nova aba)' }));
  form.append(link, criar('p', { className: 'ajuda', textContent: 'O WhatsApp abre com a mensagem pronta. Você confere antes de enviar.' }));

  // Sem o aceite, o link é só o número: abrir em nova aba, copiar ou arrastar o link não leva o resumo.
  function atualizar() {
    d.nome = nome?.value ?? '';
    d.aceite = aceite.checked;
    link.href = aceite.checked ? linkWhatsApp(c.whatsapp, mensagemLead({ r, visita, sim, corretor: c, nome: d.nome })) : linkWhatsApp(c.whatsapp);
  }

  function mostrarErro(mostrar) {
    erro.hidden = !mostrar;
    erro.textContent = mostrar ? 'Marque a caixa acima para enviar o resumo e falar com o corretor.' : '';
    if (mostrar) {
      aceite.setAttribute('aria-invalid', 'true');
      aceite.setAttribute('aria-describedby', erro.id);
    } else {
      aceite.removeAttribute('aria-invalid');
      aceite.removeAttribute('aria-describedby');
    }
  }

  // O link nunca fica desativado: sem o aceite, não abre, mostra o erro e leva o foco à caixa.
  // O aceite é conferido antes de qualquer outra coisa: se montar o link falhar, o link não abre (nunca abre sem aceite).
  function conferir(e) {
    if (!aceite.checked) {
      e.preventDefault();
      mostrarErro(true);
      aceite.focus();
      return;
    }
    try { atualizar(); } catch { e.preventDefault(); }
  }

  link.addEventListener('click', conferir, o);
  link.addEventListener('auxclick', (e) => { if (e.button === 1) conferir(e); }, o); // o botão do meio também passa pelo aceite; o direito só abre o menu
  nome?.addEventListener('input', atualizar, o);
  aceite.addEventListener('change', () => { atualizar(); if (aceite.checked) mostrarErro(false); }, o);
  form.addEventListener('submit', (e) => { e.preventDefault(); link.click(); }, o); // Enter no nome
  atualizar();
  return [pessoa, form];
}
