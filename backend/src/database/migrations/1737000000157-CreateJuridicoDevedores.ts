import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jurídico, Cobranças/Execuções (recurso cobrancas): cadastro de devedores.
 *
 *   jur_devedores         o devedor (uma pessoa do cadastro) de um credor (cliente do
 *                         escritório), com matrícula, UF, grupo e o processo quando a
 *                         dívida é ajuizada
 *   jur_devedor_dividas   as parcelas da dívida: competência, vencimento e valor original
 *
 * jur_acordos passa a aceitar acordo sem processo (acordo extrajudicial com o devedor):
 * o acordo precisa ter o processo ou o devedor.
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class CreateJuridicoDevedores1737000000157 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_devedores (
        id SERIAL PRIMARY KEY,
        pessoa_id INT NOT NULL REFERENCES pessoas(id),
        credor_id INT NULL REFERENCES pessoas(id) ON DELETE SET NULL,
        matricula VARCHAR(30) NULL,
        uf CHAR(2) NULL,
        grupo_id INT NULL,
        processo_id INT NULL REFERENCES jur_processos(id) ON DELETE SET NULL,
        data_ajuizamento DATE NULL,
        observacoes TEXT NULL,
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    // O mesmo devedor só uma vez para cada credor.
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_jur_devedores_pessoa_credor
         ON jur_devedores (pessoa_id, COALESCE(credor_id, 0)) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_devedores_credor ON jur_devedores (credor_id) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_devedores_processo ON jur_devedores (processo_id) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_devedor_dividas (
        id SERIAL PRIMARY KEY,
        devedor_id INT NOT NULL REFERENCES jur_devedores(id) ON DELETE CASCADE,
        competencia CHAR(7) NULL,
        vencimento DATE NOT NULL,
        valor NUMERIC(15,2) NOT NULL CHECK (valor > 0),
        observacao VARCHAR(200) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_devedor_dividas_devedor ON jur_devedor_dividas (devedor_id, vencimento)`,
    );
    await queryRunner.query(
      `ALTER TABLE jur_acordos ALTER COLUMN processo_id DROP NOT NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE jur_acordos ADD CONSTRAINT ck_jur_acordos_processo_ou_devedor
        CHECK (processo_id IS NOT NULL OR devedor_id IS NOT NULL)
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_acordos_devedor ON jur_acordos (devedor_id) WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_jur_acordos_devedor`);
    await queryRunner.query(
      `ALTER TABLE jur_acordos DROP CONSTRAINT IF EXISTS ck_jur_acordos_processo_ou_devedor`,
    );
    // Acordos extrajudiciais não cabem na estrutura antiga (processo obrigatório).
    await queryRunner.query(
      `DELETE FROM jur_acordos WHERE processo_id IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE jur_acordos ALTER COLUMN processo_id SET NOT NULL`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS jur_devedor_dividas`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_devedores`);
  }
}
