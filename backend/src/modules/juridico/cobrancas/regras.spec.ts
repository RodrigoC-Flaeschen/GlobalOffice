import {
  COMPETENCIA,
  competenciaDo,
  lancamentosDaPlanilha,
  totalDaDivida,
  limitePrescricaoPadrao,
  tipoDoAcordo,
} from './regras';

describe('regras do Cadastro de devedores', () => {
  it('soma a dívida sem erro de centavos', () => {
    expect(
      totalDaDivida([{ valor: '0.10' }, { valor: 0.2 }, { valor: '100.05' }]),
    ).toBe(100.35);
    expect(totalDaDivida([])).toBe(0);
  });

  it('confere a competência (mês/ano)', () => {
    expect(COMPETENCIA.test('2025-03')).toBe(true);
    expect(COMPETENCIA.test('2025-13')).toBe(false);
    expect(COMPETENCIA.test('03/2025')).toBe(false);
  });

  it('usa o mês do vencimento quando falta a competência', () => {
    expect(competenciaDo('2025-04-10')).toBe('2025-04');
  });

  it('monta a planilha em ordem de vencimento, com a competência no título', () => {
    expect(
      lancamentosDaPlanilha([
        { competencia: null, vencimento: '2025-05-10', valor: '200.00' },
        { competencia: '2025-03', vencimento: '2025-04-10', valor: 150.5 },
      ]),
    ).toEqual([
      {
        tipo: 'parcela',
        data: '2025-04-10',
        valor: 150.5,
        titulo: 'Competência 03/2025',
      },
      {
        tipo: 'parcela',
        data: '2025-05-10',
        valor: 200,
        titulo: 'Competência 05/2025',
      },
    ]);
  });
});

describe('limitePrescricaoPadrao', () => {
  it('volta cinco anos a partir da data de referência', () => {
    expect(limitePrescricaoPadrao('2026-12-16')).toBe('2021-12-16');
  });
  it('29/02 vira 28/02 quando o ano de destino não é bissexto', () => {
    expect(limitePrescricaoPadrao('2028-02-29')).toBe('2023-02-28');
    expect(limitePrescricaoPadrao('2029-02-28')).toBe('2024-02-28');
  });
});

describe('tipoDoAcordo', () => {
  it('um pagamento é à vista; mais de um é parcelado', () => {
    expect(tipoDoAcordo(0)).toBe('vista');
    expect(tipoDoAcordo(1)).toBe('vista');
    expect(tipoDoAcordo(4)).toBe('parcelado');
  });
});
