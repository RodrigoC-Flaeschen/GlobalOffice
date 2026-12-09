import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWatermarkHeaderFooterToTemplates1737000000053 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE documentos_templates
        ADD COLUMN IF NOT EXISTS marca_dagua VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS cabecalho   TEXT NULL,
        ADD COLUMN IF NOT EXISTS rodape      TEXT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE documentos_templates
        DROP COLUMN IF EXISTS marca_dagua,
        DROP COLUMN IF EXISTS cabecalho,
        DROP COLUMN IF EXISTS rodape
    `);
  }
}
