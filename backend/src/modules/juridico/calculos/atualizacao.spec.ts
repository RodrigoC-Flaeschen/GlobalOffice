import {
  calcularAtualizacao,
  diasEntre,
  mesesEntre,
  type FatoresMensais,
} from './atualizacao';

/** Índice de 1% ao mês em 2026. */
const umPorCento: FatoresMensais = new Map(
  Array.from({ length: 12 }, (_, i) => [
    `2026-${String(i + 1).padStart(2, '0')}`,
    1.01,
  ]),
);

describe('atualização monetária', () => {
  it('meses do período: do mês de início até o anterior ao da atualização', () => {
    expect(mesesEntre('2025-11-20', '2026-02-10')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
    ]);
    expect(mesesEntre('2026-03-01', '2026-03-31')).toEqual([]);
    expect(mesesEntre('2026-05-01', '2026-03-01')).toEqual([]);
  });

  it('dias corridos', () => {
    expect(diasEntre('2026-01-01', '2026-01-31')).toBe(30);
    expect(diasEntre('2026-02-01', '2026-01-01')).toBe(0);
  });

  it('corrige pelo produto dos fatores mensais', () => {
    const r = calcularAtualizacao(
      [{ data: '2026-01-15', valor: 1000, tipo: 'parcela' }],
      { dataAtualizacao: '2026-04-10' },
      umPorCento,
    );
    // janeiro, fevereiro e março
    expect(r.lancamentos[0].fator).toBeCloseTo(1.030301, 6);
    expect(r.lancamentos[0].corrigido).toBe(1030.3);
    expect(r.quadro.totais.total).toBe(1030.3);
    expect(r.mesesSemIndice).toEqual([]);
  });

  it('o início da correção posterior à parcela encurta o período', () => {
    const r = calcularAtualizacao(
      [{ data: '2026-01-15', valor: 1000, tipo: 'parcela' }],
      { dataAtualizacao: '2026-04-10', inicioCorrecao: '2026-03-01' },
      umPorCento,
    );
    expect(r.lancamentos[0].corrigido).toBe(1010);
  });

  it('mês sem índice conta como 1 e é avisado', () => {
    const r = calcularAtualizacao(
      [{ data: '2026-11-01', valor: 100, tipo: 'parcela' }],
      { dataAtualizacao: '2027-02-01' },
      umPorCento,
    );
    expect(r.lancamentos[0].corrigido).toBe(102.01);
    expect(r.mesesSemIndice).toEqual(['2027-01']);
  });

  it('sem índice escolhido, não corrige', () => {
    const r = calcularAtualizacao(
      [{ data: '2020-01-01', valor: 500, tipo: 'parcela' }],
      { dataAtualizacao: '2026-01-01' },
      null,
    );
    expect(r.lancamentos[0].corrigido).toBe(500);
  });

  it('juros simples pro rata dia sobre o corrigido, só nas parcelas por padrão', () => {
    const r = calcularAtualizacao(
      [
        { data: '2026-01-01', valor: 1000, tipo: 'parcela' },
        { data: '2026-01-01', valor: 200, tipo: 'despesa' },
      ],
      { dataAtualizacao: '2026-03-02', jurosMes: 1 },
      null,
    );
    // 60 dias = 2 meses de 1%
    expect(r.lancamentos[0].diasJuros).toBe(60);
    expect(r.lancamentos[0].juros).toBe(20);
    expect(r.lancamentos[1].juros).toBe(0);

    const comDespesas = calcularAtualizacao(
      [{ data: '2026-01-01', valor: 200, tipo: 'despesa' }],
      {
        dataAtualizacao: '2026-03-02',
        jurosMes: 1,
        jurosSobre: 'parcelas-despesas',
        inicioJuros: '2026-02-01',
      },
      null,
    );
    // juros só desde 01/02: 29 dias
    expect(comDespesas.lancamentos[0].juros).toBe(1.93);
  });

  it('multa e honorários no quadro resumo, por coluna', () => {
    const r = calcularAtualizacao(
      [
        { data: '2026-01-01', valor: 1000, tipo: 'parcela' },
        { data: '2026-01-01', valor: 100, tipo: 'despesa' },
      ],
      {
        dataAtualizacao: '2026-03-02',
        jurosMes: 1,
        multa: 2,
        multaSobre: 'corrigido-juros',
        honorarios: 10,
      },
      null,
    );
    expect(r.quadro.valores).toEqual({
      principal: 1000,
      corrigido: 1000,
      juros: 20,
      multa: 20.4,
      honorarios: 104.04,
      total: 1144.44,
    });
    expect(r.quadro.despesas).toEqual({
      principal: 100,
      corrigido: 100,
      juros: 0,
      multa: 2,
      honorarios: 10.2,
      total: 112.2,
    });
    expect(r.quadro.totais.total).toBe(1256.64);
  });

  it('multa só sobre o corrigido', () => {
    const r = calcularAtualizacao(
      [{ data: '2026-01-01', valor: 1000, tipo: 'parcela' }],
      { dataAtualizacao: '2026-03-02', jurosMes: 1, multa: 2 },
      null,
    );
    expect(r.quadro.valores.multa).toBe(20);
  });
});
