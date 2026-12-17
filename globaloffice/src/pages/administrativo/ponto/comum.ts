/*
 * Controle de ponto — tipos e funções usados pelas telas do ponto e pelo botão
 * "Registrar ponto" do topo. A API é /v1/ponto (backend/src/modules/ponto).
 */
import { api } from "../../../services/api";

export interface Turno { entrada: string | null; saida: string | null }

export interface Grade {
  id: number;
  titulo: string;
  turnos: Turno[];
  toleranciaMin: number;
  extraSabado: boolean;
  extraDomingo: boolean;
  extraFeriado: boolean;
  usuarios: number;
}

export type Situacao = "valida" | "pendente" | "recusada";

export interface Batida {
  id: number;
  dataHora: string;
  data: string;
  hora: string;
  latitude: number | null;
  longitude: number | null;
  origem: "batida" | "ajuste";
  situacao: Situacao;
  motivo: string | null;
  alteradoPor: string | null;
}

export interface Abono { id: number; data: string; turno: number; tipoAbono: string; observacao: string | null }

export interface DiaDaFolha {
  data: string;
  diaSemana: number;
  feriado: boolean;
  pares: { entrada: string; saida: string | null }[];
  incompleto: boolean;
  trabalhado: number;
  abonado: number;
  previsto: number;
  saldo: number;
  abonos: Abono[];
}

export interface Folha {
  usuario: { id: string; nome: string; grade: string | null };
  gradeConfigurada: boolean;
  dias: DiaDaFolha[];
  totais: { trabalhado: number; abonado: number; previsto: number; saldo: number };
}

export interface Usuario { id: string; nome: string }

export const SITUACOES: Record<Situacao, string> = {
  valida: "Válida",
  pendente: "Aguardando autorização",
  recusada: "Recusada",
};

export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** A API devolve { success, data }. */
export const corpo = <T,>(res: { data?: unknown }): T => {
  const d = res.data as { data?: T } | T;
  return ((d as { data?: T })?.data ?? d) as T;
};

/** Minutos em horas: 90 → "1:30"; -15 → "-0:15". */
export function formatarMinutos(min: number): string {
  const sinal = min < 0 ? "-" : "";
  const abs = Math.abs(Math.round(min));
  return `${sinal}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
}

/** Data de hoje (horário local do navegador) em AAAA-MM-DD. */
export function hojeIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const inicioDoMesIso = () => hojeIso().slice(0, 8) + "01";

/** "2026-12-17" → "17/12/2026". */
export const dataBr = (iso: string) => iso.split("-").reverse().join("/");

/** Data e hora do Brasil para o ISO que a API espera: "2026-12-17", "08:00" → "2026-12-17T08:00:00-03:00". */
export const isoDeBrasilia = (data: string, hora: string) => `${data}T${hora}:00-03:00`;

export async function carregarUsuarios(): Promise<Usuario[]> {
  const res = await api.get("/v1/users", { params: { limit: 100 } });
  const c = corpo<Usuario[] | { data: Usuario[] }>(res);
  const lista = Array.isArray(c) ? c : c?.data ?? [];
  return [...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Descreve os turnos de uma grade: "08:00–12:00 · 13:00–18:00". */
export const descreverTurnos = (turnos: Turno[]) =>
  turnos.filter((t) => t.entrada && t.saida).map((t) => `${t.entrada}–${t.saida}`).join(" · ") || "Sem horários";
