import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddConfiguracaoFolhaIdToTemplates1737000000056 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE documentos_templates
        ADD COLUMN IF NOT EXISTS configuracao_folha_id INT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE documentos_templates
        DROP COLUMN IF EXISTS configuracao_folha_id
    `);
  }
}
