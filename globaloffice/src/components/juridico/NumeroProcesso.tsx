import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "../../utils";
import { formatarNumeroProcesso } from "../../utils/processo";

/**
 * Número do processo sempre visível, com botão de copiar.
 * Use no topo da tela do processo e nas listas do Jurídico.
 */
export function NumeroProcesso({ numero, className }: { numero: string | null | undefined; className?: string }) {
  const [copiado, setCopiado] = useState(false);
  if (!numero) return <span className="text-gray-400">—</span>;
  const texto = formatarNumeroProcesso(numero);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* navegador sem permissão: a pessoa ainda pode selecionar o número */
    }
  };
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-mono tabular-nums select-all", className)}>
      {texto}
      <button
        type="button"
        onClick={copiar}
        aria-label={copiado ? "Número copiado" : "Copiar número do processo"}
        title={copiado ? "Copiado!" : "Copiar"}
        className="text-gray-400 hover:text-brand-600 focus-visible:outline-2 focus-visible:outline-brand-500 rounded p-0.5"
      >
        {copiado ? <Check size={13} className="text-success-600" /> : <Copy size={13} />}
      </button>
      <span role="status" className="sr-only">{copiado ? "Número do processo copiado" : ""}</span>
    </span>
  );
}
