/*
 * Regra única de senha nova (troca no primeiro acesso e redefinição por e-mail).
 */
export const SENHA_INICIAL = '123456';
/**
 * Senhas que já estiveram escritas no código (senha inicial dos gerentes e a do
 * usuário master criado pela migration 007). Quem entra com uma delas é obrigado a
 * trocar, e nenhuma delas pode ser escolhida como senha nova.
 */
export const SENHAS_CONHECIDAS = [SENHA_INICIAL, 'Master@2025'];
export const SENHA_MIN = 8;
export const SENHA_REGRA_MSG =
  'A senha precisa ter pelo menos 8 caracteres, com letras e números.';

/** Devolve a mensagem do problema, ou null se a senha serve. */
export function problemaNaSenha(senha: string | null | undefined): string | null {
  const s = senha ?? '';
  if (s.length < SENHA_MIN || !/[A-Za-z]/.test(s) || !/\d/.test(s)) return SENHA_REGRA_MSG;
  if (SENHAS_CONHECIDAS.includes(s)) return 'Escolha uma senha diferente da senha inicial.';
  return null;
}
