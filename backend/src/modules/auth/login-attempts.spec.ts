import { LoginAttempts, MAX_FALHAS, BLOQUEIO_MS } from './login-attempts';

describe('bloqueio por senhas erradas', () => {
  it(`bloqueia depois de ${MAX_FALHAS} erros e libera depois do tempo`, () => {
    let t = 1_000_000;
    const la = new LoginAttempts(() => t);
    const k = LoginAttempts.chave('cliente', 'Maria');
    for (let i = 0; i < MAX_FALHAS - 1; i++) la.registrarFalha(k);
    expect(() => la.assertLiberado(k)).not.toThrow();
    la.registrarFalha(k);
    expect(() => la.assertLiberado(k)).toThrow(/Muitas tentativas/);
    t += BLOQUEIO_MS + 1;
    expect(() => la.assertLiberado(k)).not.toThrow();
  });

  it('acerto zera os erros', () => {
    const la = new LoginAttempts();
    const k = LoginAttempts.chave('cliente', 'joao');
    for (let i = 0; i < MAX_FALHAS - 1; i++) la.registrarFalha(k);
    la.registrarSucesso(k);
    la.registrarFalha(k);
    expect(() => la.assertLiberado(k)).not.toThrow();
  });

  it('login não diferencia maiúsculas', () => {
    expect(LoginAttempts.chave('c', ' Maria ')).toBe(LoginAttempts.chave('c', 'maria'));
  });
});
