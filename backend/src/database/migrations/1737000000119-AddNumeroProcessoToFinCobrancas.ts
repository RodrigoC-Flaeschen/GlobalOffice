import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNumeroProcessoToFinCobrancas1737000000119 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_cobrancas ADD COLUMN IF NOT EXISTS numero_processo VARCHAR(50) NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_cobrancas DROP COLUMN IF EXISTS numero_processo`);
  }
}
