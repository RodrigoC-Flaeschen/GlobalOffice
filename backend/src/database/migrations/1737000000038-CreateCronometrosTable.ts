import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCronometrosTable1737000000038 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS cronometros (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        inicio TIMESTAMPTZ NULL,
        tempo_total VARCHAR(20) NULL,
        processo VARCHAR(200) NULL,
        cliente_nome VARCHAR(300) NULL,
        tarefa VARCHAR(200) NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'em-andamento',
        area VARCHAR(100) NULL,
        setor VARCHAR(100) NULL,
        tipo_cobranca VARCHAR(100) NULL,
        tabela_honorarios VARCHAR(200) NULL,
        valor_diferenciado DECIMAL(15,2) NULL DEFAULT 0,
        detalhamento TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS cronometros`);
  }
}
