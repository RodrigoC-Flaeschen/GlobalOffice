import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Desconto e valor líquido por item de venda da receita.
 */
export class AddDescontoValorLiquidoFinReceitasItens1737000000106 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas_itens
        ADD COLUMN IF NOT EXISTS desconto DECIMAL(15,2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS valor_liquido DECIMAL(15,2) NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      UPDATE fin_receitas_itens SET valor_liquido = valor_total WHERE valor_liquido = 0
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas_itens
        DROP COLUMN IF EXISTS desconto,
        DROP COLUMN IF EXISTS valor_liquido
    `);
  }
}
