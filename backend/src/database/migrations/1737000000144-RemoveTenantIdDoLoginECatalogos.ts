import { MigrationInterface, QueryRunner } from 'typeorm';
import { GLOBAL_TABELA_TIPOS } from '../tenant-tables';

/**
 * Última etapa da saída do tenant_id: login (users, profiles e permissions) e catálogos
 * (eventos, tabelas_itens). Cada banco tem um só dono, então o cliente do usuário é o
 * dono do banco (o token continua levando o cliente, que escolhe o banco).
 *
 * Catálogos: o item global (feriado nacional, tabela fiscal do governo), que antes era
 * marcado com tenant_id vazio, passa a ser marcado com a coluna `global`.
 *
 * No banco central, antes de tirar a coluna, apaga as linhas que sejam de outro cliente
 * (cargas de demonstração das migrations): sem a coluna, elas pareceriam da Qualidata.
 * A atualização da homologação (atualizar.bat) faz backup de todos os bancos antes.
 *
 * Continuam com tenant_id só tenant_modules e tenant_features (módulos contratados de
 * cada cliente, no cadastro central e no espelho do banco do cliente).
 */

const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;
const TENANT_MATCH = `(app_rls_bypass() OR tenant_id = app_current_tenant())`;
const MASTER_CNPJ = '26481887000170';
const LOGIN = ['users', 'profiles'];
const CATALOGOS = ['eventos', 'tabelas_itens'];

/** Id da Qualidata, se este for o banco central (no banco do cliente não existe). */
async function qualidata(queryRunner: QueryRunner): Promise<string | null> {
  const r = (await queryRunner.query(
    `SELECT id FROM tenants WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') = $1`,
    [MASTER_CNPJ],
  )) as { id: string }[];
  return r[0]?.id ?? null;
}

/** Dono do banco: a Qualidata no central, o próprio cliente (único em tenants) no dele. */
async function donoDoBanco(queryRunner: QueryRunner): Promise<string | null> {
  const r = (await queryRunner.query(
    `SELECT COALESCE(
       (SELECT id FROM tenants WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') = $1),
       (SELECT id FROM tenants WHERE (SELECT count(*) FROM tenants) = 1)
     ) AS id`,
    [MASTER_CNPJ],
  )) as { id: string | null }[];
  return r[0]?.id ?? null;
}

/** Roda os DELETEs adiando os que esbarram em chave estrangeira (erro 23503). */
async function apagarRespeitandoChaves(
  queryRunner: QueryRunner,
  sqls: string[],
  params: unknown[],
) {
  const emTransacao = queryRunner.isTransactionActive;
  let pendentes = sqls;
  while (pendentes.length > 0) {
    const falharam: string[] = [];
    for (const sql of pendentes) {
      if (emTransacao) await queryRunner.query('SAVEPOINT apagar_copias');
      try {
        await queryRunner.query(sql, params);
        if (emTransacao)
          await queryRunner.query('RELEASE SAVEPOINT apagar_copias');
      } catch (err) {
        if (emTransacao)
          await queryRunner.query('ROLLBACK TO SAVEPOINT apagar_copias');
        if ((err as { code?: string }).code !== '23503') throw err;
        falharam.push(sql);
      }
    }
    if (falharam.length === pendentes.length) {
      throw new Error(
        `Chaves estrangeiras impediram a limpeza: ${falharam.join('; ')}`,
      );
    }
    pendentes = falharam;
  }
}

export class RemoveTenantIdDoLoginECatalogos1737000000144 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const master = await qualidata(queryRunner);
    if (master) {
      const deOutro = `tenant_id IS NOT NULL AND tenant_id <> $1`;
      await apagarRespeitandoChaves(
        queryRunner,
        [
          `DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE ${deOutro})`,
          `DELETE FROM permissions WHERE profile_id IN (SELECT id FROM profiles WHERE ${deOutro})`,
          ...[...LOGIN, ...CATALOGOS].map(
            (t) => `DELETE FROM ${q(t)} WHERE ${deOutro}`,
          ),
        ],
        [master],
      );
    }

    for (const t of [...LOGIN, ...CATALOGOS, 'permissions']) {
      await queryRunner.query(
        `DROP POLICY IF EXISTS tenant_isolation ON ${q(t)}`,
      );
      await queryRunner.query(`DROP POLICY IF EXISTS catalog_read ON ${q(t)}`);
      await queryRunner.query(`ALTER TABLE ${q(t)} DISABLE ROW LEVEL SECURITY`);
    }

    for (const t of CATALOGOS) {
      await queryRunner.query(
        `ALTER TABLE ${q(t)} ADD COLUMN IF NOT EXISTS global boolean NOT NULL DEFAULT false`,
      );
      await queryRunner.query(
        `UPDATE ${q(t)} SET global = (tenant_id IS NULL)`,
      );
    }
    await queryRunner.query(`
      ALTER TABLE tabelas_itens DROP CONSTRAINT IF EXISTS ck_tabelas_itens_tenant_global;
      ALTER TABLE tabelas_itens ADD CONSTRAINT ck_tabelas_itens_global
        CHECK (NOT global OR tipo IN (${GLOBAL_TABELA_TIPOS.map((t) => `'${t}'`).join(', ')}));
    `);

    for (const t of [...LOGIN, ...CATALOGOS]) {
      // Some junto: chave estrangeira para tenants e índices que usam a coluna.
      await queryRunner.query(
        `ALTER TABLE ${q(t)} DROP COLUMN IF EXISTS tenant_id`,
      );
    }
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_users_login ON users (login)
        WHERE deleted_at IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // A coluna volta preenchida com o dono do banco. As linhas de outros clientes
    // apagadas no central não voltam (use o backup feito pelo atualizar.bat).
    const dono = await donoDoBanco(queryRunner);
    await queryRunner.query(`DROP INDEX IF EXISTS uq_users_login`);
    for (const t of [...LOGIN, ...CATALOGOS]) {
      const nulo = CATALOGOS.includes(t) ? '' : ' NOT NULL';
      await queryRunner.query(
        `ALTER TABLE ${q(t)} ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES tenants(id)`,
      );
      if (dono) {
        const onde = CATALOGOS.includes(t) ? ' WHERE NOT global' : '';
        await queryRunner.query(`UPDATE ${q(t)} SET tenant_id = $1${onde}`, [
          dono,
        ]);
      }
      if (nulo && dono) {
        await queryRunner.query(
          `ALTER TABLE ${q(t)} ALTER COLUMN tenant_id SET NOT NULL`,
        );
      }
    }
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON users (tenant_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_login_tenant ON users (tenant_id, login)
        WHERE deleted_at IS NULL AND tenant_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_profiles_tenant_id ON profiles (tenant_id);
      CREATE INDEX IF NOT EXISTS idx_tabelas_itens_tenant ON tabelas_itens (tenant_id);
      ALTER TABLE tabelas_itens DROP CONSTRAINT IF EXISTS ck_tabelas_itens_global;
      ALTER TABLE tabelas_itens ADD CONSTRAINT ck_tabelas_itens_tenant_global
        CHECK (tenant_id IS NOT NULL OR tipo IN (${GLOBAL_TABELA_TIPOS.map((t) => `'${t}'`).join(', ')}));
    `);
    for (const t of CATALOGOS) {
      await queryRunner.query(
        `ALTER TABLE ${q(t)} DROP COLUMN IF EXISTS global`,
      );
    }

    for (const t of [...LOGIN, ...CATALOGOS]) {
      await queryRunner.query(`ALTER TABLE ${q(t)} ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(
        `CREATE POLICY tenant_isolation ON ${q(t)} USING ${TENANT_MATCH} WITH CHECK ${TENANT_MATCH}`,
      );
      if (CATALOGOS.includes(t)) {
        await queryRunner.query(
          `CREATE POLICY catalog_read ON ${q(t)} FOR SELECT USING (tenant_id IS NULL)`,
        );
      }
    }
    await queryRunner.query(`
      ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
      CREATE POLICY tenant_isolation ON permissions
        USING (app_rls_bypass() OR EXISTS (
          SELECT 1 FROM profiles p WHERE p.id = permissions.profile_id AND p.tenant_id = app_current_tenant()))
        WITH CHECK (app_rls_bypass() OR EXISTS (
          SELECT 1 FROM profiles p WHERE p.id = permissions.profile_id AND p.tenant_id = app_current_tenant()));
    `);
  }
}
