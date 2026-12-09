import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * A importação do extrato OFX passa a ser independente de uma conta
 * bancária cadastrada — a conciliação (comparação com o sistema) só
 * acontece depois, quando o usuário escolhe a conta na tela.
 */
export class AllowNullContaOnExtratoBancario1737000000093
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_extrato_bancario ALTER COLUMN conta_id DROP NOT NULL`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_fin_extrato_bancario_conta_fitid`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_fin_extrato_bancario_tenant_conta_fitid
      ON fin_extrato_bancario(tenant_id, conta_id, fitid) WHERE fitid IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_fin_extrato_bancario_tenant_conta_fitid`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_fin_extrato_bancario_conta_fitid
      ON fin_extrato_bancario(conta_id, fitid) WHERE fitid IS NOT NULL
    `);
    await queryRunner.query(`ALTER TABLE fin_extrato_bancario ALTER COLUMN conta_id SET NOT NULL`);
  }
}
