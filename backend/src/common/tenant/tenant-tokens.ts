/*
 * Tokens opacos (renovação de sessão, código 2FA, troca de senha) levam o cliente no
 * começo: "<tenantId>.<aleatório>". Com um banco por cliente, é assim que o sistema sabe
 * em qual banco procurar o token, antes de saber quem é o usuário.
 *
 * O prefixo não dá acesso a nada: o token continua precisando existir no banco do
 * cliente. Tokens antigos (sem prefixo) são procurados no banco central.
 */
import { createHash } from 'crypto';
import { TenantContext } from './tenant-context';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function withTenantPrefix(
  tenantId: string | null | undefined,
  secret: string,
): string {
  return tenantId ? `${tenantId}.${secret}` : secret;
}

export function tenantOfToken(token: string | null | undefined): string | null {
  const dot = (token ?? '').indexOf('.');
  if (dot <= 0) return null;
  const prefix = token!.slice(0, dot);
  return UUID_RE.test(prefix) ? prefix.toLowerCase() : null;
}

/** Executa `fn` no banco do cliente indicado pelo token (ou no central, sem prefixo). */
export function runForToken<T>(
  token: string | null | undefined,
  fn: () => T,
): T {
  const tenantId = tenantOfToken(token);
  return tenantId
    ? TenantContext.runInTenant(tenantId, fn)
    : TenantContext.runCentral(fn);
}

/**
 * "Impressão digital" (SHA-256) do token: é só isso que fica guardado no banco.
 * Quem tiver acesso ao banco não consegue usar os tokens guardados lá.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
