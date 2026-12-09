import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFieldsToEstruturaDre1737000000069 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE estrutura_dre
        ADD COLUMN IF NOT EXISTS conta_resultado VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS opcao_vinculacao VARCHAR(50) NULL DEFAULT 'Conta título',
        ADD COLUMN IF NOT EXISTS contas_referenciadas JSONB NULL DEFAULT '[]',
        ADD COLUMN IF NOT EXISTS conta_resultado1 VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS operacao VARCHAR(10) NULL DEFAULT '+',
        ADD COLUMN IF NOT EXISTS conta_resultado2 VARCHAR(300) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE estrutura_dre
        DROP COLUMN IF EXISTS conta_resultado,
        DROP COLUMN IF EXISTS opcao_vinculacao,
        DROP COLUMN IF EXISTS contas_referenciadas,
        DROP COLUMN IF EXISTS conta_resultado1,
        DROP COLUMN IF EXISTS operacao,
        DROP COLUMN IF EXISTS conta_resultado2
    `);
  }
}
