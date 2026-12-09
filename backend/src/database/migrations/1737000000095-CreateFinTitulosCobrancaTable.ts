import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Tabela de Títulos de Cobrança — faturas geradas a partir de contratos financeiros,
 * usadas na tela Financeiro > Contratos > Títulos de Cobrança.
 */
export class CreateFinTitulosCobrancaTable1737000000095
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_titulos_cobranca (
        id                  SERIAL PRIMARY KEY,
        tenant_id           UUID NULL,
        contrato_id         INTEGER NULL,
        cliente_id          INTEGER NULL,
        escritorio_id       INTEGER NULL,
        tipo_cobranca_id    INTEGER NULL,
        serie_nfe_id        INTEGER NULL,
        centro_custo_id     INTEGER NULL,
        forma_pagamento_id  INTEGER NULL,
        numero              VARCHAR(30) NULL,
        data                DATE NOT NULL,
        valor               DECIMAL(15,2) NOT NULL DEFAULT 0,
        status              VARCHAR(20) NOT NULL DEFAULT 'aberto',
        observacoes         TEXT NULL,
        deleted_at          TIMESTAMPTZ NULL,
        created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_titulos_cobranca_tenant ON fin_titulos_cobranca(tenant_id);`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_titulos_cobranca_cliente ON fin_titulos_cobranca(cliente_id);`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_titulos_cobranca_contrato ON fin_titulos_cobranca(contrato_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_titulos_cobranca`);
  }
}
