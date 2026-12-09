import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEmpresasTable1737000000022 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE IF NOT EXISTS empresas (
        id                            SERIAL PRIMARY KEY,
        tenant_id                     UUID           NOT NULL,
        cnpj                          VARCHAR(20)    NULL,
        principal                     BOOLEAN        NOT NULL DEFAULT false,
        logomarca                     TEXT           NULL,
        razao_social                  VARCHAR(200)   NOT NULL,
        fantasia                      VARCHAR(200)   NULL,
        inscricao_estadual            VARCHAR(50)    NULL,
        inscricao_municipal           VARCHAR(50)    NULL,
        cnae                          VARCHAR(20)    NULL,
        cep                           VARCHAR(10)    NULL,
        endereco                      VARCHAR(300)   NULL,
        numero                        VARCHAR(20)    NULL,
        complemento                   VARCHAR(100)   NULL,
        bairro                        VARCHAR(100)   NULL,
        cidade                        VARCHAR(100)   NULL,
        uf                            VARCHAR(2)     NULL,
        cod_municipio                 VARCHAR(20)    NULL,
        email_financeiro              VARCHAR(200)   NULL,
        telefone                      VARCHAR(30)    NULL,
        regime_tributacao             VARCHAR(50)    NOT NULL DEFAULT 'lucro_presumido',
        optante_sn                    VARCHAR(30)    NOT NULL DEFAULT 'nao_optante',
        email_contador                VARCHAR(200)   NULL,
        cnpj_contador                 VARCHAR(20)    NULL,
        codigo_contabil               VARCHAR(50)    NULL,
        envia_nfe_individuais         BOOLEAN        NOT NULL DEFAULT false,
        texto_padrao_iss              TEXT           NULL,
        cod_trib_municipio            VARCHAR(20)    NULL,
        sociedade_uniprofissional     BOOLEAN        NOT NULL DEFAULT false,
        email_alternativo             VARCHAR(200)   NULL,
        fluxo_cadastro_clientes       VARCHAR(100)   NULL,
        prazo_padrao                  INTEGER        NOT NULL DEFAULT 0,
        texto_boas_vindas             TEXT           NULL,
        created_at                    TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        updated_at                    TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
        deleted_at                    TIMESTAMPTZ    NULL
      )
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS empresas`);
  }
}
