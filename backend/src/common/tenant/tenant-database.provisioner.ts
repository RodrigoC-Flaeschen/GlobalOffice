/*
 * TenantDatabaseProvisioner — cria e mantém o banco de dados de cada cliente.
 *
 * Usado pela API (cadastro de cliente novo) e pelo comando dist/scripts/bancos-clientes.js
 * (migração dos clientes antigos e atualização da estrutura de todos os bancos).
 *
 * Roda com um usuário administrador do PostgreSQL (com CREATEDB), dono dos bancos de
 * clientes. A aplicação no dia a dia continua usando o usuário restrito (appRole).
 *
 * Passos para um cliente:
 *   1. CREATE DATABASE GlobalOffice_<número sequencial, 3 dígitos> (GlobalOffice_001, 002...)
 *   2. aplica todas as migrations (estrutura completa, independente dos módulos: quem
 *      bloqueia módulo não contratado é a checagem de módulos, que lê o banco central)
 *   3. libera o usuário restrito da aplicação (GRANTs), para o RLS valer
 *   4. copia do banco central: cadastro do cliente + módulos contratados (espelho) e os
 *      catálogos globais (feriados, tabelas fiscais)
 *   5. apaga do banco novo as cargas iniciais das migrations que pertencem a outros
 *      clientes ou à Qualidata
 *   6. (clientes antigos) copia os dados do cliente que estavam no banco central
 *   7. ajusta as sequências e grava tenants.db_name no banco central
 *   8. (clientes antigos) apaga do banco central a cópia conferida dos dados do cliente
 */
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import {
  PgCredentials,
  isLegacyTenantDatabaseName,
  isValidTenantDatabaseName,
  tenantDatabaseName,
} from './tenant-databases';
import { CATALOG_TABLES, GLOBAL_TABELA_TIPOS } from '../../database/tenant-tables';

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface ProvisionerOptions {
  /** Usuário com CREATEDB, dono dos bancos de clientes. */
  admin: PgCredentials;
  /** Nome do banco central. */
  centralDb: string;
  /** Usuário restrito da aplicação (recebe GRANTs). null = mesmo usuário do admin. */
  appRole: string | null;
  /**
   * Usuário que a API usa para criar bancos de clientes (só CREATEDB). Quando o comando
   * de atualização roda com o dono, este usuário recebe nos bancos já existentes só o
   * necessário para manter o espelho do cadastro e os catálogos em dia.
   */
  provisionerRole?: string | null;
  /** Arquivos de migration (mesmos do banco central). */
  migrations: string[];
  log?: (msg: string) => void;
}

/** Tabelas que não são dados de um cliente (copiadas por regra própria ou ignoradas). */
const MIRROR_TABLES = ['tenant_modules', 'tenant_features'];
/** Tabelas sem tenant_id ligadas a dados do cliente. */
const LINKED_TABLES: Record<string, string> = {
  permissions: `profile_id IN (SELECT id FROM profiles WHERE tenant_id = $1)`,
  cliente_modulos_exclusivos: `pessoa_id IN (SELECT id FROM pessoas WHERE tenant_id = $1)`,
};
/** Sequências das tabelas de catálogo no banco do cliente começam aqui, para não colidir
 *  com os ids dos registros globais que vêm do banco central. */
export const CATALOG_SEQUENCE_FLOOR = 1_000_000_000;
const BATCH = 2000;

const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;

export class TenantDatabaseProvisioner {
  constructor(private readonly opts: ProvisionerOptions) {}

  private log(msg: string) {
    this.opts.log?.(msg);
  }

  // ─── Conexões ─────────────────────────────────────────────────────────────

  /**
   * As conexões do provisionador valem para todos os clientes (app.rls_bypass): o usuário
   * de provisionamento não é dono das tabelas do banco central, então o RLS se aplica a ele.
   */
  private static readonly RLS_BYPASS = '-c app.rls_bypass=on';

  private async connect(database: string): Promise<Client> {
    const client = new Client({
      ...this.opts.admin,
      database,
      options: TenantDatabaseProvisioner.RLS_BYPASS,
    });
    await client.connect();
    return client;
  }

  private async withClient<T>(
    database: string,
    fn: (c: Client) => Promise<T>,
  ): Promise<T> {
    const client = await this.connect(database);
    try {
      return await fn(client);
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  // ─── Consultas no banco central ───────────────────────────────────────────

  async getDbName(tenantId: string): Promise<string | null> {
    return this.withClient(this.opts.centralDb, async (c) => {
      const r = await c.query(`SELECT db_name FROM tenants WHERE id = $1`, [
        tenantId,
      ]);
      return (r.rows[0]?.db_name as string | null) ?? null;
    });
  }

  /**
   * Nome do próximo banco de cliente: GlobalOffice_ + o próximo número da numeração dos
   * bancos (001, 002...). Pula números cujo banco já exista (sobra de tentativa anterior).
   */
  async nextDbName(): Promise<string> {
    return this.withClient(this.opts.centralDb, async (c) => {
      for (let tentativa = 0; tentativa < 100; tentativa++) {
        const r = await c.query(`SELECT app_next_tenant_db_number() AS n`);
        const db = tenantDatabaseName(Number(r.rows[0].n));
        const usado = await c.query(
          `SELECT 1 FROM pg_database WHERE datname = $1
           UNION ALL SELECT 1 FROM tenants WHERE db_name = $1`,
          [db],
        );
        if (!usado.rowCount) return db;
      }
      throw new Error('Não foi possível achar um número livre para o banco do cliente');
    });
  }

  async databaseExists(db: string): Promise<boolean> {
    return this.withClient(this.opts.centralDb, async (c) => {
      const r = await c.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [
        db,
      ]);
      return r.rowCount! > 0;
    });
  }

  /** Clientes (exceto a Qualidata) e o banco de cada um. */
  async listTenants(masterCnpj: string): Promise<
    { id: string; nome: string; dbName: string | null }[]
  > {
    return this.withClient(this.opts.centralDb, async (c) => {
      const r = await c.query(
        `SELECT id, nome, db_name FROM tenants
          WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') <> $1
          ORDER BY created_at`,
        [masterCnpj],
      );
      return r.rows.map((row) => ({
        id: row.id,
        nome: row.nome,
        dbName: row.db_name,
      }));
    });
  }

  // ─── Fluxos completos ─────────────────────────────────────────────────────

  /** Cliente novo: cria o banco vazio (estrutura + catálogos + espelho). */
  async provisionNew(tenantId: string): Promise<string> {
    const current = await this.getDbName(tenantId);
    if (current) return current;
    const db = await this.nextDbName();
    await this.prepareDatabase(tenantId, db);
    await this.fixSequences(db);
    await this.markReady(tenantId, db);
    this.log(`Banco ${db} criado para o cliente ${tenantId}`);
    return db;
  }

  /**
   * Cliente antigo (dados no banco central): cria o banco, copia os dados e só no final
   * passa a usar o banco novo. Os dados no banco central ficam como cópia de segurança.
   */
  async migrateExisting(tenantId: string): Promise<string> {
    const current = await this.getDbName(tenantId);
    if (current) return current;
    const db = await this.nextDbName();
    await this.prepareDatabase(tenantId, db);
    const copied = await this.copyTenantData(tenantId, db);
    await this.verifyCounts(tenantId, db, copied);
    await this.fixSequences(db);
    await this.markReady(tenantId, db);
    this.log(`Cliente ${tenantId} migrado para o banco ${db}`);
    await this.limparCopiaNoCentral(tenantId, db);
    return db;
  }

  /**
   * Apaga do banco central a cópia dos dados de um cliente que já tem banco próprio.
   * Antes de apagar, confere tabela por tabela que cada registro do central existe no
   * banco do cliente (mesmo id); se faltar algum, não apaga nada. O cadastro do cliente
   * (tenants) e os módulos contratados continuam no central. Devolve linhas apagadas.
   */
  async limparCopiaNoCentral(tenantId: string, db: string): Promise<number> {
    this.assertName(db);
    const jobs = await this.withClient(this.opts.centralDb, async (src) => {
      const tables = (await this.tenantTables(src)).filter(
        (t) => t !== 'tenants' && !MIRROR_TABLES.includes(t),
      );
      return [
        ...Object.entries(LINKED_TABLES).map(([table, where]) => ({
          table,
          where,
        })),
        ...tables.map((table) => ({ table, where: 'tenant_id = $1' })),
      ];
    });

    await this.withClient(this.opts.centralDb, (src) =>
      this.withClient(db, async (dst) => {
        const noCliente = new Set(await this.allTables(dst));
        for (const job of jobs) {
          const ids = (
            await src.query(
              `SELECT COALESCE(array_agg(id), '{}') AS ids FROM ${q(job.table)} WHERE ${job.where}`,
              [tenantId],
            )
          ).rows[0].ids as unknown[];
          if (ids.length === 0) continue;
          if (!noCliente.has(job.table)) {
            throw new Error(
              `Limpeza cancelada: ${job.table} tem ${ids.length} registro(s) no central e não existe no banco ${db}`,
            );
          }
          const r = await dst.query(
            `SELECT count(*)::int AS n FROM ${q(job.table)} WHERE id = ANY($1)`,
            [ids],
          );
          if (r.rows[0].n !== ids.length) {
            throw new Error(
              `Limpeza cancelada: ${job.table} tem ${ids.length} registro(s) no central e só ${r.rows[0].n} no banco ${db}`,
            );
          }
        }
      }),
    );

    return this.withClient(this.opts.centralDb, async (c) => {
      let apagadas = 0;
      await c.query('BEGIN');
      try {
        let pendentes = jobs;
        while (pendentes.length > 0) {
          const falharam: typeof jobs = [];
          for (const job of pendentes) {
            await c.query('SAVEPOINT limpeza');
            try {
              const r = await c.query(
                `DELETE FROM ${q(job.table)} WHERE ${job.where}`,
                [tenantId],
              );
              apagadas += r.rowCount ?? 0;
              await c.query('RELEASE SAVEPOINT limpeza');
            } catch (err: any) {
              await c.query('ROLLBACK TO SAVEPOINT limpeza');
              if (err?.code !== '23503') throw err; // só chave estrangeira é adiada
              falharam.push(job);
            }
          }
          if (falharam.length === pendentes.length) {
            throw new Error(
              `Limpeza cancelada: chaves estrangeiras em ${falharam.map((j) => j.table).join(', ')}`,
            );
          }
          pendentes = falharam;
        }
        await c.query('COMMIT');
      } catch (err) {
        await c.query('ROLLBACK').catch(() => undefined);
        throw err;
      }
      if (apagadas > 0) {
        this.log(
          `Cópia do cliente ${tenantId} apagada do banco central (${apagadas} registros)`,
        );
      }
      return apagadas;
    });
  }

  /**
   * Banco criado com o nome antigo (go_<uuid>): passa para GlobalOffice_<próximo número>.
   * O PostgreSQL só renomeia um banco sem ninguém conectado, então as conexões abertas
   * nele são encerradas antes (a API volta a conectar sozinha, já no nome novo).
   * Devolve o nome que ficou valendo.
   */
  async renameLegacy(tenantId: string, oldDb: string): Promise<string> {
    if (!isLegacyTenantDatabaseName(oldDb)) return oldDb;
    const db = await this.nextDbName();
    await this.withClient(this.opts.centralDb, async (c) => {
      await c
        .query(
          `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
            WHERE datname = $1 AND pid <> pg_backend_pid()`,
          [oldDb],
        )
        .catch(() => undefined);
      try {
        await c.query(`ALTER DATABASE ${q(oldDb)} RENAME TO ${q(db)}`);
      } catch (err) {
        throw new Error(
          `Não foi possível renomear ${oldDb} para ${db}: ${(err as Error).message}. ` +
            `Se a API estiver usando o banco, pare a API e rode o comando de novo.`,
        );
      }
    });
    await this.markReady(tenantId, db);
    await this.syncMirror(tenantId, db);
    this.log(`Banco ${oldDb} renomeado para ${db}`);
    return db;
  }

  /** Aplica as migrations novas no banco de um cliente e renova os GRANTs. */
  async upgrade(db: string): Promise<void> {
    this.assertName(db);
    await this.runMigrations(db);
    await this.grantApp(db);
  }

  private async prepareDatabase(tenantId: string, db: string) {
    this.assertName(db);
    if (await this.databaseExists(db)) {
      throw new Error(
        `O banco ${db} já existe, mas o cliente não está ligado a ele. ` +
          `Confira e apague o banco manualmente antes de tentar de novo.`,
      );
    }
    await this.withClient(this.opts.centralDb, (c) =>
      c.query(`CREATE DATABASE ${q(db)}`),
    );
    try {
      await this.runMigrations(db);
      await this.grantApp(db);
      await this.removeSeedData(db);
      await this.syncMirror(tenantId, db);
      await this.syncCatalogs(db, true);
    } catch (err) {
      // Banco incompleto não pode ficar para trás: a próxima tentativa recria do zero.
      await this.dropDatabase(db).catch(() => undefined);
      throw err;
    }
  }

  private async dropDatabase(db: string) {
    this.assertName(db);
    await this.withClient(this.opts.centralDb, (c) =>
      c.query(`DROP DATABASE IF EXISTS ${q(db)} WITH (FORCE)`),
    );
  }

  private assertName(db: string) {
    if (!isValidTenantDatabaseName(db)) {
      throw new Error(`Nome de banco de cliente inválido: ${db}`);
    }
  }

  // ─── Estrutura e permissões ───────────────────────────────────────────────

  private async runMigrations(db: string) {
    const ds = new DataSource({
      type: 'postgres',
      host: this.opts.admin.host,
      port: this.opts.admin.port,
      username: this.opts.admin.user,
      password: this.opts.admin.password,
      database: db,
      migrations: this.opts.migrations,
      // Igual ao banco central: a migration 021 falha dentro de transação num banco novo.
      migrationsTransactionMode: 'none',
      logging: false,
      extra: { options: TenantDatabaseProvisioner.RLS_BYPASS },
    });
    await ds.initialize();
    try {
      await ds.runMigrations();
    } finally {
      await ds.destroy();
    }
  }

  private async grantApp(db: string) {
    const role = this.opts.appRole;
    if (!role || role === this.opts.admin.user) return;
    const r = q(role);
    await this.withClient(db, async (c) => {
      const exists = await c.query(`SELECT 1 FROM pg_roles WHERE rolname = $1`, [
        role,
      ]);
      if (!exists.rowCount) return;
      await c.query(`
        REVOKE ALL ON DATABASE ${q(db)} FROM PUBLIC;
        GRANT CONNECT, TEMPORARY ON DATABASE ${q(db)} TO ${r};
        GRANT USAGE ON SCHEMA public TO ${r};
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${r};
        GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${r};
        GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ${r};
        ALTER DEFAULT PRIVILEGES IN SCHEMA public
          GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${r};
        ALTER DEFAULT PRIVILEGES IN SCHEMA public
          GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO ${r};
        REVOKE INSERT, UPDATE, DELETE ON migrations FROM ${r};
      `);
    });
    await this.grantProvisioner(db);
  }

  /** Permissões mínimas do usuário de provisionamento num banco de cliente que não é dele. */
  private async grantProvisioner(db: string) {
    const role = this.opts.provisionerRole;
    if (!role || role === this.opts.admin.user) return;
    const p = q(role);
    await this.withClient(db, async (c) => {
      const exists = await c.query(`SELECT 1 FROM pg_roles WHERE rolname = $1`, [role]);
      if (!exists.rowCount) return;
      const escrita = ['tenants', ...MIRROR_TABLES, ...CATALOG_TABLES].map(q).join(', ');
      await c.query(`
        GRANT CONNECT ON DATABASE ${q(db)} TO ${p};
        GRANT USAGE ON SCHEMA public TO ${p};
        GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${p};
        GRANT INSERT, UPDATE, DELETE ON ${escrita} TO ${p};
        GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${p};
      `);
    });
  }

  // ─── Cópias entre bancos ──────────────────────────────────────────────────

  /** Colunas graváveis da tabela no banco de destino (sem colunas geradas). */
  private async columnsOf(c: Client, table: string): Promise<string[]> {
    const r = await c.query(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1 AND is_generated = 'NEVER'
        ORDER BY ordinal_position`,
      [table],
    );
    return r.rows.map((row) => row.column_name as string);
  }

  /**
   * Copia linhas de `src` para `dst` (mesma tabela). `where` usa $1 = tenantId.
   * onConflict: 'update' faz upsert pelo id; 'error' deixa o erro subir.
   */
  private async copyRows(
    src: Client,
    dst: Client,
    table: string,
    where: string,
    params: unknown[],
    onConflict: 'update' | 'error' = 'error',
    patch: Record<string, unknown> = {},
  ): Promise<number> {
    const cols = await this.columnsOf(dst, table);
    if (cols.length === 0) return 0;
    const colList = cols.map(q).join(', ');
    const conflict =
      onConflict === 'update'
        ? ` ON CONFLICT (id) DO UPDATE SET ${cols
            .filter((col) => col !== 'id')
            .map((col) => `${q(col)} = EXCLUDED.${q(col)}`)
            .join(', ')}`
        : '';
    let total = 0;
    for (let offset = 0; ; offset += BATCH) {
      const res = await src.query(
        `SELECT COALESCE(json_agg(to_jsonb(t) || $${params.length + 1}::jsonb), '[]'::json) AS rows
           FROM (SELECT * FROM ${q(table)} WHERE ${where}
                 ORDER BY 1 LIMIT ${BATCH} OFFSET ${offset}) t`,
        [...params, JSON.stringify(patch)],
      );
      const rows = res.rows[0].rows as unknown[];
      if (rows.length === 0) break;
      await dst.query(
        `INSERT INTO ${q(table)} (${colList}) OVERRIDING SYSTEM VALUE
         SELECT ${colList} FROM json_populate_recordset(NULL::${q(table)}, $1::json)${conflict}`,
        [JSON.stringify(rows)],
      );
      total += rows.length;
      if (rows.length < BATCH) break;
    }
    return total;
  }

  /** Copia o cadastro do cliente e os módulos contratados do banco central. */
  async syncMirror(tenantId: string, db: string): Promise<void> {
    this.assertName(db);
    await this.withClient(this.opts.centralDb, (src) =>
      this.withClient(db, async (dst) => {
        await dst.query('BEGIN');
        try {
          // pessoa_id aponta para o cadastro de pessoas da Qualidata, que não existe no
          // banco do cliente (o login confere a pessoa no banco central).
          await this.copyRows(src, dst, 'tenants', 'id = $1', [tenantId], 'update', {
            pessoa_id: null,
          });
          for (const table of MIRROR_TABLES) {
            await dst.query(`DELETE FROM ${q(table)} WHERE tenant_id = $1`, [
              tenantId,
            ]);
            await this.copyRows(src, dst, table, 'tenant_id = $1', [tenantId]);
          }
          await dst.query('COMMIT');
        } catch (err) {
          await dst.query('ROLLBACK');
          throw err;
        }
      }),
    );
  }

  /** Copia os catálogos globais (feriados, tabelas fiscais) do banco central. */
  async syncCatalogs(db: string, fresh = false): Promise<void> {
    this.assertName(db);
    await this.withClient(this.opts.centralDb, (src) =>
      this.withClient(db, async (dst) => {
        for (const table of CATALOG_TABLES) {
          // Banco novo: troca as cargas das migrations pelos registros do banco central
          // (mesmos ids, para as ligações entre tabelas continuarem valendo).
          if (fresh) await dst.query(`DELETE FROM ${q(table)} WHERE tenant_id IS NULL`);
          await this.copyRows(src, dst, table, 'tenant_id IS NULL', [], 'update');
          // Globais apagados no banco central saem também do banco do cliente (quando
          // nenhum registro do cliente aponta para eles).
          const ids = await src.query(
            `SELECT COALESCE(array_agg(id), '{}') AS ids FROM ${q(table)} WHERE tenant_id IS NULL`,
          );
          await dst
            .query(
              `DELETE FROM ${q(table)} WHERE tenant_id IS NULL AND NOT (id = ANY($1::int[]))`,
              [ids.rows[0].ids],
            )
            .catch(() => undefined);
        }
      }),
    );
  }

  /**
   * As migrations trazem cargas iniciais (Qualidata, clientes de demonstração, usuários).
   * O banco novo começa vazio: só ficam os catálogos globais. O cadastro do cliente vem
   * do espelho e os dados dele (cliente antigo) vêm da cópia do banco central.
   */
  private async removeSeedData(db: string) {
    await this.withClient(db, async (dst) => {
      const tables = await this.tenantTables(dst);
      const steps: { table: string; sql: string; params: unknown[] }[] = [];
      for (const table of tables) {
        const keepGlobal = CATALOG_TABLES.includes(table)
          ? ' AND tenant_id IS NOT NULL'
          : '';
        steps.push({
          table,
          sql: `DELETE FROM ${q(table)} WHERE TRUE${keepGlobal}`,
          params: [],
        });
      }
      steps.push(
        {
          table: 'permissions',
          sql: `DELETE FROM permissions`,
          params: [],
        },
        { table: 'refresh_tokens', sql: `DELETE FROM refresh_tokens`, params: [] },
        {
          table: 'password_reset_tokens',
          sql: `DELETE FROM password_reset_tokens`,
          params: [],
        },
        { table: 'two_fa_otp', sql: `DELETE FROM two_fa_otp`, params: [] },
        {
          table: 'cliente_modulos_exclusivos',
          sql: `DELETE FROM cliente_modulos_exclusivos`,
          params: [],
        },
        {
          table: 'tenants',
          sql: `DELETE FROM tenants`,
          params: [],
        },
      );
      const existing = new Set(await this.allTables(dst));
      await this.runUntilDone(
        dst,
        steps.filter((s) => existing.has(s.table)),
        (s) => dst.query(s.sql, s.params).then(() => undefined),
        (s) => s.table,
      );
      // Tabelas fiscais globais fora da lista oficial não pertencem ao cliente.
      await dst
        .query(
          `DELETE FROM tabelas_itens WHERE tenant_id IS NULL AND NOT (tipo = ANY($1::text[]))`,
          [GLOBAL_TABELA_TIPOS],
        )
        .catch(() => undefined);
    });
  }

  /** Copia os dados do cliente que estavam no banco central. Retorna linhas por tabela. */
  private async copyTenantData(
    tenantId: string,
    db: string,
  ): Promise<Record<string, number>> {
    const copied: Record<string, number> = {};
    await this.withClient(this.opts.centralDb, (src) =>
      this.withClient(db, async (dst) => {
        const tables = (await this.tenantTables(src)).filter(
          (t) => !MIRROR_TABLES.includes(t),
        );
        const existing = new Set(await this.allTables(dst));
        const jobs: { table: string; where: string }[] = [
          ...tables.map((table) => ({ table, where: 'tenant_id = $1' })),
          ...Object.entries(LINKED_TABLES).map(([table, where]) => ({
            table,
            where,
          })),
        ].filter((j) => existing.has(j.table));

        const copyOne = async (job: { table: string; where: string }) => {
          await dst.query('BEGIN');
          try {
            copied[job.table] = await this.copyRows(
              src,
              dst,
              job.table,
              job.where,
              [tenantId],
            );
            await dst.query('COMMIT');
          } catch (err) {
            await dst.query('ROLLBACK');
            throw err;
          }
        };
        await this.runUntilDone(dst, jobs, copyOne, (j) => j.table);
      }),
    );
    return copied;
  }

  /**
   * Executa os passos respeitando as chaves estrangeiras. Com superusuário, desliga as
   * checagens durante a cópia (session_replication_role); sem ele, repete os passos que
   * falharam por chave estrangeira até todos passarem.
   */
  private async runUntilDone<T>(
    dst: Client,
    steps: T[],
    run: (step: T) => Promise<void>,
    name: (step: T) => string,
  ) {
    const replica = await dst
      .query(`SET session_replication_role = replica`)
      .then(() => true)
      .catch(() => false);
    try {
      let pending = [...steps];
      while (pending.length > 0) {
        const failed: { step: T; err: any }[] = [];
        for (const step of pending) {
          try {
            await run(step);
          } catch (err: any) {
            if (err?.code !== '23503') throw err; // só chave estrangeira é adiada
            failed.push({ step, err });
          }
        }
        if (failed.length === pending.length) {
          throw new Error(
            `Não foi possível respeitar as chaves estrangeiras em: ${failed
              .map((f) => `${name(f.step)} (${f.err.message})`)
              .join('; ')}`,
          );
        }
        pending = failed.map((f) => f.step);
      }
    } finally {
      if (replica)
        await dst.query(`SET session_replication_role = DEFAULT`).catch(() => undefined);
    }
  }

  private async verifyCounts(
    tenantId: string,
    db: string,
    copied: Record<string, number>,
  ) {
    await this.withClient(db, async (dst) => {
      for (const [table, expected] of Object.entries(copied)) {
        const where = LINKED_TABLES[table]
          ? 'TRUE'
          : CATALOG_TABLES.includes(table)
            ? 'tenant_id = $1'
            : 'tenant_id = $1';
        const params = LINKED_TABLES[table] ? [] : [tenantId];
        const r = await dst.query(
          `SELECT count(*)::int AS n FROM ${q(table)} WHERE ${where}`,
          params,
        );
        if (r.rows[0].n !== expected) {
          throw new Error(
            `Conferência falhou em ${table}: ${expected} no banco central, ${r.rows[0].n} no banco do cliente`,
          );
        }
      }
    });
  }

  /** Ajusta as sequências ao maior id de cada tabela (catálogos começam alto). */
  private async fixSequences(db: string) {
    await this.withClient(db, async (dst) => {
      const seqs = await dst.query(`
        SELECT s.relname AS seq, t.relname AS tbl, a.attname AS col
          FROM pg_class s
          JOIN pg_depend d ON d.objid = s.oid AND d.classid = 'pg_class'::regclass
                          AND d.refclassid = 'pg_class'::regclass
          JOIN pg_class t ON t.oid = d.refobjid
          JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
         WHERE s.relkind = 'S' AND t.relnamespace = 'public'::regnamespace`);
      for (const { seq, tbl, col } of seqs.rows) {
        const floor = CATALOG_TABLES.includes(tbl) ? CATALOG_SEQUENCE_FLOOR : 1;
        const r = await dst.query(
          `SELECT COALESCE(MAX(${q(col)})::bigint, 0) AS m FROM ${q(tbl)}`,
        );
        const max = Number(r.rows[0].m);
        if (max >= floor) {
          await dst.query(`SELECT setval($1::regclass, $2, true)`, [q(seq), max]);
        } else {
          await dst.query(`SELECT setval($1::regclass, $2, false)`, [q(seq), floor]);
        }
      }
    });
  }

  private async markReady(tenantId: string, db: string) {
    await this.withClient(this.opts.centralDb, (c) =>
      c.query(`UPDATE tenants SET db_name = $2 WHERE id = $1`, [tenantId, db]),
    );
  }

  private async tenantTables(c: Client): Promise<string[]> {
    const r = await c.query(`
      SELECT c.table_name FROM information_schema.columns c
        JOIN information_schema.tables t
          ON t.table_schema = c.table_schema AND t.table_name = c.table_name
       WHERE c.table_schema = 'public' AND c.column_name = 'tenant_id'
         AND t.table_type = 'BASE TABLE'
       ORDER BY c.table_name`);
    return r.rows.map((row) => row.table_name as string);
  }

  private async allTables(c: Client): Promise<string[]> {
    const r = await c.query(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    return r.rows.map((row) => row.table_name as string);
  }
}
