import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDocumentosTemplatesTable1737000000042 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS documentos_templates (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        titulo VARCHAR(300) NULL,
        conteudo TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS documentos_templates`);
  }
}
