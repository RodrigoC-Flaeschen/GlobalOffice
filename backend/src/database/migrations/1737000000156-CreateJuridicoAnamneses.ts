import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 10: Anamnese Jurídica (recurso anamnese_ia).
 *
 *   jur_anamneses   "Salvar consulta": a referência (nome), o cliente, o processo, os campos
 *                   das abas (dados gerais, partes, fatos, estratégia, provas e consulta IA,
 *                   ver anamnese/campos.ts) e a última resposta da IA
 *
 * Tabela do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoAnamneses1737000000156 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_anamneses (
        id SERIAL PRIMARY KEY,
        referencia VARCHAR(120) NOT NULL,
        cliente_id INT NULL REFERENCES pessoas(id) ON DELETE SET NULL,
        processo_id INT NULL REFERENCES jur_processos(id) ON DELETE SET NULL,
        dados JSONB NOT NULL DEFAULT '{}'::jsonb,
        resposta TEXT NULL,
        respondido_em TIMESTAMPTZ NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_anamneses_processo ON jur_anamneses (processo_id) WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_anamneses`);
  }
}
