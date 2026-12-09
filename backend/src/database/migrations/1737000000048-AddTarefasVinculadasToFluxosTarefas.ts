import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTarefasVinculadasToFluxosTarefas1737000000048 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE fluxos_tarefas
      ADD COLUMN IF NOT EXISTS tarefas_vinculadas JSONB NULL DEFAULT '[]'::jsonb
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE fluxos_tarefas DROP COLUMN IF EXISTS tarefas_vinculadas
    `);
  }
}
