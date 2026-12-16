/*
 * Busca por palavras na ementa e na decisão das jurisprudências, como na tela antiga:
 *   todas     o texto tem todas as palavras
 *   qualquer  o texto tem ao menos uma das palavras
 *   sem       o texto não tem nenhuma das palavras
 * Sem diferenciar maiúsculas nem acentos. Funções puras, cobertas por busca.spec.ts.
 */
export interface PalavrasBusca {
  todas?: string;
  qualquer?: string;
  sem?: string;
}

/** Até 20 palavras distintas, sem espaços extras. */
export function palavras(texto: string | undefined): string[] {
  if (!texto) return [];
  return [...new Set(texto.trim().split(/\s+/).filter(Boolean))].slice(0, 20);
}

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;

/**
 * Condições SQL para uma coluna. `param` acrescenta o valor aos parâmetros da consulta
 * e devolve o marcador ($n).
 */
export function condicoesDeTexto(
  coluna: string,
  busca: PalavrasBusca,
  param: (valor: string) => string,
): string[] {
  const campo = `unaccent(COALESCE(${coluna}, ''))`;
  const tem = (p: string) => `${campo} ILIKE unaccent(${param(like(p))})`;
  const condicoes = palavras(busca.todas).map(tem);
  const qualquer = palavras(busca.qualquer).map(tem);
  if (qualquer.length) condicoes.push(`(${qualquer.join(' OR ')})`);
  condicoes.push(...palavras(busca.sem).map((p) => `NOT ${tem(p)}`));
  return condicoes;
}
