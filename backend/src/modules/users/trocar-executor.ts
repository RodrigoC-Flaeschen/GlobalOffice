/*
 * "Trocar executor" (tela Usuários): passa o trabalho em aberto de um usuário para outro,
 * por exemplo quando alguém sai do escritório.
 *
 * Só muda o que ainda está pendente. O histórico (atendimentos já feitos, banco de horas,
 * tarefas concluídas, prazos cumpridos) continua no nome de quem fez.
 * No Administrativo e na Gestão de Cobrança o executor é gravado pelo nome do usuário;
 * no Jurídico, pelo id.
 */
export interface RegraTroca {
  /** Nome mostrado no resultado. */
  descricao: string;
  tabela: string;
  coluna: string;
  chave: 'nome' | 'id';
  /** Condição extra que limita a troca ao que está em aberto. */
  pendente: string;
}

export const REGRAS_TROCA_EXECUTOR: readonly RegraTroca[] = [
  {
    descricao: 'Tarefas (executor)',
    tabela: 'tarefas',
    coluna: 'executor',
    chave: 'nome',
    pendente: `situacao <> 'concluida'`,
  },
  {
    descricao: 'Tarefas (gestor)',
    tabela: 'tarefas',
    coluna: 'gestor',
    chave: 'nome',
    pendente: `situacao <> 'concluida'`,
  },
  {
    descricao: 'Agenda geral',
    tabela: 'agenda_geral',
    coluna: 'executor',
    chave: 'nome',
    pendente: `confirmado = false AND (data IS NULL OR data >= CURRENT_DATE)`,
  },
  {
    descricao: 'Agenda do atendimento',
    tabela: 'agendas_atendimento',
    coluna: 'executor',
    chave: 'nome',
    pendente: `confirmado = false AND (data IS NULL OR data >= CURRENT_DATE)`,
  },
  {
    descricao: 'Tarefas da cobrança',
    tabela: 'fin_cobranca_tarefas',
    coluna: 'executor',
    chave: 'nome',
    pendente: `data_conclusao IS NULL AND deleted_at IS NULL`,
  },
  {
    descricao: 'Prazos',
    tabela: 'jur_prazos',
    coluna: 'executor_id',
    chave: 'id',
    pendente: `cumprido_em IS NULL AND deleted_at IS NULL`,
  },
  {
    descricao: 'RPV / Precatórios',
    tabela: 'jur_requisitorios',
    coluna: 'executor_id',
    chave: 'id',
    pendente: `data_baixa IS NULL AND deleted_at IS NULL`,
  },
  {
    descricao: 'Processos (gestor)',
    tabela: 'jur_processos',
    coluna: 'gestor_id',
    chave: 'id',
    pendente: `deleted_at IS NULL`,
  },
];

export interface UsuarioTroca {
  id: string;
  nome: string;
}

/** Monta o UPDATE de uma regra: $1 é o valor novo e $2 o atual. */
export function sqlTroca(regra: RegraTroca): string {
  return `UPDATE ${regra.tabela} SET ${regra.coluna} = $1 WHERE ${regra.coluna} = $2 AND ${regra.pendente}`;
}

export function valoresTroca(
  regra: RegraTroca,
  de: UsuarioTroca,
  para: UsuarioTroca,
): [string, string] {
  return regra.chave === 'id' ? [para.id, de.id] : [para.nome, de.nome];
}
