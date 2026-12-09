import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMissingUserColumns1737000000076 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS pessoa_id INTEGER NULL,
        ADD COLUMN IF NOT EXISTS sessao_min INTEGER NULL,
        ADD COLUMN IF NOT EXISTS acesso_tarefas VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS editar_atendimento BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS editar_atendimento_financeiro BOOLEAN NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        DROP COLUMN IF EXISTS pessoa_id,
        DROP COLUMN IF EXISTS sessao_min,
        DROP COLUMN IF EXISTS acesso_tarefas,
        DROP COLUMN IF EXISTS editar_atendimento,
        DROP COLUMN IF EXISTS editar_atendimento_financeiro
    `);
  }
}
