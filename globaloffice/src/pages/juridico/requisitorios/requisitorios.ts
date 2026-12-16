/* Tipos, nomes e cores dos requisitórios (RPV / precatórios). */
import type { TomStatus } from "../../../components/ui/EtiquetaStatus";

export type TipoRequisitorio = "rpv" | "precatorio" | "alvara" | "a-definir";
export type SituacaoRequisitorio =
  | "expedicao-determinada" | "expedido" | "enviado-tribunal" | "retificado"
  | "suspenso" | "disponivel" | "alvara" | "cancelado";
export type GrupoRequisitorio = "em-aberto" | "disponivel" | "sem-noticias" | "baixados" | "cancelados" | "todos";

export const TIPOS: Record<TipoRequisitorio, string> = {
  rpv: "RPV",
  precatorio: "Precatório",
  alvara: "Alvará",
  "a-definir": "A definir",
};

export const SITUACOES: Record<SituacaoRequisitorio, { rotulo: string; tom: TomStatus }> = {
  "expedicao-determinada": { rotulo: "Expedição determinada", tom: "neutro" },
  expedido: { rotulo: "Expedido", tom: "info" },
  "enviado-tribunal": { rotulo: "Enviado ao tribunal", tom: "info" },
  retificado: { rotulo: "Retificado", tom: "aviso" },
  suspenso: { rotulo: "Suspenso", tom: "aviso" },
  disponivel: { rotulo: "Disponível para levantamento", tom: "sucesso" },
  alvara: { rotulo: "Alvará", tom: "sucesso" },
  cancelado: { rotulo: "Cancelado", tom: "erro" },
};

/** Contadores do topo da tela, que também filtram a lista. */
export const GRUPOS: { valor: GrupoRequisitorio; rotulo: string; dica: string }[] = [
  { valor: "em-aberto", rotulo: "Em aberto", dica: "Sem baixa, fora os cancelados e suspensos" },
  { valor: "disponivel", rotulo: "Disponível p/ levantar", dica: "Disponíveis para levantamento ou com alvará" },
  { valor: "sem-noticias", rotulo: "Sem notícias", dica: "Em aberto e sem mudança de situação há mais de 90 dias" },
  { valor: "baixados", rotulo: "Baixados", dica: "Valor já levantado" },
  { valor: "cancelados", rotulo: "Cancelados/suspensos", dica: "Cancelados ou suspensos, sem baixa" },
  { valor: "todos", rotulo: "Todos", dica: "Todos os requisitórios" },
];

export interface Requisitorio {
  id: number;
  processoId: number;
  pasta: string | null;
  numero: string | null;
  clienteId: number | null;
  cliente: string | null;
  tipo: TipoRequisitorio;
  situacao: SituacaoRequisitorio;
  dataSituacao: string;
  dataExpedicao: string | null;
  numeroRequisicao: string | null;
  valor: number | null;
  /** A situação veio de um indício numa publicação (robô), ainda não confirmado. */
  indicio: boolean;
  tribunal: string | null;
  executorId: string | null;
  executor: string | null;
  dataBaixa: string | null;
  valorLevantado: number | null;
  alvaraPublicacaoId: number | null;
  temDocumento: boolean;
  dataUltimoEmail: string | null;
}

export interface EventoRequisitorio {
  id: number;
  data: string;
  evento: string;
  descricao: string | null;
  fonte: string;
  publicacaoId: number | null;
  usuario: string | null;
}

/** O requisitório aberto (GET /requisitorios/:id). */
export interface DetalheRequisitorio extends Requisitorio {
  observacao: string | null;
  observacaoBaixa: string | null;
  baixaPor: string | null;
  documentoNome: string | null;
  eventos: EventoRequisitorio[];
}

export const processoDoRequisitorio = (r: { processoId: number; pasta: string | null; numero: string | null }) =>
  r.pasta || r.numero || `#${r.processoId}`;
