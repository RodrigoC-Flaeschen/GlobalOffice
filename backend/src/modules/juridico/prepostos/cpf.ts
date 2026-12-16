/** Só os números do CPF. */
export const soNumeros = (v: string | null | undefined) =>
  (v ?? '').replace(/\D/g, '');

/** Confere os dígitos verificadores do CPF (aceita com ou sem máscara). */
export function cpfValido(v: string | null | undefined): boolean {
  const c = soNumeros(v);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(c[9]) && digito(10) === Number(c[10]);
}
