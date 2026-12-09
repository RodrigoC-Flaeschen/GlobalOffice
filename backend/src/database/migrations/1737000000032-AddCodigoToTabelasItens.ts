import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCodigoToTabelasItens1737000000032 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE tabelas_itens
      ADD COLUMN IF NOT EXISTS codigo VARCHAR(30) NULL
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE tabelas_itens DROP COLUMN IF EXISTS codigo`);
  }
}
