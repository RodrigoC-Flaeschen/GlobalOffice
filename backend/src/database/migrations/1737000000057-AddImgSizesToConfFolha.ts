import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddImgSizesToConfFolha1737000000057 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE configuracoes_folha
        ADD COLUMN IF NOT EXISTS cabecalho_img_altura    INT DEFAULT 80,
        ADD COLUMN IF NOT EXISTS rodape_img_altura       INT DEFAULT 80,
        ADD COLUMN IF NOT EXISTS marca_dagua_img_tamanho INT DEFAULT 160
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE configuracoes_folha
        DROP COLUMN IF EXISTS cabecalho_img_altura,
        DROP COLUMN IF EXISTS rodape_img_altura,
        DROP COLUMN IF EXISTS marca_dagua_img_tamanho
    `);
  }
}
