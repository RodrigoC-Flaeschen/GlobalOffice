import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Campos extras da tela de Lançamento de Receitas, espelhando os já
 * existentes em fin_despesas:
 * - fin_receitas: Doc Interno (Alt.) e anexo de documento (arquivo único por receita).
 * - fin_receitas_parcelas: número do documento de recebimento informado na quitação.
 */
export class AddCamposExtrasFinReceitas1737000000101 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        ADD COLUMN IF NOT EXISTS doc_interno TEXT NULL,
        ADD COLUMN IF NOT EXISTS anexo_nome VARCHAR(255) NULL,
        ADD COLUMN IF NOT EXISTS anexo_path VARCHAR(255) NULL,
        ADD COLUMN IF NOT EXISTS anexo_size INT NULL,
        ADD COLUMN IF NOT EXISTS anexo_mime VARCHAR(100) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE fin_receitas_parcelas
        ADD COLUMN IF NOT EXISTS documento VARCHAR(100) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        DROP COLUMN IF EXISTS doc_interno,
        DROP COLUMN IF EXISTS anexo_nome,
        DROP COLUMN IF EXISTS anexo_path,
        DROP COLUMN IF EXISTS anexo_size,
        DROP COLUMN IF EXISTS anexo_mime
    `);
    await queryRunner.query(`
      ALTER TABLE fin_receitas_parcelas DROP COLUMN IF EXISTS documento
    `);
  }
}
