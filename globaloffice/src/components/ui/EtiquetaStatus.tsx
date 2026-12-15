/*
 * Etiqueta de status padrão (aberto, quitado, cancelado, pago...).
 *
 *   <EtiquetaStatus status={item.status} />          → "Em aberto" em amarelo
 *   <EtiquetaStatus status="x" rotulo="Outro" tom="info" />
 *
 * O texto vem da tabela abaixo, na linguagem do escritório, e nunca do valor cru do banco
 * ("aberto" vira "Em aberto"). A cor acompanha o texto: a etiqueta nunca depende só da cor.
 */

export type TomStatus = "aviso" | "sucesso" | "erro" | "info" | "neutro";

const TONS: Record<TomStatus, string> = {
  aviso: "bg-warning-100 text-warning-800 dark:bg-warning-500/15 dark:text-warning-300",
  sucesso: "bg-success-100 text-success-800 dark:bg-success-500/15 dark:text-success-300",
  erro: "bg-error-100 text-error-800 dark:bg-error-500/15 dark:text-error-300",
  info: "bg-brand-100 text-brand-800 dark:bg-brand-500/15 dark:text-brand-300",
  neutro: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
};

/** Status conhecidos do sistema: chave em minúsculas, sem acento. */
const STATUS: Record<string, { rotulo: string; tom: TomStatus }> = {
  aberto: { rotulo: "Em aberto", tom: "aviso" },
  "em aberto": { rotulo: "Em aberto", tom: "aviso" },
  aberta: { rotulo: "Aberta", tom: "aviso" },
  pendente: { rotulo: "Pendente", tom: "aviso" },
  rascunho: { rotulo: "Rascunho", tom: "neutro" },
  quitado: { rotulo: "Quitado", tom: "sucesso" },
  pago: { rotulo: "Pago", tom: "sucesso" },
  recebido: { rotulo: "Recebido", tom: "sucesso" },
  ativo: { rotulo: "Ativo", tom: "sucesso" },
  aprovada: { rotulo: "Aprovada", tom: "sucesso" },
  transmitida: { rotulo: "Transmitida", tom: "sucesso" },
  emitida: { rotulo: "Emitida", tom: "sucesso" },
  emitido: { rotulo: "Emitido", tom: "sucesso" },
  enviada: { rotulo: "Enviada", tom: "info" },
  fechado: { rotulo: "Fechado", tom: "info" },
  encerrado: { rotulo: "Encerrado", tom: "neutro" },
  encerrada: { rotulo: "Encerrada", tom: "neutro" },
  inativo: { rotulo: "Inativo", tom: "neutro" },
  cancelado: { rotulo: "Cancelado", tom: "erro" },
  cancelada: { rotulo: "Cancelada", tom: "erro" },
  rejeitada: { rotulo: "Rejeitada", tom: "erro" },
  estornado: { rotulo: "Estornado", tom: "erro" },
  vencido: { rotulo: "Vencido", tom: "erro" },
  erro: { rotulo: "Erro", tom: "erro" },
};

const chave = (s: string) =>
  s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Texto amigável de um status ("aberto" → "Em aberto"). */
export function rotuloStatus(status: string | null | undefined): string {
  if (!status) return "—";
  const conhecido = STATUS[chave(status)];
  if (conhecido) return conhecido.rotulo;
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export interface EtiquetaStatusProps {
  status: string | null | undefined;
  /** Troca o texto padrão. */
  rotulo?: string;
  /** Troca a cor padrão. */
  tom?: TomStatus;
  className?: string;
}

export function EtiquetaStatus({ status, rotulo, tom, className = "" }: EtiquetaStatusProps) {
  const conhecido = status ? STATUS[chave(status)] : undefined;
  const cor = TONS[tom ?? conhecido?.tom ?? "neutro"];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${cor} ${className}`}
    >
      {rotulo ?? rotuloStatus(status)}
    </span>
  );
}

export default EtiquetaStatus;
