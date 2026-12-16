/*
 * Gráficos judiciais: por qual informação do processo a quantidade é agrupada.
 * Cada agrupamento diz o rótulo da barra e o JOIN que ele precisa (p = jur_processos).
 * Funções puras, cobertas por agrupamentos.spec.ts.
 */
export const AGRUPAMENTOS = [
  'acao',
  'uf',
  'materia',
  'situacao',
  'advogado',
  'foro',
  'ano',
] as const;
export type Agrupamento = (typeof AGRUPAMENTOS)[number];

export const NOMES_AGRUPAMENTO: Record<Agrupamento, string> = {
  acao: 'Quantidade de processos por tipo de ação',
  uf: 'Quantidade de processos por UF de origem',
  materia: 'Quantidade de processos por matéria',
  situacao: 'Quantidade de processos por situação',
  advogado: 'Quantidade de processos por advogado',
  foro: 'Quantidade de processos por foro',
  ano: 'Número de processos por ano de ajuizamento',
};

interface SqlAgrupamento {
  /** Expressão da chave (id ou valor) e do rótulo da barra. */
  chave: string;
  rotulo: string;
  join: string;
  /** Ordem das barras: por quantidade (ranking) ou pela própria chave (anos). */
  ordem: string;
}

const itemDeLista = (coluna: string): SqlAgrupamento => ({
  chave: `p.${coluna}`,
  rotulo: 'g.descricao',
  join: `LEFT JOIN tabelas_itens g ON g.id = p.${coluna}`,
  ordem: 'quantidade DESC, rotulo',
});

export function sqlDoAgrupamento(a: Agrupamento): SqlAgrupamento {
  switch (a) {
    case 'acao':
      return itemDeLista('acao_id');
    case 'materia':
      return itemDeLista('materia_id');
    case 'situacao':
      return itemDeLista('situacao_id');
    case 'uf':
      return {
        chave: 'upper(p.uf)',
        rotulo: 'upper(p.uf)',
        join: '',
        ordem: 'quantidade DESC, rotulo',
      };
    case 'foro':
      return {
        chave: 'p.foro_id',
        rotulo: "COALESCE(NULLIF(g.sigla, ''), g.descricao)",
        join: 'LEFT JOIN jur_foros g ON g.id = p.foro_id',
        ordem: 'quantidade DESC, rotulo',
      };
    case 'advogado':
      // Um processo com dois advogados conta para os dois.
      return {
        chave: 'g.id',
        rotulo: 'g.nome',
        join: `LEFT JOIN jur_processo_advogados pa ON pa.processo_id = p.id
               LEFT JOIN advogados g ON g.id = pa.advogado_id`,
        ordem: 'quantidade DESC, rotulo',
      };
    case 'ano':
      return {
        chave: 'extract(year from p.data_ajuizamento)::int',
        rotulo: 'extract(year from p.data_ajuizamento)::int::text',
        join: '',
        ordem: 'chave NULLS LAST',
      };
  }
}
