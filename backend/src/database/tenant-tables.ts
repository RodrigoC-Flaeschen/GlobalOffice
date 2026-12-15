/*
 * Helpers compartilhados pelas migrations de isolamento multi-tenant.
 * Fica fora da pasta migrations/ porque o TypeORM trata toda função exportada
 * de um arquivo de migration como se fosse uma migration.
 */
import { QueryRunner } from 'typeorm';

/** Catálogos com itens globais (coluna global), copiados do banco central para cada cliente. */
export const CATALOG_TABLES = ['eventos', 'tabelas_itens'];

/** Tipos de tabelas_itens que podem ser globais (espelha SYSTEM_GLOBAL_TYPES do TabelasService). */
export const GLOBAL_TABELA_TIPOS = [
  'cfop',
  'csosn',
  'cst-cofins',
  'cst-icms',
  'cst-ipi',
  'cst-pis',
  'natureza-operacao',
  'origem-mercadorias',
];

export async function listTenantTables(
  queryRunner: QueryRunner,
): Promise<string[]> {
  const rows: { table_name: string }[] = await queryRunner.query(`
    SELECT c.table_name
      FROM information_schema.columns c
      JOIN information_schema.tables t
        ON t.table_schema = c.table_schema AND t.table_name = c.table_name
     WHERE c.table_schema = current_schema()
       AND c.column_name = 'tenant_id'
       AND t.table_type = 'BASE TABLE'
     ORDER BY c.table_name
  `);
  return rows.map((r) => r.table_name);
}
