/*
 * Banco de dados de cada cliente.
 *
 * O banco central guarda o cadastro dos clientes (tenants), os módulos contratados e os
 * dados da Qualidata. Cada cliente tem o próprio banco, cujo nome fica em tenants.db_name.
 * Dados de cliente nunca ficam no banco central: cliente sem banco próprio recebe erro
 * (o comando dist/scripts/bancos-clientes.js cria o banco que faltar).
 *
 * TenantConnectionRouter é usado pela camada de conexão (rls-connection.ts): para cada
 * conexão pedida dentro do contexto de um cliente, devolve uma conexão do pool do banco
 * desse cliente.
 */
import { ServiceUnavailableException } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import {
  ConnectionRouter,
  ObtainedConnection,
  RlsSettings,
} from './rls-connection';

/** Prefixo dos bancos de clientes. */
export const TENANT_DB_PREFIX = 'GlobalOffice_';

/** Nome dos bancos criados antes do padrão GlobalOffice_001 (go_<uuid sem traços>). */
const LEGACY_DB_RE = /^go_[0-9a-f]{32}$/;
const DB_RE = /^GlobalOffice_[0-9]{3,}$/;

/**
 * Nome do banco de um cliente: GlobalOffice_ + número sequencial do banco (numeração
 * própria, começa em 1) com pelo menos 3 dígitos. Ex.: 1 → GlobalOffice_001;
 * 1234 → GlobalOffice_1234.
 */
export function tenantDatabaseName(codigo: number | string): string {
  const n = typeof codigo === 'string' ? codigo.trim() : String(codigo);
  if (!/^[0-9]+$/.test(n) || Number(n) < 1) {
    throw new Error(`Número de banco de cliente inválido: ${codigo}`);
  }
  return `${TENANT_DB_PREFIX}${String(Number(n)).padStart(3, '0')}`;
}

/**
 * Só aceita nomes no padrão dos bancos de clientes (evita SQL com nome arbitrário).
 * O padrão antigo (go_<uuid>) ainda é aceito para o comando de atualização conseguir
 * renomear os bancos que já existem.
 */
export function isValidTenantDatabaseName(name: string): boolean {
  return DB_RE.test(name) || LEGACY_DB_RE.test(name);
}

/** Banco com o nome antigo (go_<uuid>), que precisa ser renomeado. */
export function isLegacyTenantDatabaseName(name: string): boolean {
  return LEGACY_DB_RE.test(name);
}

export interface PgCredentials {
  host: string;
  port: number;
  user: string;
  password: string;
}

/** Rota da Qualidata: os dados dela ficam no banco central. */
export const BANCO_CENTRAL = 'central';

/**
 * Consulta no banco central para onde vão as conexões do cliente: o nome do banco dele,
 * BANCO_CENTRAL (Qualidata) ou null (cliente ainda sem banco próprio).
 */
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
    if (db !== null && db !== BANCO_CENTRAL && !isValidTenantDatabaseName(db)) {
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
 * Entrega conexões do banco do cliente ativo. Conexões da Qualidata, login e cron seguem
 * para o banco central (retorna null). Cliente sem banco próprio é recusado, para que os
 * dados dele nunca sejam lidos ou gravados no banco central.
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
    if (db === BANCO_CENTRAL) return null;
    if (!db) {
      throw new ServiceUnavailableException(
        'O banco de dados deste cliente ainda não foi criado. Avise o suporte da Qualidata.',
      );
    }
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
