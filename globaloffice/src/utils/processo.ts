/** Põe a máscara do CNJ (0000000-00.0000.0.00.0000) quando o número tem 20 dígitos. */
export function formatarNumeroProcesso(numero: string): string {
  const d = numero.replace(/\D/g, "");
  if (d.length !== 20) return numero.trim();
  return `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16)}`;
}
