// Mensagem do lead e link do WhatsApp: puros, sem DOM e sem Node.
import { reais } from './simulacao.mjs';

const MAX_DUVIDAS = 8;
export const MAX_NOME = 80; // nome colado com o texto todo não vira uma mensagem enorme
const FORMAS = { avista: 'À vista', parcelado: 'Entrada + parcelas', financiamento: 'Financiamento' };
const PREFERENCIAS = { pronto: 'imóvel pronto', personalizar: 'personalizar' };
const area = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plural = (n, um, varios) => (n === 1 ? um : varios);
// Meio par UTF-16 solto (colado de algum lugar) vira U+FFFD, que encodeURIComponent aceita.
// Sem lookbehind: um regex com (?<= ou (?<! derruba o script inteiro no Safari antes do 16.4 (iOS 15).
export const trocarMeioPar = (t) => t.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, (m) => (m.length === 2 ? m : '�'));
const bemFormado = (t) => (t.toWellFormed ? t.toWellFormed() : trocarMeioPar(t));

function preSimulacao(sim) {
  if (sim.forma === 'avista') return `à vista ${reais(sim.total)}`;
  const partes = [`entrada ${reais(sim.entrada)}`];
  const { mensais, reforcos, banco } = sim;
  if (mensais.quantidade > 0) partes.push(`${mensais.quantidade} ${plural(mensais.quantidade, 'mensal', 'mensais')} de ${reais(mensais.valor)}`);
  if (reforcos.quantidade > 0) partes.push(`${reforcos.quantidade} ${plural(reforcos.quantidade, 'reforço', 'reforços')} de ${reais(reforcos.valor)}`);
  partes.push(`saldo nas chaves ${reais(sim.saldoChaves)}`);
  let texto = partes.join(', ');
  if (banco) texto += `; parcela do banco de ${reais(banco.primeira)} a ${reais(banco.ultima)} (SAC, ${banco.prazo} meses)`;
  return texto;
}

export function mensagemLead({ r, visita, sim, corretor, nome }) {
  const linhas = [`Olá, ${corretor.nome}! Fiz a visita guiada do ${r.empreendimento.nome}.`];

  const tipo = visita.tipo != null ? r.mesa.tipos[visita.tipo] : null;
  if (tipo) linhas.push(`Apartamento: ${tipo.titulo} (${area.format(tipo.area)} m²)`);

  // a mesa não é um lugar que o cliente visitou: fica fora do "Vi:" (com só a mesa, a linha some)
  const vistas = (visita.visitadas ?? []).filter((id) => id !== r.mesa?.parada).map((id) => r.paradas[id]?.titulo).filter(Boolean);
  if (vistas.length) linhas.push(`Vi: ${vistas.join(', ')}`);

  const perguntas = (visita.duvidas ?? []).map((id) => r.duvidas[id]?.pergunta).filter(Boolean);
  if (perguntas.length) {
    let t = perguntas.slice(0, MAX_DUVIDAS).join('; ');
    if (perguntas.length > MAX_DUVIDAS) t += ` e mais ${perguntas.length - MAX_DUVIDAS}`;
    linhas.push(`Dúvidas que abri: ${t}`);
  }

  if (PREFERENCIAS[visita.preferencia]) linhas.push(`Prefiro: ${PREFERENCIAS[visita.preferencia]}`);

  if (sim?.ok) {
    linhas.push(`Pagamento: ${FORMAS[sim.forma]}`);
    linhas.push(`Pré-simulação (estimativa): ${preSimulacao(sim)}`);
  }

  // corta por caractere, não por unidade UTF-16: um emoji no limite não vira meio par (o link lançaria URIError)
  const n = Array.from(bemFormado(String(nome ?? '')).replace(/\s+/g, ' ').trim()).slice(0, MAX_NOME).join('').trim();
  if (n) linhas.push(`Meu nome: ${n}`);
  if (r.exemplo) linhas.push('(Visita de demonstração: valores de exemplo.)');
  return linhas.join('\n');
}

// Sem texto, só o número: é o link enquanto o cliente não deu o aceite (abrir em nova aba não leva o resumo).
export function linkWhatsApp(numero, texto = '') {
  if (!/^55\d{10,11}$/.test(String(numero))) throw new Error(`Número de WhatsApp inválido: ${numero}`);
  const base = `https://wa.me/${numero}`;
  return texto ? `${base}?text=${encodeURIComponent(texto)}` : base;
}
