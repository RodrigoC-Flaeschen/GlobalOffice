/* Tipos e textos do cadastro de foros (Jurídico). */

export type GrupoForo = "federal" | "trabalho" | "comum" | "eleitoral" | "militar";

export interface Foro {
  id: number;
  descricao: string;
  sigla: string | null;
  grupo: GrupoForo | null;
  grau: number | null;
  orgao: string | null;
  comarca: string | null;
  numero: string | null;
  uf: string | null;
  regiao: string | null;
  site: string | null;
  apiParametro: string | null;
  atualizaRobo: boolean;
}

export const GRUPOS_FORO: { valor: GrupoForo; rotulo: string }[] = [
  { valor: "federal", rotulo: "Justiça Federal" },
  { valor: "trabalho", rotulo: "Justiça do Trabalho" },
  { valor: "comum", rotulo: "Justiça Comum" },
  { valor: "eleitoral", rotulo: "Justiça Eleitoral" },
  { valor: "militar", rotulo: "Justiça Militar" },
];

export const rotuloGrupo = (g: GrupoForo | null) => GRUPOS_FORO.find((x) => x.valor === g)?.rotulo ?? "—";
export const rotuloGrau = (g: number | null) => (g ? `${g}º grau` : "—");

export interface ListaForos {
  data: Foro[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
