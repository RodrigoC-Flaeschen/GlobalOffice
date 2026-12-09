import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateIndicesCorrecaoTable1737000000027 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS indices_correcao (
        id          SERIAL PRIMARY KEY,
        indice      VARCHAR(20)       NOT NULL,
        mes         DATE              NOT NULL,
        percentual  DECIMAL(14,8)     NOT NULL DEFAULT 0,
        fator       DECIMAL(18,12)    NOT NULL DEFAULT 1,
        fator_acumulado DECIMAL(22,12) NOT NULL DEFAULT 1,
        created_at  TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
        UNIQUE (indice, mes)
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_indices_correcao_indice_mes ON indices_correcao (indice, mes DESC)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS indices_correcao`);
  }
}
