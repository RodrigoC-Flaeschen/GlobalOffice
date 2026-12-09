import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinCobrancaTarefasTable1737000000115 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_cobranca_tarefas (
        id           SERIAL PRIMARY KEY,
        tenant_id    UUID NULL,
        cliente_id   INTEGER NOT NULL,
        titulo       VARCHAR(200) NOT NULL,
        descricao    TEXT NULL,
        prazo        DATE NULL,
        status       VARCHAR(20) NOT NULL DEFAULT 'pendente',
        deleted_at   TIMESTAMPTZ NULL,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_cobranca_tarefas_tenant ON fin_cobranca_tarefas(tenant_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_cobranca_tarefas_cliente ON fin_cobranca_tarefas(cliente_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_cobranca_tarefas`);
  }
}
