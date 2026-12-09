import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Habilita a extensão "unaccent" do Postgres, usada para a busca por
 * nome de pessoas ignorar acentos (ex.: buscar "Joao" encontra "João").
 */
export class EnableUnaccentExtension1737000000090
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP EXTENSION IF EXISTS unaccent`);
  }
}
