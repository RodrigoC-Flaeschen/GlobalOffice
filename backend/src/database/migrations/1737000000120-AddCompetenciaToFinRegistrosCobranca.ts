import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCompetenciaToFinRegistrosCobranca1737000000120 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_registros_cobranca ADD COLUMN IF NOT EXISTS competencia VARCHAR(7) NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_registros_cobranca DROP COLUMN IF EXISTS competencia`);
  }
}
