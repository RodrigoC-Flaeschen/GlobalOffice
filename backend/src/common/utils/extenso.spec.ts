import { inteiroPorExtenso, valorPorExtenso } from './extenso';

describe('valor por extenso', () => {
  it.each([
    [0, 'zero'],
    [1, 'um'],
    [15, 'quinze'],
    [21, 'vinte e um'],
    [100, 'cem'],
    [101, 'cento e um'],
    [999, 'novecentos e noventa e nove'],
    [1000, 'mil'],
    [1001, 'mil e um'],
    [1100, 'mil e cem'],
    [1234, 'mil duzentos e trinta e quatro'],
    [2000000, 'dois milhões'],
    [1000500, 'um milhão e quinhentos'],
  ])('%i → %s', (n, texto) => expect(inteiroPorExtenso(n)).toBe(texto));

  it('reais e centavos', () => {
    expect(valorPorExtenso(350.75)).toBe(
      'trezentos e cinquenta reais e setenta e cinco centavos',
    );
    expect(valorPorExtenso(1)).toBe('um real');
    expect(valorPorExtenso(0.01)).toBe('um centavo');
    expect(valorPorExtenso(1000000)).toBe('um milhão de reais');
    expect(valorPorExtenso(0)).toBe('zero real');
  });
});
