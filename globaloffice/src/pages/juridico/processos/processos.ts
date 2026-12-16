/* Tipos, textos e chamadas comuns às telas de processos (Jurídico). */
import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import type { OpcaoBusca } from "../../../components/juridico/CampoBusca";

export type TipoProcesso = "judicial" | "administrativa";
export type Polo = "cliente" | "contraria";

export interface LinhaProcesso {
  id: number;
  pasta: string | null;
  numero: string | null;
  tipo: TipoProcesso;
  origem: "interno" | "api";
  capturaRobo: boolean;
  dataEncerramento: string | null;
  excluidoEm: string | null;
  foro: string | null;
  orgao: string | null;
  cliente: string | null;
  adverso: string | null;
}

export interface Paginado<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface Parte {
  id: number;
  polo: Polo;
  pessoaId: number;
  qualificacaoId: number | null;
  efetivado: boolean;
  principal: boolean;
  valorCausa: string | null;
  dataValorCausa: string | null;
  valorEconomico: string | null;
  dataValorEconomico: string | null;
  dataEntregaDocumentacao: string | null;
  observacoes: string | null;
  pessoa?: { id: number; nome: string; cpfCnpj: string | null; tipo: string; telefone: string | null; celular: string | null };
}

export type ClassificacaoAdvogado = "titular" | "adjunto" | "assistente" | "revisor" | "estagiario";
export const CLASSIFICACOES_ADVOGADO: { valor: ClassificacaoAdvogado; rotulo: string }[] = [
  { valor: "titular", rotulo: "Titular" },
  { valor: "adjunto", rotulo: "Adjunto" },
  { valor: "assistente", rotulo: "Assistente" },
  { valor: "revisor", rotulo: "Revisor" },
  { valor: "estagiario", rotulo: "Estagiário" },
];

export interface AdvogadoNoProcesso {
  id: number;
  advogadoId: number;
  classificacao: ClassificacaoAdvogado;
  advogado?: { id: number; nome: string; oab: string | null };
}

export interface Processo {
  id: number;
  pasta: string | null;
  numero: string | null;
  tipo: TipoProcesso;
  capturaRobo: boolean;
  origem: "interno" | "api";
  grupoId: number | null;
  foroId: number | null;
  acaoId: number | null;
  cidadeOrigem: string | null;
  uf: string | null;
  advogadoContrarioId: number | null;
  relatorId: number | null;
  materiaId: number | null;
  gestorId: string | null;
  execucaoId: number | null;
  situacaoId: number | null;
  classificacaoId: number | null;
  areaId: number | null;
  objeto: string | null;
  observacoes: string | null;
  dataProtocolo: string | null;
  dataAjuizamento: string | null;
  dataDistribuicao: string | null;
  dataContestacao: string | null;
  dataTransitoJulgado: string | null;
  dataEncerramento: string | null;
  opcao: "individual" | "coletivo" | null;
  nivel: "originario" | "recurso" | null;
  valorCausa: string | null;
  dataValorCausa: string | null;
  valorLiquidacao: string | null;
  dataValorLiquidacao: string | null;
  valorArbitrado: string | null;
  dataValorArbitrado: string | null;
  sucumbencia: string | null;
  numeroAlvara: string | null;
  dataAlvara: string | null;
  honorariosPericiais: string | null;
  honorariosAdvocaticios: string | null;
  foro?: { id: number; descricao: string; uf: string | null } | null;
  partes: Parte[];
  advogados: AdvogadoNoProcesso[];
}

/** Tira o envelope { success, data } da resposta. */
export const dados = <T,>(r: { data?: { data?: T } & T }): T => (r.data?.data ?? r.data) as T;

// ─── Buscas usadas pelos campos de procura ────────────────────────────────────

export const buscarPessoas = async (termo: string): Promise<OpcaoBusca[]> => {
  const r = await api.get("/v1/pessoas", { params: { nome: termo, limit: 10 } });
  const lista = dados<{ id: number; nome: string; cpfCnpj?: string | null }[] | { data: { id: number; nome: string; cpfCnpj?: string | null }[] }>(r);
  const itens = Array.isArray(lista) ? lista : lista.data ?? [];
  return itens.map((p) => ({ id: p.id, texto: p.nome, detalhe: p.cpfCnpj }));
};

export const buscarForos = async (termo: string): Promise<OpcaoBusca[]> => {
  const r = await api.get("/v1/juridico/foros", { params: { busca: termo, limit: 10 } });
  const lista = dados<{ data: { id: number; descricao: string; uf: string | null; comarca: string | null }[] }>(r).data;
  return lista.map((f) => ({ id: f.id, texto: f.descricao, detalhe: [f.comarca, f.uf].filter(Boolean).join(" · ") || null }));
};

type Advogado = { id: number; nome: string; oab: string | null };
const filtrarAdvogados = (lista: Advogado[], termo: string) => {
  const q = termo.toLowerCase();
  return lista
    .filter((a) => a.nome.toLowerCase().includes(q) || (a.oab ?? "").toLowerCase().includes(q))
    .map((a) => ({ id: a.id, texto: a.nome, detalhe: a.oab ? `OAB ${a.oab}` : null }));
};
const listaDe = (r: unknown) => {
  const d = dados<Advogado[] | { data: Advogado[] }>(r as { data?: { data?: Advogado[] } & Advogado[] });
  return Array.isArray(d) ? d : d.data ?? [];
};

/** Advogados do escritório (lista pequena: procura na tela). */
export const buscarAdvogados = async (termo: string) =>
  filtrarAdvogados(listaDe(await api.get("/v1/cadastros/advogados")), termo);

export const buscarAdvogadosContrarios = async (termo: string) =>
  filtrarAdvogados(listaDe(await api.get("/v1/cadastros/advogados-contrarios")), termo);

// ─── Rótulos e visibilidade dos campos (configuráveis pelo cliente) ───────────

export interface CampoConfig {
  campo: string;
  rotuloPadrao: string;
  rotulo: string;
  visivel: boolean;
  sempreVisivel: boolean;
}

export function useCamposProcesso() {
  const [campos, setCampos] = useState<CampoConfig[]>([]);
  const recarregar = () =>
    api.get("/v1/juridico/processos/config-campos").then((r) => setCampos(dados<CampoConfig[]>(r))).catch(() => {});
  useEffect(() => { recarregar(); }, []);
  const achar = (c: string) => campos.find((x) => x.campo === c);
  return {
    campos,
    setCampos,
    recarregar,
    rotulo: (c: string, padrao: string) => achar(c)?.rotulo ?? padrao,
    visivel: (c: string) => achar(c)?.visivel ?? true,
  };
}

/** "1234.5" (do servidor) → "1.234,50" (na tela). */
export const valorParaTela = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === "" ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "1.234,50" (na tela) → 1234.5 (para o servidor). Vazio → null. */
export const valorParaServidor = (v: string) => {
  const limpo = v.replace(/[^\d,]/g, "").replace(",", ".");
  return limpo ? Number(limpo) : null;
};

/** Máscara de dinheiro enquanto digita: só números, sempre com 2 casas. */
export const mascaraValor = (v: string) => {
  const d = v.replace(/\D/g, "");
  return d ? (Number(d) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
};

// ─── Usuários (gestor do processo, executor do prazo) ─────────────────────────

export interface Usuario { id: string; nome: string }

/** Usuários do escritório, para as listas de gestor e executor. */
export function useUsuarios() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  useEffect(() => {
    api.get("/v1/users", { params: { page: 1, limit: 100 } }).then((r) => {
      const d = dados<{ data?: Usuario[] } | Usuario[]>(r);
      setUsuarios(Array.isArray(d) ? d : d.data ?? []);
    }).catch(() => {});
  }, []);
  return usuarios;
}

/** Processos para o campo de procura (pasta, número, cliente ou parte contrária). */
export const buscarProcessos = async (termo: string): Promise<OpcaoBusca[]> => {
  const r = await api.get("/v1/juridico/processos", { params: { busca: termo, limit: 10 } });
  return dados<Paginado<LinhaProcesso>>(r).data.map((p) => ({
    id: p.id,
    texto: p.pasta || p.numero || `#${p.id}`,
    detalhe: [p.pasta ? p.numero : null, p.cliente].filter(Boolean).join(" · ") || null,
  }));
};

/** Hoje (AAAA-MM-DD) no horário do computador. */
export const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
