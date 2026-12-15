/*
 * CNPJ único por cliente em Empresas e Escritórios.
 * O Cadastro de Pessoas já não aceita CPF/CNPJ repetido; aqui a mesma regra vale para as
 * empresas e os escritórios do cliente, com a mesma mensagem: diz quem já usa o CNPJ.
 */
import { ConflictException } from '@nestjs/common';
import { ObjectLiteral, Repository } from 'typeorm';

export const somenteDigitos = (v?: string | null): string =>
  (v ?? '').replace(/\D/g, '');

/**
 * Só confere quando veio um CNPJ e ele é diferente do que já estava gravado.
 * Assim, um cadastro antigo com CNPJ repetido não trava a alteração de outros campos.
 */
export function precisaConferirCnpj(
  novo: string | null | undefined,
  atual?: string | null,
): boolean {
  const d = somenteDigitos(novo);
  return d.length > 0 && d !== somenteDigitos(atual);
}

export function mensagemCnpjRepetido(dono: string): string {
  return `Este CNPJ já está cadastrado para ${dono}.`;
}

/**
 * Procura outro registro do mesmo cliente com o mesmo CNPJ (com ou sem máscara) e, se achar,
 * recusa com 409 e a mensagem dizendo quem já usa. Registros excluídos não contam.
 */
export async function garantirCnpjUnico<T extends ObjectLiteral>(
  repo: Repository<T>,
  tenantId: string,
  cnpj: string | null | undefined,
  descrever: (registro: T) => string,
  ignorarId?: number,
): Promise<void> {
  const digitos = somenteDigitos(cnpj);
  if (!digitos) return;
  const qb = repo
    .createQueryBuilder('r')
    .where('r.tenant_id = :tenantId', { tenantId })
    .andWhere(
      "regexp_replace(coalesce(r.cnpj, ''), '[^0-9]', '', 'g') = :digitos",
      { digitos },
    );
  if (ignorarId) qb.andWhere('r.id <> :ignorarId', { ignorarId });
  const outro = await qb.getOne();
  if (outro)
    throw new ConflictException(mensagemCnpjRepetido(descrever(outro)));
}
