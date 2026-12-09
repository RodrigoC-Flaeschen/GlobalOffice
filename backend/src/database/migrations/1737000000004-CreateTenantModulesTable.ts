import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenantModulesTable1737000000004 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE module_code AS ENUM ('cadastros', 'juridico', 'financeiro', 'administrativo', 'tabelas', 'whatsapp', 'ia');
    `);

    await queryRunner.query(`
      CREATE TABLE tenant_modules (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        module_code module_code NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT true,
        config JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(tenant_id, module_code)
      );
    `);

    await queryRunner.query(`CREATE INDEX idx_tenant_modules_tenant_id ON tenant_modules(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS tenant_modules;`);
    await queryRunner.query(`DROP TYPE IF EXISTS module_code;`);
  }
}
