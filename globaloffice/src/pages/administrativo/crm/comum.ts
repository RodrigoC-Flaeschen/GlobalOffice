/*
 * CRM (Administrativo, módulo exclusivo) — tipos e listas usados pelas telas.
 * A API é /v1/crm (backend/src/modules/crm). As listas de origem e de motivo de perda
 * são as mesmas de backend/src/modules/crm/crm-regras.ts.
 */
export type Fechamento = "contratado" | "perdido" | null;

export interface Estagio {
  id: number;
  nome: string;
  cor: string;
  ordem: number;
  ativo: boolean;
  fechamento: Fechamento;
  leads: number;
}

export interface LeadDaLista {
  id: number;
  nome: string;
  tipo: "pf" | "pj";
  celular: string | null;
  email: string | null;
  origem: string | null;
  areaInteresse: string | null;
  valorEstimado: number | null;
  responsavelId: string | null;
  responsavel: string | null;
  estagioId: number;
  fechamento: Fechamento;
  proximoContato: string | null;
  proximaAcao: string | null;
  motivoPerda: string | null;
  pessoaId: number | null;
  createdAt: string;
}

export type TipoContato = "anotacao" | "ligacao" | "whatsapp" | "email" | "reuniao";

export interface Contato { id: number; tipo: TipoContato; texto: string; createdAt: string; usuario: string | null }

export interface Lead extends Omit<LeadDaLista, "fechamento" | "createdAt"> {
  cpfCnpj: string | null;
  indicadoPor: string | null;
  necessidade: string | null;
  /** O que a pessoa escreveu no formulário do site. */
  dadosFormulario: string | null;
  observacaoPerda: string | null;
  fechadoEm: string | null;
  historico: Contato[];
}

export interface Indicadores {
  emAndamento: number;
  novosNoMes: number;
  contratadosNoMes: number;
  convertidosNoMes: number;
  perdidosNoMes: number;
  conversao: number;
  contatosVencidos: number;
  contatosHoje: number;
}

export interface Mensagem { id: number; titulo: string; texto: string; assinatura: string | null }

export interface Usuario { id: string; nome: string }

export const ORIGENS = [
  "Indicação de cliente", "Indicação de parceiro", "Site", "Google", "Instagram", "Facebook", "LinkedIn",
  "WhatsApp", "Telefone", "E-mail", "Evento ou palestra", "Anúncio", "Outro",
];

export const MOTIVOS_PERDA = [
  "Achou caro (honorários)", "Fechou com outro escritório", "Desistiu de entrar com a ação",
  "Não respondeu mais", "Caso sem viabilidade", "Fora da área de atuação", "Outro",
];

export const TIPOS_CONTATO: Record<TipoContato, string> = {
  anotacao: "Anotação",
  ligacao: "Ligação",
  whatsapp: "WhatsApp",
  email: "E-mail",
  reuniao: "Reunião",
};

/** Campos que a mensagem padrão aceita (trocados pelo servidor no envio). */
export const CAMPOS_MENSAGEM = ["{nome}", "{primeiro_nome}", "{responsavel}"];

/** A API devolve { success, data }. */
export const corpo = <T,>(res: { data?: unknown }): T => {
  const d = res.data as { data?: T } | T;
  return ((d as { data?: T })?.data ?? d) as T;
};

/** Hoje em AAAA-MM-DD (horário do navegador). */
export function hojeIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Situação do próximo contato: vencido, hoje ou futuro. */
export function situacaoContato(data: string | null): "vencido" | "hoje" | "futuro" | null {
  if (!data) return null;
  const hoje = hojeIso();
  return data < hoje ? "vencido" : data === hoje ? "hoje" : "futuro";
}
