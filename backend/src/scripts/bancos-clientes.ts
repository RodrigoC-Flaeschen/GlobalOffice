/*
 * Bancos de clientes — rodar a cada atualização do sistema (depois das migrations do
 * banco central):
 *
 *   npm run build && node dist/scripts/bancos-clientes.js [--somente-atualizar]
 *
 * 1. Clientes que ainda estão no banco central ganham o próprio banco: a estrutura é
 *    criada, os dados do cliente são copiados e conferidos, e só então o sistema passa a
 *    usar o banco novo. Os dados antigos ficam no banco central como cópia de segurança.
 *    (--somente-atualizar pula este passo.)
 * 2. Aplica as migrations novas no banco de cada cliente.
 * 3. Copia os catálogos globais (feriados, tabelas fiscais) para todos os clientes.
 *
 * Variáveis: POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB (banco central),
 *   TENANT_DB_ADMIN_USER / TENANT_DB_ADMIN_PASSWORD (usuário com CREATEDB; na falta,
 *   POSTGRES_MIGRATION_USER/POSTGRES_USER), APP_DB_USER (usuário restrito da API,
 *   padrão globaloffice_app).
 */
import { config } from 'dotenv';
import { join } from 'path';
import { TenantDatabaseProvisioner } from '../common/tenant/tenant-database.provisioner';
import { MASTER_CNPJ } from '../common/tenant/tenant-scope';

config();

async function main() {
  const env = process.env;
  const somenteAtualizar = process.argv.includes('--somente-atualizar');
  const provisioner = new TenantDatabaseProvisioner({
    admin: {
      host: env.POSTGRES_HOST || 'localhost',
      port: Number(env.POSTGRES_PORT || 5432),
      user:
        env.TENANT_DB_ADMIN_USER ||
        env.POSTGRES_MIGRATION_USER ||
        env.POSTGRES_USER ||
        'postgres',
      password:
        env.TENANT_DB_ADMIN_PASSWORD ||
        env.POSTGRES_MIGRATION_PASSWORD ||
        env.POSTGRES_PASSWORD ||
        'postgres',
    },
    centralDb: env.POSTGRES_DB || 'postgres',
    appRole: env.APP_DB_USER || 'globaloffice_app',
    migrations: [join(__dirname, '..', 'database', 'migrations', '*{.ts,.js}')],
    log: (msg) => console.log(`   ${msg}`),
  });

  let falhas = 0;
  const tenants = await provisioner.listTenants(MASTER_CNPJ);
  console.log(`>> ${tenants.length} cliente(s) no cadastro central`);

  for (const t of tenants) {
    try {
      if (t.dbName) {
        console.log(`>> ${t.nome}: atualizando a estrutura de ${t.dbName}`);
        await provisioner.upgrade(t.dbName);
      } else if (!somenteAtualizar) {
        console.log(`>> ${t.nome}: criando o banco próprio e copiando os dados`);
        t.dbName = await provisioner.migrateExisting(t.id);
      } else {
        console.log(`>> ${t.nome}: continua no banco central`);
        continue;
      }
      await provisioner.syncCatalogs(t.dbName);
    } catch (err) {
      falhas++;
      console.error(`!! ${t.nome}: ${(err as Error).message}`);
    }
  }

  if (falhas > 0) {
    console.error(`>> Concluído com ${falhas} falha(s).`);
    process.exit(1);
  }
  console.log('>> Bancos de clientes prontos.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
