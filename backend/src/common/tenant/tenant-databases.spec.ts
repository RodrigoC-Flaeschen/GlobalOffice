import {
  BANCO_CENTRAL,
  TenantConnectionRouter,
  TenantDatabaseRegistry,
  isLegacyTenantDatabaseName,
  isValidTenantDatabaseName,
  tenantDatabaseName,
} from './tenant-databases';
import { installRlsConnectionHook } from './rls-connection';
import { TenantContext } from './tenant-context';
import { runForToken, tenantOfToken, withTenantPrefix } from './tenant-tokens';
import { tenantContextFromToken } from './tenant-context.middleware';
import { JwtService } from '@nestjs/jwt';

const T1 = '00000000-0000-4000-a000-000000000001';
const T2 = '00000000-0000-4000-a000-000000000002';

describe('Banco por cliente: nome do banco', () => {
  it('gera GlobalOffice_ + número sequencial com 3 dígitos', () => {
    expect(tenantDatabaseName(1)).toBe('GlobalOffice_001');
    expect(tenantDatabaseName(9)).toBe('GlobalOffice_009');
    expect(tenantDatabaseName('42')).toBe('GlobalOffice_042');
    expect(tenantDatabaseName(1234)).toBe('GlobalOffice_1234');
    expect(isValidTenantDatabaseName(tenantDatabaseName(9))).toBe(true);
  });

  it('recusa número que não é inteiro positivo (evita SQL com nome arbitrário)', () => {
    expect(() => tenantDatabaseName('x"; DROP DATABASE y; --')).toThrow();
    expect(() => tenantDatabaseName(0)).toThrow();
    expect(() => tenantDatabaseName(-1)).toThrow();
    expect(() => tenantDatabaseName(1.5)).toThrow();
    expect(isValidTenantDatabaseName('globaloffice')).toBe(false);
    expect(isValidTenantDatabaseName('GlobalOffice_1')).toBe(false);
    expect(isValidTenantDatabaseName('GlobalOffice_001; DROP')).toBe(false);
    expect(isValidTenantDatabaseName('go_abc')).toBe(false);
  });

  it('ainda reconhece o nome antigo (go_<uuid>) para poder renomear', () => {
    const antigo = 'go_0000000000004000a000000000000001';
    expect(isValidTenantDatabaseName(antigo)).toBe(true);
    expect(isLegacyTenantDatabaseName(antigo)).toBe(true);
    expect(isLegacyTenantDatabaseName('GlobalOffice_001')).toBe(false);
  });
});

describe('Banco por cliente: registro com cache', () => {
  it('consulta o banco central uma vez e reaproveita', async () => {
    const lookup = jest.fn().mockResolvedValue(tenantDatabaseName(1));
    const reg = new TenantDatabaseRegistry(lookup, 60_000);
    await reg.resolve(T1);
    await reg.resolve(T1);
    expect(lookup).toHaveBeenCalledTimes(1);
    reg.invalidate(T1);
    await reg.resolve(T1);
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it('recusa nome de banco fora do padrão vindo do cadastro', async () => {
    const reg = new TenantDatabaseRegistry(async () => 'postgres');
    await expect(reg.resolve(T1)).rejects.toThrow();
  });
});

describe('Banco por cliente: escolha da conexão', () => {
  function fakeRouter(dbByTenant: Record<string, string | null>) {
    const reg = new TenantDatabaseRegistry(async (id) => dbByTenant[id] ?? null);
    const router = new TenantConnectionRouter(reg, {
      host: 'h',
      port: 1,
      user: 'u',
      password: 'p',
    });
    const client = { query: jest.fn().mockResolvedValue([]), release: jest.fn() };
    const connect = jest.fn().mockResolvedValue(client);
    const pools: string[] = [];
    jest.spyOn(router, 'poolFor').mockImplementation((db: string) => {
      pools.push(db);
      return { connect } as any;
    });
    return { router, pools, client };
  }

  it('Qualidata, login e cron (bypass) usam o banco central', async () => {
    const { router } = fakeRouter({ [T1]: tenantDatabaseName(1) });
    expect(await router.obtain({ tenantId: T1, bypass: 'on' })).toBeNull();
    expect(await router.obtain({ tenantId: '', bypass: 'off' })).toBeNull();
  });

  it('Qualidata dentro do próprio contexto (login, renovação) usa o banco central', async () => {
    const { router, pools } = fakeRouter({ [T1]: BANCO_CENTRAL });
    expect(await router.obtain({ tenantId: T1, bypass: 'off' })).toBeNull();
    expect(pools).toEqual([]);
  });

  it('cliente com banco próprio usa o banco dele', async () => {
    const { router, pools } = fakeRouter({
      [T1]: tenantDatabaseName(1),
      [T2]: tenantDatabaseName(2),
    });
    await router.obtain({ tenantId: T1, bypass: 'off' });
    await router.obtain({ tenantId: T2, bypass: 'off' });
    expect(pools).toEqual([tenantDatabaseName(1), tenantDatabaseName(2)]);
  });

  it('cliente sem banco próprio é recusado (nunca usa o banco central)', async () => {
    const { router, pools } = fakeRouter({});
    await expect(
      router.obtain({ tenantId: T1, bypass: 'off' }),
    ).rejects.toThrow('O banco de dados deste cliente ainda não foi criado');
    expect(pools).toEqual([]);
  });

  it('a camada de conexão usa o roteador e aplica o RLS na conexão do cliente', async () => {
    const { router, client } = fakeRouter({ [T1]: tenantDatabaseName(1) });
    const centralClient = { query: jest.fn().mockResolvedValue([]) };
    const driver: Record<string, unknown> = {
      obtainMasterConnection: jest.fn().mockResolvedValue([centralClient, jest.fn()]),
    };
    installRlsConnectionHook({ driver, options: { type: 'postgres' } } as any, router);
    const obtain = driver.obtainMasterConnection as () => Promise<[unknown]>;

    const [c1] = await TenantContext.runInTenant(T1, () => obtain());
    expect(c1).toBe(client);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('set_config'), [T1, 'off']);

    const [c2] = await TenantContext.runCentral(() => obtain());
    expect(c2).toBe(centralClient);
  });
});

describe('Banco por cliente: tokens com o cliente no começo', () => {
  it('prefixa e lê o cliente', () => {
    const token = withTenantPrefix(T1, 'abc');
    expect(token).toBe(`${T1}.abc`);
    expect(tenantOfToken(token)).toBe(T1);
    expect(tenantOfToken('abc')).toBeNull();
    expect(tenantOfToken('naoeuuid.abc')).toBeNull();
    expect(withTenantPrefix(null, 'abc')).toBe('abc');
  });

  it('procura o token no banco do cliente (ou no central, sem prefixo)', () => {
    expect(runForToken(`${T1}.x`, () => TenantContext.current())).toEqual({
      tenantId: T1,
      bypass: false,
    });
    expect(runForToken('x', () => TenantContext.current()?.bypass)).toBe(true);
  });
});

describe('Banco por cliente: contexto aberto antes dos guards', () => {
  const jwt = new JwtService({ secret: 'segredo-de-teste' });

  it('token de cliente abre o contexto do cliente', () => {
    const token = jwt.sign({ sub: 'u', tenantId: T1, isMasterTenant: false });
    expect(tenantContextFromToken(jwt, `Bearer ${token}`)).toEqual({
      tenantId: T1,
      bypass: false,
    });
  });

  it('token da Qualidata vai para o banco central', () => {
    const token = jwt.sign({ sub: 'u', tenantId: T2, isMasterTenant: true });
    expect(tenantContextFromToken(jwt, `Bearer ${token}`).bypass).toBe(true);
  });

  it('token falso ou ausente não abre contexto de cliente', () => {
    const forjado = new JwtService({ secret: 'outro' }).sign({ tenantId: T1 });
    expect(tenantContextFromToken(jwt, `Bearer ${forjado}`)).toEqual({
      tenantId: null,
      bypass: true,
    });
    expect(tenantContextFromToken(jwt, undefined).tenantId).toBeNull();
  });
});
