/*
 * Regras dos contratos de honorários: quais parcelas o contrato gera. Funções puras
 * (sem banco), cobertas por regras.spec.ts.
 *
 * As opções de cobrança podem ser combinadas no mesmo contrato:
 *   - cobrança fixa: entrada + N parcelas mensais a partir do 1º vencimento
 *   - cobrança recorrente: uma parcela por mês, no dia escolhido, dentro da vigência
 *     (sem data final, gera até 12 meses à frente de hoje; gerar de novo depois
 *     acrescenta os meses seguintes)
 *   - percentual no sucesso: percentual sobre o valor da liquidação do processo,
 *     só quando o processo já tem esse valor
 * Cada parcela tem uma referência (entrada, fixa-3, recorrente-2027-03, exito): gerar
 * de novo só acrescenta as que ainda não existem.
 */
import { somarMeses } from '../financeiro/regras';

export type TipoParcelaHonorarios = 'entrada' | 'fixa' | 'recorrente' | 'exito';

export const NOMES_TIPO_PARCELA: Record<TipoParcelaHonorarios, string> = {
  entrada: 'Entrada',
  fixa: 'Parcelamento fixo',
  recorrente: 'Cobrança recorrente',
  exito: 'Percentual no sucesso',
};

export interface CobrancaContrato {
  exitoPercentual?: number | null;
  exitoPrevisao?: string | null;
  entradaValor?: number | null;
  entradaVencimento?: string | null;
  fixoQtd?: number | null;
  fixoValor?: number | null;
  fixoPrimeiroVencimento?: string | null;
  recorrenteDia?: number | null;
  recorrenteValor?: number | null;
  recorrenteDe?: string | null;
  recorrenteAte?: string | null;
}

export interface ParcelaHonorariosPlanejada {
  referencia: string;
  tipo: TipoParcelaHonorarios;
  vencimento: string;
  valor: number;
}

const centavos = (v: number) => Math.round(v * 100) / 100;
const positivo = (v: number | null | undefined): v is number =>
  typeof v === 'number' && v > 0;

/** Dia do mês na data (AAAA-MM-DD); dia 31 em mês curto vira o último dia. */
function noDia(iso: string, dia: number): string {
  const [a, m] = iso.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${iso.slice(0, 8)}${String(Math.min(dia, ultimo)).padStart(2, '0')}`;
}

/** Valor da parcela de êxito: percentual sobre o valor da liquidação. */
export function valorDoExito(
  percentual: number | null | undefined,
  liquidacao: number | null | undefined,
): number | null {
  if (!positivo(percentual) || !positivo(liquidacao)) return null;
  return centavos((liquidacao * percentual) / 100);
}

/**
 * Todas as parcelas que o contrato deve ter hoje, em ordem de vencimento.
 * `liquidacao` é o valor da liquidação do processo (null se ainda não houver).
 */
export function parcelasDoContrato(
  c: CobrancaContrato,
  liquidacao: number | null,
  hoje: string,
): ParcelaHonorariosPlanejada[] {
  const ps: ParcelaHonorariosPlanejada[] = [];
  if (positivo(c.entradaValor) && c.entradaVencimento)
    ps.push({
      referencia: 'entrada',
      tipo: 'entrada',
      vencimento: c.entradaVencimento,
      valor: centavos(c.entradaValor),
    });
  if (positivo(c.fixoQtd) && positivo(c.fixoValor) && c.fixoPrimeiroVencimento)
    for (let i = 0; i < c.fixoQtd; i++)
      ps.push({
        referencia: `fixa-${i + 1}`,
        tipo: 'fixa',
        vencimento: somarMeses(c.fixoPrimeiroVencimento, i),
        valor: centavos(c.fixoValor),
      });
  if (
    positivo(c.recorrenteDia) &&
    positivo(c.recorrenteValor) &&
    c.recorrenteDe
  ) {
    const ate = c.recorrenteAte ?? somarMeses(hoje, 12);
    let venc = noDia(c.recorrenteDe, c.recorrenteDia);
    if (venc < c.recorrenteDe)
      venc = noDia(
        somarMeses(`${c.recorrenteDe.slice(0, 8)}01`, 1),
        c.recorrenteDia,
      );
    while (venc <= ate) {
      ps.push({
        referencia: `recorrente-${venc.slice(0, 7)}`,
        tipo: 'recorrente',
        vencimento: venc,
        valor: centavos(c.recorrenteValor),
      });
      venc = noDia(somarMeses(`${venc.slice(0, 8)}01`, 1), c.recorrenteDia);
    }
  }
  const exito = valorDoExito(c.exitoPercentual, liquidacao);
  if (exito !== null)
    ps.push({
      referencia: 'exito',
      tipo: 'exito',
      vencimento:
        c.exitoPrevisao && c.exitoPrevisao > hoje ? c.exitoPrevisao : hoje,
      valor: exito,
    });
  return ps.sort((x, y) => x.vencimento.localeCompare(y.vencimento));
}

/** Parcelas do plano que ainda não foram geradas (pela referência). */
export function parcelasQueFaltam(
  plano: ParcelaHonorariosPlanejada[],
  jaGeradas: Iterable<string>,
): ParcelaHonorariosPlanejada[] {
  const existe = new Set(jaGeradas);
  return plano.filter((p) => !existe.has(p.referencia));
}

/** Valor do contrato antes de gerar parcelas: entrada + parcelas fixas. */
export function valorFixoDoContrato(c: CobrancaContrato): number {
  const entrada = positivo(c.entradaValor) ? c.entradaValor : 0;
  const fixo =
    positivo(c.fixoQtd) && positivo(c.fixoValor) ? c.fixoQtd * c.fixoValor : 0;
  return centavos(entrada + fixo);
}
