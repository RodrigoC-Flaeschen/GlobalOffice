import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Redesenha os campos de fin_config_boletos para refletir o padrão completo
 * de configuração de emissão de boletos (modelo, cedente, multa/juros, PIX
 * e credenciais de API), substituindo os campos simplificados iniciais.
 */
export class RedesignConfigBoletosFields1737000000085 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_config_boletos
        DROP COLUMN IF EXISTS cnpj_cedente,
        DROP COLUMN IF EXISTS instrucao1,
        DROP COLUMN IF EXISTS instrucao2,
        ADD COLUMN IF NOT EXISTS modelo                    VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS cod_cedente                VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS variacao                   VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS especie_doc                VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS local_pagamento            VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS aceite                     VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS numero_contrato            VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS instrucoes_gerais          TEXT NULL,
        ADD COLUMN IF NOT EXISTS tipo_multa                 VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS valor_multa                DECIMAL(14,2) NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS prazo_multa_dias           INTEGER NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS tipo_juros                 VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS valor_juros                DECIMAL(14,2) NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS prazo_juros_dias           INTEGER NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS usa_api                    BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS client_id                  VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS opcao_pix                  VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS client_secret              VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS key_user                   VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS texto_alternativo_email    TEXT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_config_boletos
        DROP COLUMN IF EXISTS modelo,
        DROP COLUMN IF EXISTS cod_cedente,
        DROP COLUMN IF EXISTS variacao,
        DROP COLUMN IF EXISTS especie_doc,
        DROP COLUMN IF EXISTS local_pagamento,
        DROP COLUMN IF EXISTS aceite,
        DROP COLUMN IF EXISTS numero_contrato,
        DROP COLUMN IF EXISTS instrucoes_gerais,
        DROP COLUMN IF EXISTS tipo_multa,
        DROP COLUMN IF EXISTS valor_multa,
        DROP COLUMN IF EXISTS prazo_multa_dias,
        DROP COLUMN IF EXISTS tipo_juros,
        DROP COLUMN IF EXISTS valor_juros,
        DROP COLUMN IF EXISTS prazo_juros_dias,
        DROP COLUMN IF EXISTS usa_api,
        DROP COLUMN IF EXISTS client_id,
        DROP COLUMN IF EXISTS opcao_pix,
        DROP COLUMN IF EXISTS client_secret,
        DROP COLUMN IF EXISTS key_user,
        DROP COLUMN IF EXISTS texto_alternativo_email,
        ADD COLUMN IF NOT EXISTS cnpj_cedente VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS instrucao1 VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS instrucao2 VARCHAR(300) NULL
    `);
  }
}
