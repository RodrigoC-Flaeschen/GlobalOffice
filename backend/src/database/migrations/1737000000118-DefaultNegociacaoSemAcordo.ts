import { MigrationInterface, QueryRunner } from 'typeorm';

export class DefaultNegociacaoSemAcordo1737000000118 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE fin_cobrancas SET negociacao = 'sem_acordo' WHERE negociacao IS NULL`);
    await queryRunner.query(`ALTER TABLE fin_cobrancas ALTER COLUMN negociacao SET DEFAULT 'sem_acordo'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_cobrancas ALTER COLUMN negociacao DROP DEFAULT`);
  }
}
