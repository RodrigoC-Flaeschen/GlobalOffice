/* Tipos e textos da tela de andamentos (Jurídico). */
export type CorAndamento = "preto" | "vermelho" | "azul" | "verde";

export const CORES_ANDAMENTO: { valor: CorAndamento; rotulo: string; cls: string }[] = [
  { valor: "preto", rotulo: "Preto", cls: "text-gray-800 dark:text-gray-100" },
  { valor: "vermelho", rotulo: "Vermelho", cls: "text-red-600 dark:text-red-400" },
  { valor: "azul", rotulo: "Azul", cls: "text-blue-600 dark:text-blue-400" },
  { valor: "verde", rotulo: "Verde", cls: "text-green-600 dark:text-green-400" },
];
export const clsCorAndamento = (c: CorAndamento) => CORES_ANDAMENTO.find((x) => x.valor === c)?.cls ?? "";

export interface Andamento {
  id: number;
  processoId: number;
  data: string;
  horario: string | null;
  andamento: string;
  detalhamento: string | null;
  despacho: string | null;
  fonte: string | null;
  cor: CorAndamento;
  origem: "manual" | "robo" | "djen";
}

export const ORIGEM_ANDAMENTO: Record<Andamento["origem"], string> = { manual: "Manual", robo: "Robô", djen: "DJEN" };
