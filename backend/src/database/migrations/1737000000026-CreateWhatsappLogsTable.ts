import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateWhatsappLogsTable1737000000026 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS whatsapp_logs (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        emitente VARCHAR(255) NOT NULL DEFAULT '',
        destinatario VARCHAR(50) NOT NULL DEFAULT '',
        mensagem TEXT NULL,
        arquivo VARCHAR(500) NULL,
        solicitacao_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        envio_at TIMESTAMPTZ NULL,
        ocorrencia VARCHAR(255) NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_tenant ON whatsapp_logs(tenant_id)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS whatsapp_logs`);
  }
}
