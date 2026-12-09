import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDataFimToAgendaGeral1737000000044 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE agenda_geral
      ADD COLUMN IF NOT EXISTS data_fim DATE NULL
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE agenda_geral
      DROP COLUMN IF EXISTS data_fim
    `);
  }
}
