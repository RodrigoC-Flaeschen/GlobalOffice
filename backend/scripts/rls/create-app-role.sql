-- ============================================================================
-- Ativa o RLS (Row Level Security) do Global Office
-- ============================================================================
-- O PostgreSQL ignora as policies de RLS para o DONO das tabelas e para
-- SUPERUSUÁRIOS. Por isso a aplicação precisa conectar com um usuário próprio,
-- sem esses privilégios. As migrations continuam rodando com o dono.
--
-- Rodar UMA vez, conectado ao banco do Global Office com o usuário dono das
-- tabelas (o mesmo que roda as migrations), depois de aplicar as migrations
-- 1737000000077 e 1737000000078. Troque a senha abaixo.
--
-- Depois, no .env da API:
--   POSTGRES_USER=globaloffice_app
--   POSTGRES_PASSWORD=<senha definida abaixo>
--   POSTGRES_MIGRATION_USER=<dono das tabelas>        # usado só por npm run migration:*
--   POSTGRES_MIGRATION_PASSWORD=<senha do dono>
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'globaloffice_app') THEN
    CREATE ROLE globaloffice_app LOGIN PASSWORD 'TROQUE-ESTA-SENHA'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO globaloffice_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO globaloffice_app;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO globaloffice_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO globaloffice_app;

-- Tabelas/sequências criadas por migrations futuras (rodadas pelo dono) já
-- nascem com permissão para a aplicação.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO globaloffice_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO globaloffice_app;

-- A aplicação não precisa alterar a estrutura nem o histórico de migrations.
REVOKE INSERT, UPDATE, DELETE ON migrations FROM globaloffice_app;

-- Conferência: deve listar as tabelas com RLS ligado.
SELECT relname AS tabela, relrowsecurity AS rls_ligado
  FROM pg_class
 WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relrowsecurity
 ORDER BY 1;
