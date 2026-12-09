import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddImageFieldsToTemplates1737000000054 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE documentos_templates
        ADD COLUMN IF NOT EXISTS marca_dagua_img TEXT NULL,
        ADD COLUMN IF NOT EXISTS cabecalho_img   TEXT NULL,
        ADD COLUMN IF NOT EXISTS rodape_img      TEXT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE documentos_templates
        DROP COLUMN IF EXISTS marca_dagua_img,
        DROP COLUMN IF EXISTS cabecalho_img,
        DROP COLUMN IF EXISTS rodape_img
    `);
  }
}
