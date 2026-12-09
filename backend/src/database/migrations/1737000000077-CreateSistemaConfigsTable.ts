import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSistemaConfigsTable1737000000077 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS sistema_configs (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        chave      VARCHAR(100) NOT NULL UNIQUE,
        valor      JSONB NOT NULL DEFAULT '{}',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS sistema_configs`);
  }
}
