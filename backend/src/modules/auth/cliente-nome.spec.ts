import { TenantContext } from 'src/common/tenant';
import { AuthService } from './auth.service';
import { TenantEntity } from '../tenants/entities/tenant.entity';

/**
 * Nome do cliente mostrado no topo da tela: vem do cadastro central do cliente do banco
 * em uso (o cliente do token). Sem cliente (ou cliente excluído), volta vazio.
 */
type BuscaCliente = () => Promise<TenantEntity | null>;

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
  it('traz o cadastro do cliente em uso, lendo do banco central', async () => {
    const { buscar, consultas } = servicoCom([
      { id: 't1', nome: 'Escritório Alfa' },
    ]);
    const cliente = await TenantContext.runInTenant('t1', () => buscar());
    expect(cliente?.nome).toBe('Escritório Alfa');
    expect(consultas).toEqual([{ central: true }]);
  });

  it('sem cliente em uso não consulta nada e volta vazio', async () => {
    const { buscar, tenantRepo } = servicoCom([
      { id: 't1', nome: 'Escritório Alfa' },
    ]);
    await expect(buscar()).resolves.toBeNull();
    expect(tenantRepo.findOne).not.toHaveBeenCalled();
  });

  it('cliente excluído ou não encontrado volta vazio', async () => {
    const { buscar } = servicoCom([{ id: 't1', nome: 'Escritório Alfa' }]);
    await expect(
      TenantContext.runInTenant('outro', () => buscar()),
    ).resolves.toBeNull();
  });
});
