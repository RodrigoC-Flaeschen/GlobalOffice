import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddModeloBoletoToFormasPagamento1737000000066 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE formas_pagamento
        ADD COLUMN IF NOT EXISTS modelo_boleto VARCHAR(200) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE formas_pagamento
        DROP COLUMN IF EXISTS modelo_boleto
    `);
  }
}
