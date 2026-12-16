/*
 * Regras do financeiro do processo: parcelas do acordo, saldo dos lançamentos e a
 * situação do parcelamento. Funções puras (sem banco), cobertas por regras.spec.ts.
 */

export interface Parcelamento {
  qtd: number;
  valor: number;
  primeiroVencimento: string;
}

export interface CondicoesAcordo {
  entradaData?: string | null;
  entradaValor?: number | null;
  parcelamentos?: Parcelamento[] | null;
}

export interface ParcelaPlanejada {
  numero: number;
  vencimento: string;
  valor: number;
  descricao: string;
}

const centavos = (v: number) => Math.round(v * 100) / 100;

/** Soma meses a uma data (AAAA-MM-DD). Dia 31 em fevereiro vira o último dia do mês. */
export function somarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(
    Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0),
  ).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

/**
 * Parcelas do acordo, em ordem: a entrada (se houver) e depois cada parcelamento,
 * uma parcela por mês a partir do 1º vencimento.
 */
export function parcelasDoAcordo(c: CondicoesAcordo): ParcelaPlanejada[] {
  const parcelas: ParcelaPlanejada[] = [];
  if (c.entradaValor && c.entradaValor > 0 && c.entradaData)
    parcelas.push({
      numero: 0,
      vencimento: c.entradaData,
      valor: centavos(c.entradaValor),
      descricao: 'Entrada',
    });
  for (const p of c.parcelamentos ?? []) {
    if (!(p.qtd > 0) || !(p.valor > 0) || !p.primeiroVencimento) continue;
    for (let i = 0; i < p.qtd; i++)
      parcelas.push({
        numero: 0,
        vencimento: somarMeses(p.primeiroVencimento, i),
        valor: centavos(p.valor),
        descricao: 'Parcela',
      });
  }
  parcelas.sort((x, y) => x.vencimento.localeCompare(y.vencimento));
  return parcelas.map((p, i) => ({ ...p, numero: i + 1 }));
}

export const totalDasParcelas = (ps: { valor: number }[]) =>
  centavos(ps.reduce((s, p) => s + p.valor, 0));

/** true quando as duas listas têm as mesmas datas e valores (nada a refazer). */
export function mesmasParcelas(
  a: { vencimento: string; valor: number }[],
  b: { vencimento: string; valor: number }[],
): boolean {
  return (
    a.length === b.length &&
    a.every(
      (p, i) =>
        p.vencimento === b[i].vencimento &&
        centavos(Number(p.valor)) === centavos(Number(b[i].valor)),
    )
  );
}

export type SituacaoParcelamento =
  | 'Sem parcelas'
  | 'Quitado'
  | 'Em atraso'
  | 'Em aberto';

export function situacaoParcelamento(
  parcelas: { vencimento: string; paga: boolean }[],
  hoje: string,
): SituacaoParcelamento {
  if (parcelas.length === 0) return 'Sem parcelas';
  if (parcelas.every((p) => p.paga)) return 'Quitado';
  if (parcelas.some((p) => !p.paga && p.vencimento < hoje)) return 'Em atraso';
  return 'Em aberto';
}

export interface LancamentoValores {
  tipo: 'D' | 'C';
  valorPrevisto: number;
  valorRealizado: number | null;
}

/**
 * Saldo acumulado linha a linha (créditos realizados menos débitos realizados) e os
 * totais da grade. A lista deve vir na ordem da tela.
 */
export function saldoDosLancamentos<T extends LancamentoValores>(linhas: T[]) {
  let saldo = 0;
  const totais = {
    debitoPrevisto: 0,
    creditoPrevisto: 0,
    debitoRealizado: 0,
    creditoRealizado: 0,
    saldo: 0,
  };
  const comSaldo = linhas.map((l) => {
    const previsto = Number(l.valorPrevisto) || 0;
    const realizado = Number(l.valorRealizado) || 0;
    if (l.tipo === 'C') {
      totais.creditoPrevisto += previsto;
      totais.creditoRealizado += realizado;
      saldo += realizado;
    } else {
      totais.debitoPrevisto += previsto;
      totais.debitoRealizado += realizado;
      saldo -= realizado;
    }
    return { ...l, saldo: centavos(saldo) };
  });
  totais.saldo = saldo;
  for (const k of Object.keys(totais) as (keyof typeof totais)[])
    totais[k] = centavos(totais[k]);
  return { linhas: comSaldo, totais };
}
