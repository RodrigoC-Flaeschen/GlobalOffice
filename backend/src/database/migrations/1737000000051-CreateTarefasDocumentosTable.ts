import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTarefasDocumentosTable1737000000051 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS tarefas_documentos (
        id            SERIAL PRIMARY KEY,
        tenant_id     UUID          NULL,
        tarefa_id     INTEGER       NOT NULL REFERENCES tarefas(id) ON DELETE CASCADE,
        data_registro DATE          NULL,
        tipo_documento VARCHAR(200) NULL,
        descricao_documento TEXT    NULL,
        arquivo_nome  VARCHAR(500)  NULL,
        arquivo_path  VARCHAR(1000) NULL,
        created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_tarefas_documentos_tarefa ON tarefas_documentos(tarefa_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_tarefas_documentos_tenant ON tarefas_documentos(tenant_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS tarefas_documentos`);
  }
}
