import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TrocaSenhaGuard } from './guards/troca-senha.guard';
import { IS_PUBLIC_KEY, PERMITIR_SEM_TROCAR_SENHA_KEY } from './decorators';
import { problemaNaSenha, SENHA_INICIAL } from './dto/senha.rules';
import { hashToken } from 'src/common/tenant';

function ctx(user: unknown, meta: Record<string, boolean> = {}) {
  const handler = () => undefined;
  Object.entries(meta).forEach(([k, v]) => Reflect.defineMetadata(k, v, handler));
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as any;
}

describe('TrocaSenhaGuard — troca de senha obrigatória', () => {
  const guard = new TrocaSenhaGuard(new Reflector());

  it('bloqueia o sistema enquanto a senha não for trocada', () => {
    expect(() => guard.canActivate(ctx({ sub: 'u', trocarSenha: true }))).toThrow(ForbiddenException);
  });

  it('libera as rotas marcadas (trocar senha, me, sair)', () => {
    expect(guard.canActivate(ctx({ trocarSenha: true }, { [PERMITIR_SEM_TROCAR_SENHA_KEY]: true }))).toBe(true);
  });

  it('libera rotas públicas e usuários sem a obrigação', () => {
    expect(guard.canActivate(ctx(undefined, { [IS_PUBLIC_KEY]: true }))).toBe(true);
    expect(guard.canActivate(ctx({ sub: 'u' }))).toBe(true);
  });
});

describe('Regra da senha nova', () => {
  it('aceita qualquer senha não vazia, sem regra de tamanho ou de letras/números', () => {
    expect(problemaNaSenha('abc12')).toBeNull();
    expect(problemaNaSenha('somenteletras')).toBeNull();
    expect(problemaNaSenha('12345678')).toBeNull();
    expect(problemaNaSenha('1')).toBeNull();
    expect(problemaNaSenha('NovaSenha2026')).toBeNull();
  });

  it('não aceita senha vazia', () => {
    expect(problemaNaSenha('')).not.toBeNull();
    expect(problemaNaSenha(undefined)).not.toBeNull();
  });

  it('não aceita a senha inicial', () => {
    expect(problemaNaSenha(SENHA_INICIAL)).not.toBeNull();
  });
});

describe('Tokens guardados só como impressão digital', () => {
  it('SHA-256 estável e diferente do token', () => {
    const t = '00000000-0000-0000-0000-000000000001.abc';
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t)).toBe(hashToken(t));
    expect(hashToken(t)).not.toContain('abc');
    expect(hashToken(t + 'x')).not.toBe(hashToken(t));
  });
});
