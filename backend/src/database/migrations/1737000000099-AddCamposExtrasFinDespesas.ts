import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Campos extras da tela de Lançamento de Despesas:
 * - fin_despesas: Doc Interno (Alt.) e anexo de documento (arquivo único por despesa).
 * - fin_despesas_parcelas: número do documento de pagamento informado na quitação.
 */
export class AddCamposExtrasFinDespesas1737000000099 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_despesas
        ADD COLUMN IF NOT EXISTS doc_interno TEXT NULL,
        ADD COLUMN IF NOT EXISTS anexo_nome VARCHAR(255) NULL,
        ADD COLUMN IF NOT EXISTS anexo_path VARCHAR(255) NULL,
        ADD COLUMN IF NOT EXISTS anexo_size INT NULL,
        ADD COLUMN IF NOT EXISTS anexo_mime VARCHAR(100) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE fin_despesas_parcelas
        ADD COLUMN IF NOT EXISTS documento VARCHAR(100) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_despesas
        DROP COLUMN IF EXISTS doc_interno,
        DROP COLUMN IF EXISTS anexo_nome,
        DROP COLUMN IF EXISTS anexo_path,
        DROP COLUMN IF EXISTS anexo_size,
        DROP COLUMN IF EXISTS anexo_mime
    `);
    await queryRunner.query(`
      ALTER TABLE fin_despesas_parcelas DROP COLUMN IF EXISTS documento
    `);
  }
}
