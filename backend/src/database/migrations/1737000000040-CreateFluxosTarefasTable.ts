import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFluxosTarefasTable1737000000040 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS fluxos_tarefas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        titulo VARCHAR(200) NULL,
        classificacao VARCHAR(100) NULL,
        materia VARCHAR(100) NULL,
        gestor VARCHAR(200) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS fluxos_tarefas`);
  }
}
