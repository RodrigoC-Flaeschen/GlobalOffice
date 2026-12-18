import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Etapa H: Ajuda on-line. Guarda as perguntas feitas pelo botão "?" e a resposta da IA;
 * pergunta sem resposta (IA não configurada ou fora do ar) fica registrada.
 * Tabela sem tenant_id: cada cliente tem o próprio banco.
 */
export class EtapaHAjuda1737000000167 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ajuda_perguntas (
        id SERIAL PRIMARY KEY,
        user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
        tela VARCHAR(200) NULL,
        pergunta VARCHAR(1000) NOT NULL,
        resposta TEXT NULL,
        provedor VARCHAR(20) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_ajuda_sem_resposta ON ajuda_perguntas (created_at DESC) WHERE resposta IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS ajuda_perguntas`);
  }
}
