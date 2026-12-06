// Campos do pagamento na mesa: entrada, parcelas e reforços. O erro aparece ao sair do campo e some
// quando o valor fica válido (como no simulador do Club Vêneto). "Usar estes valores" nunca fica desativado:
// com erro, mostra a mensagem e leva o foco ao campo.
import { simularNaMesa, limitesLancamento, lerValorReforco, lerReais, reais } from '../core/simulacao.mjs';
import { criar, icone } from './interface.js';

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const CENTAVOS = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const EM_REAIS = new Set(['entrada', 'valorReforco']);

// Valor em reais no campo: "300.000" sem centavos; com centavos, sempre duas casas ("300.000,50", não "300.000,5").
export const textoReais = (v) => (Number.isInteger(v) ? NUMERO : CENTAVOS).format(v);

// valores: textos dos campos, guardados pela mesa para quando o cliente volta a este passo.
export function montarCampos({ preco, forma, hoje, entrega, condicoes, valores, signal, aoContinuar }) {
  const lim = limitesLancamento({ preco, hoje, entrega, condicoes });
  const o = { signal };
  valores.entrada ??= textoReais(lim.entradaMin);
  valores.parcelas ??= String(lim.maxParcelas);
  valores.reforcos ??= '0';
  valores.valorReforco ??= '0';

  const slots = {}; // campo -> { input, ajuda, erro }

  function slotDeErro(id) {
    const erro = criar('p', { className: 'erro', id: `mesa-${id}-erro`, hidden: true });
    erro.setAttribute('role', 'alert');
    return erro;
  }

  function campo(id, rotulo, ajuda, props) {
    const input = criar('input', { ...props, id: `mesa-${id}`, name: id, value: valores[id] });
    const pAjuda = ajuda ? criar('p', { className: 'ajuda', id: `mesa-${id}-ajuda`, textContent: ajuda }) : null;
    const erro = slotDeErro(id);
    if (pAjuda) input.setAttribute('aria-describedby', pAjuda.id);
    slots[id] = { input, ajuda: pAjuda, erro };
    return criar('div', { className: 'campo' }, criar('label', { htmlFor: input.id, textContent: rotulo }), input, pAjuda ?? '', erro);
  }

  const emReais = { type: 'text', inputMode: 'decimal', autocomplete: 'off', spellcheck: false };
  const inteiro = (min, max) => ({ type: 'number', inputMode: 'numeric', min, max, step: 1 });
  const filhos = [campo('entrada', 'Entrada (R$)', `Mínimo de ${reais(lim.entradaMin)}, ${condicoes.entrada_min_pct}% do preço.`, emReais)];

  if (lim.maxParcelas > 0) {
    const ate = lim.parcelasPeloPrazo ? ', até a entrega' : '';
    const ajuda = lim.maxParcelas === 1 ? `1 parcela${ate}.` : `De 1 a ${lim.maxParcelas}${ate}.`;
    filhos.push(campo('parcelas', 'Parcelas mensais', ajuda, inteiro(1, lim.maxParcelas)));
  } else {
    filhos.push(criar('p', { className: 'ajuda', textContent: 'A entrega prevista já chegou: não há parcelas mensais, e o saldo fica para as chaves.' }));
  }

  if (lim.maxReforcos > 0) {
    const cada = condicoes.reforco_periodicidade_meses;
    filhos.push(criar('fieldset', { className: 'reforcos' },
      criar('legend', { textContent: 'Reforços (opcional)' }),
      campo('reforcos', 'Quantidade', `De 0 a ${lim.maxReforcos}, um a cada ${cada} meses.`, inteiro(0, lim.maxReforcos)),
      campo('valorReforco', 'Valor de cada um (R$)', null, emReais),
    ));
  }

  const geral = slotDeErro('geral');
  slots.geral = { input: null, ajuda: null, erro: geral };
  const continuar = criar('button', { type: 'submit', className: 'btn primario' }, criar('span', { textContent: 'Usar estes valores' }), icone('chevron-right'));
  const form = criar('form', { className: 'campos campos-pagamento', noValidate: true }, ...filhos, geral, continuar);
  form.setAttribute('aria-labelledby', 'mesa-titulo');

  // Número inteiro de um campo; vazio vale `vazio` (texto que o navegador recusou vira NaN).
  function inteiroDe(id, vazio) {
    const input = slots[id]?.input;
    if (!input) return 0;
    if (input.validity.badInput) return NaN;
    return input.value.trim() === '' ? vazio : input.valueAsNumber;
  }

  function simular() {
    const quantidade = inteiroDe('reforcos', 0);
    return simularNaMesa({
      preco, forma, hoje, entrega, condicoes,
      entrada: lerReais(slots.entrada.input.value),
      parcelas: inteiroDe('parcelas', NaN),
      reforcos: { quantidade, valor: slots.valorReforco ? lerValorReforco(slots.valorReforco.input.value, quantidade) : 0 },
    });
  }

  let aMostra = null; // { campo, slot } do erro à mostra

  function limpar(s) {
    s.erro.hidden = true;
    s.erro.textContent = '';
    if (s.ajuda) s.ajuda.hidden = false;
    if (!s.input) return;
    s.input.removeAttribute('aria-invalid');
    if (s.ajuda) s.input.setAttribute('aria-describedby', s.ajuda.id);
    else s.input.removeAttribute('aria-describedby');
  }

  // O erro toma o lugar da ajuda do campo; sem campo (dado do roteiro), aparece acima do botão.
  // O mesmo erro já à mostra fica como está: reescrever o texto faria o leitor de tela anunciar de novo a cada campo.
  function mostrarErro(res) {
    const s = res && !res.ok ? slots[res.campo] ?? slots.geral : null;
    if (s && aMostra?.s === s && !s.erro.hidden && s.erro.textContent === res.erro) return;
    for (const x of Object.values(slots)) limpar(x);
    aMostra = null;
    if (!s) return;
    s.erro.textContent = res.erro;
    s.erro.hidden = false;
    if (s.ajuda) s.ajuda.hidden = true;
    if (s.input) {
      s.input.setAttribute('aria-invalid', 'true');
      s.input.setAttribute('aria-describedby', s.erro.id);
    }
    aMostra = { campo: res.campo, s };
  }

  form.addEventListener('focusout', (e) => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement)) return;
    const v = EM_REAIS.has(input.name) ? lerReais(input.value) : NaN;
    if (Number.isFinite(v)) valores[input.name] = input.value = textoReais(v); // "300000" vira "300.000"
    mostrarErro(simular());
  }, o);

  form.addEventListener('input', (e) => {
    valores[e.target.name] = e.target.value;
    if (!aMostra) return;
    const res = simular();
    if (res.ok || res.campo !== aMostra.campo) mostrarErro(null); // ficou válido: o erro some já
    else if (res.erro !== aMostra.s.erro.textContent) aMostra.s.erro.textContent = res.erro;
  }, o);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = simular();
    if (res.ok) return aoContinuar(res);
    mostrarErro(res);
    (slots[res.campo]?.input ?? continuar).focus();
  }, o);

  return form;
}
