// Cenário Vista da sacada: o mesmo apartamento do cenário Apartamento, parado na sacada, com o andar em destaque.
// Assim a vista de dentro do apartamento e a da aba Vista são a mesma: mesmo mar, mesmo sol, mesmo guarda-corpo.
// Na cobertura (13), cuja planta não está modelada, a câmera fica no terraço da torre.
import { criar as criarApartamento } from './apartamento.js';

export function criar(alvo, params = {}, aoProgresso, cancelado) {
  return criarApartamento(alvo, { ...params, modo: 'vista', ambiente: 'sacada' }, aoProgresso, cancelado); // mesmo andar padrão (10º) do apartamento
}
