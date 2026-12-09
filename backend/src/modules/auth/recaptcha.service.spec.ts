import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RecaptchaService, RECAPTCHA_MSG_FALTANDO, RECAPTCHA_MSG_INVALIDO } from './recaptcha.service';

const make = (secret?: string) =>
  new RecaptchaService({ get: () => secret } as unknown as ConfigService);

describe('RecaptchaService (Não sou um robô)', () => {
  const realFetch = global.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('sem chave secreta configurada, não confere nada', async () => {
    await expect(make('').verify(undefined)).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('com chave, recusa login sem o captcha marcado', async () => {
    await expect(make('segredo').verify(undefined)).rejects.toThrow(RECAPTCHA_MSG_FALTANDO);
    await expect(make('segredo').verify('  ')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('aceita quando o Google confirma', async () => {
    fetchMock.mockResolvedValue({ json: async () => ({ success: true }) });
    await expect(make('segredo').verify('tok')).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/recaptcha/api/siteverify');
    const sent = new URLSearchParams(init.body.toString());
    expect(sent.get('secret')).toBe('segredo');
    expect(sent.get('response')).toBe('tok');
  });

  it('recusa quando o Google nega', async () => {
    fetchMock.mockResolvedValue({ json: async () => ({ success: false, 'error-codes': ['invalid-input-response'] }) });
    await expect(make('segredo').verify('tok')).rejects.toThrow(RECAPTCHA_MSG_INVALIDO);
  });

  it('recusa quando o Google devolve resposta inválida', async () => {
    fetchMock.mockResolvedValue({ json: async () => { throw new SyntaxError('bad json'); } });
    await expect(make('segredo').verify('tok')).rejects.toThrow(RECAPTCHA_MSG_INVALIDO);
  });

  it('recusa quando o Google não responde (falha fechada)', async () => {
    fetchMock.mockRejectedValue(new Error('timeout'));
    await expect(make('segredo').verify('tok')).rejects.toThrow(RECAPTCHA_MSG_INVALIDO);
  });
});
