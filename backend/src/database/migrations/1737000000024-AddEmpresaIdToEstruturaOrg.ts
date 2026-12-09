import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmpresaIdToEstruturaOrg1737000000024 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE estrutura_organizacional ADD COLUMN IF NOT EXISTS empresa_id INTEGER NULL
    `);
    await queryRunner.query(`
      UPDATE estrutura_organizacional eo
      SET empresa_id = e.empresa_id
      FROM escritorios e
      WHERE eo.escritorio_id = e.id
        AND eo.empresa_id IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE estrutura_organizacional DROP COLUMN IF EXISTS empresa_id
    `);
  }
}
