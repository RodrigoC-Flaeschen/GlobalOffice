import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Base do módulo Jurídico (etapa 1): cadastro de foros e regras de pasta automática.
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS (o banco separado é o
 * isolamento). Exclusão lógica (deleted_at), como nos demais registros jurídicos.
 */
export class CreateJuridicoBase1737000000145 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_foros (
        id SERIAL PRIMARY KEY,
        descricao VARCHAR(200) NOT NULL,
        sigla VARCHAR(20) NULL,
        grupo VARCHAR(20) NULL
          CHECK (grupo IN ('federal', 'trabalho', 'comum', 'eleitoral', 'militar')),
        grau SMALLINT NULL CHECK (grau BETWEEN 1 AND 3),
        orgao VARCHAR(100) NULL,
        comarca VARCHAR(100) NULL,
        numero VARCHAR(10) NULL,
        uf CHAR(2) NULL,
        regiao VARCHAR(100) NULL,
        site VARCHAR(1000) NULL,
        api_parametro VARCHAR(100) NULL,
        atualiza_robo BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_foros_uf ON jur_foros (uf) WHERE deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_jur_foros_descricao ON jur_foros (lower(descricao)) WHERE deleted_at IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS jur_pastas_automaticas (
        id SERIAL PRIMARY KEY,
        prefixo VARCHAR(10) NOT NULL DEFAULT '',
        contador INT NOT NULL DEFAULT 0 CHECK (contador >= 0),
        tamanho SMALLINT NOT NULL DEFAULT 6 CHECK (tamanho BETWEEN 1 AND 12),
        detalhamento VARCHAR(200) NULL,
        padrao BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at TIMESTAMPTZ NULL
      )
    `);
    // Só uma regra pode ser a padrão (a usada no cadastro de processos).
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_jur_pastas_automaticas_padrao
        ON jur_pastas_automaticas (padrao) WHERE padrao AND deleted_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS jur_pastas_automaticas`);
    await queryRunner.query(`DROP TABLE IF EXISTS jur_foros`);
  }
}
