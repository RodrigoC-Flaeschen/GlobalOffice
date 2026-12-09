import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinRegistrosCobrancaTable1737000000114 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_registros_cobranca (
        id                    SERIAL PRIMARY KEY,
        tenant_id             UUID NULL,
        unidade_cobranca_id   INTEGER NOT NULL REFERENCES fin_unidades_cobranca(id) ON DELETE CASCADE,
        cliente_id            INTEGER NULL,
        valor                 NUMERIC(15,2) NOT NULL,
        vencimento            DATE NOT NULL,
        status                VARCHAR(20) NOT NULL DEFAULT 'em dia',
        ultima_notificacao    DATE NULL,
        observacoes           TEXT NULL,
        deleted_at            TIMESTAMPTZ NULL,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fin_registros_cobranca_tenant ON fin_registros_cobranca(tenant_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fin_registros_cobranca_unidade ON fin_registros_cobranca(unidade_cobranca_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_registros_cobranca`);
  }
}
