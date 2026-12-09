import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSmtpConfigTable1737000000016 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE IF NOT EXISTS smtp_configs (
        id          SERIAL PRIMARY KEY,
        tenant_id   UUID            NULL,
        remetente   VARCHAR(255)    NOT NULL DEFAULT '',
        nome_padrao VARCHAR(255)    NOT NULL DEFAULT '',
        host        VARCHAR(255)    NOT NULL DEFAULT '',
        porta       INTEGER         NOT NULL DEFAULT 587,
        usuario     VARCHAR(255)    NOT NULL DEFAULT '',
        senha       VARCHAR(500)    NOT NULL DEFAULT '',
        copia_automatica BOOLEAN    NOT NULL DEFAULT FALSE,
        created_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW()
      )
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS smtp_configs`);
  }
}
