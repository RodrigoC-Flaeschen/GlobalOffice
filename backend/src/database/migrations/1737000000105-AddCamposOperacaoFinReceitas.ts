import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Campos de operação fiscal na receita: tipo de operação, série,
 * natureza da operação (todos vinculados à tabela genérica
 * tabelas_itens) e vendedor (vinculado a pessoas com tipo_vendedor).
 */
export class AddCamposOperacaoFinReceitas1737000000105 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        ADD COLUMN IF NOT EXISTS tipo_operacao_id INT NULL,
        ADD COLUMN IF NOT EXISTS serie_id INT NULL,
        ADD COLUMN IF NOT EXISTS natureza_operacao_id INT NULL,
        ADD COLUMN IF NOT EXISTS vendedor_id INT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        DROP COLUMN IF EXISTS tipo_operacao_id,
        DROP COLUMN IF EXISTS serie_id,
        DROP COLUMN IF EXISTS natureza_operacao_id,
        DROP COLUMN IF EXISTS vendedor_id
    `);
  }
}
