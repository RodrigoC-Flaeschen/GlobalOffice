import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFieldsToContasFinanceiras1737000000070 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE contas_financeiras
        ADD COLUMN IF NOT EXISTS classificacao VARCHAR(50) NULL DEFAULT 'Conta Título',
        ADD COLUMN IF NOT EXISTS conta_mae_id INT NULL,
        ADD COLUMN IF NOT EXISTS numero_banco VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS codigo_contabil VARCHAR(100) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE contas_financeiras
        DROP COLUMN IF EXISTS classificacao,
        DROP COLUMN IF EXISTS conta_mae_id,
        DROP COLUMN IF EXISTS numero_banco,
        DROP COLUMN IF EXISTS codigo_contabil
    `);
  }
}
