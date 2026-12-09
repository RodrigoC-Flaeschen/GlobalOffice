import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDocumentosDigitalizadosTable1737000000041 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS documentos_digitalizados (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        cliente_nome VARCHAR(300) NULL,
        tipo_documento VARCHAR(100) NULL,
        formato VARCHAR(30) NULL,
        recebimento DATE NULL,
        devolucao DATE NULL,
        observacao TEXT NULL,
        arquivo_path VARCHAR(500) NULL,
        arquivo_original_nome VARCHAR(300) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS documentos_digitalizados`);
  }
}
