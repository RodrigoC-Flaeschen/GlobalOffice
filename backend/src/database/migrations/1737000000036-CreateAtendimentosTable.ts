import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAtendimentosTable1737000000036 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS atendimentos (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        cliente_nome VARCHAR(300) NULL,
        data DATE NULL,
        hora TIME NULL,
        executor VARCHAR(200) NULL,
        tipo_atendimento VARCHAR(100) NULL,
        assunto VARCHAR(200) NULL,
        detalhamento TEXT NULL,
        opcao VARCHAR(20) NULL,
        confirmado BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS atendimentos`);
  }
}
