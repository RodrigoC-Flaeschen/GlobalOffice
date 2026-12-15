/** Máximo de pessoas devolvidas numa consulta. */
export const LIMITE_MAXIMO_PESSOAS = 500;

/**
 * Quantas pessoas a consulta devolve: o `limit` pedido (ex.: 5 na busca rápida do topo),
 * nunca mais que 500. Valor ausente ou inválido usa o máximo, como antes.
 */
export function limiteDaBusca(limit?: string): number {
  const n = Number.parseInt(limit ?? '', 10);
  if (!Number.isFinite(n) || n <= 0) return LIMITE_MAXIMO_PESSOAS;
  return Math.min(n, LIMITE_MAXIMO_PESSOAS);
}
