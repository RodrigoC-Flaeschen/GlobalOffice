/*
 * PermissionGuard — enforces per-resource action permissions on the user's profile.
 * Applied globally via APP_GUARD. Routes decorated with @RequirePermission('resource', 'action')
 * are blocked when the user's profile lacks that permission.
 * Master users, isController users and gerentes sem perfil bypass this check (ver full-access.ts).
 */
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { UsersService } from '../../users/users.service';
import { hasFullAccess } from '../full-access';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<{ resource: string | string[]; action: string }>(
      REQUIRE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) return false;
    if (hasFullAccess(user)) return true;

    if (!user.perfilId) {
      throw new ForbiddenException('Perfil de acesso não configurado');
    }

    const hasPermission = await this.usersService.checkPermission(
      user.perfilId,
      required.resource,
      required.action as 'view' | 'create' | 'edit' | 'delete',
    );

    if (!hasPermission) {
      throw new ForbiddenException(`Permissão negada: ${required.action} em ${required.resource}`);
    }

    return true;
  }
}
