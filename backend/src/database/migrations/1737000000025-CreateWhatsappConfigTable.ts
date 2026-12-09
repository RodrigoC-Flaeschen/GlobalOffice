import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateWhatsappConfigTable1737000000025 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS whatsapp_configs (
        id         SERIAL PRIMARY KEY,
        tenant_id  UUID NULL UNIQUE,
        telefone   VARCHAR(50) NOT NULL DEFAULT '',
        token      TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS whatsapp_configs`);
  }
}
