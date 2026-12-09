import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserExtraFields1737000000017 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS celular VARCHAR(20),
        ADD COLUMN IF NOT EXISTS cor_destaque VARCHAR(50),
        ADD COLUMN IF NOT EXISTS lotacao VARCHAR(255),
        ADD COLUMN IF NOT EXISTS grade_horario VARCHAR(255),
        ADD COLUMN IF NOT EXISTS limitar_grupo VARCHAR(255),
        ADD COLUMN IF NOT EXISTS empresa VARCHAR(255),
        ADD COLUMN IF NOT EXISTS escritorio VARCHAR(255),
        ADD COLUMN IF NOT EXISTS sindicato VARCHAR(255);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
        DROP COLUMN IF EXISTS celular,
        DROP COLUMN IF EXISTS cor_destaque,
        DROP COLUMN IF EXISTS lotacao,
        DROP COLUMN IF EXISTS grade_horario,
        DROP COLUMN IF EXISTS limitar_grupo,
        DROP COLUMN IF EXISTS empresa,
        DROP COLUMN IF EXISTS escritorio,
        DROP COLUMN IF EXISTS sindicato;
    `);
  }
}
