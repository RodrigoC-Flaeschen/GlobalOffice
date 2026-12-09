import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Marca se a receita é uma NFe (produtos, pode ter vários itens) ou uma
 * NFSe (nota de serviço, que por regra fiscal só pode ter 1 item) — ver
 * botões "+ Nova NFe" / "+ Nova NFSe" no Lançamento de Receitas.
 */
export class AddTipoDocumentoFinReceitas1737000000110 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        ADD COLUMN IF NOT EXISTS tipo_documento VARCHAR(10) NOT NULL DEFAULT 'nfe'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        DROP COLUMN IF EXISTS tipo_documento
    `);
  }
}
