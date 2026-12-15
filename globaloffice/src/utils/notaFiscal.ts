/** Situação única da nota fiscal (NF-e / NFS-e) para todas as telas. */

export type EstadoNota = "emitida" | "pendente" | "erro" | "cancelada";

export interface DadosNota {
  /** "nfe" ou "nfse". */
  tipoDocumento?: string | null;
  transmitida?: boolean | null;
  situacao?: string | null;
  homologacao?: boolean | null;
}

/**
 * Um status só para a nota fiscal em todas as telas: Emitida, Pendente, Com erro ou Cancelada.
 * Junta o que hoje vem em dois campos (transmitida e situação), que às vezes se contradiziam.
 */
export function estadoDaNota({ transmitida, situacao }: DadosNota): EstadoNota {
  const s = (situacao ?? "").toLowerCase();
  if (/cancel/.test(s)) return "cancelada";
  if (/erro|rejeit|deneg|falh/.test(s)) return "erro";
  if (transmitida || /transmit|autoriz|emitid/.test(s)) return "emitida";
  return "pendente";
}
