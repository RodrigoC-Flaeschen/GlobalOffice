import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Separa o campo "Banco" em duas informações: número do banco (código) e
 * nome do banco — mesmo padrão já usado em Contas Financeiras
 * (numero_banco + banco).
 */
export class AddNumeroBancoToConfigBoletos1737000000086 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_config_boletos
        ADD COLUMN IF NOT EXISTS numero_banco VARCHAR(20) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_config_boletos
        DROP COLUMN IF EXISTS numero_banco
    `);
  }
}
