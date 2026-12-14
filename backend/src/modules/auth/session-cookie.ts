/*
 * Sessão em cookie protegido.
 *
 * O token de renovação da sessão (refresh) não vai mais para o JavaScript da tela: ele
 * fica num cookie HttpOnly (o navegador guarda e envia, mas nenhum script consegue ler),
 * SameSite=Strict (só é enviado pelo próprio Global Office) e, em produção, Secure
 * (só trafega por HTTPS). O token de acesso, de vida curta, fica só na memória da tela.
 *
 * COOKIE_SECURE=false desliga o Secure (apenas para homologação acessada por http em
 * outro endereço que não seja localhost).
 */
import type { Request, Response, CookieOptions } from 'express';
import type { ConfigService } from '@nestjs/config';

export const REFRESH_COOKIE = 'go_sessao';
const COOKIE_PATH = '/api/v1/auth';
export const REFRESH_DIAS = 30;

function cookieOptions(config: ConfigService): CookieOptions {
  const secure = (config.get<string>('COOKIE_SECURE') ?? 'true').toLowerCase() !== 'false';
  return { httpOnly: true, secure, sameSite: 'strict', path: COOKIE_PATH };
}

export function setRefreshCookie(res: Response, config: ConfigService, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    ...cookieOptions(config),
    maxAge: REFRESH_DIAS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response, config: ConfigService): void {
  res.clearCookie(REFRESH_COOKIE, cookieOptions(config));
}

/** Lê o token de renovação do cookie (sem depender de cookie-parser). */
export function readRefreshCookie(req: Request): string | null {
  const header = req.headers?.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === REFRESH_COOKIE) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim()) || null;
      } catch {
        return null;
      }
    }
  }
  return null;
}
