import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddParentIdToTabelasItens1737000000031 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE tabelas_itens
      ADD COLUMN IF NOT EXISTS parent_id INTEGER NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE tabelas_itens DROP COLUMN IF EXISTS parent_id`);
  }
}
