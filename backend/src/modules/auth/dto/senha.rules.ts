/*
 * Regra única de senha nova (troca no primeiro acesso e redefinição por e-mail).
 */
export const SENHA_INICIAL = '123456';
export const SENHA_MIN = 8;
export const SENHA_REGRA_MSG =
  'A senha precisa ter pelo menos 8 caracteres, com letras e números.';

/** Devolve a mensagem do problema, ou null se a senha serve. */
export function problemaNaSenha(senha: string | null | undefined): string | null {
  const s = senha ?? '';
  if (s.length < SENHA_MIN || !/[A-Za-z]/.test(s) || !/\d/.test(s)) return SENHA_REGRA_MSG;
  if (s === SENHA_INICIAL) return 'Escolha uma senha diferente da senha inicial.';
  return null;
}
