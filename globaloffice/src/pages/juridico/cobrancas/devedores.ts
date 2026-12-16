/* Cobranças/Execuções: tipos e endereço do Cadastro de devedores. */
export const BASE_DEVEDORES = "/v1/juridico/cobrancas/devedores";

export interface Devedor {
  id: number;
  pessoaId: number;
  nome: string;
  cpf: string | null;
  matricula: string | null;
  credorId: number | null;
  credor: string | null;
  uf: string | null;
  grupoId: number | null;
  grupo: string | null;
  dividaOriginal: number;
  parcelas: number;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
  dataAjuizamento: string | null;
  acordos: number;
}

export interface Divida {
  id: number;
  competencia: string | null;
  vencimento: string;
  valor: number;
  observacao: string | null;
}

export interface AcordoDoDevedor {
  id: number;
  dataRegistro: string;
  valorInicial: number | null;
  situacao: string | null;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
}

/** Devedor aberto na janela (GET /devedores/:id). */
export interface DetalheDevedor extends Omit<Devedor, "acordos"> {
  observacoes: string | null;
  dividas: Divida[];
  acordos: AcordoDoDevedor[];
}

/** "2025-03" → "03/2025". */
export const competenciaTela = (c: string | null) => (c ? `${c.slice(5, 7)}/${c.slice(0, 4)}` : "—");
