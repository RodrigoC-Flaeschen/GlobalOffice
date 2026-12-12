/*
 * Banco de dados de cada cliente.
 *
 * O banco central guarda o cadastro dos clientes (tenants), os módulos contratados e os
 * dados da Qualidata. Cada cliente tem o próprio banco, cujo nome fica em tenants.db_name.
 * Enquanto db_name estiver vazio, o cliente ainda usa o banco central (clientes antigos
 * que não passaram pelo comando de migração).
 *
 * TenantConnectionRouter é usado pela camada de conexão (rls-connection.ts): para cada
 * conexão pedida dentro do contexto de um cliente, devolve uma conexão do pool do banco
 * desse cliente.
 */
import { Pool, PoolClient } from 'pg';
import {
  ConnectionRouter,
  ObtainedConnection,
  RlsSettings,
} from './rls-connection';

/** Prefixo dos bancos de clientes. */
export const TENANT_DB_PREFIX = 'go_';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Nome do banco de um cliente: go_<uuid sem traços>. */
export function tenantDatabaseName(tenantId: string): string {
  if (!UUID_RE.test(tenantId)) {
    throw new Error(`Identificador de cliente inválido: ${tenantId}`);
  }
  return `${TENANT_DB_PREFIX}${tenantId.replace(/-/g, '').toLowerCase()}`;
}

/** Só aceita nomes gerados por tenantDatabaseName (evita SQL com nome arbitrário). */
export function isValidTenantDatabaseName(name: string): boolean {
  return /^go_[0-9a-f]{32}$/.test(name);
}

export interface PgCredentials {
  host: string;
  port: number;
  user: string;
  password: string;
}

/** Consulta o nome do banco do cliente no banco central. */
export type DbNameLookup = (tenantId: string) => Promise<string | null>;

const CACHE_TTL_MS = 30_000;

/**
 * Guarda, por alguns segundos, qual banco pertence a cada cliente, para não consultar o
 * banco central a cada conexão.
 */
export class TenantDatabaseRegistry {
  private readonly cache = new Map<string, { db: string | null; at: number }>();

  constructor(
    private readonly lookup: DbNameLookup,
    private readonly ttlMs = CACHE_TTL_MS,
  ) {}

  async resolve(tenantId: string): Promise<string | null> {
    const hit = this.cache.get(tenantId);
    if (hit && Date.now() - hit.at < this.ttlMs) return hit.db;
    const db = await this.lookup(tenantId);
    if (db !== null && !isValidTenantDatabaseName(db)) {
      throw new Error(`Banco do cliente com nome inválido: ${db}`);
    }
    this.cache.set(tenantId, { db, at: Date.now() });
    return db;
  }

  /** Esquece o banco do cliente (chamado quando o banco é criado ou trocado). */
  invalidate(tenantId?: string): void {
    if (tenantId) this.cache.delete(tenantId);
    else this.cache.clear();
  }
}

/**
 * Entrega conexões do banco do cliente ativo. Conexões de Qualidata, login, cron e de
 * clientes ainda sem banco próprio seguem para o banco central (retorna null).
 */
export class TenantConnectionRouter implements ConnectionRouter {
  private readonly pools = new Map<string, Pool>();

  constructor(
    private readonly registry: TenantDatabaseRegistry,
    private readonly credentials: PgCredentials,
    private readonly poolMax = 5,
  ) {}

  async obtain(settings: RlsSettings): Promise<ObtainedConnection | null> {
    if (settings.bypass === 'on' || !settings.tenantId) return null;
    const db = await this.registry.resolve(settings.tenantId);
    if (!db) return null;
    const client: PoolClient = await this.poolFor(db).connect();
    return [
      client as unknown as ObtainedConnection[0],
      (err?: unknown) => client.release(err as Error | boolean | undefined),
    ];
  }

  poolFor(db: string): Pool {
    let pool = this.pools.get(db);
    if (!pool) {
      pool = new Pool({
        ...this.credentials,
        database: db,
        max: this.poolMax,
        idleTimeoutMillis: 30_000,
      });
      pool.on('error', () => undefined);
      this.pools.set(db, pool);
    }
    return pool;
  }

  async close(): Promise<void> {
    const pools = [...this.pools.values()];
    this.pools.clear();
    await Promise.all(pools.map((p) => p.end().catch(() => undefined)));
  }
}
