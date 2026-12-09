import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddQuitacaoToFinRegistrosCobranca1737000000127 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_registros_cobranca
        ADD COLUMN IF NOT EXISTS data_pagamento DATE NULL,
        ADD COLUMN IF NOT EXISTS valor_pago DECIMAL(15,2) NULL,
        ADD COLUMN IF NOT EXISTS forma_pagamento VARCHAR(100) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_registros_cobranca
        DROP COLUMN IF EXISTS data_pagamento,
        DROP COLUMN IF EXISTS valor_pago,
        DROP COLUMN IF EXISTS forma_pagamento
    `);
  }
}
