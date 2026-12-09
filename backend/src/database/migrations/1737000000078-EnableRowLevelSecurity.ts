import { MigrationInterface, QueryRunner } from 'typeorm';
import { CATALOG_TABLES, listTenantTables } from '../tenant-tables';

/**
 * Row Level Security — segunda camada de isolamento, aplicada pelo próprio PostgreSQL.
 *
 * Cada conexão da aplicação informa o tenant ativo (ver src/common/tenant/rls-connection.ts):
 *   app.tenant_id  = uuid do cliente logado
 *   app.rls_bypass = 'on' para Qualidata, rotas públicas (login) e rotinas agendadas
 *
 * Policies criadas em todas as tabelas com tenant_id:
 *   tenant_isolation → só lê/grava linhas do tenant ativo (ou tudo, com bypass)
 *   catalog_read     → (eventos, tabelas_itens) também lê as linhas globais (tenant_id NULL)
 * E também em:
 *   tenants      → o cliente só enxerga o próprio cadastro
 *   permissions  → só permissões de perfis do próprio tenant
 *
 * As tabelas NÃO usam FORCE ROW LEVEL SECURITY: o dono das tabelas (usado pelas
 * migrations e pela manutenção) continua vendo tudo. Para o RLS valer na aplicação, ela
 * precisa conectar com um usuário que não seja dono nem superusuário — veja
 * scripts/rls/create-app-role.sql. Enquanto isso não for feito, as policies ficam
 * inertes e nada muda no comportamento do sistema.
 */

const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;
const TENANT_MATCH = `(app_rls_bypass() OR tenant_id = app_current_tenant())`;

export class EnableRowLevelSecurity1737000000078 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION app_current_tenant() RETURNS uuid
        LANGUAGE sql STABLE AS
        $$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;

      CREATE OR REPLACE FUNCTION app_rls_bypass() RETURNS boolean
        LANGUAGE sql STABLE AS
        $$ SELECT COALESCE(current_setting('app.rls_bypass', true), '') = 'on' $$;
    `);

    for (const table of await listTenantTables(queryRunner)) {
      await queryRunner.query(
        `ALTER TABLE ${q(table)} ENABLE ROW LEVEL SECURITY`,
      );
      await queryRunner.query(
        `DROP POLICY IF EXISTS tenant_isolation ON ${q(table)}`,
      );
      await queryRunner.query(
        `CREATE POLICY tenant_isolation ON ${q(table)} USING ${TENANT_MATCH} WITH CHECK ${TENANT_MATCH}`,
      );
      if (CATALOG_TABLES.includes(table)) {
        await queryRunner.query(
          `DROP POLICY IF EXISTS catalog_read ON ${q(table)}`,
        );
        await queryRunner.query(
          `CREATE POLICY catalog_read ON ${q(table)} FOR SELECT USING (tenant_id IS NULL)`,
        );
      }
    }

    await queryRunner.query(`
      ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
      DROP POLICY IF EXISTS tenant_isolation ON tenants;
      CREATE POLICY tenant_isolation ON tenants
        USING (app_rls_bypass() OR id = app_current_tenant())
        WITH CHECK (app_rls_bypass());

      ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
      DROP POLICY IF EXISTS tenant_isolation ON permissions;
      CREATE POLICY tenant_isolation ON permissions
        USING (app_rls_bypass() OR EXISTS (
          SELECT 1 FROM profiles p WHERE p.id = permissions.profile_id AND p.tenant_id = app_current_tenant()))
        WITH CHECK (app_rls_bypass() OR EXISTS (
          SELECT 1 FROM profiles p WHERE p.id = permissions.profile_id AND p.tenant_id = app_current_tenant()));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      ...(await listTenantTables(queryRunner)),
      'tenants',
      'permissions',
    ]) {
      await queryRunner.query(
        `DROP POLICY IF EXISTS tenant_isolation ON ${q(table)}`,
      );
      await queryRunner.query(
        `DROP POLICY IF EXISTS catalog_read ON ${q(table)}`,
      );
      await queryRunner.query(
        `ALTER TABLE ${q(table)} DISABLE ROW LEVEL SECURITY`,
      );
    }
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS app_current_tenant(); DROP FUNCTION IF EXISTS app_rls_bypass();`,
    );
  }
}
