import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPhotoUrlToProdutos1737000000063 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE produtos
        ADD COLUMN IF NOT EXISTS photo_url VARCHAR(500) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE produtos
        DROP COLUMN IF EXISTS photo_url
    `);
  }
}
