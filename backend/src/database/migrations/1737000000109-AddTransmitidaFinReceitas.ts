import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Marca se a receita já foi transmitida ao emissor fiscal (SEFAZ/prefeitura).
 * Por enquanto sempre false, já que a transmissão real ainda não existe no
 * sistema (ver botão "Transmitir" no Lançamento de Receitas).
 */
export class AddTransmitidaFinReceitas1737000000109 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        ADD COLUMN IF NOT EXISTS transmitida BOOLEAN NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        DROP COLUMN IF EXISTS transmitida
    `);
  }
}
