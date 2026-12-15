#!/bin/sh
# Apaga TODOS os clientes da homologação (menos a Qualidata) e os bancos deles.
# Depois disso o ambiente fica como novo; os testes de navegador recriam os clientes
# de demonstração na próxima vez que rodarem.
# NUNCA rodar em produção: recusa se SEED_HOMOLOGACAO não for 1.
# Uso (com o docker compose rodando):
#   docker compose exec -T -e SEED_HOMOLOGACAO=1 db sh -s < backend/scripts/homologacao/zerar-clientes.sh
set -eu
[ "${SEED_HOMOLOGACAO:-0}" = "1" ] || { echo "Só para homologação (defina SEED_HOMOLOGACAO=1)."; exit 1; }
export PGDATABASE="${POSTGRES_DB:-globaloffice}" PGUSER="${POSTGRES_USER:-postgres}"
MASTER='d95450ea-1d7e-4117-813a-8dd9024b68a7'

for db in $(psql -Atqc "SELECT datname FROM pg_database WHERE datname ~ '^(GlobalOffice_[0-9]{3,}|go_[0-9a-f]{32})$'"); do
  echo ">> Apagando o banco $db"
  psql -q -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"$db\" WITH (FORCE)"
done

echo ">> Apagando os clientes do banco central"
psql -q -v ON_ERROR_STOP=1 <<SQL
BEGIN;
SET LOCAL app.rls_bypass = 'on';
DO \$\$
DECLARE t text; pendentes int; passada int := 0;
BEGIN
  -- Apaga as linhas dos outros clientes em todas as tabelas com tenant_id. Uma tabela
  -- que ainda é usada por outra fica para a próxima passada; as ligações com
  -- "ON DELETE CASCADE" levam junto as linhas filhas que não têm tenant_id.
  LOOP
    passada := passada + 1;
    pendentes := 0;
    FOR t IN SELECT c.table_name FROM information_schema.columns c
              JOIN information_schema.tables x ON x.table_name = c.table_name AND x.table_schema = c.table_schema
             WHERE c.table_schema = 'public' AND c.column_name = 'tenant_id' AND x.table_type = 'BASE TABLE'
               AND c.table_name <> 'tenants'
    LOOP
      BEGIN
        EXECUTE format('DELETE FROM %I WHERE tenant_id <> %L', t, '$MASTER');
      EXCEPTION WHEN foreign_key_violation THEN
        pendentes := pendentes + 1;
      END;
    END LOOP;
    EXIT WHEN pendentes = 0;
    IF passada >= 15 THEN RAISE EXCEPTION 'Não consegui apagar tudo: % tabelas ainda presas', pendentes; END IF;
  END LOOP;
  DELETE FROM tenants WHERE id <> '$MASTER';
  -- Numeração dos bancos de clientes volta a começar em GlobalOffice_001.
  IF to_regclass('public.tenant_db_numero_seq') IS NOT NULL THEN
    ALTER SEQUENCE tenant_db_numero_seq RESTART WITH 1;
  END IF;
END \$\$;
COMMIT;
SQL
echo ">> Pronto: só a Qualidata ficou."
