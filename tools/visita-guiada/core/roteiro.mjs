// Validação do roteiro da visita guiada e estimativa de ritmo. Módulo puro (sem DOM, sem Node),
// usado pelo build e pelo player.

export const MAX_PALAVRAS_FALA = 75;
export const MAX_SEGUNDOS_CAMINHO = 240;
const PALAVRAS_POR_SEGUNDO = 2.5;
const SEGUNDOS_PASSAGEM = 6;
const SEGUNDOS_ESMAECIMENTO = 1;
const FALAS_DA_MESA = ['gostou', 'pagamento', 'preferencia', 'corretor'];
const WHATSAPP = /^55\d{2}9?\d{8}$/;

const objeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function palavras(texto) {
  if (typeof texto !== 'string') return 0;
  const t = texto.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function duracaoFala(texto) {
  return palavras(texto) / PALAVRAS_POR_SEGUNDO;
}

const segundosDaSaida = (saida) => (saida.passagem ? SEGUNDOS_PASSAGEM : SEGUNDOS_ESMAECIMENTO);

// Segue `saidas[0]` de `modulos[0].inicio` até a parada da mesa.
export function duracaoCaminhoPrincipal(r) {
  const paradas = r.paradas;
  const idMesa = r.mesa.parada;
  const vistas = new Set();
  let total = 0;
  let id = r.modulos[0].inicio;
  for (;;) {
    if (vistas.has(id)) throw new Error(`Caminho principal com ciclo na parada "${id}" sem chegar à mesa`);
    vistas.add(id);
    const parada = paradas[id];
    if (!parada) throw new Error(`Caminho principal chega à parada "${id}", que não existe`);
    total += duracaoFala(parada.fala.texto);
    if (id === idMesa) break;
    const saida = parada.saidas[0];
    if (!saida) throw new Error(`Caminho principal termina na parada "${id}" sem chegar à mesa`);
    total += segundosDaSaida(saida);
    id = saida.destino;
  }
  for (const k of FALAS_DA_MESA) total += duracaoFala(r.mesa.falas[k]);
  return total;
}

export function validarRoteiro(r) {
  const erros = [];
  if (!objeto(r)) return ['Roteiro: o arquivo precisa ser um objeto JSON.'];

  if (r.versao !== 1) erros.push('Roteiro: "versao" precisa ser 1.');
  if (typeof r.slug !== 'string' || !r.slug) erros.push('Roteiro: falta o "slug".');
  if (typeof r.midia !== 'string' || !r.midia) erros.push('Roteiro: falta "midia".');

  const paradas = objeto(r.paradas) ? r.paradas : {};
  const duvidas = objeto(r.duvidas) ? r.duvidas : {};
  const modulos = Array.isArray(r.modulos) ? r.modulos : [];
  const mesa = objeto(r.mesa) ? r.mesa : null;
  if (!Object.keys(paradas).length) erros.push('Roteiro: não há paradas.');
  if (!modulos.length) erros.push('Roteiro: não há módulos.');
  if (!mesa) erros.push('Roteiro: falta a mesa.');

  const checarFala = (onde, texto) => {
    if (typeof texto !== 'string' || !texto.trim()) erros.push(`${onde}: a fala está vazia.`);
    else if (palavras(texto) > MAX_PALAVRAS_FALA) {
      erros.push(`${onde}: a fala tem ${palavras(texto)} palavras e o máximo é ${MAX_PALAVRAS_FALA} palavras.`);
    }
  };

  const idMesa = mesa?.parada;
  const tipos = objeto(mesa?.tipos) ? mesa.tipos : {};

  modulos.forEach((m, i) => {
    if (!paradas[m?.inicio]) erros.push(`Roteiro: o módulo ${i + 1} ("${m?.id}") aponta para a parada "${m?.inicio}", que não existe.`);
  });

  for (const [id, p] of Object.entries(paradas)) {
    const onde = `Na parada "${id}"`;
    if (!objeto(p)) { erros.push(`${onde}: formato inválido.`); continue; }
    checarFala(onde, p.fala?.texto);
    for (const d of p.duvidas ?? []) {
      if (!duvidas[d]) erros.push(`${onde}: a dúvida "${d}" é citada e não está definida em "duvidas".`);
    }
    const saidas = Array.isArray(p.saidas) ? p.saidas : [];
    if (id === idMesa && saidas.length) erros.push(`${onde}: a parada da mesa não pode ter saídas.`);
    if (id !== idMesa && !saidas.length) erros.push(`${onde}: sem saídas, a visita não segue.`);
    if (saidas.length > 1 && !(typeof p.pergunta === 'string' && p.pergunta.trim())) {
      erros.push(`${onde}: tem ${saidas.length} saídas e falta o texto da "pergunta".`);
    }
    saidas.forEach((s, i) => {
      const so = `${onde}, saída ${i + 1}`;
      if (!paradas[s?.destino]) erros.push(`${so}: o destino "${s?.destino}" não existe.`);
      const tipo = s?.define?.tipo;
      if (tipo !== undefined && !tipos[tipo]) erros.push(`${so}: o tipo "${tipo}" não existe em "mesa.tipos".`);
    });
  }

  for (const [id, d] of Object.entries(duvidas)) checarFala(`Dúvida "${id}"`, d?.fala?.texto);

  if (mesa) {
    if (!paradas[idMesa]) erros.push(`Mesa: a parada "${idMesa}" não existe.`);
    if (!Object.keys(tipos).length) erros.push('Mesa: falta ao menos um tipo em "tipos".');
    for (const k of FALAS_DA_MESA) checarFala(`Mesa, fala "${k}"`, mesa.falas?.[k]);
    const corretores = Array.isArray(mesa.corretores) ? mesa.corretores : [];
    if (!corretores.length) erros.push('Mesa: falta ao menos um corretor.');
    corretores.forEach((c, i) => {
      if (!WHATSAPP.test(String(c?.whatsapp ?? ''))) {
        erros.push(`Mesa, corretor ${i + 1}: o WhatsApp precisa ter 55 + DDD + número, só dígitos.`);
      }
    });
  }

  // Alcançabilidade: a partir do início de cada módulo, seguindo todas as saídas.
  const alcancadas = new Set();
  const fila = modulos.map((m) => m?.inicio).filter((id) => paradas[id]);
  while (fila.length) {
    const id = fila.pop();
    if (alcancadas.has(id)) continue;
    alcancadas.add(id);
    for (const s of paradas[id]?.saidas ?? []) if (paradas[s?.destino]) fila.push(s.destino);
  }
  if (modulos.length) {
    for (const id of Object.keys(paradas)) {
      if (!alcancadas.has(id)) erros.push(`A parada "${id}" não é alcançável a partir de nenhum módulo.`);
    }
  }

  // Ritmo: só dá para estimar se o resto está coerente.
  if (!erros.length) {
    try {
      const s = duracaoCaminhoPrincipal(r);
      if (s > MAX_SEGUNDOS_CAMINHO) erros.push(`Ritmo: o caminho principal leva ${Math.round(s)} s e o máximo é ${MAX_SEGUNDOS_CAMINHO} s.`);
    } catch (e) {
      erros.push(`Ritmo: ${e.message}`);
    }
  }
  return erros;
}
