#!/bin/sh
# Prepara o banco de homologação/desenvolvimento:
#   1. aplica as migrations (com o usuário dono das tabelas);
#   2. cria/atualiza o usuário restrito da aplicação (globaloffice_app), para o RLS valer;
#   3. carrega os clientes e usuários de teste (seed-homologacao.sql).
# Variáveis: POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD
#            APP_DB_PASSWORD (senha do globaloffice_app), SEED_HOMOLOGACAO (1 = carrega dados de teste)
set -eu
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
export PGHOST="${POSTGRES_HOST:-localhost}" PGPORT="${POSTGRES_PORT:-5432}" \
       PGDATABASE="${POSTGRES_DB}" PGUSER="${POSTGRES_USER}" PGPASSWORD="${POSTGRES_PASSWORD}"

echo ">> Aguardando o PostgreSQL..."
until pg_isready -q; do sleep 1; done

echo ">> Aplicando migrations"
# -t none: a migration 021 falha dentro de transação num banco novo.
npm run --silent migration:run -- -t none

echo ">> Criando o usuário restrito da aplicação (RLS)"
sed "s/TROQUE-ESTA-SENHA/${APP_DB_PASSWORD:?defina APP_DB_PASSWORD}/" \
  "$SCRIPT_DIR/../rls/create-app-role.sql" | psql -q -v ON_ERROR_STOP=1 > /dev/null
psql -q -v ON_ERROR_STOP=1 -c "ALTER ROLE globaloffice_app PASSWORD '${APP_DB_PASSWORD}'"

if [ "${SEED_HOMOLOGACAO:-1}" = "1" ]; then
  echo ">> Carregando dados de teste"
  psql -q -v ON_ERROR_STOP=1 -f "$SCRIPT_DIR/seed-homologacao.sql"
fi
echo ">> Banco pronto."
