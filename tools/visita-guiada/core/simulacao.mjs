// Simulação de lançamento: pura, sem DOM e sem Node.

const centavos = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const reais = (v) => BRL.format(v);

// 'AAAA-MM' -> meses de diferença, nunca negativo.
export function mesesAte(hoje, entrega) {
  const [ha, hm] = String(hoje).split('-').map(Number);
  const [ea, em] = String(entrega).split('-').map(Number);
  const m = (ea - ha) * 12 + (em - hm);
  return Number.isFinite(m) ? Math.max(0, m) : 0;
}

// "R$ 300.000,50" -> 300000.5. Ponto só vale como milhar (grupos de 3); vírgula é decimal (até 2 casas).
export function lerReais(texto) {
  if (typeof texto === 'number') return Number.isFinite(texto) && texto >= 0 ? centavos(texto) : NaN;
  if (typeof texto !== 'string') return NaN;
  const t = texto.replace(/R\$/gi, '').replace(/[\s ]/g, '');
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(t)) return NaN;
  return centavos(Number(t.replace(/\./g, '').replace(',', '.')));
}

export const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

// Mês corrente como 'AAAA-MM' (hora local).
export function mesAtual(data = new Date()) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

// `mesa.hoje` do roteiro: 'AAAA-MM' fixo (para teste) ou null, que vale o mês corrente.
export function resolverHoje(hoje, data = new Date()) {
  return MES_VALIDO.test(String(hoje)) ? hoje : mesAtual(data);
}

// '2028-12' -> 'dez/2028'; fora do formato, ''.
export function rotuloMes(aaaamm) {
  if (!MES_VALIDO.test(String(aaaamm))) return '';
  const [a, m] = aaaamm.split('-').map(Number);
  return `${MESES[m - 1]}/${a}`;
}

// O que os campos da mesa aceitam: entrada mínima e quantas mensais e reforços cabem até a entrega.
export function limitesLancamento({ preco, hoje, entrega, condicoes }) {
  const meses = mesesAte(hoje, entrega);
  return {
    entradaMin: centavos(preco * condicoes.entrada_min_pct / 100),
    meses,
    maxParcelas: Math.min(meses, condicoes.mensais_max),
    parcelasPeloPrazo: meses <= condicoes.mensais_max, // o limite vem da entrega, não do teto do roteiro
    maxReforcos: Math.floor(meses / condicoes.reforco_periodicidade_meses),
  };
}

// `campo` diz onde o erro aparece na mesa: entrada, parcelas, reforcos, valorReforco ou null (geral).
const erro = (msg, campo = null) => ({ ok: false, erro: msg, campo });
const PEDE_VALOR_REFORCO = 'Digite o valor de cada reforço em reais, como 25.000.';
const plural = (n, um, varios) => (n === 1 ? um : varios);

export function simularLancamento({ preco, forma, entrada, parcelas, reforcos, hoje, entrega, condicoes }) {
  if (!Number.isFinite(preco) || preco <= 0) return erro('Preço indisponível para esta simulação.');
  const vazio = { quantidade: 0, valor: 0 };

  if (forma === 'avista') {
    const desconto = Number(condicoes.desconto_avista_pct) || 0; // sem desconto no roteiro: só o preço (spec §5.5)
    const total = centavos(preco * (1 - desconto / 100));
    return { ok: true, forma, preco, entrada: total, mensais: { ...vazio }, reforcos: { ...vazio }, saldoChaves: 0, banco: null, total, obraJaPaga: false };
  }
  if (forma !== 'parcelado' && forma !== 'financiamento') return erro('Escolha a forma de pagamento.', 'forma');

  const minimo = centavos(preco * condicoes.entrada_min_pct / 100);
  if (!Number.isFinite(entrada)) return erro(`Digite o valor da entrada em reais, como ${NUMERO.format(minimo)}.`, 'entrada');
  if (entrada < minimo) return erro(`Digite pelo menos ${reais(minimo)}: a entrada mínima é ${condicoes.entrada_min_pct}% do preço.`, 'entrada');
  if (entrada > preco) return erro(`Digite até ${reais(preco)}: a entrada não passa do preço.`, 'entrada');

  if (!MES_VALIDO.test(String(hoje)) || !MES_VALIDO.test(String(entrega))) return erro('Data inválida: use o formato AAAA-MM para hoje e para a entrega.');
  const { maxParcelas, parcelasPeloPrazo, maxReforcos: maxRef } = limitesLancamento({ preco, hoje, entrega, condicoes });
  let n = parcelas;
  if (maxParcelas === 0) n = 0;
  else if (!Number.isInteger(n) || n < 1) return erro(maxParcelas === 1 ? 'Use 1 parcela mensal.' : `Escolha de 1 a ${maxParcelas} parcelas mensais.`, 'parcelas');
  else if (n > maxParcelas) {
    const prazo = parcelasPeloPrazo ? ' antes da entrega' : '';
    return erro(maxParcelas === 1 ? `Use 1 parcela mensal${prazo}.` : `Escolha até ${maxParcelas} parcelas mensais${prazo}.`, 'parcelas');
  }

  const q = reforcos?.quantidade ?? 0;
  const vr = reforcos?.valor ?? 0;
  const cada = condicoes.reforco_periodicidade_meses;
  const semReforco = `Deixe a quantidade em 0: não cabem reforços antes da entrega (um a cada ${cada} meses).`;
  if (!Number.isInteger(q) || q < 0) return erro(maxRef === 0 ? semReforco : `Escolha de 0 a ${maxRef} reforços.`, 'reforcos');
  if (q > maxRef) return erro(maxRef === 0 ? semReforco : `Escolha até ${maxRef} ${plural(maxRef, 'reforço', 'reforços')} antes da entrega (um a cada ${cada} meses).`, 'reforcos');
  if (!Number.isFinite(vr) || vr < 0) return erro(PEDE_VALOR_REFORCO, 'valorReforco');
  // quantidade sem valor (ou valor sem quantidade) não é reforço: nada de "4 reforços de R$ 0,00"
  const ref = q > 0 && vr > 0 ? { quantidade: q, valor: vr } : { ...vazio };
  const reforcosTotal = centavos(ref.quantidade * ref.valor);

  if (entrada + reforcosTotal > preco) return erro(`Reduza a entrada ou os reforços: juntos passam do preço (${reais(preco)}).`, 'valorReforco');
  const obraAlvo = centavos(preco * condicoes.obra_pct / 100);
  const pagoObra = n === 0 ? centavos(entrada + reforcosTotal) : Math.max(obraAlvo, centavos(entrada + reforcosTotal));
  const mensal = n === 0 ? 0 : centavos((pagoObra - entrada - reforcosTotal) / n);
  // entrada e reforços já cobrem a obra: nada de "24 mensais de R$ 0,00", e a mesa explica por que as mensais sumiram
  const obraJaPaga = n > 0 && mensal === 0;
  if (mensal === 0) n = 0;
  const saldoChaves = centavos(preco - entrada - reforcosTotal - n * mensal);

  let banco = null;
  if (forma === 'financiamento' && saldoChaves > 0) {
    const { taxa_anual_pct: taxaAnual, prazo_meses: prazo } = condicoes.financiamento;
    const i = (1 + taxaAnual / 100) ** (1 / 12) - 1;
    const amort = saldoChaves / prazo;
    banco = { primeira: centavos(amort + saldoChaves * i), ultima: centavos(amort * (1 + i)), prazo, taxaAnual };
  }

  return {
    ok: true, forma, preco, entrada,
    mensais: { quantidade: n, valor: mensal },
    reforcos: ref,
    saldoChaves, banco, total: preco, obraJaPaga,
  };
}

// Valor de cada reforço como o cliente digitou na mesa: vazio, sem quantidade, vale 0.
export function lerValorReforco(texto, quantidade) {
  const t = String(texto ?? '').trim();
  return t === '' && quantidade === 0 ? 0 : lerReais(t);
}

// A simulação da mesa. simularLancamento trata "4 reforços de R$ 0,00" como sem reforços (para exibir);
// na mesa, quantidade sem valor é campo esquecido, então pede o valor em vez de sumir com os reforços.
export function simularNaMesa(dados) {
  const s = simularLancamento(dados);
  const { quantidade = 0, valor = 0 } = dados.reforcos ?? {};
  if (s.ok && dados.forma !== 'avista' && quantidade > 0 && !(valor > 0)) return erro(PEDE_VALOR_REFORCO, 'valorReforco');
  return s;
}
