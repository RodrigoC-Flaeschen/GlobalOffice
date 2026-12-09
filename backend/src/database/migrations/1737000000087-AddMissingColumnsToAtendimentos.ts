import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A entidade AtendimentosEntity declara as colunas pessoa_id, modulo e
 * user_id, mas a migração original (CreateAtendimentosTable) nunca as
 * criou na tabela — causava "column AtendimentosEntity.x does not exist"
 * ao consultar atendimentos (ex: tela Consulta de Atendimento).
 */
export class AddMissingColumnsToAtendimentos1737000000087 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE atendimentos
        ADD COLUMN IF NOT EXISTS pessoa_id INTEGER NULL,
        ADD COLUMN IF NOT EXISTS modulo VARCHAR(50) NOT NULL DEFAULT 'geral',
        ADD COLUMN IF NOT EXISTS user_id UUID NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE atendimentos
        DROP COLUMN IF EXISTS pessoa_id,
        DROP COLUMN IF EXISTS modulo,
        DROP COLUMN IF EXISTS user_id
    `);
  }
}
