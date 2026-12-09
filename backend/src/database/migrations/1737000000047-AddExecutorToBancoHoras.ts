import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExecutorToBancoHoras1737000000047 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE banco_horas
      ADD COLUMN IF NOT EXISTS executor VARCHAR(200) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE banco_horas DROP COLUMN IF EXISTS executor
    `);
  }
}
