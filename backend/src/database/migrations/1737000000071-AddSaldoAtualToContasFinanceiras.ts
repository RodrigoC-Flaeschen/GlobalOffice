import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSaldoAtualToContasFinanceiras1737000000071 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE contas_financeiras
        ADD COLUMN IF NOT EXISTS saldo_atual DECIMAL(15,2) NULL DEFAULT 0
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE contas_financeiras
        DROP COLUMN IF EXISTS saldo_atual
    `);
  }
}
