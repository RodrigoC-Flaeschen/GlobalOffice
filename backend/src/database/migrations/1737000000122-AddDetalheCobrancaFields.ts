import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDetalheCobrancaFields1737000000122 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobrancas
        ADD COLUMN IF NOT EXISTS objeto_cobranca TEXT NULL,
        ADD COLUMN IF NOT EXISTS percentual_honorarios DECIMAL(5,2) NOT NULL DEFAULT 10,
        ADD COLUMN IF NOT EXISTS percentual_multa DECIMAL(5,2) NOT NULL DEFAULT 2,
        ADD COLUMN IF NOT EXISTS percentual_juros DECIMAL(5,2) NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS acrescimos DECIMAL(15,2) NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_cobranca_historico_contatos (
        id            SERIAL PRIMARY KEY,
        tenant_id     UUID NULL,
        cobranca_id   INTEGER NOT NULL REFERENCES fin_cobrancas(id) ON DELETE CASCADE,
        data          DATE NOT NULL,
        horario       VARCHAR(5) NULL,
        detalhamento  TEXT NOT NULL,
        operador      VARCHAR(200) NULL,
        deleted_at    TIMESTAMPTZ NULL,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_cobranca_historico_cobranca ON fin_cobranca_historico_contatos(cobranca_id)`);

    await queryRunner.query(`ALTER TABLE fin_cobranca_tarefas ADD COLUMN IF NOT EXISTS cobranca_id INTEGER NULL`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_cobranca_tarefas_cobranca ON fin_cobranca_tarefas(cobranca_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_fin_cobranca_tarefas_cobranca`);
    await queryRunner.query(`ALTER TABLE fin_cobranca_tarefas DROP COLUMN IF EXISTS cobranca_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_cobranca_historico_contatos`);
    await queryRunner.query(`
      ALTER TABLE fin_cobrancas
        DROP COLUMN IF EXISTS objeto_cobranca,
        DROP COLUMN IF EXISTS percentual_honorarios,
        DROP COLUMN IF EXISTS percentual_multa,
        DROP COLUMN IF EXISTS percentual_juros,
        DROP COLUMN IF EXISTS acrescimos
    `);
  }
}
