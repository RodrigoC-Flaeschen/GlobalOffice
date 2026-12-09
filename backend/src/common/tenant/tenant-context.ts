/*
 * TenantContext — guarda, durante uma requisição HTTP, qual cliente (tenant) está ativo.
 *
 * Usa AsyncLocalStorage, então o valor acompanha todo o processamento assíncrono da
 * requisição (services, repositórios, queries) sem precisar ser passado por parâmetro.
 *
 * É lido pela camada de RLS (rls-connection.ts) para informar ao PostgreSQL qual tenant
 * pode ser visto em cada conexão. Fora de uma requisição (cron, migrations, login) não há
 * contexto e a conexão roda em modo "bypass" — nesses casos o filtro da aplicação é a
 * única proteção, e o código desses fluxos não atende dados de um cliente específico.
 */
import { AsyncLocalStorage } from 'async_hooks';

export interface TenantContextValue {
  /** Tenant ativo. Sempre preenchido para usuários de clientes. */
  tenantId: string | null;
  /**
   * true = a conexão pode ver dados de todos os tenants (RLS liberado).
   * Usado para a Qualidata (master), que administra todos os clientes.
   */
  bypass: boolean;
}

const storage = new AsyncLocalStorage<TenantContextValue>();

export const TenantContext = {
  run<T>(value: TenantContextValue, fn: () => T): T {
    return storage.run(value, fn);
  },
  current(): TenantContextValue | undefined {
    return storage.getStore();
  },
};
