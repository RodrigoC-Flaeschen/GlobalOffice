import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFieldsToServicos1737000000064 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE servicos
        ADD COLUMN IF NOT EXISTS exigibilidade VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS ident_nao_exigibilidade VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS numero_processo VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS plano_contas VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS cfop VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS cod_servico VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS item_lista_servicos VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS codigo_nbs VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS moeda VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS csosn VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS iss_pct NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS pis_pct NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS cofins_pct NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS cst_pis VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS cst_cofins VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS mva_st NUMERIC(7,4) NULL,
        ADD COLUMN IF NOT EXISTS codigo_cest VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS cod_trib_nacional VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS clas_trib_bscbs VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS ibscbs_cst VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS cod_serv_trib_mun VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS operacao_onerosa BOOLEAN NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS codigo_contabil VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS historico_padrao VARCHAR(300) NULL
    `);

    await queryRunner.query(`
      ALTER TABLE servicos
        ALTER COLUMN valor TYPE NUMERIC(15,2)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE servicos
        DROP COLUMN IF EXISTS exigibilidade,
        DROP COLUMN IF EXISTS ident_nao_exigibilidade,
        DROP COLUMN IF EXISTS numero_processo,
        DROP COLUMN IF EXISTS plano_contas,
        DROP COLUMN IF EXISTS cfop,
        DROP COLUMN IF EXISTS cod_servico,
        DROP COLUMN IF EXISTS item_lista_servicos,
        DROP COLUMN IF EXISTS codigo_nbs,
        DROP COLUMN IF EXISTS moeda,
        DROP COLUMN IF EXISTS csosn,
        DROP COLUMN IF EXISTS iss_pct,
        DROP COLUMN IF EXISTS pis_pct,
        DROP COLUMN IF EXISTS cofins_pct,
        DROP COLUMN IF EXISTS cst_pis,
        DROP COLUMN IF EXISTS cst_cofins,
        DROP COLUMN IF EXISTS mva_st,
        DROP COLUMN IF EXISTS codigo_cest,
        DROP COLUMN IF EXISTS cod_trib_nacional,
        DROP COLUMN IF EXISTS clas_trib_bscbs,
        DROP COLUMN IF EXISTS ibscbs_cst,
        DROP COLUMN IF EXISTS cod_serv_trib_mun,
        DROP COLUMN IF EXISTS operacao_onerosa,
        DROP COLUMN IF EXISTS codigo_contabil,
        DROP COLUMN IF EXISTS historico_padrao
    `);
  }
}
