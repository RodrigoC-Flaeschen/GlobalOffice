import {
  mesmasParcelas,
  parcelasDoAcordo,
  saldoDosLancamentos,
  situacaoParcelamento,
  somarMeses,
  totalDasParcelas,
} from './regras';

describe('regras do financeiro do processo', () => {
  it('soma meses e ajusta o fim do mês', () => {
    expect(somarMeses('2027-01-15', 1)).toBe('2027-02-15');
    expect(somarMeses('2027-01-31', 1)).toBe('2027-02-28');
    expect(somarMeses('2028-01-31', 1)).toBe('2028-02-29');
    expect(somarMeses('2026-11-30', 3)).toBe('2027-02-28');
    expect(somarMeses('2026-12-10', 0)).toBe('2026-12-10');
  });

  it('gera a entrada e os parcelamentos em ordem de vencimento', () => {
    const ps = parcelasDoAcordo({
      entradaData: '2027-01-05',
      entradaValor: 1000,
      parcelamentos: [
        { qtd: 2, valor: 500, primeiroVencimento: '2027-02-10' },
        { qtd: 1, valor: 250.555, primeiroVencimento: '2027-01-20' },
      ],
    });
    expect(ps).toEqual([
      {
        numero: 1,
        vencimento: '2027-01-05',
        valor: 1000,
        descricao: 'Entrada',
      },
      {
        numero: 2,
        vencimento: '2027-01-20',
        valor: 250.56,
        descricao: 'Parcela',
      },
      { numero: 3, vencimento: '2027-02-10', valor: 500, descricao: 'Parcela' },
      { numero: 4, vencimento: '2027-03-10', valor: 500, descricao: 'Parcela' },
    ]);
    expect(totalDasParcelas(ps)).toBe(2250.56);
  });

  it('ignora parcelamento incompleto e entrada sem data', () => {
    expect(
      parcelasDoAcordo({
        entradaValor: 300,
        parcelamentos: [
          { qtd: 0, valor: 100, primeiroVencimento: '2027-01-01' },
          { qtd: 3, valor: 0, primeiroVencimento: '2027-01-01' },
          { qtd: 3, valor: 10, primeiroVencimento: '' },
        ],
      }),
    ).toEqual([]);
  });

  it('compara parcelas por data e valor', () => {
    const a = [{ vencimento: '2027-01-01', valor: 10 }];
    expect(mesmasParcelas(a, [{ vencimento: '2027-01-01', valor: 10.0 }])).toBe(
      true,
    );
    expect(mesmasParcelas(a, [{ vencimento: '2027-01-02', valor: 10 }])).toBe(
      false,
    );
    expect(mesmasParcelas(a, [])).toBe(false);
  });

  it('diz a situação do parcelamento', () => {
    const hoje = '2027-02-01';
    expect(situacaoParcelamento([], hoje)).toBe('Sem parcelas');
    expect(
      situacaoParcelamento([{ vencimento: '2027-01-01', paga: true }], hoje),
    ).toBe('Quitado');
    expect(
      situacaoParcelamento(
        [
          { vencimento: '2027-01-01', paga: true },
          { vencimento: '2027-01-31', paga: false },
        ],
        hoje,
      ),
    ).toBe('Em atraso');
    expect(
      situacaoParcelamento([{ vencimento: '2027-02-01', paga: false }], hoje),
    ).toBe('Em aberto');
  });

  it('calcula o saldo realizado linha a linha e os totais', () => {
    const { linhas, totais } = saldoDosLancamentos([
      { tipo: 'D', valorPrevisto: 100, valorRealizado: 90 },
      { tipo: 'C', valorPrevisto: 500, valorRealizado: 500.1 },
      { tipo: 'D', valorPrevisto: 50, valorRealizado: null },
    ]);
    expect(linhas.map((l) => l.saldo)).toEqual([-90, 410.1, 410.1]);
    expect(totais).toEqual({
      debitoPrevisto: 150,
      creditoPrevisto: 500,
      debitoRealizado: 90,
      creditoRealizado: 500.1,
      saldo: 410.1,
    });
  });
});
