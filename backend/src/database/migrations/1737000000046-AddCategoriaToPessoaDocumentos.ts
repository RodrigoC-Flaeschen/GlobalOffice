import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCategoriaToPessoaDocumentos1737000000046 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE pessoa_documentos
      ADD COLUMN IF NOT EXISTS categoria VARCHAR(50) NOT NULL DEFAULT 'geral'
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE pessoa_documentos DROP COLUMN IF EXISTS categoria`);
  }
}
