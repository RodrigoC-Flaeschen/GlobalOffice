import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExtrasToUsers1737000000073 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS modulos_acesso   JSONB NULL,
        ADD COLUMN IF NOT EXISTS google_calendar_id VARCHAR(255) NULL,
        ADD COLUMN IF NOT EXISTS atalhos           JSONB NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        DROP COLUMN IF EXISTS modulos_acesso,
        DROP COLUMN IF EXISTS google_calendar_id,
        DROP COLUMN IF EXISTS atalhos
    `);
  }
}
