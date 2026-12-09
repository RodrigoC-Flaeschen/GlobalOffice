import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNegociacaoParcelamento1737000000124 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_cobranca_negociacoes (
        id                    SERIAL PRIMARY KEY,
        tenant_id             UUID NULL,
        cobranca_id           INTEGER NOT NULL REFERENCES fin_cobrancas(id) ON DELETE CASCADE,
        data_negociacao       DATE NOT NULL,
        quantidade_parcelas   INTEGER NOT NULL,
        valor_total           DECIMAL(15,2) NOT NULL,
        deleted_at            TIMESTAMPTZ NULL,
        created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_cobranca_negociacoes_cobranca ON fin_cobranca_negociacoes(cobranca_id)`);

    await queryRunner.query(`
      ALTER TABLE fin_registros_cobranca
        ADD COLUMN IF NOT EXISTS negociacao_id INTEGER NULL REFERENCES fin_cobranca_negociacoes(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS tipo_registro VARCHAR(10) NOT NULL DEFAULT 'debito',
        ADD COLUMN IF NOT EXISTS numero_parcela INTEGER NULL
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_registros_cobranca_negociacao ON fin_registros_cobranca(negociacao_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_fin_registros_cobranca_negociacao`);
    await queryRunner.query(`
      ALTER TABLE fin_registros_cobranca
        DROP COLUMN IF EXISTS negociacao_id,
        DROP COLUMN IF EXISTS tipo_registro,
        DROP COLUMN IF EXISTS numero_parcela
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_cobranca_negociacoes`);
  }
}
