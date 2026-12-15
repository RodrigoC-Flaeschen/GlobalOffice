import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Um banco de dados para cada cliente: tenants.db_name guarda o nome do banco do cliente
 * (go_<id>; a partir da migration 140, GlobalOffice_<código>). Vazio = cliente ainda no banco central.
 *
 * app_tenant_db_name(uuid) é usada pela API para descobrir o banco de cada requisição.
 * É SECURITY DEFINER (roda como dono da tabela) porque a conexão que faz essa consulta
 * ainda não tem tenant nem bypass do RLS definidos. Devolve só o nome do banco.
 */
export class AddTenantDatabaseName1737000000136 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE tenants ADD COLUMN IF NOT EXISTS db_name varchar(63) NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS uq_tenants_db_name ON tenants (db_name) WHERE db_name IS NOT NULL;
      ALTER TABLE tenants DROP CONSTRAINT IF EXISTS ck_tenants_db_name;
      ALTER TABLE tenants ADD CONSTRAINT ck_tenants_db_name
        CHECK (db_name IS NULL OR db_name ~ '^go_[0-9a-f]{32}$');

      CREATE OR REPLACE FUNCTION app_tenant_db_name(p_tenant uuid) RETURNS varchar
        LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
        $$ SELECT db_name FROM tenants WHERE id = p_tenant $$;

      -- Tokens do 2FA passam a levar o cliente no começo (ver common/tenant/tenant-tokens.ts).
      ALTER TABLE two_fa_otp ALTER COLUMN token TYPE varchar(255);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM two_fa_otp WHERE length(token) > 64;
      ALTER TABLE two_fa_otp ALTER COLUMN token TYPE varchar(64);
      DROP FUNCTION IF EXISTS app_tenant_db_name(uuid);
      ALTER TABLE tenants DROP CONSTRAINT IF EXISTS ck_tenants_db_name;
      DROP INDEX IF EXISTS uq_tenants_db_name;
      ALTER TABLE tenants DROP COLUMN IF EXISTS db_name;
    `);
  }
}
