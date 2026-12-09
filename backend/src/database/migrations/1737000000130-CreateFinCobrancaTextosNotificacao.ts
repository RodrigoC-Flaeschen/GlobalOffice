import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinCobrancaTextosNotificacao1737000000130
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_cobranca_textos_notificacao (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        titulo VARCHAR(200) NOT NULL,
        ordem_disparo INT NULL,
        numero_repeticoes INT NULL,
        email_remetente_nome VARCHAR(200) NULL,
        email_remetente_conta VARCHAR(200) NULL,
        email_assunto VARCHAR(255) NULL,
        email_mensagem TEXT NULL,
        whatsapp_mensagem TEXT NULL,
        deleted_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fin_cobranca_textos_notificacao_tenant
        ON fin_cobranca_textos_notificacao (tenant_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_cobranca_textos_notificacao`);
  }
}
