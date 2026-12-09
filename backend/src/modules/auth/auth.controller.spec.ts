import { UnauthorizedException } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RecaptchaService } from './recaptcha.service';

describe('AuthController.login — "Não sou um robô"', () => {
  const dto = { cnpj: '11222333000181', login: 'gerente', password: 'x', recaptchaToken: 'tok' };

  it('confere o captcha antes de olhar usuário e senha', async () => {
    const ordem: string[] = [];
    const recaptcha = { verify: jest.fn(async () => { ordem.push('captcha'); }) };
    const auth = { login: jest.fn(async () => { ordem.push('login'); return { ok: true }; }) };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha as unknown as RecaptchaService);

    await expect(ctrl.login(dto)).resolves.toEqual({ ok: true });
    expect(recaptcha.verify).toHaveBeenCalledWith('tok');
    expect(ordem).toEqual(['captcha', 'login']);
  });

  it('captcha recusado: não chega a consultar o usuário (não revela se existe)', async () => {
    const recaptcha = { verify: jest.fn().mockRejectedValue(new UnauthorizedException('robô')) };
    const auth = { login: jest.fn() };
    const ctrl = new AuthController(auth as unknown as AuthService, recaptcha as unknown as RecaptchaService);

    await expect(ctrl.login(dto)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(auth.login).not.toHaveBeenCalled();
  });
});
