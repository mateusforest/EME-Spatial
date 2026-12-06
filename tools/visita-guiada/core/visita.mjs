// Estado da visita guiada: puro, sem DOM e sem Node.

const tem = (obj, id) => obj != null && Object.hasOwn(obj, id);

function parada(r, id) {
  if (!tem(r.paradas, id)) throw new Error(`Parada inexistente: ${id}`);
  return r.paradas[id];
}

// '#apartamento' -> inicio desse módulo; vazio ou desconhecido -> primeiro módulo.
export function paradaInicial(r, hash) {
  const id = String(hash ?? '').replace(/^#/, '');
  const modulo = r.modulos.find((m) => m.id === id);
  return (modulo ?? r.modulos[0]).inicio;
}

// Para onde "Quero ver outras opções" leva: a primeira pergunta de caminho cujas saídas definem o tipo
// de apartamento. Sem ela, o início do primeiro módulo.
export function paradaQueEscolheTipo(r) {
  for (const [id, p] of Object.entries(r.paradas ?? {})) {
    const saidas = p?.saidas ?? [];
    if (p?.pergunta && saidas.length > 1 && saidas.some((s) => s?.define?.tipo != null)) return id;
  }
  return r.modulos[0].inicio;
}

export function criarVisita(r, inicio) {
  parada(r, inicio);
  const v = {
    atual: inicio,
    visitadas: [inicio],
    duvidas: [],
    tipo: null,
    preferencia: null,
    ir(id) {
      parada(r, id);
      v.atual = id;
      if (!v.visitadas.includes(id)) v.visitadas.push(id);
    },
    escolher(i) {
      const saida = parada(r, v.atual).saidas?.[i];
      if (!saida) throw new Error(`Saída inexistente: ${i}`);
      if (saida.define && saida.define.tipo != null) v.tipo = saida.define.tipo;
      v.ir(saida.destino);
      const passagem = saida.passagem ?? null;
      return {
        destino: saida.destino,
        passagem,
        passagemCelular: saida.passagem_celular ?? passagem,
      };
    },
    abrirDuvida(id) {
      if (!tem(r.duvidas, id)) throw new Error(`Dúvida inexistente: ${id}`);
      if (!v.duvidas.includes(id)) v.duvidas.push(id);
    },
  };
  return v;
}

// URLs a pré-carregar para as saídas da parada: passagens, depois imagens
// das cenas de destino, depois vídeo/áudio da fala do destino.
export function recursosSeguintes(r, paradaId, celular) {
  const saidas = parada(r, paradaId).saidas ?? [];
  const passagens = [];
  const imagens = [];
  const falas = [];
  for (const s of saidas) {
    const p = celular ? (s.passagem_celular ?? s.passagem) : s.passagem;
    if (p) passagens.push(p);
    const destino = parada(r, s.destino);
    if (destino.cena?.img) imagens.push(destino.cena.img);
    if (destino.fala?.video) falas.push(destino.fala.video);
    if (destino.fala?.audio) falas.push(destino.fala.audio);
  }
  return [...new Set([...passagens, ...imagens, ...falas])].map((u) => `${r.midia}/${u}`);
}
