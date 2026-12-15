/*
 * Helpers de isolamento multi-tenant usados por todos os services.
 *
 * Cada cliente tem o próprio banco: as tabelas de negócio não filtram por cliente.
 * `tenantIdOf(user)` continua valendo para o que ainda guarda o cliente na linha: o
 * cadastro central (tenants, módulos contratados), os catálogos com itens globais
 * (eventos, tabelas) e o login (usuários e perfis).
 */
import { ForbiddenException } from '@nestjs/common';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';

/** CNPJ da Qualidata (tenant master). */
export const MASTER_CNPJ = '26481887000170';

/**
 * Retorna o tenant do usuário logado. Lança 403 se o usuário não estiver vinculado a
 * nenhum cliente — nunca retorna null/undefined, para que nenhum filtro seja ignorado.
 */
export function tenantIdOf(
  user: Pick<JwtPayload, 'tenantId'> | null | undefined,
): string {
  const tenantId = user?.tenantId;
  if (typeof tenantId !== 'string' || tenantId.length === 0) {
    throw new ForbiddenException('Usuário não vinculado a nenhum cliente');
  }
  return tenantId;
}

/** Filtro TypeORM `{ tenantId }` pronto para espalhar em `where`. */
export function tenantWhere(
  user: Pick<JwtPayload, 'tenantId'> | null | undefined,
): { tenantId: string } {
  return { tenantId: tenantIdOf(user) };
}

/**
 * Campos que o cliente nunca pode definir pelo corpo da requisição.
 * Sem isso, um `Object.assign(entidade, body)` permitiria trocar o tenant de um registro
 * ou sobrescrever o registro de outro cliente informando um `id` diferente.
 */
const PROTECTED_FIELDS = new Set([
  'id',
  'tenantId',
  'tenant_id',
  'createdAt',
  'created_at',
  'updatedAt',
  'updated_at',
  'deletedAt',
  'deleted_at',
  'chave',
  // Item de catálogo global (feriado nacional, tabela fiscal) só nasce pela Qualidata.
  'global',
]);

/** Cópia rasa do objeto sem os campos protegidos. */
export function stripProtectedFields<T extends object>(
  body: T | null | undefined,
): Partial<T> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return {} as Partial<T>;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (!PROTECTED_FIELDS.has(key)) out[key] = value;
  }
  return out as Partial<T>;
}

/**
 * Remove recursivamente `tenantId`/`tenant_id` de qualquer payload. Aplicado a todo
 * corpo de requisição (ver main.ts) — o tenant vem sempre do token, nunca do cliente.
 */
export function stripTenantKeysDeep(value: unknown, depth = 0): unknown {
  if (depth > 20 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    for (const item of value) stripTenantKeysDeep(item, depth + 1);
    return value;
  }
  const obj = value as Record<string, unknown>;
  delete obj.tenantId;
  delete obj.tenant_id;
  for (const key of Object.keys(obj)) stripTenantKeysDeep(obj[key], depth + 1);
  return value;
}
