/*
 * Painel do gestor: regras puras (sem banco).
 * - Faixas de atraso do contas a receber.
 * - Linha do tempo do dia, juntando agenda, prazos, audiências e tarefas.
 * - Últimos 12 meses (AAAA-MM) para os gráficos de recebido e pago.
 */

export interface ItemDoDia {
  /** HH:MM ou null (o dia todo). */
  hora: string | null;
  tipo: 'agenda' | 'prazo' | 'audiencia' | 'tarefa';
  titulo: string;
  quem: string | null;
}

/** Itens com hora primeiro, em ordem; os do dia todo no fim, na ordem do tipo. */
export function linhaDoTempo(itens: ItemDoDia[]): ItemDoDia[] {
  const ordemTipo = { audiencia: 0, prazo: 1, agenda: 2, tarefa: 3 };
  return [...itens]
    .map((i) => ({ ...i, hora: i.hora ? i.hora.slice(0, 5) : null }))
    .sort((a, b) => {
      if (a.hora && b.hora)
        return (
          a.hora.localeCompare(b.hora) || ordemTipo[a.tipo] - ordemTipo[b.tipo]
        );
      if (a.hora) return -1;
      if (b.hora) return 1;
      return (
        ordemTipo[a.tipo] - ordemTipo[b.tipo] ||
        a.titulo.localeCompare(b.titulo, 'pt-BR')
      );
    });
}

export const FAIXAS_ATRASO = [
  '1 a 30 dias',
  '31 a 60 dias',
  '61 a 90 dias',
  'Mais de 90 dias',
] as const;

/** Faixa de atraso pelos dias vencidos (1 ou mais). */
export function faixaDeAtraso(dias: number): (typeof FAIXAS_ATRASO)[number] {
  if (dias <= 30) return FAIXAS_ATRASO[0];
  if (dias <= 60) return FAIXAS_ATRASO[1];
  if (dias <= 90) return FAIXAS_ATRASO[2];
  return FAIXAS_ATRASO[3];
}

/** Soma por faixa, sempre com as quatro faixas (zeradas quando não há nada). */
export function porFaixa(parcelas: { dias: number; valor: number }[]) {
  const total = new Map(
    FAIXAS_ATRASO.map((f) => [f, { faixa: f, quantidade: 0, valor: 0 }]),
  );
  for (const p of parcelas) {
    if (p.dias < 1) continue;
    const t = total.get(faixaDeAtraso(p.dias))!;
    t.quantidade += 1;
    t.valor = Math.round((t.valor + p.valor) * 100) / 100;
  }
  return [...total.values()];
}

/** Os 12 meses até o mês de `hoje` (AAAA-MM-DD), do mais antigo ao atual. */
export function ultimos12Meses(hoje: string): string[] {
  const [a, m] = hoje.split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 - (11 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

/** Completa a série mensal com zero nos meses sem movimento. */
export function serieMensal(
  meses: string[],
  linhas: { mes: string; valor: number }[],
): { mes: string; valor: number }[] {
  const por = new Map(linhas.map((l) => [l.mes, l.valor]));
  return meses.map((mes) => ({ mes, valor: por.get(mes) ?? 0 }));
}
