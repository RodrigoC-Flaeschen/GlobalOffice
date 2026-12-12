-- Usuário de provisionamento: o único poder dele é CRIAR bancos de clientes novos.
--
-- Usado pela API (TENANT_DB_ADMIN_USER) só quando o perfil master cadastra um cliente.
-- Três usuários, cada um com o mínimo:
--   globaloffice_app            API no dia a dia: lê e grava dados (com RLS);
--   globaloffice_provisionador  cria bancos de clientes novos (CREATEDB), sem ser dono
--                               do banco central nem superusuário;
--   globaloffice_owner          dono: migrations e o comando bancos-clientes, fora da API.
--
-- Rode como o dono do banco central:
--   psql -v ON_ERROR_STOP=1 -f create-provisioner-role.sql
-- e troque a senha (TROQUE-ESTA-SENHA) por uma senha forte.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'globaloffice_provisionador') THEN
    CREATE ROLE globaloffice_provisionador LOGIN PASSWORD 'TROQUE-ESTA-SENHA'
      NOSUPERUSER CREATEDB NOCREATEROLE NOBYPASSRLS;
  ELSE
    ALTER ROLE globaloffice_provisionador NOSUPERUSER CREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

-- Banco central: lê o cadastro do cliente, os módulos e os catálogos globais para
-- montar o banco novo, e grava só o nome do banco do cliente (tenants.db_name).
GRANT USAGE ON SCHEMA public TO globaloffice_provisionador;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO globaloffice_provisionador;
GRANT UPDATE (db_name) ON tenants TO globaloffice_provisionador;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO globaloffice_provisionador;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO globaloffice_provisionador;
REVOKE INSERT, UPDATE, DELETE ON migrations FROM globaloffice_provisionador;
