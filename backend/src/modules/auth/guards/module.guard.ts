/*
 * ModuleGuard — bloqueia (403) rotas de módulos que o cliente não contratou.
 * Registrado globalmente via APP_GUARD. Rotas com @RequireModule('codigo', ...) só
 * passam se o tenant do usuário tiver pelo menos um desses módulos ativo em
 * tenant_modules. A consulta é feita no banco a cada requisição, então suspender um
 * módulo tem efeito imediato (não depende do token expirar).
 * Usuários da Qualidata (master) passam direto — eles administram todos os clientes.
 *
 * Rotas com @RequireFeature('recurso') também exigem o recurso ligado no cadastro do
 * cliente (tenant_features), a mesma regra que esconde o item no menu.
 *
 * Marcações J/F/A do "Menu do Sistema": rotas com @MenuItemKeys(...) também são liberadas
 * quando o item do menu genérico ligado a elas está marcado com algum módulo que o cliente
 * contratou. Assim, se o menu mostra o item, a tela funciona. As marcações só ampliam o
 * acesso: sem marcação vale o @RequireModule, e esses cadastros continuam disponíveis
 * como listas de apoio para as telas dos módulos que dependem deles.
 */
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  MENU_ITEM_KEYS,
  REQUIRE_FEATURE_KEY,
  REQUIRE_MODULE_KEY,
} from '../decorators/require-module.decorator';
import { TenantModulesService } from '../../tenant-modules/tenant-modules.service';
import { SistemaConfigService } from '../../sistema-config/sistema-config.service';
import { MENU_SISTEMA_CHAVE, modulosMarcados } from '../../menu/menu-marcacoes';

@Injectable()
export class ModuleGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private tenantModulesService: TenantModulesService,
    private sistemaConfigService: SistemaConfigService,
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
    if (
      !hasModule &&
      !(await this.liberadoPelaMarcacao(context, user.tenantId))
    ) {
      const nomes = required.map((c) => `"${c}"`).join(' ou ');
      throw new ForbiddenException(`Módulo ${nomes} não contratado`);
    }

    const recurso = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRE_FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (
      recurso &&
      !(await this.tenantModulesService.tenantHasFeature(
        (user as { tenantId: string }).tenantId,
        recurso,
      ))
    )
      throw new ForbiddenException(
        `Recurso "${recurso}" não liberado para este cliente`,
      );

    return true;
  }

  /** true se algum item de menu ligado à rota estiver marcado com um módulo contratado. */
  private async liberadoPelaMarcacao(
    context: ExecutionContext,
    tenantId: string,
  ): Promise<boolean> {
    const keys = this.reflector.getAllAndOverride<string[] | undefined>(
      MENU_ITEM_KEYS,
      [context.getHandler(), context.getClass()],
    );
    if (!keys || keys.length === 0) return false;
    const config = await this.sistemaConfigService.get(MENU_SISTEMA_CHAVE);
    const marcados = modulosMarcados(config, keys);
    if (marcados.length === 0) return false;
    return this.tenantModulesService.tenantHasAnyModule(tenantId, marcados);
  }
}
