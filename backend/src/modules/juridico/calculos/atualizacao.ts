/*
 * Atualização monetária (Jurídico › Cálculos): corrige parcelas e despesas por um índice
 * mensal, soma juros de mora simples, multa e honorários e monta o quadro resumo.
 * Funções puras, cobertas por atualizacao.spec.ts.
 *
 * Regras:
 *   correção   valor × produto dos fatores mensais do índice, do mês de início (a data da
 *              parcela ou o "início da correção", o que for mais tarde) até o mês anterior
 *              ao da atualização. Mês sem índice publicado conta como fator 1 e é avisado.
 *   juros      simples, pro rata dia (mês de 30 dias), sobre o valor corrigido, da data da
 *              parcela ou do "início dos juros" (o que for mais tarde) até a atualização.
 *              Sobre as despesas só quando "juros sobre parcelas + despesas".
 *   multa      % sobre o total corrigido, ou sobre o corrigido + juros.
 *   honorários % sobre corrigido + juros + multa.
 */
export type TipoLancamento = 'parcela' | 'despesa';
export type JurosSobre = 'parcelas' | 'parcelas-despesas';
export type MultaSobre = 'corrigido' | 'corrigido-juros';

export interface LancamentoCalculo {
  data: string;
  valor: number;
  titulo?: string | null;
  tipo: TipoLancamento;
}

export interface ParametrosCalculo {
  dataAtualizacao: string;
  inicioCorrecao?: string | null;
  jurosMes?: number | null;
  jurosSobre?: JurosSobre | null;
  inicioJuros?: string | null;
  multa?: number | null;
  multaSobre?: MultaSobre | null;
  honorarios?: number | null;
}

/** Fator de cada mês ("AAAA-MM" → 1 + percentual/100). */
export type FatoresMensais = Map<string, number>;

export interface LinhaQuadro {
  principal: number;
  corrigido: number;
  juros: number;
  multa: number;
  honorarios: number;
  total: number;
}

export interface ResultadoCalculo {
  lancamentos: (LancamentoCalculo & {
    fator: number;
    corrigido: number;
    diasJuros: number;
    juros: number;
    total: number;
  })[];
  quadro: { valores: LinhaQuadro; despesas: LinhaQuadro; totais: LinhaQuadro };
  /** Meses do período sem índice publicado (contados como fator 1). */
  mesesSemIndice: string[];
}

export const centavos = (v: number) =>
  Math.round(v * 100 + Number.EPSILON) / 100;
const mes = (iso: string) => iso.slice(0, 7);
const maisTarde = (a: string, b?: string | null) => (b && b > a ? b : a);

/** Meses "AAAA-MM" de `de` (incluso) até `ate` (excluso). */
export function mesesEntre(de: string, ate: string): string[] {
  const meses: string[] = [];
  let [a, m] = mes(de).split('-').map(Number);
  const fim = mes(ate);
  for (;;) {
    const atual = `${a}-${String(m).padStart(2, '0')}`;
    if (atual >= fim) return meses;
    meses.push(atual);
    if (++m > 12) {
      m = 1;
      a++;
    }
  }
}

/** Dias corridos entre duas datas AAAA-MM-DD (0 se `ate` não for depois). */
export function diasEntre(de: string, ate: string): number {
  const dias =
    (Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) /
    86_400_000;
  return Math.max(0, Math.round(dias));
}

export function calcularAtualizacao(
  lancamentos: LancamentoCalculo[],
  p: ParametrosCalculo,
  fatores: FatoresMensais | null,
): ResultadoCalculo {
  const semIndice = new Set<string>();
  const linhas = lancamentos.map((l) => {
    let fator = 1;
    if (fatores)
      for (const m of mesesEntre(
        maisTarde(l.data, p.inicioCorrecao),
        p.dataAtualizacao,
      )) {
        const f = fatores.get(m);
        if (f === undefined) semIndice.add(m);
        else fator *= f;
      }
    const corrigido = centavos(l.valor * fator);
    const temJuros =
      !!p.jurosMes &&
      (l.tipo === 'parcela' || p.jurosSobre === 'parcelas-despesas');
    const diasJuros = temJuros
      ? diasEntre(maisTarde(l.data, p.inicioJuros), p.dataAtualizacao)
      : 0;
    const juros = centavos(
      corrigido * ((p.jurosMes ?? 0) / 100) * (diasJuros / 30),
    );
    return {
      ...l,
      fator: Math.round(fator * 1e8) / 1e8,
      corrigido,
      diasJuros,
      juros,
      total: centavos(corrigido + juros),
    };
  });

  const linhaQuadro = (tipo: TipoLancamento): LinhaQuadro => {
    const doTipo = linhas.filter((l) => l.tipo === tipo);
    const soma = (k: 'valor' | 'corrigido' | 'juros') =>
      centavos(doTipo.reduce((s, l) => s + l[k], 0));
    const principal = soma('valor');
    const corrigido = soma('corrigido');
    const juros = soma('juros');
    const baseMulta =
      p.multaSobre === 'corrigido-juros' ? corrigido + juros : corrigido;
    const multa = centavos(baseMulta * ((p.multa ?? 0) / 100));
    const honorarios = centavos(
      (corrigido + juros + multa) * ((p.honorarios ?? 0) / 100),
    );
    return {
      principal,
      corrigido,
      juros,
      multa,
      honorarios,
      total: centavos(corrigido + juros + multa + honorarios),
    };
  };
  const valores = linhaQuadro('parcela');
  const despesas = linhaQuadro('despesa');
  const totais = Object.fromEntries(
    (Object.keys(valores) as (keyof LinhaQuadro)[]).map((k) => [
      k,
      centavos(valores[k] + despesas[k]),
    ]),
  ) as unknown as LinhaQuadro;

  return {
    lancamentos: linhas,
    quadro: { valores, despesas, totais },
    mesesSemIndice: [...semIndice].sort(),
  };
}
