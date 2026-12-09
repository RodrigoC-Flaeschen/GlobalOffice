import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddValorExtraToFinCobrancaNegociacoes1737000000126 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobranca_negociacoes
        ADD COLUMN IF NOT EXISTS valor_extra DECIMAL(15,2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS valor_extra_descricao VARCHAR(255) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobranca_negociacoes
        DROP COLUMN IF EXISTS valor_extra,
        DROP COLUMN IF EXISTS valor_extra_descricao
    `);
  }
}
