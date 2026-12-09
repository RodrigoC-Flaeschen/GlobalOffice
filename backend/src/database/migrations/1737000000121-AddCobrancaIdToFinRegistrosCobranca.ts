import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCobrancaIdToFinRegistrosCobranca1737000000121 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_registros_cobranca ADD COLUMN IF NOT EXISTS cobranca_id INTEGER NULL`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_registros_cobranca_cobranca ON fin_registros_cobranca(cobranca_id)`);

    // Vincula débitos já existentes (importados antes desta migration) à
    // cobrança em aberto da mesma unidade, para não perderem o vínculo.
    await queryRunner.query(`
      UPDATE fin_registros_cobranca r
      SET cobranca_id = c.id
      FROM fin_cobrancas c
      WHERE r.unidade_cobranca_id = c.unidade_cobranca_id
        AND r.cobranca_id IS NULL
        AND c.deleted_at IS NULL
        AND c.situacao = 'aberta'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_fin_registros_cobranca_cobranca`);
    await queryRunner.query(`ALTER TABLE fin_registros_cobranca DROP COLUMN IF EXISTS cobranca_id`);
  }
}
