/*
 * TenantContextInterceptor — abre o TenantContext para cada requisição autenticada.
 *
 * Roda depois dos guards (JwtAuthGuard já preencheu request.user):
 *   - usuário de cliente  → tenantId do token, RLS ativo (só enxerga o próprio tenant)
 *   - usuário Qualidata   → tenantId da Qualidata, RLS liberado (administra os clientes)
 *   - rota pública        → sem tenant, RLS liberado (login, refresh, reset de senha)
 */
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { TenantContext, TenantContextValue } from './tenant-context';

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const user = context.switchToHttp().getRequest()?.user;

    const value: TenantContextValue = user
      ? user.isMasterTenant
        ? { tenantId: user.tenantId ?? null, bypass: true }
        : { tenantId: user.tenantId ?? null, bypass: false }
      : { tenantId: null, bypass: true };

    return new Observable((subscriber) =>
      TenantContext.run(value, () => {
        const sub = next.handle().subscribe(subscriber);
        return () => sub.unsubscribe();
      }),
    );
  }
}
