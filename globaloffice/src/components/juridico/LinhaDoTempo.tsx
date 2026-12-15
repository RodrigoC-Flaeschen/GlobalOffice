import type { ReactNode } from "react";
import { formatarData } from "../../utils/formatar";

export interface EventoLinhaDoTempo {
  id: string | number;
  /** Data "aaaa-mm-dd" (ou com hora). */
  data: string;
  titulo: string;
  descricao?: ReactNode;
  /** Quem registrou ou é responsável. */
  autor?: string | null;
}

/**
 * Andamentos em linha do tempo, do mais novo para o mais antigo.
 * Pronta para os andamentos e publicações do Jurídico.
 */
export function LinhaDoTempo({ eventos, vazio = "Nenhum andamento registrado ainda." }: { eventos: EventoLinhaDoTempo[]; vazio?: string }) {
  if (eventos.length === 0) return <p className="text-sm text-gray-400">{vazio}</p>;
  const ordenados = [...eventos].sort((a, b) => b.data.localeCompare(a.data));
  return (
    <ol className="relative border-l-2 border-gray-200 dark:border-gray-700 ml-2">
      {ordenados.map((e) => (
        <li key={e.id} className="ml-4 pb-5 last:pb-0">
          <span aria-hidden="true" className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full border-2 border-white dark:border-gray-800 bg-brand-500" />
          <time dateTime={e.data} className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">{formatarData(e.data)}</time>
          <p className="text-sm font-medium text-gray-800 dark:text-white">{e.titulo}</p>
          {e.descricao && <div className="text-sm text-gray-600 dark:text-gray-300 mt-0.5">{e.descricao}</div>}
          {e.autor && <p className="text-2xs text-gray-400 mt-0.5">{e.autor}</p>}
        </li>
      ))}
    </ol>
  );
}
