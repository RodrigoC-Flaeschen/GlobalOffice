import { LIMITE_MAXIMO_PESSOAS, limiteDaBusca } from './limite-busca';

describe('limiteDaBusca (consulta de pessoas)', () => {
  it('usa o limite pedido', () => {
    expect(limiteDaBusca('5')).toBe(5);
  });

  it('nunca passa do máximo', () => {
    expect(limiteDaBusca('100000')).toBe(LIMITE_MAXIMO_PESSOAS);
  });

  it('sem limite, ou com valor inválido, usa o máximo (comportamento antigo)', () => {
    expect(limiteDaBusca(undefined)).toBe(LIMITE_MAXIMO_PESSOAS);
    expect(limiteDaBusca('abc')).toBe(LIMITE_MAXIMO_PESSOAS);
    expect(limiteDaBusca('0')).toBe(LIMITE_MAXIMO_PESSOAS);
    expect(limiteDaBusca('-3')).toBe(LIMITE_MAXIMO_PESSOAS);
  });
});
