import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinCobrancasTable1737000000117 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_cobrancas (
        id                  SERIAL PRIMARY KEY,
        tenant_id           UUID NULL,
        cliente_id          INTEGER NOT NULL,
        unidade_cobranca_id INTEGER NOT NULL REFERENCES fin_unidades_cobranca(id) ON DELETE CASCADE,
        data_abertura       DATE NOT NULL,
        negociacao          VARCHAR(20) NULL,
        situacao            VARCHAR(20) NOT NULL DEFAULT 'aberta',
        tipo_cobranca       VARCHAR(20) NULL,
        ultimo_contato      DATE NULL,
        observacoes         TEXT NULL,
        deleted_at          TIMESTAMPTZ NULL,
        created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_cobrancas_tenant ON fin_cobrancas(tenant_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_cobrancas_cliente ON fin_cobrancas(cliente_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_cobrancas_unidade ON fin_cobrancas(unidade_cobranca_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_cobrancas`);
  }
}
