/*
 * TenantDatabaseService — ponto único da API para o banco de cada cliente.
 *
 *  - liga a escolha de banco por cliente nas conexões do TypeORM (TenantConnectionRouter);
 *  - cria o banco de um cliente novo (cadastro feito pelo perfil master);
 *  - mantém no banco do cliente a cópia do cadastro dele e dos módulos contratados;
 *  - repassa aos bancos de clientes os catálogos globais alterados pela Qualidata.
 *
 * BANCO_POR_CLIENTE=0 desliga tudo isso (todos os clientes ficam no banco central).
 */
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { installRlsConnectionHook } from './rls-connection';
import {
  TenantConnectionRouter,
  TenantDatabaseRegistry,
} from './tenant-databases';
import { TenantDatabaseProvisioner } from './tenant-database.provisioner';
import { MASTER_CNPJ } from './tenant-scope';

@Injectable()
export class TenantDatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(TenantDatabaseService.name);
  readonly enabled: boolean;
  readonly registry: TenantDatabaseRegistry;
  private readonly router: TenantConnectionRouter;
  private readonly provisioner: TenantDatabaseProvisioner;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    config: ConfigService,
  ) {
    this.enabled = config.get<string>('BANCO_POR_CLIENTE', '1') !== '0';

    const host = config.get<string>('POSTGRES_HOST', 'localhost');
    const port = Number(config.get('POSTGRES_PORT', 5432));
    const appUser = config.get<string>('POSTGRES_USER', 'postgres');
    const appPassword = config.get<string>('POSTGRES_PASSWORD', 'postgres');

    this.registry = new TenantDatabaseRegistry((tenantId) =>
      this.lookupDbName(tenantId),
    );
    this.router = new TenantConnectionRouter(this.registry, {
      host,
      port,
      user: appUser,
      password: appPassword,
    });
    this.provisioner = new TenantDatabaseProvisioner({
      admin: {
        host,
        port,
        user:
          config.get<string>('TENANT_DB_ADMIN_USER') ||
          config.get<string>('POSTGRES_MIGRATION_USER') ||
          appUser,
        password:
          config.get<string>('TENANT_DB_ADMIN_PASSWORD') ||
          config.get<string>('POSTGRES_MIGRATION_PASSWORD') ||
          appPassword,
      },
      centralDb: config.get<string>('POSTGRES_DB', 'postgres'),
      appRole: appUser,
      migrations: [
        join(__dirname, '..', '..', 'database', 'migrations', '*{.ts,.js}'),
      ],
      log: (msg) => this.logger.log(msg),
    });
  }

  /** Instala a escolha de banco + RLS nas conexões (chamado pelo TenancyModule). */
  install(): void {
    installRlsConnectionHook(
      this.dataSource,
      this.enabled ? this.router : undefined,
    );
  }

  /** Nome do banco do cliente, lido no banco central (função SECURITY DEFINER, sem RLS). */
  private async lookupDbName(tenantId: string): Promise<string | null> {
    const pool = (this.dataSource.driver as unknown as {
      master: { query: (sql: string, p: unknown[]) => Promise<{ rows: { db: string | null }[] }> };
    }).master;
    const r = await pool.query(`SELECT app_tenant_db_name($1::uuid) AS db`, [
      tenantId,
    ]);
    return r.rows[0]?.db ?? null;
  }

  /** Cria o banco do cliente, se ainda não existir. */
  async ensureDatabase(tenantId: string): Promise<void> {
    if (!this.enabled) return;
    try {
      await this.provisioner.provisionNew(tenantId);
    } finally {
      this.registry.invalidate(tenantId);
    }
  }

  /** Atualiza, no banco do cliente, a cópia do cadastro e dos módulos contratados. */
  async syncMirror(tenantId: string): Promise<void> {
    if (!this.enabled) return;
    const db = await this.provisioner.getDbName(tenantId);
    if (db) await this.provisioner.syncMirror(tenantId, db);
  }

  /** Repassa os catálogos globais (feriados, tabelas fiscais) a todos os clientes. */
  async syncCatalogsAll(): Promise<void> {
    if (!this.enabled) return;
    for (const t of await this.provisioner.listTenants(MASTER_CNPJ)) {
      if (!t.dbName) continue;
      try {
        await this.provisioner.syncCatalogs(t.dbName);
      } catch (err) {
        this.logger.error(
          `Falha ao copiar catálogos para ${t.nome}: ${(err as Error).message}`,
        );
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.router.close();
  }
}
