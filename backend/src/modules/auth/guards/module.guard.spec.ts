import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ModuleGuard } from './module.guard';
import { TenantModulesService } from '../../tenant-modules/tenant-modules.service';
import { SistemaConfigService } from '../../sistema-config/sistema-config.service';
import {
  MenuItemKeys,
  RequireModule,
} from '../decorators/require-module.decorator';

class FakeController {
  @RequireModule('financeiro')
  financeiro() {}

  @RequireModule('administrativo', 'financeiro', 'juridico')
  compartilhado() {}

  livre() {}

  @RequireModule('juridico')
  @MenuItemKeys('advogados')
  advogados() {}
}

function ctx(handler: keyof FakeController, user: unknown): ExecutionContext {
  return {
    getHandler: () => FakeController.prototype[handler],
    getClass: () => FakeController,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('ModuleGuard', () => {
  const contratados: Record<string, string[]> = {
    'tenant-fin': ['financeiro'],
    'tenant-adm': ['administrativo'],
  };
  const tenantModules = {
    tenantHasAnyModule: jest.fn(async (tenantId: string, codes: string[]) =>
      codes.some((c) => (contratados[tenantId] ?? []).includes(c)),
    ),
  };
  let menuConfig: Record<string, unknown> | null = null;
  const sistemaConfig = { get: jest.fn(() => Promise.resolve(menuConfig)) };
  const guard = new ModuleGuard(
    new Reflector(),
    tenantModules as unknown as TenantModulesService,
    sistemaConfig as unknown as SistemaConfigService,
  );
  const cliente = (tenantId: string | null) => ({
    sub: 'u',
    tenantId,
    isMasterTenant: false,
  });

  beforeEach(() => {
    tenantModules.tenantHasAnyModule.mockClear();
    menuConfig = null;
  });

  it('libera cliente que contratou o módulo', async () => {
    await expect(
      guard.canActivate(ctx('financeiro', cliente('tenant-fin'))),
    ).resolves.toBe(true);
  });

  it('retorna 403 para cliente que não contratou o módulo', async () => {
    await expect(
      guard.canActivate(ctx('financeiro', cliente('tenant-adm'))),
    ).rejects.toThrow(
      new ForbiddenException('Módulo "financeiro" não contratado'),
    );
  });

  it('com vários módulos, basta ter contratado um deles', async () => {
    await expect(
      guard.canActivate(ctx('compartilhado', cliente('tenant-adm'))),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(ctx('compartilhado', cliente('tenant-sem-nada'))),
    ).rejects.toThrow(ForbiddenException);
  });

  it('retorna 403 para usuário sem tenant', async () => {
    await expect(
      guard.canActivate(ctx('financeiro', cliente(null))),
    ).rejects.toThrow(ForbiddenException);
    expect(tenantModules.tenantHasAnyModule).not.toHaveBeenCalled();
  });

  it('Qualidata (master) acessa qualquer módulo', async () => {
    const master = { sub: 'm', tenantId: 'qualidata', isMasterTenant: true };
    await expect(guard.canActivate(ctx('financeiro', master))).resolves.toBe(
      true,
    );
    expect(tenantModules.tenantHasAnyModule).not.toHaveBeenCalled();
  });

  it('rota sem @RequireModule não consulta módulos', async () => {
    await expect(
      guard.canActivate(ctx('livre', cliente('tenant-adm'))),
    ).resolves.toBe(true);
    expect(tenantModules.tenantHasAnyModule).not.toHaveBeenCalled();
  });

  describe('marcações J/F/A do Menu do Sistema', () => {
    const marcar = (sistemas?: string[]) => {
      menuConfig = {
        cadastros: [{ key: 'advogados', label: 'Advogados', sistemas }],
      };
    };

    it('sem configuração salva, vale só o módulo exigido pela rota', async () => {
      await expect(
        guard.canActivate(ctx('advogados', cliente('tenant-fin'))),
      ).rejects.toThrow(ForbiddenException);
    });

    it('item marcado com F libera a tela para quem contratou Financeiro', async () => {
      marcar(['juridico', 'financeiro']);
      await expect(
        guard.canActivate(ctx('advogados', cliente('tenant-fin'))),
      ).resolves.toBe(true);
    });

    it('item marcado só com módulos não contratados continua bloqueado', async () => {
      marcar(['juridico', 'financeiro']);
      await expect(
        guard.canActivate(ctx('advogados', cliente('tenant-adm'))),
      ).rejects.toThrow(ForbiddenException);
    });

    it('item sem marcação não libera nada além do módulo da rota', async () => {
      marcar([]);
      await expect(
        guard.canActivate(ctx('advogados', cliente('tenant-fin'))),
      ).rejects.toThrow(ForbiddenException);
    });

    it('marcação não afeta rotas sem item de menu', async () => {
      menuConfig = {
        cadastros: [{ key: 'financeiro', sistemas: ['administrativo'] }],
      };
      await expect(
        guard.canActivate(ctx('financeiro', cliente('tenant-adm'))),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
