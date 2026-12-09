import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIndiceCorrecaoToPessoas1737000000125 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE pessoas
        ADD COLUMN IF NOT EXISTS indice_correcao VARCHAR(20) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE pessoas DROP COLUMN IF EXISTS indice_correcao`);
  }
}
