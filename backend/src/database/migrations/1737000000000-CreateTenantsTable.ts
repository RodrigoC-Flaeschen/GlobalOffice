import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenantsTable1737000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);

    await queryRunner.query(`
      CREATE TYPE tenant_status AS ENUM ('ativo', 'inativo', 'suspenso', 'trial');
    `);

    await queryRunner.query(`
      CREATE TABLE tenants (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nome VARCHAR(200) NOT NULL,
        cnpj VARCHAR(18) NOT NULL UNIQUE,
        status tenant_status NOT NULL DEFAULT 'ativo',
        plano VARCHAR(80),
        max_usuarios INT NOT NULL DEFAULT 10,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    await queryRunner.query(`CREATE INDEX idx_tenants_status ON tenants(status);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS tenants;`);
    await queryRunner.query(`DROP TYPE IF EXISTS tenant_status;`);
  }
}
