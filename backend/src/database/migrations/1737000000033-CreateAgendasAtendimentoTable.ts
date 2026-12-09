import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAgendasAtendimentoTable1737000000033 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS agendas_atendimento (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        data DATE NULL,
        hora_inicio TIME NULL,
        hora_fim TIME NULL,
        cliente_nome VARCHAR(300) NULL,
        tipo_atendimento VARCHAR(100) NULL,
        assunto VARCHAR(200) NULL,
        executor VARCHAR(200) NULL,
        detalhamento TEXT NULL,
        confirmado BOOLEAN NOT NULL DEFAULT false,
        confirmado_em TIMESTAMPTZ NULL,
        confirmado_por VARCHAR(200) NULL,
        opcao VARCHAR(20) NULL,
        escritorio VARCHAR(200) NULL,
        notificacao BOOLEAN NOT NULL DEFAULT false,
        antecedencia INT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS agendas_atendimento`);
  }
}
