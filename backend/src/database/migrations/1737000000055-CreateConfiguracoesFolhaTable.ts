import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateConfiguracoesFolhaTable1737000000055 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS configuracoes_folha (
        id              SERIAL PRIMARY KEY,
        tenant_id       UUID,
        nome            VARCHAR(300) NOT NULL,
        marca_dagua     VARCHAR(200),
        marca_dagua_img TEXT,
        cabecalho       TEXT,
        cabecalho_img   TEXT,
        rodape          TEXT,
        rodape_img      TEXT,
        created_at      TIMESTAMP DEFAULT NOW(),
        updated_at      TIMESTAMP DEFAULT NOW()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS configuracoes_folha`);
  }
}
