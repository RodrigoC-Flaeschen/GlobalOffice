import { RotateCw } from "lucide-react";
import { EtiquetaStatus, type TomStatus } from "./EtiquetaStatus";
import { estadoDaNota, type DadosNota, type EstadoNota } from "../../utils/notaFiscal";

const ESTADOS: Record<EstadoNota, { rotulo: string; tom: TomStatus }> = {
  emitida: { rotulo: "Emitida", tom: "sucesso" },
  pendente: { rotulo: "Pendente", tom: "aviso" },
  erro: { rotulo: "Com erro", tom: "erro" },
  cancelada: { rotulo: "Cancelada", tom: "neutro" },
};


interface Props extends DadosNota {
  /** Reenviar a nota (só aparece se a tela souber reenviar, e só para pendente ou com erro). */
  aoReenviar?: () => void;
  reenviando?: boolean;
}

export function StatusNotaFiscal({ aoReenviar, reenviando, ...nota }: Props) {
  const estado = estadoDaNota(nota);
  const { rotulo, tom } = ESTADOS[estado];
  const tipo = nota.tipoDocumento === "nfse" ? "NFS-e" : nota.tipoDocumento === "nfe" ? "NF-e" : "Nota";
  return (
    <span className="inline-flex items-center gap-1.5">
      <EtiquetaStatus status={estado} tom={tom} rotulo={rotulo} />
      <span className="sr-only">{tipo}</span>
      {nota.homologacao && (
        <span className="text-2xs text-gray-400" title="Emitida em ambiente de testes da SEFAZ">teste</span>
      )}
      {aoReenviar && (estado === "pendente" || estado === "erro") && (
        <button
          type="button"
          onClick={aoReenviar}
          disabled={reenviando}
          className="inline-flex items-center gap-1 text-2xs font-medium text-brand-600 hover:text-brand-700 disabled:opacity-50"
        >
          <RotateCw size={11} aria-hidden="true" className={reenviando ? "motion-safe:animate-spin" : ""} />
          {reenviando ? "Reenviando…" : "Reenviar"}
        </button>
      )}
    </span>
  );
}
