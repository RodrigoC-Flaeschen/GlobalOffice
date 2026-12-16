/* Tipos e textos das telas de prazos (Jurídico). */
export type CorPrazo = "amarelo" | "azul" | "laranja" | "marrom" | "preto" | "roxo" | "turquesa" | "verde" | "vermelho";

export const CORES_PRAZO: { valor: CorPrazo; rotulo: string; hex: string }[] = [
  { valor: "amarelo", rotulo: "Amarelo", hex: "#eab308" },
  { valor: "azul", rotulo: "Azul", hex: "#2563eb" },
  { valor: "laranja", rotulo: "Laranja", hex: "#f97316" },
  { valor: "marrom", rotulo: "Marrom", hex: "#92400e" },
  { valor: "preto", rotulo: "Preto", hex: "#111827" },
  { valor: "roxo", rotulo: "Roxo", hex: "#7c3aed" },
  { valor: "turquesa", rotulo: "Turquesa", hex: "#14b8a6" },
  { valor: "verde", rotulo: "Verde", hex: "#16a34a" },
  { valor: "vermelho", rotulo: "Vermelho", hex: "#dc2626" },
];
export const hexCorPrazo = (c: string | null) => CORES_PRAZO.find((x) => x.valor === c)?.hex ?? null;

export interface Prazo {
  id: number;
  processoId: number;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  adverso: string | null;
  compromisso: string | null;
  compromissoId: number | null;
  executor: string | null;
  executorId: string | null;
  dataInicial: string | null;
  dias: number | null;
  prazoFatal: string;
  horarioFatal: string | null;
  prazoDesejado: string | null;
  horarioDesejado: string | null;
  cumpridoEm: string | null;
  cumprimentoObs: string | null;
  cor: CorPrazo | null;
  detalhamento: string | null;
  atrasado: boolean;
}

export const situacaoPrazo = (p: Prazo) =>
  p.cumpridoEm
    ? { rotulo: "Cumprido", tom: "sucesso" as const }
    : p.atrasado
      ? { rotulo: "Em atraso", tom: "erro" as const }
      : { rotulo: "Em aberto", tom: "aviso" as const };
