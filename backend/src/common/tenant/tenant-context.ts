/*
 * TenantContext — guarda, durante uma requisição HTTP, qual cliente (tenant) está ativo.
 *
 * Usa AsyncLocalStorage, então o valor acompanha todo o processamento assíncrono da
 * requisição (guards, services, repositórios, queries) sem precisar ser passado por parâmetro.
 *
 * É lido em cada conexão com o PostgreSQL (tenant-routing.ts) para:
 *   1. escolher o BANCO: cada cliente tem o próprio banco de dados; a Qualidata, o login
 *      e as rotinas agendadas usam o banco central;
 *   2. informar o tenant ao RLS (segunda camada de isolamento dentro de cada banco).
 *
 * Fora de uma requisição (cron, migrations, login) não há contexto e a conexão vai para o
 * banco central em modo "bypass".
 */
import { AsyncLocalStorage } from 'async_hooks';

export interface TenantContextValue {
  /** Tenant ativo. Sempre preenchido para usuários de clientes. */
  tenantId: string | null;
  /**
   * true = a conexão vai para o banco CENTRAL e pode ver dados de todos os tenants
   * (RLS liberado). Usado para a Qualidata (master), rotas públicas e consultas que
   * precisam do cadastro central (clientes, módulos contratados, configurações gerais).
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
  /**
   * Executa `fn` no banco central (cadastro de clientes, módulos contratados,
   * configurações gerais da Qualidata), mesmo dentro da requisição de um cliente.
   */
  runCentral<T>(fn: () => T): T {
    return storage.run(
      { tenantId: storage.getStore()?.tenantId ?? null, bypass: true },
      fn,
    );
  },
  /**
   * Executa `fn` no banco do cliente informado (ex.: a Qualidata criando o usuário
   * gerente de um cliente novo, ou o login procurando o usuário no banco do cliente).
   */
  runInTenant<T>(tenantId: string, fn: () => T): T {
    return storage.run({ tenantId, bypass: false }, fn);
  },
};
