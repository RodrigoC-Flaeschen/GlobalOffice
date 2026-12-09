import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTribRegularFieldsToServicos1737000000072 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE servicos
        ADD COLUMN IF NOT EXISTS cst_ibs_cbs_trib_regular VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS clas_trib_trib_regular   VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS credito_presumido         VARCHAR(100) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE servicos
        DROP COLUMN IF EXISTS cst_ibs_cbs_trib_regular,
        DROP COLUMN IF EXISTS clas_trib_trib_regular,
        DROP COLUMN IF EXISTS credito_presumido
    `);
  }
}
