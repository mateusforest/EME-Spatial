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

const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/;

const erro = (msg) => ({ ok: false, erro: msg });
const plural = (n, um, varios) => (n === 1 ? um : varios);

export function simularLancamento({ preco, forma, entrada, parcelas, reforcos, hoje, entrega, condicoes }) {
  if (!Number.isFinite(preco) || preco <= 0) return erro('Preço indisponível para esta simulação.');
  const vazio = { quantidade: 0, valor: 0 };

  if (forma === 'avista') {
    const total = centavos(preco * (1 - condicoes.desconto_avista_pct / 100));
    return { ok: true, forma, preco, entrada: total, mensais: { ...vazio }, reforcos: { ...vazio }, saldoChaves: 0, banco: null, total };
  }
  if (forma !== 'parcelado' && forma !== 'financiamento') return erro('Escolha a forma de pagamento.');

  if (!Number.isFinite(entrada)) return erro('Digite o valor da entrada.');
  const minimo = centavos(preco * condicoes.entrada_min_pct / 100);
  if (entrada < minimo) return erro(`A entrada mínima é ${condicoes.entrada_min_pct}% do preço: ${reais(minimo)}.`);
  if (entrada > preco) return erro(`A entrada não pode passar do preço: ${reais(preco)}.`);

  if (!MES_VALIDO.test(String(hoje)) || !MES_VALIDO.test(String(entrega))) return erro('Data inválida: use o formato AAAA-MM para hoje e para a entrega.');
  const meses = mesesAte(hoje, entrega);
  const maxParcelas = Math.min(meses, condicoes.mensais_max);
  let n = parcelas;
  if (maxParcelas === 0) n = 0;
  else if (!Number.isInteger(n) || n < 1) return erro(`Escolha de 1 até ${maxParcelas} parcelas.`);
  else if (n > maxParcelas) return erro(`Até ${maxParcelas} ${plural(maxParcelas, 'parcela', 'parcelas')} mensais antes da entrega.`);

  const q = reforcos?.quantidade ?? 0;
  const vr = reforcos?.valor ?? 0;
  const maxRef = Math.floor(meses / condicoes.reforco_periodicidade_meses);
  if (!Number.isInteger(q) || q < 0 || !Number.isFinite(vr) || vr < 0) return erro('Confira a quantidade e o valor dos reforços.');
  if (q > maxRef) return erro(`Até ${maxRef} ${plural(maxRef, 'reforço', 'reforços')} antes da entrega (um a cada ${condicoes.reforco_periodicidade_meses} meses).`);
  const reforcosTotal = centavos(q * vr);

  if (entrada + reforcosTotal > preco) return erro(`Entrada e reforços somam mais que o preço (${reais(preco)}). Reduza algum deles.`);
  const obraAlvo = centavos(preco * condicoes.obra_pct / 100);
  const pagoObra = n === 0 ? centavos(entrada + reforcosTotal) : Math.max(obraAlvo, centavos(entrada + reforcosTotal));
  const mensal = n === 0 ? 0 : centavos((pagoObra - entrada - reforcosTotal) / n);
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
    reforcos: { quantidade: q, valor: vr },
    saldoChaves, banco, total: preco,
  };
}
