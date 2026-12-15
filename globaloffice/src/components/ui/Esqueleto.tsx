/*
 * Esqueletos de carregamento: blocos cinza no formato do conteúdo que vai aparecer.
 * A tela não "pula" quando os dados chegam e a espera parece menor.
 *
 *   {carregando ? <EsqueletoTabela /> : <table>...</table>}
 *   <tbody>{carregando ? <EsqueletoTabela comoLinhas colunas={7} /> : ...}</tbody>
 *   {carregando ? <EsqueletoFormulario campos={8} /> : <form>...</form>}
 */
import { cn } from "../../utils";

/** Um bloco cinza. A animação some para quem pediu "menos movimento" no sistema. */
export function Esqueleto({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("motion-safe:animate-pulse rounded bg-gray-200 dark:bg-gray-700", className)} />;
}

// Larguras variadas para parecer texto de verdade.
const LARGURAS = ["w-3/4", "w-1/2", "w-2/3", "w-5/6", "w-1/3", "w-3/5"];

const AvisoLeitorTela = () => (
  <span className="sr-only" role="status">
    Carregando…
  </span>
);

export interface EsqueletoTabelaProps {
  linhas?: number;
  colunas?: number;
  /** Renderiza só as linhas (<tr>), para ficar dentro de um <tbody> existente. */
  comoLinhas?: boolean;
}

export function EsqueletoTabela({ linhas = 6, colunas = 5, comoLinhas }: EsqueletoTabelaProps) {
  const cols = Math.max(1, colunas);
  if (comoLinhas) {
    return (
      <>
        {Array.from({ length: linhas }, (_, l) => (
          <tr key={l} aria-hidden={l > 0 || undefined} data-esqueleto="">
            {Array.from({ length: cols }, (_, c) => (
              <td key={c} className="px-3 py-3.5">
                {l === 0 && c === 0 && <AvisoLeitorTela />}
                <Esqueleto className={cn("h-3", LARGURAS[(l + c) % LARGURAS.length])} />
              </td>
            ))}
          </tr>
        ))}
      </>
    );
  }
  return (
    <div className="p-4" data-esqueleto="">
      <AvisoLeitorTela />
      <div className="flex gap-4 pb-3 mb-1 border-b border-gray-100 dark:border-gray-700">
        {Array.from({ length: cols }, (_, c) => (
          <Esqueleto key={c} className="h-3 flex-1 bg-gray-100 dark:bg-gray-700/60" />
        ))}
      </div>
      {Array.from({ length: linhas }, (_, l) => (
        <div key={l} className="flex gap-4 py-3 border-b border-gray-50 dark:border-gray-700/50 last:border-0">
          {Array.from({ length: cols }, (_, c) => (
            <div key={c} className="flex-1">
              <Esqueleto className={cn("h-3", LARGURAS[(l + c) % LARGURAS.length])} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function EsqueletoFormulario({ campos = 6, colunas = 2 }: { campos?: number; colunas?: 1 | 2 | 3 }) {
  const grade = colunas === 1 ? "" : colunas === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2";
  return (
    <div className={cn("grid grid-cols-1 gap-4 p-6", grade)} data-esqueleto="">
      <AvisoLeitorTela />
      {Array.from({ length: campos }, (_, i) => (
        <div key={i} className="space-y-1.5">
          <Esqueleto className={cn("h-3", i % 2 ? "w-1/3" : "w-1/4")} />
          <Esqueleto className="h-8 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export default EsqueletoTabela;
