/*
 * Tarefas geradas a partir de um fluxo de tarefas (usado pelas tarefas vinculadas do
 * Jurídico). Sem banco: testado em fluxo-tarefas.spec.ts.
 */

/** Item do fluxo, como a tela Fluxo de Tarefas grava (prazos em dias, como texto). */
export interface ItemFluxo {
  tarefa?: string;
  assunto?: string;
  executor?: string;
  setor?: string;
  prazoDesejavel?: string | number;
  prazoFinal?: string | number;
  objetoDemanda?: string;
}

export interface ContextoFluxo {
  /** Data de hoje (AAAA-MM-DD). */
  hoje: string;
  clienteNome: string | null;
  numeroRegistro: string | null;
  /** Por que a tarefa nasceu (vai no campo Atividade). */
  atividade: string;
}

/** Data (AAAA-MM-DD) somada de dias corridos. */
export function somarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Dias de um item do fluxo ("5", 5, "" ou nada). */
export function diasDoFluxo(v: unknown): number | null {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

/** Os dados de cada tarefa do fluxo, prontos para gravar. */
export function tarefasDoFluxo(
  fluxo: {
    classificacao: string | null;
    materia: string | null;
    gestor: string | null;
    tarefasVinculadas: Record<string, unknown>[] | null;
  },
  c: ContextoFluxo,
) {
  return ((fluxo.tarefasVinculadas ?? []) as ItemFluxo[]).map((t) => {
    const desejavel = diasDoFluxo(t.prazoDesejavel);
    const final = diasDoFluxo(t.prazoFinal);
    return {
      dataSolicitacao: c.hoje,
      prazo: final === null ? null : somarDias(c.hoje, final),
      prazoDesejavel: desejavel === null ? null : somarDias(c.hoje, desejavel),
      clienteNome: c.clienteNome,
      numeroRegistro: c.numeroRegistro,
      classificacao: fluxo.classificacao,
      materia: fluxo.materia,
      gestor: fluxo.gestor,
      tipoTarefa: t.tarefa || null,
      assunto: t.assunto || null,
      executor: t.executor || null,
      setorResponsavel: t.setor || null,
      objetoDemanda: t.objetoDemanda ? t.objetoDemanda.slice(0, 300) : null,
      atividade: c.atividade,
    };
  });
}
