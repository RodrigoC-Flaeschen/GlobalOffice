import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Sininho de notificações (comum a todos os módulos): avisos para um usuário, como
 * "chegou um lead novo no CRM". Tabela sem tenant_id: cada cliente tem o próprio banco.
 */
export class Notificacoes1737000000163 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS notificacoes (
        id SERIAL PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        origem VARCHAR(30) NOT NULL,
        titulo VARCHAR(200) NOT NULL,
        texto VARCHAR(500) NULL,
        link VARCHAR(200) NULL,
        lida_em TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario ON notificacoes (user_id, created_at DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_notificacoes_nao_lidas ON notificacoes (user_id) WHERE lida_em IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS notificacoes`);
  }
}
