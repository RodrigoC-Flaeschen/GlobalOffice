/**
 * Monta o número da pasta: prefixo + número com zeros à esquerda até `tamanho` dígitos.
 * Número maior que o tamanho não é cortado (ex.: tamanho 3, número 1234 → "1234").
 *
 *   formatarPasta('PJ-', 42, 5) → "PJ-00042"
 */
export function formatarPasta(
  prefixo: string | null | undefined,
  numero: number,
  tamanho: number,
): string {
  return `${prefixo ?? ''}${String(numero).padStart(tamanho, '0')}`;
}
