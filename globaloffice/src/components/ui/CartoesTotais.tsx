import type { LucideIcon } from "lucide-react";
import { cn } from "../../utils";
import { formatarMoeda } from "../../utils/formatar";

export type TomTotal = "neutro" | "sucesso" | "aviso" | "erro";

export interface Total {
  rotulo: string;
  valor: number;
  /** Explicação curta embaixo do valor (ex.: "3 títulos"). */
  detalhe?: string;
  tom?: TomTotal;
  icone?: LucideIcon;
}

const TONS: Record<TomTotal, { borda: string; icone: string; valor: string }> = {
  neutro: { borda: "border-l-gray-300 dark:border-l-gray-600", icone: "text-gray-500", valor: "text-gray-800 dark:text-white" },
  sucesso: { borda: "border-l-success-500", icone: "text-success-600", valor: "text-success-700 dark:text-success-400" },
  aviso: { borda: "border-l-warning-500", icone: "text-warning-600", valor: "text-warning-700 dark:text-warning-400" },
  erro: { borda: "border-l-error-500", icone: "text-error-600", valor: "text-error-700 dark:text-error-400" },
};

/**
 * Quadros de totais no topo de uma consulta (ex.: a receber, recebido, vencido).
 * Os valores seguem os filtros da tela. A cor nunca vem sozinha: cada quadro tem nome e ícone.
 */
export function CartoesTotais({ totais, carregando, className }: { totais: Total[]; carregando?: boolean; className?: string }) {
  return (
    <section aria-label="Totais" className={cn("grid gap-3 grid-cols-2 lg:grid-cols-4 mb-4", className)}>
      {totais.map(({ rotulo, valor, detalhe, tom = "neutro", icone: Icone }) => (
        <div
          key={rotulo}
          className={cn(
            "bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 border-l-4 px-4 py-3 shadow-sm",
            TONS[tom].borda,
          )}
        >
          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            {Icone && <Icone size={14} aria-hidden="true" className={TONS[tom].icone} />}
            <span>{rotulo}</span>
          </div>
          {carregando ? (
            <div className="h-6 mt-1 w-28 rounded bg-gray-100 dark:bg-gray-700 motion-safe:animate-pulse" />
          ) : (
            <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", TONS[tom].valor)} aria-live="polite">
              {formatarMoeda(valor)}
            </p>
          )}
          {detalhe && !carregando && <p className="text-2xs text-gray-400 mt-0.5">{detalhe}</p>}
        </div>
      ))}
    </section>
  );
}
