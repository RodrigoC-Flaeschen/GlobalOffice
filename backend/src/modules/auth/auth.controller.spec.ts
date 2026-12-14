import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RecaptchaService } from './recaptcha.service';
import { REFRESH_COOKIE } from './session-cookie';

function fakeRes() {
  return { cookie: jest.fn(), clearCookie: jest.fn() } as any;
}
const config = { get: jest.fn(() => undefined) } as unknown as ConfigService;

describe('AuthController.login — "Não sou um robô"', () => {
  const dto = { cnpj: '11222333000181', login: 'gerente', password: 'x', recaptchaToken: 'tok' };

  it('confere o captcha antes de olhar usuário e senha', async () => {
    const ordem: string[] = [];
    const recaptcha = { verify: jest.fn(async () => { ordem.push('captcha'); }) };
    const auth = { login: jest.fn(async () => { ordem.push('login'); return { ok: true }; }) };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha as unknown as RecaptchaService, config);

    await expect(ctrl.login(dto, fakeRes())).resolves.toEqual({ ok: true });
    expect(recaptcha.verify).toHaveBeenCalledWith('tok');
    expect(ordem).toEqual(['captcha', 'login']);
  });

  it('captcha recusado: não chega a consultar o usuário (não revela se existe)', async () => {
    const recaptcha = { verify: jest.fn().mockRejectedValue(new UnauthorizedException('robô')) };
    const auth = { login: jest.fn() };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha as unknown as RecaptchaService, config);

    await expect(ctrl.login(dto, fakeRes())).rejects.toBeInstanceOf(UnauthorizedException);
    expect(auth.login).not.toHaveBeenCalled();
  });
});

describe('AuthController — sessão em cookie protegido', () => {
  const recaptcha = { verify: jest.fn() } as unknown as RecaptchaService;

  it('login põe o token de renovação num cookie HttpOnly/SameSite=Strict/Secure e tira do corpo', async () => {
    const auth = { login: jest.fn(async () => ({ accessToken: 'a', refreshToken: 'r', user: { id: 1 } })) };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha, config);
    const res = fakeRes();

    const body = await ctrl.login({ cnpj: '1', login: 'x', password: 'y' } as any, res);

    expect(body).toEqual({ accessToken: 'a', user: { id: 1 } });
    expect(body).not.toHaveProperty('refreshToken');
    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_COOKIE,
      'r',
      expect.objectContaining({ httpOnly: true, sameSite: 'strict', secure: true, path: '/api/v1/auth' }),
    );
  });

  it('login com 2FA pendente não cria cookie', async () => {
    const auth = { login: jest.fn(async () => ({ requires2FA: true, twoFAToken: 't' })) };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha, config);
    const res = fakeRes();
    await expect(ctrl.login({} as any, res)).resolves.toEqual({ requires2FA: true, twoFAToken: 't' });
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('refresh lê o token do cookie', async () => {
    const auth = { refresh: jest.fn(async () => ({ accessToken: 'novo' })) };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha, config);
    const req = { headers: { cookie: `outro=1; ${REFRESH_COOKIE}=abc.def` } } as any;
    await expect(ctrl.refresh({}, req)).resolves.toEqual({ accessToken: 'novo' });
    expect(auth.refresh).toHaveBeenCalledWith('abc.def');
  });

  it('refresh sem cookie nem token: 401', async () => {
    const ctrl = new AuthController({} as AuthService, recaptcha, config);
    await expect(ctrl.refresh({}, { headers: {} } as any)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('logout encerra a sessão do cookie e apaga o cookie', async () => {
    const auth = { logout: jest.fn() };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha, config);
    const res = fakeRes();
    await ctrl.logout({}, { headers: { cookie: `${REFRESH_COOKIE}=xyz` } } as any, res);
    expect(auth.logout).toHaveBeenCalledWith('xyz');
    expect(res.clearCookie).toHaveBeenCalledWith(REFRESH_COOKIE, expect.objectContaining({ httpOnly: true }));
  });

  it('COOKIE_SECURE=false desliga só o Secure', async () => {
    const cfg = { get: jest.fn((k: string) => (k === 'COOKIE_SECURE' ? 'false' : undefined)) } as unknown as ConfigService;
    const auth = { login: jest.fn(async () => ({ accessToken: 'a', refreshToken: 'r' })) };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha, cfg);
    const res = fakeRes();
    await ctrl.login({} as any, res);
    expect(res.cookie).toHaveBeenCalledWith(REFRESH_COOKIE, 'r', expect.objectContaining({ secure: false, httpOnly: true }));
  });
});
