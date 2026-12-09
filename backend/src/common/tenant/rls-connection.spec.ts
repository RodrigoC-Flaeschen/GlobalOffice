import { installRlsConnectionHook, currentRlsSettings } from './rls-connection';
import { TenantContext } from './tenant-context';

function fakeDataSource() {
  const client = { query: jest.fn().mockResolvedValue([]) };
  const release = jest.fn();
  const driver: Record<string, unknown> = {
    obtainMasterConnection: jest.fn().mockResolvedValue([client, release]),
    obtainSlaveConnection: jest.fn().mockResolvedValue([client, release]),
  };
  return {
    ds: { driver, options: { type: 'postgres' } } as any,
    driver,
    client,
  };
}

describe('RLS: variáveis de sessão por conexão', () => {
  it('sem contexto (login, cron) a conexão roda em bypass', () => {
    expect(currentRlsSettings()).toEqual({ tenantId: '', bypass: 'on' });
  });

  it('cliente: informa o tenant e desliga o bypass', () => {
    TenantContext.run({ tenantId: 't1', bypass: false }, () => {
      expect(currentRlsSettings()).toEqual({ tenantId: 't1', bypass: 'off' });
    });
  });

  it('cliente sem tenant: bypass desligado e tenant vazio (não enxerga nada)', () => {
    TenantContext.run({ tenantId: null, bypass: false }, () => {
      expect(currentRlsSettings()).toEqual({ tenantId: '', bypass: 'off' });
    });
  });

  it('aplica set_config só quando a conexão muda de tenant', async () => {
    const { ds, driver, client } = fakeDataSource();
    installRlsConnectionHook(ds);
    const obtain = driver.obtainMasterConnection as () => Promise<unknown>;

    await TenantContext.run({ tenantId: 't1', bypass: false }, () => obtain());
    await TenantContext.run({ tenantId: 't1', bypass: false }, () => obtain());
    expect(client.query).toHaveBeenCalledTimes(1);
    expect(client.query).toHaveBeenLastCalledWith(
      expect.stringContaining('set_config'),
      ['t1', 'off'],
    );

    await TenantContext.run({ tenantId: 't2', bypass: false }, () => obtain());
    expect(client.query).toHaveBeenCalledTimes(2);
    expect(client.query).toHaveBeenLastCalledWith(expect.any(String), [
      't2',
      'off',
    ]);

    await obtain(); // fora de requisição
    expect(client.query).toHaveBeenLastCalledWith(expect.any(String), [
      '',
      'on',
    ]);
  });

  it('não instala duas vezes', async () => {
    const { ds, driver, client } = fakeDataSource();
    installRlsConnectionHook(ds);
    installRlsConnectionHook(ds);
    await TenantContext.run({ tenantId: 't1', bypass: false }, () =>
      (driver.obtainMasterConnection as () => Promise<unknown>)(),
    );
    expect(client.query).toHaveBeenCalledTimes(1);
  });
});
