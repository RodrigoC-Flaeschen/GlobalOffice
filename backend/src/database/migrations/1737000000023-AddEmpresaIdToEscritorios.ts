import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmpresaIdToEscritorios1737000000023 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE escritorios ADD COLUMN IF NOT EXISTS empresa_id INTEGER NULL
    `);
    await queryRunner.query(`
      UPDATE escritorios SET empresa_id = 2 WHERE id = 1 AND empresa_id IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE escritorios DROP COLUMN IF EXISTS empresa_id
    `);
  }
}
