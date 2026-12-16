import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, etapa 9 (parte 3): cálculos de atualização monetária salvos.
 *
 *   jur_calculos   "Salvar parâmetros do cálculo": a referência (nome), o cliente e o
 *                  processo, os parâmetros (índice, datas, juros, multa, honorários) e as
 *                  parcelas e despesas lançadas, para "Recuperar cálculos anteriores"
 *
 * O índice de correção vem da tabela central indices_correcao (não é copiado).
 * Tabela do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoCalculos1737000000155 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_calculos (
        id SERIAL PRIMARY KEY,
        referencia VARCHAR(120) NOT NULL,
        cliente_id INT NULL REFERENCES pessoas(id) ON DELETE SET NULL,
        processo_id INT NULL REFERENCES jur_processos(id) ON DELETE SET NULL,
        parametros JSONB NOT NULL,
        lancamentos JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_calculos_processo ON jur_calculos (processo_id) WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_calculos`);
  }
}
