/* Tipos e funções da Atualização monetária (Jurídico › Cálculos). */
export const BASE_CALCULOS = "/v1/juridico/calculos";

export type TipoLancamento = "parcela" | "despesa";

export interface Lancamento {
  data: string;
  valor: number;
  titulo: string | null;
  tipo: TipoLancamento;
}

export interface IndiceDisponivel {
  indice: string;
  /** "AAAA-MM" */
  ultimoMes: string | null;
}

export interface ParametrosCalculo {
  dataAtualizacao: string;
  indice: string | null;
  inicioCorrecao: string | null;
  jurosMes: number | null;
  jurosSobre: "parcelas" | "parcelas-despesas";
  inicioJuros: string | null;
  multa: number | null;
  multaSobre: "corrigido" | "corrigido-juros";
  honorarios: number | null;
  clienteId: number | null;
  processoId: number | null;
}

export interface LinhaQuadro {
  principal: number;
  corrigido: number;
  juros: number;
  multa: number;
  honorarios: number;
  total: number;
}

export interface ResultadoCalculo {
  lancamentos: (Lancamento & { fator: number; corrigido: number; diasJuros: number; juros: number; total: number })[];
  quadro: { valores: LinhaQuadro; despesas: LinhaQuadro; totais: LinhaQuadro };
  mesesSemIndice: string[];
  cabecalho: { cliente: string | null; processo: string | null; foro: string | null; autor: string | null; reu: string | null };
  indice: { nome: string; ultimoMes: string | null } | null;
  dataAtualizacao: string;
}

export interface CalculoSalvo extends Partial<ParametrosCalculo> {
  id: number;
  referencia: string;
  lancamentos: Lancamento[];
  cabecalho: ResultadoCalculo["cabecalho"];
}

export interface CalculoNaLista {
  id: number;
  referencia: string;
  cliente: string | null;
  processo: string | null;
  atualizadoEm: string;
}

/** "AAAA-MM" → "MM/AAAA". */
export const mesAno = (m: string | null | undefined) => (m ? `${m.slice(5, 7)}/${m.slice(0, 4)}` : "—");

/** Soma meses a uma data "AAAA-MM-DD"; num mês mais curto fica no último dia (31/01 + 1 → 28/02). */
export function somarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

/** Gera `qtd` lançamentos mensais a partir do primeiro; o título ganha "1/3", "2/3"... */
export function gerarLancamentos(base: Lancamento, qtd: number): Lancamento[] {
  if (qtd <= 1) return [base];
  return Array.from({ length: qtd }, (_, i) => ({
    ...base,
    data: somarMeses(base.data, i),
    titulo: `${base.titulo ? `${base.titulo} ` : ""}${i + 1}/${qtd}`,
  }));
}

/** "1,5" → 1.5; vazio → null; inválido → NaN. */
export const percentualParaServidor = (v: string) => (v.trim() ? Number(v.trim().replace(",", ".")) : null);
export const percentualParaTela = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));
