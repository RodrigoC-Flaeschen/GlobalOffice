import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLancamentoEValorTotalParcelamentoToFinCobrancas1737000000123
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobrancas
        ADD COLUMN IF NOT EXISTS data_lancamento DATE NULL,
        ADD COLUMN IF NOT EXISTS valor_total_parcelamento DECIMAL(15,2) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobrancas
        DROP COLUMN IF EXISTS data_lancamento,
        DROP COLUMN IF EXISTS valor_total_parcelamento
    `);
  }
}
