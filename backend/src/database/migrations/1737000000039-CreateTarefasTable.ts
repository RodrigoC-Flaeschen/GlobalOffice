import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTarefasTable1737000000039 implements MigrationInterface {
  async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS tarefas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        data_solicitacao DATE NULL,
        prazo DATE NULL,
        cliente_nome VARCHAR(300) NULL,
        numero_registro VARCHAR(100) NULL,
        classificacao VARCHAR(100) NULL,
        tipo_tarefa VARCHAR(100) NULL,
        objeto_demanda VARCHAR(300) NULL,
        executor VARCHAR(200) NULL,
        setor_responsavel VARCHAR(100) NULL,
        gestor VARCHAR(200) NULL,
        materia VARCHAR(100) NULL,
        assunto VARCHAR(200) NULL,
        situacao VARCHAR(20) NOT NULL DEFAULT 'em-andamento',
        status_kanban VARCHAR(20) NOT NULL DEFAULT 'novas',
        atividade TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS tarefas`);
  }
}
