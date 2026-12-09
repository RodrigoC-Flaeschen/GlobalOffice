import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Tipo de Operação passa a ser uma tabela fiscal global (como Natureza da
 * Operação): registros com tenant_id NULL ficam visíveis para todos os
 * tenants. Semeia as opções padrão Entrada e Saída.
 */
export class SeedTipoOperacaoGlobal1737000000108 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO tabelas_itens (tipo, tenant_id, descricao, ativo, parent_id, codigo) VALUES
        ('tipo-operacao', NULL, 'Entrada', true, NULL, NULL),
        ('tipo-operacao', NULL, 'Saída', true, NULL, NULL)
      ON CONFLICT DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM tabelas_itens WHERE tipo = 'tipo-operacao' AND tenant_id IS NULL AND descricao IN ('Entrada', 'Saída');
    `);
  }
}
