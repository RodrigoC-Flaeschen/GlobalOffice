/*
 * Consulta da tela Configurações > Controle de Acesso (tabela acessos_usuarios).
 */
import { ControleAcessoDto } from './dto/controle-acesso.dto';

/** Monta o FROM/WHERE da consulta e os parâmetros na ordem ($1, $2...). */
export function filtroAcessos(filtros: ControleAcessoDto): {
  from: string;
  params: unknown[];
} {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (cond: (n: string) => string, valor: unknown) => {
    params.push(valor);
    where.push(cond('$' + params.length));
  };
  if (filtros.de) add((n) => `a.data_hora >= ${n}::date`, filtros.de);
  // "até" inclui o dia inteiro
  if (filtros.ate) add((n) => `a.data_hora < ${n}::date + 1`, filtros.ate);
  if (filtros.userId) add((n) => `a.user_id = ${n}`, filtros.userId);
  if (filtros.somenteVinculados) where.push('u.pessoa_id IS NOT NULL');
  const from =
    'FROM acessos_usuarios a JOIN users u ON u.id = a.user_id LEFT JOIN pessoas p ON p.id = u.pessoa_id' +
    (where.length ? ' WHERE ' + where.join(' AND ') : '');
  return { from, params };
}
