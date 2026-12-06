// Mesa de fechamento (spec §5.5): a corretora conduz passo a passo, cada passo com a sua fala de
// `mesa.falas`, até abrir o WhatsApp do corretor escolhido com o resumo da visita.
// abrirMesa(r, visita, ui) é chamada quando a fala da parada da mesa termina. ui, dado pelo main.js:
//   secao                       elemento #mesa, dentro do painel (a legenda fica visível acima dele)
//   falar(fala, aoTerminar)     mostra uma fala na legenda
//   irPara(paradaId, { falar }) leva a outra parada por esmaecimento; com falar: false, já mostra a escolha
// Devolve { retomar }: ao voltar de uma dúvida, a legenda mostra de novo a fala do passo.
import { simularLancamento, resolverHoje, rotuloMes, reais } from '../core/simulacao.mjs';
import { paradaQueEscolheTipo } from '../core/visita.mjs';
import { criar, icone } from './interface.js';
import { montarCampos } from './mesa-campos.js';
import { montarResultado, montarContato } from './mesa-fecho.js';

const FORMAS = { avista: 'À vista', parcelado: 'Entrada + parcelas', financiamento: 'Financiamento' };
const m2 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
let ctl = null; // se o cliente sai da mesa e volta, ela recomeça do primeiro passo

export function abrirMesa(r, visita, ui = {}) {
  ctl?.abort();
  ctl = new AbortController();
  const { signal } = ctl;
  const secao = ui.secao ?? document.getElementById('mesa');
  const m = r.mesa;
  const hoje = resolverHoje(m.hoje);
  const entrega = r.empreendimento.entrega;
  // o que o cliente já escolheu; fica guardado quando ele volta um passo
  const d = { forma: null, valores: null, valoresDe: null, sim: null, corretor: null, nome: '', aceite: false };
  const pilha = [];
  let passo = null;
  let falaAtual = null;
  // rascunho dos campos de pagamento, por apartamento, só nesta aba (o nome do cliente nunca entra)
  const RASCUNHO = `visita-guiada:${r.slug}:mesa`;
  let rascunho = {};
  const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  try { rascunho = objeto(JSON.parse(sessionStorage.getItem(RASCUNHO))); } catch { /* sem armazenamento: segue sem rascunho */ }
  const guardar = () => { try { sessionStorage.setItem(RASCUNHO, JSON.stringify(rascunho)); } catch { /* cheio ou bloqueado */ } };
  for (const t of ['input', 'focusout']) secao.addEventListener(t, (e) => { if (e.target.closest?.('.campos-pagamento')) guardar(); }, { signal });

  const tipo = () => m.tipos[visita.tipo] ?? null;
  const selo = () => (r.exemplo ? criar('p', { className: 'selo', textContent: 'Valores de exemplo para demonstração' }) : '');
  const sobreTipo = (t) => `${m2.format(t.area)} m², a partir de ${reais(t.preco)}`;
  const linhaTipo = (antes = '') => criar('p', { className: 'mesa-sub', textContent: `${antes}${tipo().titulo}, ${sobreTipo(tipo())}` });

  function botao(texto, aoTocar, { primario = false } = {}) {
    const b = criar('button', { type: 'button', className: `btn${primario ? ' primario' : ''}` }, criar('span', { textContent: texto }), icone('chevron-right'));
    b.addEventListener('click', aoTocar, { signal });
    return b;
  }

  function grupo(...filhos) {
    const g = criar('div', { className: 'opcoes' }, ...filhos);
    g.setAttribute('role', 'group');
    g.setAttribute('aria-labelledby', 'mesa-titulo');
    return g;
  }

  // Um passo: título (recebe o foco quando o passo muda), conteúdo e, depois do primeiro, "Voltar".
  // O título tem a fala do passo (#legenda, já trocada por falar() antes do foco) como descrição: o leitor de tela a lê.
  function quadro(titulo, ...conteudo) {
    const h = criar('h2', { className: 'mesa-titulo', id: 'mesa-titulo', tabIndex: -1, textContent: titulo });
    h.setAttribute('aria-describedby', 'legenda');
    const filhos = [h, ...conteudo];
    if (pilha.length) {
      const v = criar('button', { type: 'button', className: 'btn mesa-voltar' }, icone('chevron-left'), criar('span', { textContent: 'Voltar' }));
      v.addEventListener('click', voltar, { signal });
      filhos.push(v);
    }
    return criar('div', { className: 'mesa-passo' }, ...filhos);
  }

  function falar(chave) {
    if (chave === falaAtual) return;
    falaAtual = chave;
    ui.falar?.(m.falas[chave]);
  }

  function gostei() {
    const ids = Object.keys(m.tipos);
    if (!tipo() && ids.length === 1) visita.tipo = ids[0];
    ir(tipo() ? 'forma' : 'tipo');
  }

  function escolherForma(forma) {
    d.forma = forma;
    if (forma !== 'avista') return ir('campos');
    d.sim = simularLancamento({ preco: tipo().preco, forma, condicoes: m.condicoes });
    ir('preferencia');
  }

  // os valores digitados valem para o apartamento em que foram digitados
  function valores() {
    if (d.valoresDe !== visita.tipo) {
      rascunho[visita.tipo] = objeto(rascunho[visita.tipo]);
      Object.assign(d, { valores: rascunho[visita.tipo], valoresDe: visita.tipo });
    }
    return d.valores;
  }

  const PASSOS = {
    gostou: {
      fala: 'gostou',
      montar: () => quadro(tipo() ? `Gostou do ${tipo().titulo}?` : 'Gostou do apartamento?', grupo(
        botao('Gostei muito', gostei, { primario: true }),
        botao('Quero ver outras opções', () => ui.irPara?.(paradaQueEscolheTipo(r), { falar: false })),
      )),
    },
    tipo: {
      fala: 'pagamento',
      montar: () => quadro('Qual apartamento você quer simular?', grupo(...Object.entries(m.tipos).map(([id, t]) => {
        const b = criar('button', { type: 'button', className: 'btn cartao' },
          criar('span', { className: 'cartao-texto' }, criar('strong', { textContent: t.titulo }),
            criar('span', { className: 'so-leitor', textContent: ', ' }), criar('span', { className: 'cartao-sub', textContent: sobreTipo(t) })),
          icone('chevron-right'));
        b.addEventListener('click', () => { visita.tipo = id; ir('forma'); }, { signal });
        return b;
      })), selo()),
    },
    forma: {
      fala: 'pagamento',
      montar: () => quadro('Como você pensa em pagar?', linhaTipo(), grupo(
        ...Object.entries(FORMAS).map(([forma, rotulo]) => botao(rotulo, () => escolherForma(forma))),
      ), selo()),
    },
    campos: {
      fala: 'pagamento',
      montar: () => quadro(FORMAS[d.forma], linhaTipo(), montarCampos({
        preco: tipo().preco, forma: d.forma, hoje, entrega, condicoes: m.condicoes, valores: valores(), signal,
        aoContinuar: (sim) => { d.sim = sim; ir('preferencia'); },
      }), selo()),
    },
    preferencia: {
      fala: 'preferencia',
      montar: () => quadro('Prefere o imóvel pronto ou personalizar?', grupo(
        botao('Pronto', () => { visita.preferencia = 'pronto'; ir('resultado'); }),
        botao('Personalizar', () => { visita.preferencia = 'personalizar'; ir('resultado'); }),
      ), criar('p', { className: 'mesa-sub', textContent: `Entrega prevista: ${rotuloMes(entrega)}` }), selo()),
    },
    resultado: {
      fala: 'corretor',
      montar: () => quadro('Sua pré-simulação', linhaTipo(`${FORMAS[d.sim.forma]} · `), ...montarResultado({
        r, sim: d.sim, signal, selo,
        aoEscolher: (c) => { if (c !== d.corretor) Object.assign(d, { corretor: c, aceite: false }); ir('contato'); },
      })),
    },
    contato: {
      fala: 'corretor',
      montar: () => quadro('Antes de abrir o WhatsApp', ...montarContato({ r, visita, sim: d.sim, corretor: d.corretor, d, signal }), selo()),
    },
  };

  function mostrar(nome, { focar = false } = {}) {
    passo = nome;
    falar(PASSOS[nome].fala);
    secao.replaceChildren(PASSOS[nome].montar());
    if (!focar) return;
    const painel = secao.closest('.painel');
    if (painel) painel.scrollTop = 0; // a fala do passo, no alto do painel, fica à vista
    secao.querySelector('.mesa-titulo')?.focus({ preventScroll: true });
  }

  function ir(nome) {
    pilha.push(passo);
    mostrar(nome, { focar: true });
  }

  function voltar() {
    if (pilha.length) mostrar(pilha.pop(), { focar: true });
  }

  mostrar('gostou'); // o foco do primeiro passo é do interface.estado('mesa')
  return {
    retomar() {
      falaAtual = null;
      falar(PASSOS[passo].fala);
    },
  };
}
