import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDocumentosRegistradosTable1737000000043 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS documentos_registrados (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        cliente_nome VARCHAR(300) NULL,
        processo VARCHAR(200) NULL,
        titulo VARCHAR(300) NULL,
        conteudo TEXT NULL,
        data_geracao DATE NULL,
        template_id INT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS documentos_registrados`);
  }
}
