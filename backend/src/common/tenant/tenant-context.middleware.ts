/*
 * Abre o contexto do cliente ANTES dos guards.
 *
 * Os guards (permissões, perfis) já consultam o banco, e com um banco por cliente eles
 * precisam saber de qual cliente é a requisição. O TenantContextInterceptor só roda
 * depois dos guards, então este middleware lê o token (com verificação da assinatura) e
 * abre o mesmo contexto que o interceptor abriria. Token ausente ou inválido = sem
 * cliente (banco central); o JwtAuthGuard recusa a requisição depois, se ela exigir login.
 */
import { JwtService } from '@nestjs/jwt';
import { TenantContext, TenantContextValue } from './tenant-context';

type Req = { headers?: Record<string, string | string[] | undefined> };

export function tenantContextFromToken(
  jwt: JwtService,
  authorization: string | undefined,
): TenantContextValue {
  const match = /^Bearer\s+(.+)$/i.exec(authorization ?? '');
  if (!match) return { tenantId: null, bypass: true };
  try {
    const payload = jwt.verify<{
      tenantId?: string | null;
      isMasterTenant?: boolean;
    }>(match[1]);
    return {
      tenantId: payload.tenantId ?? null,
      bypass: !!payload.isMasterTenant,
    };
  } catch {
    return { tenantId: null, bypass: true };
  }
}

export function tenantContextMiddleware(secret: string) {
  const jwt = new JwtService({ secret });
  return (req: Req, _res: unknown, next: () => void) => {
    const header = req.headers?.authorization;
    const value = tenantContextFromToken(
      jwt,
      Array.isArray(header) ? header[0] : header,
    );
    TenantContext.run(value, next);
  };
}
