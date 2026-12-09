import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEscritoriosTable1737000000018 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE IF NOT EXISTS escritorios (
        id                  SERIAL PRIMARY KEY,
        tenant_id           UUID          NULL,
        escritorio          VARCHAR(200)  NOT NULL,
        cnpj                VARCHAR(20)   NULL,
        cep                 VARCHAR(10)   NULL,
        endereco            VARCHAR(200)  NULL,
        numero              VARCHAR(20)   NULL,
        complemento         VARCHAR(100)  NULL,
        bairro              VARCHAR(100)  NULL,
        cidade              VARCHAR(100)  NULL,
        uf                  VARCHAR(2)    NULL,
        cod_municipio       VARCHAR(20)   NULL,
        telefone            VARCHAR(30)   NULL,
        email               VARCHAR(200)  NULL,
        inscricao_estadual  VARCHAR(50)   NULL,
        inscricao_municipal VARCHAR(50)   NULL,
        cnae                VARCHAR(20)   NULL,
        created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        deleted_at          TIMESTAMPTZ   NULL
      )
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS escritorios`);
  }
}
