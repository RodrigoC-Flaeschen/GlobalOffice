/*
 * Bancos de clientes — rodar a cada atualização do sistema (depois das migrations do
 * banco central):
 *
 *   npm run build && node dist/scripts/bancos-clientes.js [--somente-atualizar]
 *
 * 1. Clientes que ainda estão no banco central ganham o próprio banco: a estrutura é
 *    criada, os dados do cliente são copiados e conferidos, e só então o sistema passa a
 *    usar o banco novo. Depois a cópia dos dados que ficou no banco central é apagada
 *    (o atualizar.bat da homologação faz backup de todos os bancos antes).
 *    (--somente-atualizar pula este passo.)
 * 2. Aplica as migrations novas no banco de cada cliente.
 *    Bancos com o nome antigo (go_<uuid>) são renomeados para GlobalOffice_<número>.
 * 3. Copia os catálogos globais (feriados, tabelas fiscais) para todos os clientes.
 *
 * Roda com o usuário DONO do banco (o mesmo das migrations).
 *
 * Variáveis: POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB (banco central),
 *   POSTGRES_MIGRATION_USER/PASSWORD ou POSTGRES_USER/PASSWORD (dono),
 *   APP_DB_USER (usuário restrito da API, padrão globaloffice_app),
 *   PROVISIONER_DB_USER (usuário que cria bancos pela API, padrão globaloffice_provisionador).
 */
import { config } from 'dotenv';
import { join } from 'path';
import { TenantDatabaseProvisioner } from '../common/tenant/tenant-database.provisioner';
import { isLegacyTenantDatabaseName } from '../common/tenant/tenant-databases';
import { MASTER_CNPJ } from '../common/tenant/tenant-scope';

config();

async function main() {
  const env = process.env;
  const somenteAtualizar = process.argv.includes('--somente-atualizar');
  const provisioner = new TenantDatabaseProvisioner({
    admin: {
      host: env.POSTGRES_HOST || 'localhost',
      port: Number(env.POSTGRES_PORT || 5432),
      // Roda com o DONO do banco (o mesmo das migrations), nunca com a API.
      user: env.POSTGRES_MIGRATION_USER || env.POSTGRES_USER || 'postgres',
      password: env.POSTGRES_MIGRATION_PASSWORD || env.POSTGRES_PASSWORD || 'postgres',
    },
    centralDb: env.POSTGRES_DB || 'postgres',
    appRole: env.APP_DB_USER || 'globaloffice_app',
    provisionerRole: env.PROVISIONER_DB_USER || 'globaloffice_provisionador',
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
        if (isLegacyTenantDatabaseName(t.dbName)) {
          console.log(`>> ${t.nome}: renomeando ${t.dbName}`);
          t.dbName = await provisioner.renameLegacy(t.id, t.dbName);
        }
        // Cópia antiga dos dados do cliente que ficou no banco central (conferida antes).
        await provisioner.limparCopiaNoCentral(t.id, t.dbName);
      } else if (!somenteAtualizar) {
        console.log(`>> ${t.nome}: criando o banco próprio e copiando os dados`);
        t.dbName = await provisioner.migrateExisting(t.id);
      } else {
        // Sem banco próprio a API recusa o acesso do cliente: avisa e conta como falha.
        falhas++;
        console.error(
          `!! ${t.nome}: ainda sem banco próprio (rode sem --somente-atualizar)`,
        );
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
