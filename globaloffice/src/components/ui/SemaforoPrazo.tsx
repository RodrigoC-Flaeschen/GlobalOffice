import { CalendarClock, CalendarX2, CalendarCheck2, Clock } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../utils";
import { diasAtePrazo, faixaDoPrazo, textoDoPrazo, type FaixaPrazo } from "../../utils/prazo";

const FAIXAS: Record<FaixaPrazo, { cls: string; icone: LucideIcon }> = {
  vencido: { cls: "bg-error-100 text-error-800 dark:bg-error-500/15 dark:text-error-300", icone: CalendarX2 },
  hoje: { cls: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300", icone: Clock },
  semana: { cls: "bg-warning-100 text-warning-800 dark:bg-warning-500/15 dark:text-warning-300", icone: CalendarClock },
  futuro: { cls: "bg-success-100 text-success-800 dark:bg-success-500/15 dark:text-success-300", icone: CalendarCheck2 },
};

interface Props {
  /** Data do prazo ("aaaa-mm-dd"). Sem data, não mostra nada. */
  prazo: string | null | undefined;
  /** Tarefa ou prazo já cumprido: não precisa de alerta. */
  cumprido?: boolean;
  className?: string;
}

/**
 * Semáforo de prazo: Vencido (vermelho), Vence hoje (laranja), próximos 7 dias (amarelo) e
 * No prazo (verde). Usado nas tarefas do Administrativo e pronto para os prazos do Jurídico.
 */
export function SemaforoPrazo({ prazo, cumprido, className }: Props) {
  if (!prazo || cumprido) return null;
  const dias = diasAtePrazo(prazo);
  const faixa = faixaDoPrazo(dias);
  const { cls, icone: Icone } = FAIXAS[faixa];
  return (
    <span
      data-faixa={faixa}
      className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-medium whitespace-nowrap", cls, className)}
    >
      <Icone size={11} aria-hidden="true" />
      {textoDoPrazo(dias)}
    </span>
  );
}
