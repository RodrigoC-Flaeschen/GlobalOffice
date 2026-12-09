import { MigrationInterface, QueryRunner } from 'typeorm';

export class Create2FAOtpTable1737000000030 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS two_fa_otp (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     UUID         NOT NULL,
        token       VARCHAR(64)  NOT NULL UNIQUE,
        code        VARCHAR(6)   NOT NULL,
        expires_at  TIMESTAMP    NOT NULL,
        used        BOOLEAN      NOT NULL DEFAULT FALSE,
        created_at  TIMESTAMP    NOT NULL DEFAULT NOW()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS two_fa_otp`);
  }
}
