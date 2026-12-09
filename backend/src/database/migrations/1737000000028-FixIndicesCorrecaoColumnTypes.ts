import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixIndicesCorrecaoColumnTypes1737000000028 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE indices_correcao
        ALTER COLUMN percentual      TYPE DOUBLE PRECISION USING percentual::double precision,
        ALTER COLUMN fator           TYPE DOUBLE PRECISION USING fator::double precision,
        ALTER COLUMN fator_acumulado TYPE DOUBLE PRECISION USING fator_acumulado::double precision
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE indices_correcao
        ALTER COLUMN percentual      TYPE DECIMAL(14,8)  USING percentual::decimal,
        ALTER COLUMN fator           TYPE DECIMAL(18,12) USING fator::decimal,
        ALTER COLUMN fator_acumulado TYPE DECIMAL(22,12) USING fator_acumulado::decimal
    `);
  }
}
