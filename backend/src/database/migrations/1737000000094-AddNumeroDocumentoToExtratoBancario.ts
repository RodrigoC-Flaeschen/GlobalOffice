import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Guarda o número do documento (nº do cheque/DOC/referência), quando o
 * arquivo OFX traz essa informação para o lançamento do extrato.
 */
export class AddNumeroDocumentoToExtratoBancario1737000000094
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_extrato_bancario
      ADD COLUMN IF NOT EXISTS numero_documento VARCHAR(50) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_extrato_bancario DROP COLUMN IF EXISTS numero_documento`);
  }
}
