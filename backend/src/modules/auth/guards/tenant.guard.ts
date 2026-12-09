/*
 * TenantGuard — defesa em profundidade para garantir que usuários não-master
 * estejam vinculados a um tenantId antes de acessar recursos protegidos.
 * Não é APP_GUARD — deve ser aplicado explicitamente quando necessário.
 */
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) return false;
    if (user.isMasterTenant) return true; // Qualidata não precisa de tenant

    if (!user.tenantId) {
      throw new ForbiddenException('Usuário não vinculado a nenhum cliente');
    }

    return true;
  }
}
