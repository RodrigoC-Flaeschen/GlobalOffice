import {
  parcelasDoContrato,
  parcelasQueFaltam,
  valorDoExito,
  valorFixoDoContrato,
} from './regras';

const HOJE = '2027-01-10';

describe('Contratos de honorários — parcelas', () => {
  it('cobrança fixa: entrada e parcelas mensais a partir do 1º vencimento', () => {
    const ps = parcelasDoContrato(
      {
        entradaValor: 1000,
        entradaVencimento: '2027-01-15',
        fixoQtd: 3,
        fixoValor: 500,
        fixoPrimeiroVencimento: '2027-01-31',
      },
      null,
      HOJE,
    );
    expect(ps.map((p) => [p.referencia, p.vencimento, p.valor])).toEqual([
      ['entrada', '2027-01-15', 1000],
      ['fixa-1', '2027-01-31', 500],
      ['fixa-2', '2027-02-28', 500],
      ['fixa-3', '2027-03-31', 500],
    ]);
  });

  it('cobrança recorrente: uma por mês no dia escolhido, dentro da vigência', () => {
    const ps = parcelasDoContrato(
      {
        recorrenteDia: 31,
        recorrenteValor: 300,
        recorrenteDe: '2027-01-10',
        recorrenteAte: '2027-04-15',
      },
      null,
      HOJE,
    );
    expect(ps.map((p) => p.vencimento)).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
    expect(ps[0].referencia).toBe('recorrente-2027-01');
  });

  it('cobrança recorrente: dia já passado no mês inicial começa no mês seguinte', () => {
    const ps = parcelasDoContrato(
      {
        recorrenteDia: 5,
        recorrenteValor: 300,
        recorrenteDe: '2027-01-10',
        recorrenteAte: '2027-03-05',
      },
      null,
      HOJE,
    );
    expect(ps.map((p) => p.vencimento)).toEqual(['2027-02-05', '2027-03-05']);
  });

  it('cobrança recorrente sem data final: gera até 12 meses à frente de hoje', () => {
    const ps = parcelasDoContrato(
      { recorrenteDia: 10, recorrenteValor: 100, recorrenteDe: '2027-01-01' },
      null,
      HOJE,
    );
    expect(ps).toHaveLength(13);
    expect(ps[12].vencimento).toBe('2028-01-10');
  });

  it('percentual no sucesso: só com valor da liquidação; vence na previsão ou hoje', () => {
    expect(
      parcelasDoContrato({ exitoPercentual: 20 }, null, HOJE),
    ).toHaveLength(0);
    const [p] = parcelasDoContrato(
      { exitoPercentual: 20, exitoPrevisao: '2026-12-01' },
      12345.67,
      HOJE,
    );
    expect(p).toEqual({
      referencia: 'exito',
      tipo: 'exito',
      vencimento: HOJE,
      valor: 2469.13,
    });
    expect(valorDoExito(30, 1000)).toBe(300);
    expect(valorDoExito(0, 1000)).toBeNull();
  });

  it('gerar de novo só acrescenta o que falta', () => {
    const plano = parcelasDoContrato(
      { fixoQtd: 3, fixoValor: 100, fixoPrimeiroVencimento: '2027-02-01' },
      null,
      HOJE,
    );
    expect(
      parcelasQueFaltam(plano, ['fixa-1', 'fixa-2']).map((p) => p.referencia),
    ).toEqual(['fixa-3']);
  });

  it('valor do contrato: entrada + parcelas fixas', () => {
    expect(
      valorFixoDoContrato({
        entradaValor: 1000,
        fixoQtd: 10,
        fixoValor: 250.5,
      }),
    ).toBe(3505);
    expect(valorFixoDoContrato({})).toBe(0);
  });
});
