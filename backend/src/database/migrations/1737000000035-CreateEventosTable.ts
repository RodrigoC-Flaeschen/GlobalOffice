import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEventosTable1737000000035 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS eventos (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        dia VARCHAR(5) NULL,
        evento VARCHAR(300) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS eventos`);
  }
}
