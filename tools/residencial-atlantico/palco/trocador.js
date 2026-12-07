// Troca de cenário à prova de cliques rápidos: só o último pedido fica ativo. Sai do cenário atual
// antes de baixar o próximo (para liberar memória primeiro) e descarta o que chegar atrasado.
// cenas: { id: () => import('./cenas/id.js') }, e cada módulo exporta
//   criar(alvo, params, aoProgresso, cancelado) → { sair(), aplicar?(params) }
// cancelado() fica true quando outro pedido passa na frente: o cenário pode parar de montar e liberar o que já criou.
// transicao(): espera opcional (o fade) entre esconder o cenário atual e sair dele.
export function criarTrocador({ cenas, alvo, aoMudar = () => {}, transicao = null }) {
  let ativo = null, idAtivo = null, pedido = 0;

  async function ir(id, params = {}) {
    const meu = ++pedido;
    if (ativo && idAtivo === id) {
      if (ativo.aplicar) ativo.aplicar(params);
      aoMudar({ fase: 'pronto', id });
      return;
    }
    aoMudar({ fase: 'carregando', id, progresso: 0 });
    if (ativo && transicao) { await transicao(); if (meu !== pedido) return; }
    if (ativo) { const anterior = ativo; ativo = null; idAtivo = null; anterior.sair(); }
    const cancelado = () => meu !== pedido;
    try {
      const mod = await cenas[id]();
      if (cancelado()) return;
      const cena = await mod.criar(alvo, params, (progresso) => { if (!cancelado()) aoMudar({ fase: 'carregando', id, progresso }); }, cancelado);
      if (cancelado()) { cena.sair(); return; }
      ativo = cena; idAtivo = id;
      aoMudar({ fase: 'pronto', id });
    } catch (erro) {
      if (!cancelado()) aoMudar({ fase: 'erro', id, erro });
    }
  }

  return { ir, atual: () => idAtivo, cena: () => ativo };
}
