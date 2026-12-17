/*
 * PermissionGuard — enforces per-resource action permissions on the user's profile.
 * Applied globally via APP_GUARD. Routes decorated with @RequirePermission('resource', 'action')
 * are blocked when the user's profile lacks that permission.
 * Master users, isController users and gerentes sem perfil bypass this check (ver full-access.ts).
 */
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_PERMISSION_KEY, TELA_DA_TABELA } from '../decorators/require-permission.decorator';
import { telasDaTabela } from '../../menu/menu.service';
import { UsersService } from '../../users/users.service';
import { hasFullAccess } from '../full-access';

const VERBO: Record<string, string> = {
  view: 'ver',
  create: 'incluir',
  edit: 'alterar',
  delete: 'excluir',
};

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

    let resource = required.resource;
    if (resource === TELA_DA_TABELA) {
      resource = telasDaTabela(String(request.params?.tipo ?? ''));
      // Tabela sem tela no menu (uso interno ou só da Qualidata): segue sem conferir o perfil.
      if (resource.length === 0) return true;
    }

    const hasPermission = await this.usersService.checkPermission(
      user.perfilId,
      resource,
      required.action as 'view' | 'create' | 'edit' | 'delete',
    );

    if (!hasPermission) {
      throw new ForbiddenException(
        `Seu perfil de acesso não permite ${VERBO[required.action] ?? required.action} nesta tela. Peça ao administrador para liberar em Perfis.`,
      );
    }

    return true;
  }
}
