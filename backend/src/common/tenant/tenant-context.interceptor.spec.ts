import { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of, defer } from 'rxjs';
import { TenantContextInterceptor } from './tenant-context.interceptor';
import { TenantContext } from './tenant-context';

function http(user: unknown): ExecutionContext {
  return {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as any;
}

async function contextoDentroDoHandler(user: unknown) {
  const interceptor = new TenantContextInterceptor();
  const handler = { handle: () => defer(() => of(TenantContext.current())) };
  return lastValueFrom(interceptor.intercept(http(user), handler));
}

describe('TenantContextInterceptor', () => {
  it('cliente: tenant do token, RLS ativo', async () => {
    await expect(
      contextoDentroDoHandler({ tenantId: 't1', isMasterTenant: false }),
    ).resolves.toEqual({
      tenantId: 't1',
      bypass: false,
    });
  });

  it('Qualidata: RLS liberado para administrar os clientes', async () => {
    await expect(
      contextoDentroDoHandler({ tenantId: 'q', isMasterTenant: true }),
    ).resolves.toEqual({
      tenantId: 'q',
      bypass: true,
    });
  });

  it('rota pública: sem tenant', async () => {
    await expect(contextoDentroDoHandler(undefined)).resolves.toEqual({
      tenantId: null,
      bypass: true,
    });
  });
});
