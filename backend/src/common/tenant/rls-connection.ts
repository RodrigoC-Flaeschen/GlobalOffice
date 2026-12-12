/*
 * Conexões com o PostgreSQL: escolha do BANCO do cliente + variáveis do RLS.
 *
 * Toda vez que o TypeORM pega uma conexão, esta camada:
 *
 *   1. escolhe o banco de dados. Cada cliente tem o próprio banco (ver
 *      tenant-databases.ts). Usuários de clientes vão para o banco deles; a Qualidata,
 *      as rotas públicas (login) e as rotinas agendadas vão para o banco central.
 *      Clientes ainda não migrados para um banco próprio continuam no banco central.
 *
 *   2. informa ao banco qual tenant está ativo, através de duas variáveis de sessão lidas
 *      pelas policies criadas na migration EnableRowLevelSecurity (segunda camada):
 *        app.tenant_id   → uuid do tenant ativo ('' quando não houver)
 *        app.rls_bypass  → 'on' para Qualidata/rotas públicas/cron, 'off' para clientes
 *
 * O valor aplicado fica anotado no objeto da conexão, então o SET só é enviado quando
 * a conexão muda de tenant (na prática, uma query extra a cada troca, não a cada consulta).
 *
 * Importante: o PostgreSQL só aplica RLS quando a aplicação conecta com um usuário que
 * NÃO é dono das tabelas e NÃO é superusuário. Veja scripts/rls/create-app-role.sql.
 */
import { DataSource } from 'typeorm';
import { TenantContext } from './tenant-context';

const APPLIED = Symbol('globaloffice.rlsApplied');
const INSTALLED = Symbol('globaloffice.rlsInstalled');

type PgClient = {
  query: (sql: string, params?: unknown[]) => Promise<unknown>;
  [APPLIED]?: string;
};
export type ObtainedConnection = [PgClient, (err?: unknown) => void];
type ObtainFn = () => Promise<ObtainedConnection>;

export interface RlsSettings {
  tenantId: string;
  bypass: 'on' | 'off';
}

/**
 * Escolhe de qual banco sai a conexão. Retorna null para usar o banco central
 * (pool padrão do TypeORM).
 */
export interface ConnectionRouter {
  obtain(settings: RlsSettings): Promise<ObtainedConnection | null>;
}

export function currentRlsSettings(): RlsSettings {
  const ctx = TenantContext.current();
  if (!ctx || ctx.bypass)
    return { tenantId: ctx?.tenantId ?? '', bypass: 'on' };
  return { tenantId: ctx.tenantId ?? '', bypass: 'off' };
}

export function installRlsConnectionHook(
  dataSource: DataSource,
  router?: ConnectionRouter,
): void {
  const driver = dataSource.driver as unknown as Record<
    string | symbol,
    unknown
  >;
  if (dataSource.options.type !== 'postgres' || driver[INSTALLED]) return;
  driver[INSTALLED] = true;

  for (const method of [
    'obtainMasterConnection',
    'obtainSlaveConnection',
  ] as const) {
    const original = driver[method] as ObtainFn | undefined;
    if (typeof original !== 'function') continue;
    const wrapped: ObtainFn = async function (this: unknown) {
      // Lê o contexto antes de qualquer callback do pool.
      const settings = currentRlsSettings();
      const routed = router ? await router.obtain(settings) : null;
      const result: ObtainedConnection = routed ?? (await original.call(this));
      const [client, release] = result;
      const key = `${settings.bypass}|${settings.tenantId}`;
      if (client[APPLIED] !== key) {
        try {
          await client.query(
            `SELECT set_config('app.tenant_id', $1, false), set_config('app.rls_bypass', $2, false)`,
            [settings.tenantId, settings.bypass],
          );
          client[APPLIED] = key;
        } catch (err) {
          release(err);
          throw err;
        }
      }
      return result;
    };
    driver[method] = wrapped;
  }
}
