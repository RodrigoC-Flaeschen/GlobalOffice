import { MigrationInterface, QueryRunner } from 'typeorm';

export class Add2FAToTenants1737000000029 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE tenants
        ADD COLUMN IF NOT EXISTS autenticacao_2fa BOOLEAN NOT NULL DEFAULT FALSE
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE tenants DROP COLUMN IF EXISTS autenticacao_2fa
    `);
  }
}
