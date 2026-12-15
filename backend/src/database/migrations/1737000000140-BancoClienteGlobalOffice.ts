import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Bancos de clientes passam a se chamar GlobalOffice_001, GlobalOffice_002... em vez de
 * go_<uuid>. O número vem de uma numeração própria (tenant_db_numero_seq), que começa em 1
 * e anda a cada banco criado. O nome antigo continua aceito só até o comando
 * bancos-clientes renomear os bancos que já existem.
 *
 * app_next_tenant_db_number() entrega o próximo número. É SECURITY DEFINER para o usuário
 * de provisionamento (que só pode criar bancos) não precisar de permissão na sequência.
 */
export class BancoClienteGlobalOffice1737000000140 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE SEQUENCE IF NOT EXISTS tenant_db_numero_seq START WITH 1 MINVALUE 1;

      CREATE OR REPLACE FUNCTION app_next_tenant_db_number() RETURNS bigint
        LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS
        $$ SELECT nextval('tenant_db_numero_seq') $$;

      ALTER TABLE tenants DROP CONSTRAINT IF EXISTS ck_tenants_db_name;
      ALTER TABLE tenants ADD CONSTRAINT ck_tenants_db_name
        CHECK (db_name IS NULL
               OR db_name ~ '^GlobalOffice_[0-9]{3,}$'
               OR db_name ~ '^go_[0-9a-f]{32}$');
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Só volta se nenhum banco estiver com o nome novo (renomeie de volta antes).
    await queryRunner.query(`
      ALTER TABLE tenants DROP CONSTRAINT IF EXISTS ck_tenants_db_name;
      ALTER TABLE tenants ADD CONSTRAINT ck_tenants_db_name
        CHECK (db_name IS NULL OR db_name ~ '^go_[0-9a-f]{32}$');
      DROP FUNCTION IF EXISTS app_next_tenant_db_number();
      DROP SEQUENCE IF EXISTS tenant_db_numero_seq;
    `);
  }
}
