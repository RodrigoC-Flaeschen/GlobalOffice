import { TenantContext } from 'src/common/tenant';
import { AuthService } from './auth.service';
import { UserEntity } from '../users/entities/user.entity';
import { TenantEntity } from '../tenants/entities/tenant.entity';

/**
 * Nome do cliente mostrado no topo da tela: vem do cadastro central do cliente.
 * Quando o usuário não tem cliente (ou o cliente foi excluído), volta vazio.
 */
type BuscaCliente = (user: Partial<UserEntity>) => Promise<TenantEntity | null>;

function servicoCom(clientes: Partial<TenantEntity>[]) {
  const consultas: { central: boolean }[] = [];
  const tenantRepo = {
    findOne: jest.fn(({ where }: { where: { id: string } }) => {
      consultas.push({ central: TenantContext.current()?.bypass === true });
      return Promise.resolve(clientes.find((c) => c.id === where.id) ?? null);
    }),
  };
  const service = Object.create(AuthService.prototype) as AuthService;
  Object.assign(service, { tenantRepo });
  const buscar = (
    service as unknown as { tenantDoUsuario: BuscaCliente }
  ).tenantDoUsuario.bind(service) as BuscaCliente;
  return { buscar, tenantRepo, consultas };
}

describe('Nome do cliente no topo da tela', () => {
  it('traz o cadastro do cliente do usuário, lendo do banco central', async () => {
    const { buscar, consultas } = servicoCom([
      { id: 't1', nome: 'Escritório Alfa' },
    ]);
    const cliente = await buscar({ tenantId: 't1' });
    expect(cliente?.nome).toBe('Escritório Alfa');
    expect(consultas).toEqual([{ central: true }]);
  });

  it('usuário sem cliente não consulta nada e volta vazio', async () => {
    const { buscar, tenantRepo } = servicoCom([
      { id: 't1', nome: 'Escritório Alfa' },
    ]);
    await expect(buscar({ tenantId: null })).resolves.toBeNull();
    expect(tenantRepo.findOne).not.toHaveBeenCalled();
  });

  it('cliente excluído ou não encontrado volta vazio', async () => {
    const { buscar } = servicoCom([{ id: 't1', nome: 'Escritório Alfa' }]);
    await expect(buscar({ tenantId: 'outro' })).resolves.toBeNull();
  });
});
