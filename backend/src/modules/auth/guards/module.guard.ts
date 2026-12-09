/*
 * ModuleGuard — bloqueia (403) rotas de módulos que o cliente não contratou.
 * Registrado globalmente via APP_GUARD. Rotas com @RequireModule('codigo', ...) só
 * passam se o tenant do usuário tiver pelo menos um desses módulos ativo em
 * tenant_modules. A consulta é feita no banco a cada requisição, então suspender um
 * módulo tem efeito imediato (não depende do token expirar).
 * Usuários da Qualidata (master) passam direto — eles administram todos os clientes.
 */
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_MODULE_KEY } from '../decorators/require-module.decorator';
import { TenantModulesService } from '../../tenant-modules/tenant-modules.service';

@Injectable()
export class ModuleGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private tenantModulesService: TenantModulesService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const raw = this.reflector.getAllAndOverride<string | string[] | undefined>(
      REQUIRE_MODULE_KEY,
      [context.getHandler(), context.getClass()],
    );
    const required = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
    if (required.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) return false;
    if (user.isMasterTenant) return true;
    if (!user.tenantId)
      throw new ForbiddenException('Usuário não vinculado a nenhum cliente');

    const hasModule = await this.tenantModulesService.tenantHasAnyModule(
      user.tenantId,
      required,
    );
    if (!hasModule) {
      const nomes = required.map((c) => `"${c}"`).join(' ou ');
      throw new ForbiddenException(`Módulo ${nomes} não contratado`);
    }

    return true;
  }
}
