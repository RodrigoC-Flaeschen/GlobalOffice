/* Tipos e listas do financeiro do processo (Financeiro jurídico e Acordos). */
import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import { dados } from "../processos/processos";

export interface Lancamento {
  id: number;
  processoId: number | null;
  tipo: "D" | "C";
  dataPrevista: string;
  valorPrevisto: number;
  tipoMovimentoId: number | null;
  tipoMovimento: string | null;
  observacoes: string | null;
  dataRealizado: string | null;
  valorRealizado: number | null;
  dataAutorizacao: string | null;
  autorizadoPor: string | null;
  autorizadoPorNome: string | null;
  saldo: number;
}

export interface TotaisLancamentos {
  debitoPrevisto: number;
  creditoPrevisto: number;
  debitoRealizado: number;
  creditoRealizado: number;
  saldo: number;
}

export interface Parcelamento { qtd: number; valor: number; primeiroVencimento: string }

export interface ParcelaAcordo {
  id: number;
  numero: number;
  vencimento: string;
  valor: number;
  dataRecebimento: string | null;
  valorRecebido: number | null;
  paga: boolean;
  atrasada: boolean;
}

export interface AndamentoAcordo { id: number; data: string; texto: string; usuario: string | null }

export interface Acordo {
  id: number;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  devedorId: number | null;
  devedor: string | null;
  dataRegistro: string;
  valorInicial: number | null;
  valorLimite: number | null;
  faseId: number | null;
  fase: string | null;
  situacaoId: number | null;
  situacao: string | null;
  dataHomologacao: string | null;
  valorHomologado: number | null;
  parcelamento: "Sem parcelas" | "Quitado" | "Em atraso" | "Em aberto";
  temSentenca: boolean;
  /** Só no acordo aberto (GET /acordos/:id). */
  observacoes?: string | null;
  valorIndenizacao?: number | null;
  valorSucumbencia?: number | null;
  sentencaNome?: string | null;
  servicoId?: number | null;
  formaPagamentoId?: number | null;
  modeloBoletoId?: number | null;
  escritorioId?: number | null;
  enviaEmail?: boolean;
  enviaWhatsapp?: boolean;
  entradaData?: string | null;
  entradaValor?: number | null;
  parcelamentos?: Parcelamento[];
  boletos?: number;
  parcelas?: ParcelaAcordo[];
  andamentos?: AndamentoAcordo[];
}

export interface ItemLista { id: number; descricao: string }
export interface OpcoesAcordo {
  servicos: ItemLista[];
  escritorios: ItemLista[];
  modelosBoleto: ItemLista[];
}

/** Itens de venda, escritórios e modelos de boleto da janela do acordo. */
export function useOpcoesAcordo() {
  const [opcoes, setOpcoes] = useState<OpcoesAcordo>({ servicos: [], escritorios: [], modelosBoleto: [] });
  useEffect(() => {
    api.get("/v1/juridico/acordos/opcoes").then((r) => setOpcoes(dados<OpcoesAcordo>(r))).catch(() => {});
  }, []);
  return opcoes;
}

/** 1234.5 → "R$ 1.234,50"; vazio → "—". */
export const dinheiro = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const TOM_PARCELAMENTO: Record<Acordo["parcelamento"], "sucesso" | "erro" | "aviso" | "neutro"> = {
  Quitado: "sucesso",
  "Em atraso": "erro",
  "Em aberto": "aviso",
  "Sem parcelas": "neutro",
};
