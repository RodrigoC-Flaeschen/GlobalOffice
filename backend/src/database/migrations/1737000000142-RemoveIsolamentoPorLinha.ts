import { MigrationInterface, QueryRunner } from 'typeorm';
import { listTenantTables } from '../tenant-tables';

/**
 * Cada cliente tem o próprio banco e o banco central ficou só com os dados da Qualidata
 * (a cópia dos clientes foi apagada pelo comando bancos-clientes). Assim, nas tabelas de
 * negócio cada banco tem um só dono e o tenant_id deixou de separar alguma coisa.
 *
 * Esta migration, em todas as tabelas de negócio:
 *   - tira o RLS (policy tenant_isolation) e desliga o RLS da tabela;
 *   - deixa tenant_id opcional (o código para de gravar a coluna; ela sai de vez na
 *     próxima migration).
 *
 * Continuam como estão, com tenant_id e RLS (saem numa etapa própria):
 *   - cadastro central: tenants, tenant_modules, tenant_features;
 *   - catálogos com itens globais (tenant_id NULL): eventos, tabelas_itens;
 *   - login: users, profiles (e permissions, que depende de profiles).
 */

const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;
const TENANT_MATCH = `(app_rls_bypass() OR tenant_id = app_current_tenant())`;
const MANTER = [
  'tenant_modules',
  'tenant_features',
  'eventos',
  'tabelas_itens',
  'users',
  'profiles',
];
const MASTER_CNPJ = '26481887000170';

async function tabelasDeNegocio(queryRunner: QueryRunner): Promise<string[]> {
  return (await listTenantTables(queryRunner)).filter((t) => !MANTER.includes(t));
}

export class RemoveIsolamentoPorLinha1737000000142 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of await tabelasDeNegocio(queryRunner)) {
      await queryRunner.query(`DROP POLICY IF EXISTS tenant_isolation ON ${q(table)}`);
      await queryRunner.query(`ALTER TABLE ${q(table)} DISABLE ROW LEVEL SECURITY`);
    }
    for (const table of await tabelasDeNegocio(queryRunner)) {
      await queryRunner.query(
        `ALTER TABLE ${q(table)} ALTER COLUMN tenant_id DROP NOT NULL`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Linhas gravadas sem tenant_id voltam para o dono do banco: a Qualidata no banco
    // central, o próprio cliente no banco dele (o único em tenants).
    const dono = (
      (await queryRunner.query(
        `SELECT COALESCE(
           (SELECT id FROM tenants WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') = $1),
           (SELECT id FROM tenants WHERE (SELECT count(*) FROM tenants) = 1)
         ) AS id`,
        [MASTER_CNPJ],
      )) as { id: string | null }[]
    )[0]?.id;
    for (const table of await tabelasDeNegocio(queryRunner)) {
      if (dono) {
        await queryRunner.query(
          `UPDATE ${q(table)} SET tenant_id = $1 WHERE tenant_id IS NULL`,
          [dono],
        );
      }
      await queryRunner.query(
        `ALTER TABLE ${q(table)} ALTER COLUMN tenant_id SET NOT NULL`,
      );
      await queryRunner.query(`ALTER TABLE ${q(table)} ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(
        `CREATE POLICY tenant_isolation ON ${q(table)} USING ${TENANT_MATCH} WITH CHECK ${TENANT_MATCH}`,
      );
    }
  }
}
