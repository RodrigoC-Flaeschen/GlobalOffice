import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTarefasOcorrenciasTable1737000000050 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS tarefas_ocorrencias (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        tarefa_id INTEGER NOT NULL REFERENCES tarefas(id) ON DELETE CASCADE,
        data_ocorrencia DATE NULL,
        executor VARCHAR(200) NULL,
        detalhamento TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS tarefas_ocorrencias`);
  }
}
