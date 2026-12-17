/* Tipos e rótulos das telas de pré-participantes e tarefas vinculadas. */

export type Pesquisa = "todas" | "parcial" | "exato";
export const PESQUISAS: { valor: Pesquisa; rotulo: string; ajuda: string }[] = [
  { valor: "todas", rotulo: "Todas as palavras", ajuda: "cada palavra aparece, em qualquer ordem" },
  { valor: "parcial", rotulo: "Com conteúdo parcial", ajuda: "o texto aparece, mesmo dentro de outra palavra" },
  { valor: "exato", rotulo: "Só conteúdo exato", ajuda: "o texto aparece como palavra ou frase inteira" },
];

/** Fonte da regra: publicações dos Diários ou andamentos dos processos. */
export type FonteTarefa = "publicacao" | "processo";
export const FONTES_TAREFA: { valor: FonteTarefa; rotulo: string }[] = [
  { valor: "publicacao", rotulo: "Publicações nos Diários" },
  { valor: "processo", rotulo: "Andamentos dos processos" },
];
export interface TarefaVinculada { id: number; texto: string; fluxoId: number; fluxo: string | null; pesquisa: Pesquisa; origem: FonteTarefa }

export type Destino = "cliente" | "adverso" | "advogado" | "advogado-contrario";
export const DESTINOS: { valor: Destino; rotulo: string; novo: string }[] = [
  { valor: "cliente", rotulo: "Cliente", novo: "Novo cliente" },
  { valor: "adverso", rotulo: "Parte contrária", novo: "Nova parte contrária" },
  { valor: "advogado", rotulo: "Advogado", novo: "Novo advogado" },
  { valor: "advogado-contrario", rotulo: "Advogado contrário", novo: "Novo advogado contrário" },
];

export type Situacao = "pendente" | "cadastrado" | "descartado";

export interface PreParticipante {
  id: number;
  nome: string;
  documento: string | null;
  tipo: string | null;
  situacao: Situacao;
  destino: Destino | null;
  publicacaoId: number | null;
  dataPublicacao: string | null;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
}
