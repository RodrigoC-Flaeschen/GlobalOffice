/*
 * Formatação no padrão brasileiro, igual em todas as telas.
 *
 *   formatarMoeda(1234.5)            → "R$ 1.234,50"
 *   formatarNumero(1234.5)           → "1.234,50"
 *   formatarNumero(0.45, 4)          → "0,4500"
 *   formatarPercentual(12.5)         → "12,50%"
 *   formatarData("2026-12-08")       → "08/12/2026"
 *   formatarData("2026-12-08T10:00") → "08/12/2026"
 *   formatarDataHora("2026-12-08T13:05:00Z") → "08/12/2026 10:05" (horário de Brasília do navegador)
 *   formatarMesAno("2026-12")        → "12/2026"
 *
 * Valor vazio ou inválido vira "—", para a tela nunca mostrar "NaN" ou "Invalid Date".
 */

export const VAZIO = "—";

type Valor = number | string | null | undefined;

function paraNumero(v: Valor): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Número com separador de milhar e vírgula decimal. */
export function formatarNumero(v: Valor, casas = 2): string {
  const n = paraNumero(v);
  if (n === null) return VAZIO;
  return n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Valor em reais: "R$ 1.234,56". */
export function formatarMoeda(v: Valor): string {
  const n = paraNumero(v);
  if (n === null) return VAZIO;
  return `R$ ${formatarNumero(n)}`;
}

/** Percentual: "12,50%". */
export function formatarPercentual(v: Valor, casas = 2): string {
  const n = paraNumero(v);
  if (n === null) return VAZIO;
  return `${formatarNumero(n, casas)}%`;
}

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})/;

/** Data dd/mm/aaaa. Aceita "aaaa-mm-dd", data com hora ou um Date. */
export function formatarData(d: string | Date | null | undefined): string {
  if (!d) return VAZIO;
  if (typeof d === "string") {
    const m = DATA_ISO.exec(d);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  }
  const data = d instanceof Date ? d : new Date(d);
  return Number.isNaN(data.getTime()) ? VAZIO : data.toLocaleDateString("pt-BR");
}

/** Data e hora dd/mm/aaaa hh:mm, no fuso do navegador. */
export function formatarDataHora(d: string | Date | null | undefined): string {
  if (!d) return VAZIO;
  const data = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(data.getTime())) return VAZIO;
  const dia = data.toLocaleDateString("pt-BR");
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${dia} ${hora}`;
}

/** Mês de referência "aaaa-mm" como "mm/aaaa". */
export function formatarMesAno(m: string | null | undefined): string {
  if (!m) return VAZIO;
  const [ano, mes] = m.split("-");
  return mes && ano ? `${mes}/${ano}` : VAZIO;
}

/** Confere o formato de um e-mail (algo@dominio.tld). Vazio é aceito: quem exige é o campo obrigatório. */
export const emailValido = (v: string | null | undefined): boolean =>
  !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
