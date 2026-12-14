import { assertHostSmtpPermitido, enderecoBloqueado } from './smtp-host';

describe('Testar SMTP: endereços e portas', () => {
  it('bloqueia o próprio servidor e o endereço de metadados da nuvem', () => {
    expect(enderecoBloqueado('127.0.0.1')).toBe(true);
    expect(enderecoBloqueado('169.254.169.254')).toBe(true);
    expect(enderecoBloqueado('::1')).toBe(true);
    expect(enderecoBloqueado('::ffff:127.0.0.1')).toBe(true);
    expect(enderecoBloqueado('203.0.113.10')).toBe(false);
  });

  it('recusa portas que não são de e-mail (ex.: 5432 do banco)', async () => {
    await expect(assertHostSmtpPermitido('203.0.113.10', 5432)).rejects.toThrow(/Porta/);
  });

  it('recusa localhost', async () => {
    await expect(assertHostSmtpPermitido('127.0.0.1', 587)).rejects.toThrow();
  });

  it('aceita servidor público em porta de e-mail', async () => {
    await expect(assertHostSmtpPermitido('203.0.113.10', 587)).resolves.toBeUndefined();
  });
});
