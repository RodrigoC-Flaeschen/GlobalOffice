import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCamposFinRascunhos1737000000131 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_rascunhos
        ADD COLUMN IF NOT EXISTS favorecido_id INT NULL,
        ADD COLUMN IF NOT EXISTS processo VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS data_vencimento DATE NULL,
        ADD COLUMN IF NOT EXISTS data_fechamento DATE NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_rascunhos
        DROP COLUMN IF EXISTS favorecido_id,
        DROP COLUMN IF EXISTS processo,
        DROP COLUMN IF EXISTS data_vencimento,
        DROP COLUMN IF EXISTS data_fechamento
    `);
  }
}
