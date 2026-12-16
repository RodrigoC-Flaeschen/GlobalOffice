import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { consultar } from '../consultar';

/** Confere que cada item escolhido existe no banco do cliente (null = não escolhido). */
export async function conferirExistem(
  m: EntityManager,
  itens: [sql: string, valor: unknown, mensagem: string][],
): Promise<void> {
  for (const [sql, valor, mensagem] of itens) {
    if (valor === null || valor === undefined) continue;
    if (!(await consultar(m, sql, [valor])).length)
      throw new BadRequestException(mensagem);
  }
}

export const itemDaTabela = (tipo: string) =>
  `SELECT 1 FROM tabelas_itens WHERE id = $1 AND tipo = '${tipo}' AND deleted_at IS NULL`;

/** "Hoje" no horário de Brasília. */
export const hojeEmBrasilia = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
