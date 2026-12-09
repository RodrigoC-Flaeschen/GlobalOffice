import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFieldsToProdutos1737000000062 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE produtos
        ADD COLUMN IF NOT EXISTS tipo_tributacao VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS plano_contas VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS cfop VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS ncm VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS valor NUMERIC(15,2) NULL,
        ADD COLUMN IF NOT EXISTS moeda VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS csosn VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS icms_pct NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS cst_icms VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS reducao_pct NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS reposicao VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS pis_pct NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS cst_pis VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS mva_st NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS codigo_cest VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS cofins_pct NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS cst_cofins VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS origem VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS ipi_pct NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS cst_ipi VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS ean VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS codigo_contabil VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS historico_padrao VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS marca VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS referencia VARCHAR(200) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE produtos
        DROP COLUMN IF EXISTS tipo_tributacao,
        DROP COLUMN IF EXISTS plano_contas,
        DROP COLUMN IF EXISTS cfop,
        DROP COLUMN IF EXISTS ncm,
        DROP COLUMN IF EXISTS valor,
        DROP COLUMN IF EXISTS moeda,
        DROP COLUMN IF EXISTS csosn,
        DROP COLUMN IF EXISTS icms_pct,
        DROP COLUMN IF EXISTS cst_icms,
        DROP COLUMN IF EXISTS reducao_pct,
        DROP COLUMN IF EXISTS reposicao,
        DROP COLUMN IF EXISTS pis_pct,
        DROP COLUMN IF EXISTS cst_pis,
        DROP COLUMN IF EXISTS mva_st,
        DROP COLUMN IF EXISTS codigo_cest,
        DROP COLUMN IF EXISTS cofins_pct,
        DROP COLUMN IF EXISTS cst_cofins,
        DROP COLUMN IF EXISTS origem,
        DROP COLUMN IF EXISTS ipi_pct,
        DROP COLUMN IF EXISTS cst_ipi,
        DROP COLUMN IF EXISTS ean,
        DROP COLUMN IF EXISTS codigo_contabil,
        DROP COLUMN IF EXISTS historico_padrao,
        DROP COLUMN IF EXISTS marca,
        DROP COLUMN IF EXISTS referencia
    `);
  }
}
