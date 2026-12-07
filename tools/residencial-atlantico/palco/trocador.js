// Troca de cenário à prova de cliques rápidos: só o último pedido fica ativo. Sai do cenário atual
// antes de baixar o próximo (para liberar memória primeiro) e descarta o que chegar atrasado.
// cenas: { id: () => import('./cenas/id.js') }, e cada módulo exporta criar(alvo, params, aoProgresso) → { sair(), aplicar?(params) }
export function criarTrocador({ cenas, alvo, aoMudar = () => {} }) {
  let ativo = null, idAtivo = null, pedido = 0;

  async function ir(id, params = {}) {
    const meu = ++pedido;
    if (ativo && idAtivo === id) { if (ativo.aplicar) ativo.aplicar(params); return; }
    if (ativo) { const anterior = ativo; ativo = null; idAtivo = null; anterior.sair(); }
    aoMudar({ fase: 'carregando', id, progresso: 0 });
    try {
      const mod = await cenas[id]();
      if (meu !== pedido) return;
      const cena = await mod.criar(alvo, params, (progresso) => { if (meu === pedido) aoMudar({ fase: 'carregando', id, progresso }); });
      if (meu !== pedido) { cena.sair(); return; }
      ativo = cena; idAtivo = id;
      aoMudar({ fase: 'pronto', id });
    } catch (erro) {
      if (meu === pedido) aoMudar({ fase: 'erro', id, erro });
    }
  }

  return { ir, atual: () => idAtivo, cena: () => ativo };
}
