import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFieldsToTarefas1737000000049 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE tarefas
      ADD COLUMN IF NOT EXISTS prazo_desejavel DATE NULL,
      ADD COLUMN IF NOT EXISTS conclusao DATE NULL,
      ADD COLUMN IF NOT EXISTS observacoes_conclusao TEXT NULL
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE tarefas
      DROP COLUMN IF EXISTS prazo_desejavel,
      DROP COLUMN IF EXISTS conclusao,
      DROP COLUMN IF EXISTS observacoes_conclusao
    `);
  }
}
