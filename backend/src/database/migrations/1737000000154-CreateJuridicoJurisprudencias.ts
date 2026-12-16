import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 9 (parte 1): jurisprudências do escritório.
 *
 *   jur_jurisprudencias   decisões guardadas para consulta: ramo do direito, classe do
 *                         processo, órgão julgador e relator (listas de Tabelas), datas do
 *                         julgamento e da publicação, publicação, ementa, decisão e o
 *                         arquivo do acórdão
 *
 * A pesquisa procura palavras na ementa e na decisão sem diferenciar acentos (unaccent,
 * migration 90). Tabela do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoJurisprudencias1737000000154 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_jurisprudencias (
        id SERIAL PRIMARY KEY,
        ramo_direito_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        classe_processo_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        orgao_julgador_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        relator_id INT NULL REFERENCES tabelas_itens(id) ON DELETE SET NULL,
        data_julgamento DATE NULL,
        data_publicacao DATE NULL,
        publicacao VARCHAR(100) NULL,
        ementa TEXT NOT NULL,
        decisao TEXT NULL,
        acordao_nome VARCHAR(255) NULL,
        acordao_path VARCHAR(255) NULL,
        acordao_mime VARCHAR(100) NULL,
        acordao_size INT NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_jurisprudencias_julgamento ON jur_jurisprudencias (data_julgamento) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_jurisprudencias_ramo_classe ON jur_jurisprudencias (ramo_direito_id, classe_processo_id) WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_jurisprudencias`);
  }
}
