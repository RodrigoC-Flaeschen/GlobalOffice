import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBancoHorasTable1737000000037 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS banco_horas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        data DATE NULL,
        processo VARCHAR(200) NULL,
        cliente_nome VARCHAR(300) NULL,
        advogado VARCHAR(200) NULL,
        area VARCHAR(100) NULL,
        tarefa VARCHAR(200) NULL,
        setor VARCHAR(100) NULL,
        tipo_cobranca VARCHAR(100) NULL,
        tabela_honorarios VARCHAR(200) NULL,
        detalhamento TEXT NULL,
        inicio TIMESTAMPTZ NULL,
        fim TIMESTAMPTZ NULL,
        tempo_total VARCHAR(20) NULL,
        cobrar BOOLEAN NOT NULL DEFAULT true,
        valor_diferenciado DECIMAL(15,2) NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS banco_horas`);
  }
}
