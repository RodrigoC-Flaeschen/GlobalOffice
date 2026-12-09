import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Número do pedido e item do pedido de origem, por item de venda da receita.
 */
export class AddPedidoFinReceitasItens1737000000107 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas_itens
        ADD COLUMN IF NOT EXISTS numero_pedido VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS item_pedido VARCHAR(50) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas_itens
        DROP COLUMN IF EXISTS numero_pedido,
        DROP COLUMN IF EXISTS item_pedido
    `);
  }
}
