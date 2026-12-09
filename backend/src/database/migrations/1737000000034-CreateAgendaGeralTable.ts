import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAgendaGeralTable1737000000034 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS agenda_geral (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        data DATE NULL,
        hora_inicio TIME NULL,
        hora_fim TIME NULL,
        executor VARCHAR(200) NULL,
        compromisso VARCHAR(200) NULL,
        cliente_nome VARCHAR(300) NULL,
        detalhamento TEXT NULL,
        fonte VARCHAR(100) NULL,
        cor VARCHAR(50) NULL,
        local VARCHAR(200) NULL,
        confirmado BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS agenda_geral`);
  }
}
