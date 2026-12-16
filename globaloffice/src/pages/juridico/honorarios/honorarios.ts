/* Tipos e listas dos contratos de honorários (cadastro, consulta e parcelas). */
import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import type { TomStatus } from "../../../components/ui/EtiquetaStatus";
import { dados, type Processo } from "../processos/processos";
import type { ItemLista } from "../financeiro/financeiro";

export type StatusContrato = "ativo" | "encerrado" | "suspenso" | "cancelado";
export type TipoParcela = "entrada" | "fixa" | "recorrente" | "exito";
export type SituacaoParcelas = "Sem parcelas" | "Quitado" | "Em atraso" | "Em aberto";

export const STATUS_CONTRATO: { valor: StatusContrato; rotulo: string; plural: string; tom: TomStatus }[] = [
  { valor: "ativo", rotulo: "Ativo", plural: "Ativos", tom: "sucesso" },
  { valor: "encerrado", rotulo: "Encerrado", plural: "Encerrados", tom: "info" },
  { valor: "suspenso", rotulo: "Suspenso", plural: "Suspensos", tom: "aviso" },
  { valor: "cancelado", rotulo: "Cancelado", plural: "Cancelados", tom: "erro" },
];
export const statusContrato = (s: StatusContrato) => STATUS_CONTRATO.find((x) => x.valor === s)!;

export const TIPOS_PARCELA: Record<TipoParcela, string> = {
  entrada: "Entrada",
  fixa: "Parcelamento fixo",
  recorrente: "Cobrança recorrente",
  exito: "Percentual no sucesso",
};

export interface ParcelaHonorarios {
  id: number;
  contratoId: number;
  numero: string;
  dataContrato: string;
  statusContrato: StatusContrato;
  valorContrato: number;
  processoId: number | null;
  pasta: string | null;
  processoNumero: string | null;
  cliente: string;
  tipoContrato: string | null;
  tipo: TipoParcela;
  numeroParcela: number;
  vencimento: string;
  valor: number;
  dataRecebimento: string | null;
  valorRecebido: number | null;
  paga: boolean;
  atrasada: boolean;
  temBoleto: boolean;
}

export interface ContratoHonorarios {
  id: number;
  numero: string;
  dataContrato: string;
  status: StatusContrato;
  processoId: number | null;
  pasta: string | null;
  processoNumero: string | null;
  clienteId: number;
  cliente: string;
  tipoContratoId: number | null;
  tipoContrato: string | null;
  valor: number;
  parcelamento: SituacaoParcelas;
  temDocumento: boolean;
  /** Só no contrato aberto (GET /honorarios/:id). */
  escritorioId?: number | null;
  servicoId?: number | null;
  objeto?: string | null;
  observacoes?: string | null;
  exitoPercentual?: number | null;
  exitoPrevisao?: string | null;
  entradaValor?: number | null;
  entradaVencimento?: string | null;
  fixoQtd?: number | null;
  fixoValor?: number | null;
  fixoPrimeiroVencimento?: string | null;
  recorrenteDia?: number | null;
  recorrenteValor?: number | null;
  recorrenteDe?: string | null;
  recorrenteAte?: string | null;
  modeloBoletoId?: number | null;
  enviaEmail?: boolean;
  documentoNome?: string | null;
  processo?: { valorLiquidacao: number | null; valorCausa: number | null; transitoJulgado: string | null } | null;
  parcelas?: ParcelaHonorarios[];
}

export interface OpcoesHonorarios {
  servicos: ItemLista[];
  escritorios: ItemLista[];
  modelosBoleto: ItemLista[];
  /** O cliente tem o Financeiro: pode gerar boletos. */
  financeiro: boolean;
}

export function useOpcoesHonorarios() {
  const [opcoes, setOpcoes] = useState<OpcoesHonorarios>({ servicos: [], escritorios: [], modelosBoleto: [], financeiro: false });
  useEffect(() => {
    api.get("/v1/juridico/honorarios/opcoes").then((r) => setOpcoes(dados<OpcoesHonorarios>(r))).catch(() => {});
  }, []);
  return opcoes;
}

/** Cliente principal e valores do processo, para preencher a janela do contrato. */
export async function dadosDoProcesso(id: number) {
  const p = dados<Processo>(await api.get(`/v1/juridico/processos/${id}`));
  const cliente = p.partes.find((x) => x.polo === "cliente" && x.principal);
  const valor = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
  return {
    cliente: cliente?.pessoa ? { id: cliente.pessoa.id, texto: cliente.pessoa.nome } : null,
    valorLiquidacao: valor(p.valorLiquidacao),
    valorCausa: valor(p.valorCausa),
    transitoJulgado: p.dataTransitoJulgado ?? null,
  };
}

export const processoDaLinha = (x: { processoId: number | null; pasta: string | null; processoNumero: string | null }) =>
  x.processoId ? x.pasta || x.processoNumero || `#${x.processoId}` : null;
