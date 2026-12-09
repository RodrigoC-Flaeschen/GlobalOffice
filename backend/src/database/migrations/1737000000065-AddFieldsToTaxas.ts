import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFieldsToTaxas1737000000065 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE taxas
        ADD COLUMN IF NOT EXISTS codigo VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS plano_contas VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS moeda VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS codigo_contabil VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS historico_padrao VARCHAR(300) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE taxas
        ALTER COLUMN valor TYPE NUMERIC(15,2)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE taxas
        DROP COLUMN IF EXISTS codigo,
        DROP COLUMN IF EXISTS plano_contas,
        DROP COLUMN IF EXISTS moeda,
        DROP COLUMN IF EXISTS codigo_contabil,
        DROP COLUMN IF EXISTS historico_padrao
    `);
  }
}
