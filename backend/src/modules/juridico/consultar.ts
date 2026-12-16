import { EntityManager } from 'typeorm';

/** SQL direto com o tipo das linhas declarado (o TypeORM devolve `any`). */
export async function consultar<T>(
  m: EntityManager,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const linhas: unknown = await m.query(sql, params);
  return linhas as T[];
}
