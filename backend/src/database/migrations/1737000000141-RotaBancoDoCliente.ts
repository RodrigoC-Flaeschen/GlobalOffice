import { MigrationInterface, QueryRunner } from 'typeorm';

/** CNPJ da Qualidata (fixo aqui: a migration não pode mudar se o código mudar). */
const MASTER_CNPJ = '26481887000170';

/**
 * app_tenant_db_route(uuid) diz para qual banco vão as conexões de um cliente:
 *   - 'central' para a Qualidata (os dados dela ficam no banco central);
 *   - o nome do banco do cliente (GlobalOffice_001...);
 *   - NULL quando o cliente ainda não tem banco próprio (a API recusa o acesso).
 * É SECURITY DEFINER porque a conexão que faz a consulta ainda não tem cliente definido.
 */
export class RotaBancoDoCliente1737000000141 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION app_tenant_db_route(p_tenant uuid) RETURNS varchar
        LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
        $$ SELECT CASE WHEN regexp_replace(cnpj, '[^0-9]', '', 'g') = '${MASTER_CNPJ}'
                       THEN 'central' ELSE db_name END
             FROM tenants WHERE id = p_tenant $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP FUNCTION IF EXISTS app_tenant_db_route(uuid);`);
  }
}
