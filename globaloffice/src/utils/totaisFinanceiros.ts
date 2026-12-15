/**
 * Totais do topo das consultas de Receitas e Despesas.
 * Somam os títulos que estão na tela (já com filtros e busca). Títulos cancelados não entram.
 */
export interface TituloComTotais {
  status: string;
  total: number | null | undefined;
  /** Já recebido (receita) ou já pago (despesa). */
  baixado: number | null | undefined;
  /** Parcelas em aberto. */
  aberto: number | null | undefined;
  /** Parcelas em aberto com vencimento já passado. */
  vencido: number | null | undefined;
}

export interface TotaisFinanceiros {
  total: number;
  baixado: number;
  aberto: number;
  vencido: number;
  qtd: number;
  qtdAberto: number;
  qtdVencido: number;
}

const n = (v: number | string | null | undefined) => {
  const x = Number(v ?? 0);
  return Number.isFinite(x) ? x : 0;
};
const centavos = (v: number) => Math.round(v * 100) / 100;

export function somarTotais(titulos: TituloComTotais[]): TotaisFinanceiros {
  const r = { total: 0, baixado: 0, aberto: 0, vencido: 0, qtd: 0, qtdAberto: 0, qtdVencido: 0 };
  for (const t of titulos) {
    if (/^cancelad/i.test(t.status ?? "")) continue;
    r.qtd++;
    r.total += n(t.total);
    r.baixado += n(t.baixado);
    r.aberto += n(t.aberto);
    r.vencido += n(t.vencido);
    if (n(t.aberto) > 0) r.qtdAberto++;
    if (n(t.vencido) > 0) r.qtdVencido++;
  }
  return { ...r, total: centavos(r.total), baixado: centavos(r.baixado), aberto: centavos(r.aberto), vencido: centavos(r.vencido) };
}

export const qtdTitulos = (q: number) => (q === 1 ? "1 título" : `${q} títulos`);
