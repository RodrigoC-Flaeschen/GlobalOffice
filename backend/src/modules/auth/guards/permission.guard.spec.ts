/*
 * PermissionGuard e a regra "vale qualquer uma das telas" (checkPermission):
 * quem tem acesso total passa, usuário sem perfil é barrado com mensagem clara,
 * e com mais de uma tela basta uma delas liberar a ação.
 */
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { In } from 'typeorm';
import { PermissionGuard } from './permission.guard';
import {
  RequirePermission,
  TELA_DA_TABELA,
} from '../decorators/require-permission.decorator';
import { UsersService } from '../../users/users.service';

class FakeController {
  @RequirePermission('foros-cadastro', 'delete')
  excluir() {}

  @RequirePermission(['acordos-cadastro', 'devedores-cadastro'], 'create')
  registrarAcordo() {}

  @RequirePermission(TELA_DA_TABELA, 'create')
  incluirNaTabela() {}

  livre() {}
}

type Linha = {
  profileId: number;
  moduleCode: string;
  canView?: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
};

/** checkPermission de verdade, lendo de uma matriz em memória. */
function servico(matriz: Linha[]) {
  const find = jest.fn(
    ({
      where,
    }: {
      where: { profileId: number; moduleCode: ReturnType<typeof In> };
    }) =>
      Promise.resolve(
        matriz.filter(
          (l) =>
            l.profileId === where.profileId &&
            (where.moduleCode.value as string[]).includes(l.moduleCode),
        ),
      ),
  );
  const svc = Object.assign(Object.create(UsersService.prototype) as object, {
    permissionRepo: { find },
  }) as unknown as UsersService;
  return { svc, find };
}

function ctx(
  handler: keyof FakeController,
  user: unknown,
  params: Record<string, string> = {},
): ExecutionContext {
  return {
    getHandler: () => FakeController.prototype[handler],
    getClass: () => FakeController,
    switchToHttp: () => ({ getRequest: () => ({ user, params }) }),
  } as unknown as ExecutionContext;
}

const operador = (perfilId: number | null) => ({
  userType: 'operador',
  perfilId,
  isMasterTenant: false,
  isController: false,
});

describe('PermissionGuard', () => {
  const matriz: Linha[] = [
    {
      profileId: 1,
      moduleCode: 'foros-cadastro',
      canView: true,
      canDelete: true,
    },
    { profileId: 2, moduleCode: 'foros-cadastro', canView: true },
    {
      profileId: 2,
      moduleCode: 'devedores-cadastro',
      canView: true,
      canCreate: true,
    },
    { profileId: 3, moduleCode: 'acordos-cadastro', canView: true },
    { profileId: 3, moduleCode: 'areas', canView: true, canCreate: true },
  ];
  const guard = new PermissionGuard(new Reflector(), servico(matriz).svc);

  it('rota sem @RequirePermission fica livre', async () => {
    await expect(guard.canActivate(ctx('livre', operador(null)))).resolves.toBe(
      true,
    );
  });

  it('Qualidata, controller e gerente sem perfil têm acesso total', async () => {
    for (const user of [
      { isMasterTenant: true, perfilId: 2 },
      { isController: true, perfilId: 2 },
      { userType: 'gerente', perfilId: null },
    ])
      await expect(guard.canActivate(ctx('excluir', user))).resolves.toBe(true);
  });

  it('gerente com perfil segue o perfil', async () => {
    await expect(
      guard.canActivate(ctx('excluir', { userType: 'gerente', perfilId: 2 })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('usuário sem perfil é barrado com mensagem clara', async () => {
    await expect(
      guard.canActivate(ctx('excluir', operador(null))),
    ).rejects.toThrow('Perfil de acesso não configurado');
  });

  it('perfil com a ação passa; sem a ação recebe 403 em português', async () => {
    await expect(guard.canActivate(ctx('excluir', operador(1)))).resolves.toBe(
      true,
    );
    await expect(
      guard.canActivate(ctx('excluir', operador(2))),
    ).rejects.toThrow('Seu perfil de acesso não permite excluir nesta tela');
  });

  it('com duas telas, basta uma liberar a ação', async () => {
    await expect(
      guard.canActivate(ctx('registrarAcordo', operador(2))),
    ).resolves.toBe(true); // devedores libera
    await expect(
      guard.canActivate(ctx('registrarAcordo', operador(3))),
    ).rejects.toThrow(ForbiddenException); // nenhuma libera
    await expect(
      guard.canActivate(ctx('registrarAcordo', operador(1))),
    ).rejects.toThrow(ForbiddenException); // sem linha na matriz
  });

  it('tabela auxiliar: a tela vem do tipo na URL', async () => {
    await expect(
      guard.canActivate(ctx('incluirNaTabela', operador(3), { tipo: 'areas' })),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(ctx('incluirNaTabela', operador(3), { tipo: 'cfop' })),
    ).rejects.toThrow(ForbiddenException);
    // Tabela sem tela no menu (uso interno) não depende do perfil.
    await expect(
      guard.canActivate(
        ctx('incluirNaTabela', operador(3), { tipo: 'nao-existe' }),
      ),
    ).resolves.toBe(true);
  });
});

describe('UsersService.checkPermission', () => {
  it('aceita uma tela só ou uma lista, e consulta só o perfil pedido', async () => {
    const { svc: s, find } = servico([
      { profileId: 7, moduleCode: 'receitas-lancamento', canCreate: true },
      { profileId: 8, moduleCode: 'receitas-lancamento', canEdit: true },
    ]);
    await expect(
      s.checkPermission(7, 'receitas-lancamento', 'create'),
    ).resolves.toBe(true);
    await expect(
      s.checkPermission(7, 'receitas-lancamento', 'edit'),
    ).resolves.toBe(false);
    await expect(
      s.checkPermission(
        7,
        ['despesas-lancamento', 'receitas-lancamento'],
        'create',
      ),
    ).resolves.toBe(true);
    await expect(
      s.checkPermission(7, ['despesas-lancamento'], 'create'),
    ).resolves.toBe(false);
    expect(find).toHaveBeenLastCalledWith({
      where: { profileId: 7, moduleCode: In(['despesas-lancamento']) },
    });
  });
});
