/*
 * Apoio aos testes de integração: cada cliente tem o próprio banco.
 *
 * Os testes cadastram o cliente no banco central (como um cliente antigo) e chamam
 * `criarBancosDosClientes`, que faz o mesmo caminho do comando
 * dist/scripts/bancos-clientes.js: cria o banco GlobalOffice_<número> e copia os dados.
 * Depois disso, os dados do cliente devem ser lidos e alterados no banco dele.
 */
import { Client } from 'pg';
import { join } from 'path';
import { TenantDatabaseProvisioner } from '../src/common/tenant/tenant-database.provisioner';

export const credenciais = () => ({
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  user: process.env.POSTGRES_USER!,
  password: process.env.POSTGRES_PASSWORD!,
});

/** Cria o banco de cada cliente e devolve uma conexão (dono) aberta em cada um. */
export async function criarBancosDosClientes(
  centralDb: string,
  tenantIds: string[],
): Promise<Record<string, Client>> {
  const provisioner = new TenantDatabaseProvisioner({
    admin: credenciais(),
    centralDb,
    appRole: process.env.E2E_APP_DB_USER ?? null,
    migrations: [join(__dirname, '..', 'src', 'database', 'migrations', '*.ts')],
  });
  const conexoes: Record<string, Client> = {};
  for (const id of tenantIds) {
    const db = await provisioner.migrateExisting(id);
    const c = new Client({ ...credenciais(), database: db });
    await c.connect();
    conexoes[id] = c;
  }
  return conexoes;
}

/** Fecha as conexões e apaga os bancos dos clientes criados pelo teste. */
export async function apagarBancosDosClientes(
  central: Client,
  conexoes: Record<string, Client>,
): Promise<void> {
  for (const [id, c] of Object.entries(conexoes)) {
    await c.end().catch(() => undefined);
    const r = await central.query(`SELECT db_name FROM tenants WHERE id = $1`, [id]);
    const db = r.rows[0]?.db_name as string | undefined;
    if (db) await central.query(`DROP DATABASE IF EXISTS "${db}" WITH (FORCE)`);
  }
}
