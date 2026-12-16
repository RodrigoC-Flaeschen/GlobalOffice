/*
 * Regras do Cadastro de devedores (Cobranças/Execuções). Funções puras, cobertas por
 * regras.spec.ts.
 */

/** Competência "AAAA-MM" (mês de referência da parcela). */
export const COMPETENCIA = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Soma em centavos, para não acumular erro de ponto flutuante. */
export function totalDaDivida(dividas: { valor: string | number }[]): number {
  const centavos = dividas.reduce(
    (s, d) => s + Math.round(Number(d.valor) * 100),
    0,
  );
  return centavos / 100;
}

/** Competência a partir do vencimento, quando a pessoa não informa. */
export function competenciaDo(vencimento: string): string {
  return vencimento.slice(0, 7);
}

/**
 * Lançamentos da planilha de cálculo (Atualização monetária): uma parcela por dívida,
 * em ordem de vencimento, com a competência na descrição.
 */
export function lancamentosDaPlanilha(
  dividas: {
    competencia: string | null;
    vencimento: string;
    valor: string | number;
  }[],
) {
  return [...dividas]
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
    .map((d) => {
      const comp = d.competencia ?? competenciaDo(d.vencimento);
      return {
        tipo: 'parcela' as const,
        data: d.vencimento,
        valor: Number(d.valor),
        titulo: `Competência ${comp.slice(5, 7)}/${comp.slice(0, 4)}`,
      };
    });
}

/** Prazo de prescrição da cobrança de dívida líquida (Código Civil, art. 206, § 5º, I). */
export const ANOS_PRESCRICAO = 5;

/**
 * Limite de prescrição padrão: parcelas vencidas até esta data já passaram do prazo
 * na data de referência. 29/02 vira 28/02 quando o ano de destino não é bissexto.
 */
export function limitePrescricaoPadrao(referencia: string): string {
  const ano = Number(referencia.slice(0, 4)) - ANOS_PRESCRICAO;
  const mes = referencia.slice(5, 7);
  let dia = referencia.slice(8, 10);
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  if (mes === '02' && dia === '29' && !bissexto) dia = '28';
  return `${ano}-${mes}-${dia}`;
}

/** Acordo à vista é o de um pagamento só; com mais de um, é parcelado. */
export function tipoDoAcordo(pagamentos: number): 'vista' | 'parcelado' {
  return pagamentos > 1 ? 'parcelado' : 'vista';
}
