import { cpfValido, soNumeros } from './cpf';

describe('cpfValido', () => {
  it('aceita CPF correto, com ou sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('52998224725')).toBe(true);
  });

  it('recusa dígito errado, tamanho errado e números repetidos', () => {
    expect(cpfValido('529.982.247-24')).toBe(false);
    expect(cpfValido('5299822472')).toBe(false);
    expect(cpfValido('111.111.111-11')).toBe(false);
    expect(cpfValido('')).toBe(false);
    expect(cpfValido(null)).toBe(false);
  });

  it('soNumeros tira a máscara', () => {
    expect(soNumeros('529.982.247-25')).toBe('52998224725');
    expect(soNumeros(undefined)).toBe('');
  });
});
