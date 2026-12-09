import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePessoaDocumentosTable1737000000013 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE pessoa_documentos (
        id SERIAL PRIMARY KEY,
        pessoa_id INTEGER NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
        tenant_id UUID,
        nome VARCHAR(255) NOT NULL,
        tipo_documento VARCHAR(100),
        observacao TEXT,
        arquivo_nome VARCHAR(255),
        arquivo_path VARCHAR(500),
        arquivo_size INTEGER,
        arquivo_mime VARCHAR(100),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX idx_pessoa_documentos_pessoa ON pessoa_documentos(pessoa_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS pessoa_documentos;`);
  }
}
