import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Gestão de Cobrança (Financeiro) passa a ser módulo exclusivo, com a mesma regra de
 * Cobranças/Execuções: a Qualidata liga por cliente em "Módulos exclusivos"
 * (tenant_features, recurso 'gestao-cobranca').
 *
 * Para ninguém perder o acesso na atualização, o recurso já nasce ligado para os
 * clientes que hoje têm o Financeiro ativo. A Qualidata desliga depois quem não contratou.
 */
export class GestaoCobrancaModuloExclusivo1737000000158 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.temTabelas(queryRunner))) return;
    // No banco do cliente, tenant_features é uma cópia do banco central feita com os
    // mesmos ids, e o contador de ids pode ter ficado para trás: acerta antes de inserir.
    await queryRunner.query(`
      SELECT setval(pg_get_serial_sequence('tenant_features', 'id'),
                    GREATEST((SELECT COALESCE(max(id), 0) FROM tenant_features), 1))
    `);
    await queryRunner.query(`
      INSERT INTO tenant_features (tenant_id, module_code, feature_key, is_active)
      SELECT m.tenant_id, 'financeiro', 'gestao-cobranca', true
        FROM tenant_modules m
       WHERE m.module_code = 'financeiro' AND m.is_active = true
      ON CONFLICT (tenant_id, module_code, feature_key) DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await this.temTabelas(queryRunner))) return;
    await queryRunner.query(`DELETE FROM tenant_features WHERE feature_key = 'gestao-cobranca'`);
  }

  /** O cadastro de módulos fica no banco central (e no espelho de cada cliente, se houver). */
  private async temTabelas(queryRunner: QueryRunner): Promise<boolean> {
    const [r] = await queryRunner.query(
      `SELECT to_regclass('tenant_features') IS NOT NULL AND to_regclass('tenant_modules') IS NOT NULL AS ok`,
    );
    return r?.ok === true;
  }
}
