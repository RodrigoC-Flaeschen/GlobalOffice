import { formatarPasta } from './formatar-pasta';

describe('formatarPasta', () => {
  it('junta o prefixo e completa o número com zeros', () => {
    expect(formatarPasta('PJ-', 42, 5)).toBe('PJ-00042');
  });

  it('funciona sem prefixo', () => {
    expect(formatarPasta('', 7, 3)).toBe('007');
    expect(formatarPasta(null, 7, 3)).toBe('007');
  });

  it('não corta número maior que o tamanho', () => {
    expect(formatarPasta('A', 12345, 3)).toBe('A12345');
  });
});
