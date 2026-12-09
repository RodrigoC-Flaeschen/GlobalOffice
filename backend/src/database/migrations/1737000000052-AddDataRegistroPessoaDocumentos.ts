import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDataRegistroPessoaDocumentos1737000000052 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE pessoa_documentos
      ADD COLUMN IF NOT EXISTS data_registro DATE NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE pessoa_documentos
      DROP COLUMN IF EXISTS data_registro
    `);
  }
}
