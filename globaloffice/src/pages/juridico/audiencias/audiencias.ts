/* Tipos e listas das telas de audiências e prepostos (Jurídico). */
import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import { dados, type Paginado } from "../processos/processos";
import type { CorPrazo } from "../prazos/prazos";

export interface Preposto {
  id: number;
  nome: string;
  cpf: string | null;
  rg: string | null;
  endereco: string | null;
  numero: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
  fone: string | null;
  celular: string | null;
  email: string | null;
  dataNascimento: string | null;
  observacao: string | null;
}

export interface Testemunha { nome: string; email: string | null; telefone: string | null }

export interface Audiencia {
  id: number;
  processoId: number;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  adverso: string | null;
  data: string;
  horario: string;
  dataAr: string | null;
  horarioAr: string | null;
  tipoId: number;
  tipo: string | null;
  advogadoId: number | null;
  advogado: string | null;
  operadorId: string | null;
  operador: string | null;
  prepostoId: number | null;
  preposto: string | null;
  prazoId: number | null;
  cor: CorPrazo | null;
  providencias: string | null;
  realizadaPorId: string | null;
  realizadaPor: string | null;
  relatorio: string | null;
  /** Só na audiência aberta (GET /audiencias/:id). */
  testemunhas?: Testemunha[];
}

export const situacaoAudiencia = (a: Audiencia, hoje: string) =>
  a.realizadaPorId
    ? { rotulo: "Realizada", tom: "sucesso" as const }
    : a.data < hoje
      ? { rotulo: "Sem confirmação", tom: "erro" as const }
      : { rotulo: "A realizar", tom: "aviso" as const };

export interface Opcao { id: number; nome: string }

/** Advogados do escritório e prepostos, para as listas da audiência. */
export function useListasAudiencia() {
  const [advogados, setAdvogados] = useState<Opcao[]>([]);
  const [prepostos, setPrepostos] = useState<Opcao[]>([]);
  useEffect(() => {
    api.get("/v1/cadastros/advogados").then((r) => {
      const d = dados<Opcao[] | { data: Opcao[] }>(r);
      setAdvogados(Array.isArray(d) ? d : d.data ?? []);
    }).catch(() => {});
    api.get("/v1/juridico/prepostos", { params: { limit: 100 } }).then((r) => {
      setPrepostos(dados<Paginado<Preposto>>(r).data);
    }).catch(() => {});
  }, []);
  return { advogados, prepostos };
}
