import {
  decryptSecret,
  encryptSecret,
  isMaskedSecret,
  maskSecret,
  nextSecretValue,
  resetSecretKeyCache,
} from './secret-box';

describe('senhas de integração criptografadas', () => {
  beforeEach(() => {
    process.env.DATA_SECRET_KEY = 'chave-de-teste-dos-dados-com-32-caracteres';
    resetSecretKeyCache();
  });

  it('grava criptografado e lê de volta', () => {
    const enc = encryptSecret('minha-senha-smtp');
    expect(enc.startsWith('enc:v1:')).toBe(true);
    expect(enc).not.toContain('minha-senha-smtp');
    expect(decryptSecret(enc)).toBe('minha-senha-smtp');
  });

  it('lê valores antigos em texto puro', () => {
    expect(decryptSecret('senha-antiga')).toBe('senha-antiga');
  });

  it('com outra chave não revela o valor', () => {
    const enc = encryptSecret('segredo');
    process.env.DATA_SECRET_KEY = 'outra-chave-totalmente-diferente-1234567890';
    resetSecretKeyCache();
    expect(decryptSecret(enc)).toBe('');
  });

  it('mascara para a tela e mantém o valor quando a tela devolve a máscara', () => {
    const m = maskSecret('sk-abcdefghijklmnop1234');
    expect(m.endsWith('1234')).toBe(true);
    expect(m).not.toContain('abcdef');
    expect(isMaskedSecret(m)).toBe(true);
    expect(nextSecretValue(m, 'atual')).toBe('atual');
    expect(nextSecretValue(undefined, 'atual')).toBe('atual');
    expect(nextSecretValue('', 'atual')).toBe('');
    expect(nextSecretValue('nova', 'atual')).toBe('nova');
  });
});
