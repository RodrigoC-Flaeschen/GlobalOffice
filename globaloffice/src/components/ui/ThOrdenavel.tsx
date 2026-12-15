import type { ReactNode, ThHTMLAttributes } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "../../utils";
import type { Ordenacao } from "../../hooks/useOrdenacao";

interface Props<T> extends Omit<ThHTMLAttributes<HTMLTableCellElement>, "children"> {
  ordem: Ordenacao<T>;
  /** Campo do registro usado para ordenar (pode ser "pessoa.nome"). Sem campo, a coluna não ordena. */
  campo: string | null;
  className?: string;
  children: ReactNode;
}

/**
 * Título de coluna que ordena a tabela ao ser clicado.
 * Mostra uma seta para cima (crescente) ou para baixo (decrescente) e avisa o leitor de tela.
 */
export function ThOrdenavel<T>({ ordem, campo, className, children, ...resto }: Props<T>) {
  if (!campo) return <th {...resto} className={className}>{children}</th>;
  const ativa = ordem.coluna === campo;
  const sentido = ativa ? (ordem.direcao === "asc" ? "ascending" : "descending") : "none";
  const Icone = !ativa ? ChevronsUpDown : ordem.direcao === "asc" ? ArrowUp : ArrowDown;
  const direita = /\btext-right\b/.test(className ?? "");
  return (
    <th {...resto} className={className} aria-sort={sentido}>
      <button
        type="button"
        onClick={() => ordem.alternar(campo)}
        title={ativa && ordem.direcao === "asc" ? "Ordenar do maior para o menor" : "Ordenar"}
        className={cn(
          "inline-flex items-center gap-1 [text-transform:inherit] hover:text-gray-700 dark:hover:text-gray-200 focus-visible:outline-2 focus-visible:outline-brand-500 rounded",
          direita && "flex-row-reverse",
          ativa && "text-brand-600 dark:text-brand-400",
        )}
      >
        {children}
        <Icone size={12} aria-hidden="true" className={ativa ? "" : "opacity-40"} />
      </button>
    </th>
  );
}
