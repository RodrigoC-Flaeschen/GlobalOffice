#!/bin/sh
# Prepara o banco de homologação/desenvolvimento:
#   1. aplica as migrations (com o usuário dono das tabelas);
#   2. cria/atualiza o usuário restrito da aplicação (globaloffice_app), para o RLS valer;
#   3. carrega os clientes e usuários de teste (seed-homologacao.sql).
# Variáveis: POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD
#            APP_DB_PASSWORD (senha do globaloffice_app), SEED_HOMOLOGACAO (1 = carrega dados de teste)
#            PROVISIONER_DB_PASSWORD (senha do globaloffice_provisionador, que cria bancos de clientes)
set -eu
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
export PGHOST="${POSTGRES_HOST:-localhost}" PGPORT="${POSTGRES_PORT:-5432}" \
       PGDATABASE="${POSTGRES_DB}" PGUSER="${POSTGRES_USER}" PGPASSWORD="${POSTGRES_PASSWORD}"

echo ">> Aguardando o PostgreSQL..."
until pg_isready -q; do sleep 1; done

# As migrations de isolamento por cliente passaram de 076-078 para 133-135 (para rodarem
# depois das migrations da versão nova). Um banco de homologação criado antes disso não
# consegue receber as cargas novas (que gravam tenant_id vazio). Como ele só tem dados de
# teste, é recriado do zero. Nunca acontece fora da homologação (SEED_HOMOLOGACAO=1).
if [ "${SEED_HOMOLOGACAO:-1}" = "1" ] && \
   [ "$(psql -Atqc "SELECT to_regclass('public.migrations') IS NOT NULL AND EXISTS (SELECT 1 FROM migrations WHERE name = 'EnforceTenantIsolation1737000000077')")" = "t" ]; then
  echo ">> Banco de homologação antigo: recriando do zero (só dados de teste)"
  psql -q -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
  # Bancos dos clientes de teste também recomeçam do zero.
  for db in $(psql -Atqc "SELECT datname FROM pg_database WHERE datname ~ '^(GlobalOffice_[0-9]{3,}|go_[0-9a-f]{32})$'"); do
    psql -q -v ON_ERROR_STOP=1 -c "DROP DATABASE \"$db\" WITH (FORCE)"
  done
fi

echo ">> Aplicando migrations"
# -t none: a migration 021 falha dentro de transação num banco novo.
npm run --silent migration:run -- -t none

echo ">> Criando o usuário restrito da aplicação (RLS)"
sed "s/TROQUE-ESTA-SENHA/${APP_DB_PASSWORD:?defina APP_DB_PASSWORD}/" \
  "$SCRIPT_DIR/../rls/create-app-role.sql" | psql -q -v ON_ERROR_STOP=1 > /dev/null
psql -q -v ON_ERROR_STOP=1 -c "ALTER ROLE globaloffice_app PASSWORD '${APP_DB_PASSWORD}'"

if [ -n "${PROVISIONER_DB_PASSWORD:-}" ]; then
  echo ">> Criando o usuário que cria os bancos dos clientes (só CREATEDB)"
  sed "s/TROQUE-ESTA-SENHA/${PROVISIONER_DB_PASSWORD}/" \
    "$SCRIPT_DIR/../rls/create-provisioner-role.sql" | psql -q -v ON_ERROR_STOP=1 > /dev/null
  psql -q -v ON_ERROR_STOP=1 -c "ALTER ROLE globaloffice_provisionador PASSWORD '${PROVISIONER_DB_PASSWORD}'"
fi

if [ "${SEED_HOMOLOGACAO:-1}" = "1" ]; then
  echo ">> Carregando dados de teste"
  psql -q -v ON_ERROR_STOP=1 -f "$SCRIPT_DIR/seed-homologacao.sql"
fi

echo ">> Bancos dos clientes (um banco por cliente)"
# Cria o banco de cada cliente que ainda está no banco central (copiando os dados) e
# aplica as migrations novas nos bancos que já existem.
if [ -f dist/scripts/bancos-clientes.js ]; then
  node dist/scripts/bancos-clientes.js
else
  npx ts-node -r tsconfig-paths/register src/scripts/bancos-clientes.ts
fi
echo ">> Banco pronto."
