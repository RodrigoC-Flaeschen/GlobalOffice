import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateIaConfigsTable1737000000020 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ia_configs (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        provider VARCHAR(50) NOT NULL,
        email VARCHAR(255) NOT NULL DEFAULT '',
        token TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMP NOT NULL DEFAULT now(),
        updated_at TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT uq_ia_configs_tenant_provider UNIQUE (tenant_id, provider)
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS ia_configs`);
  }
}
