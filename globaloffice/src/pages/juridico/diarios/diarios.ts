/* Tipos, rótulos e ajudas das telas dos Diários (publicações). */
import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import { dados } from "../processos/processos";

export type StatusPublicacao = "recente" | "analisada" | "conferida" | "baixada";

export const STATUS: Record<StatusPublicacao, { rotulo: string; tom: "info" | "aviso" | "sucesso" | "neutro"; acao: string }> = {
  recente: { rotulo: "Recente", tom: "info", acao: "Voltar para recentes" },
  analisada: { rotulo: "Analisada", tom: "aviso", acao: "Marcar como analisada" },
  conferida: { rotulo: "Conferida", tom: "sucesso", acao: "Marcar como conferida" },
  baixada: { rotulo: "Baixada", tom: "neutro", acao: "Marcar como baixada" },
};
/** Próxima etapa do fluxo Recente → Analisada → Conferida → Baixada. */
export const PROXIMA: Record<StatusPublicacao, StatusPublicacao | null> = {
  recente: "analisada",
  analisada: "conferida",
  conferida: "baixada",
  baixada: null,
};

export const FILAS = [
  { valor: "recentes", rotulo: "Recentes", contador: "recentes" },
  { valor: "analisadas", rotulo: "Analisadas", contador: "analisadas" },
  { valor: "conferidas", rotulo: "Conferidas", contador: "conferidas" },
  { valor: "baixadas", rotulo: "Baixadas", contador: "baixadas" },
  { valor: "com-prazo", rotulo: "Com prazo", contador: "comPrazo" },
  { valor: "todas", rotulo: "Todas", contador: "todas" },
] as const;

export interface Publicacao {
  id: number;
  dataPublicacao: string;
  dataDivulgacao: string | null;
  diario: string | null;
  orgao: string | null;
  vara: string | null;
  advogado: string | null;
  numeroProcesso: string | null;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  adverso: string | null;
  status: StatusPublicacao;
  lida: boolean;
  origem: "manual" | "robo" | "djen";
  comPrazo: boolean;
  trecho: string;
}

export interface Ocorrencia { id: number; ocorrencia: string; observacao: string | null; usuario: string | null; data: string }

export interface DetalhePublicacao extends Publicacao {
  conteudo: string;
  cabecalho: string | null;
  edicao: string | null;
  paginaInicial: string | null;
  paginaFinal: string | null;
  cidade: string | null;
  uf: string | null;
  oab: string | null;
  ocorrencias: Ocorrencia[];
}

export interface ItemLista { id: number; texto: string; advogado: string | null }

/** Palavras destacadas nas publicações (tela Destaques). */
export function useDestaques() {
  const [destaques, setDestaques] = useState<string[]>([]);
  useEffect(() => {
    api.get("/v1/juridico/diarios/listas/destaque")
      .then((r) => setDestaques(dados<ItemLista[]>(r).map((d) => d.texto)))
      .catch(() => {});
  }, []);
  return destaques;
}

/** Divide o texto em pedaços, marcando os que são palavras destacadas (sem diferenciar maiúsculas). */
export function partesDestacadas(texto: string, palavras: string[]): { texto: string; destaque: boolean }[] {
  const validas = palavras.map((p) => p.trim()).filter(Boolean);
  if (!validas.length) return [{ texto, destaque: false }];
  const escapar = (p: string) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${validas.map(escapar).join("|")})`, "gi");
  return texto.split(re).filter((t) => t !== "").map((t) => ({ texto: t, destaque: validas.some((p) => p.toLowerCase() === t.toLowerCase()) }));
}
