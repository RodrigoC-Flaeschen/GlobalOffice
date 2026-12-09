import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEstruturaDre1737000000068 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS estrutura_dre (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        codigo VARCHAR(50) NULL,
        descricao VARCHAR(300) NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS estrutura_dre`);
  }
}
