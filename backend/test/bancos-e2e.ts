/*
 * Apoio aos testes de integração: cada cliente tem o próprio banco.
 *
 * Os testes cadastram o cliente e os módulos no banco central e chamam
 * `criarBancosDosClientes`, que faz o mesmo caminho do cadastro pela API: cria o banco
 * GlobalOffice_<número> vazio. Usuários e dados do cliente são gravados no banco dele.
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
    const db = await provisioner.provisionNew(id);
    const c = new Client({ ...credenciais(), database: db });
    await c.connect();
    conexoes[id] = c;
  }
  return conexoes;
}

/**
 * Fecha as conexões, apaga os bancos dos clientes criados pelo teste e tira os clientes
 * do cadastro central.
 */
export async function apagarBancosDosClientes(
  central: Client,
  conexoes: Record<string, Client>,
  tenantIds: string[] = Object.keys(conexoes),
): Promise<void> {
  for (const c of Object.values(conexoes)) await c.end().catch(() => undefined);
  const ids = tenantIds.filter(Boolean);
  const r = await central.query(
    `SELECT db_name FROM tenants WHERE id = ANY($1::uuid[]) AND db_name IS NOT NULL`,
    [ids],
  );
  for (const { db_name } of r.rows) {
    await central.query(`DROP DATABASE IF EXISTS "${db_name}" WITH (FORCE)`);
  }
  for (const table of ['tenant_modules', 'tenant_features']) {
    await central.query(`DELETE FROM ${table} WHERE tenant_id = ANY($1::uuid[])`, [ids]);
  }
  await central.query(`DELETE FROM tenants WHERE id = ANY($1::uuid[])`, [ids]);
}
