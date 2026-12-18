/*
 * Autorização do gerente para alterar o valor de um boleto (igual ao sistema antigo):
 * gerente e Qualidata alteram direto; o operador precisa do login e senha de um gerente.
 */
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

export const PRECISA_AUTORIZACAO =
  'Alterar o valor precisa da autorização de um gerente.';
export const AUTORIZACAO_INVALIDA = 'Autorização do gerente inválida.';

export interface AutorizacaoGerente {
  login?: unknown;
  senha?: unknown;
}

const centavos = (valor: unknown) => Math.round(Number(valor) * 100);

/** O valor novo foi enviado e é diferente do atual (comparando em centavos). */
export function valorMudou(atual: unknown, novo: unknown): boolean {
  if (novo === undefined || novo === null || novo === '') return false;
  return centavos(atual) !== centavos(novo);
}

/** Quem altera o valor sem autorização: gerente do cliente e Qualidata. */
export function podeAlterarValorSemAutorizacao(
  user: Pick<JwtPayload, 'userType' | 'isMasterTenant'>,
): boolean {
  return user.isMasterTenant || user.userType === 'gerente';
}

export function precisaAutorizacao(
  user: Pick<JwtPayload, 'userType' | 'isMasterTenant'>,
  atual: unknown,
  novo: unknown,
): boolean {
  return valorMudou(atual, novo) && !podeAlterarValorSemAutorizacao(user);
}

/** Login e senha preenchidos como texto; qualquer outra coisa conta como sem autorização. */
export function credenciaisDaAutorizacao(
  autorizacao: unknown,
): { login: string; senha: string } | null {
  if (!autorizacao || typeof autorizacao !== 'object') return null;
  const { login, senha } = autorizacao as AutorizacaoGerente;
  if (typeof login !== 'string' || typeof senha !== 'string') return null;
  if (!login.trim() || !senha) return null;
  return { login: login.trim(), senha };
}
