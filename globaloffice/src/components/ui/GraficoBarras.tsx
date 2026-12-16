/*
 * Gráfico de barras horizontais de uma série (quantidade por categoria), feito em HTML.
 *
 *   <GraficoBarras titulo="Processos por ação" barras={[{ rotulo: "Cobrança", quantidade: 12 }]} />
 *
 * - Uma cor só (a série é uma), barras finas com a ponta arredondada e o número na ponta.
 * - Passando o mouse (ou o foco) numa barra aparece a quantidade e o percentual.
 * - Acima de `maximo` barras, o resto vira "Outros" (a não ser com `semAgrupar`, ex.: anos).
 * - "Ver tabela" mostra todos os valores, para quem não lê o gráfico.
 */
import { useMemo, useState } from "react";
import { BarChart3, Table2 } from "lucide-react";

export interface BarraDados {
  rotulo: string | null;
  quantidade: number;
}

interface Props {
  titulo: string;
  barras: BarraDados[];
  /** Quantas barras aparecem antes de juntar o resto em "Outros". */
  maximo?: number;
  semAgrupar?: boolean;
  /** Texto da barra sem rótulo (ex.: processo sem ação informada). */
  semRotulo?: string;
  compacto?: boolean;
}

const pct = (v: number, total: number) =>
  total ? `${(Math.round((v / total) * 1000) / 10).toLocaleString("pt-BR")}%` : "0%";

export function GraficoBarras({ titulo, barras, maximo = 15, semAgrupar, semRotulo = "Não informado", compacto }: Props) {
  const [tabela, setTabela] = useState(false);
  const [foco, setFoco] = useState<number | null>(null);
  const total = barras.reduce((s, b) => s + b.quantidade, 0);
  const linhas = useMemo(() => {
    const nomeadas = barras.map((b) => ({ rotulo: b.rotulo ?? semRotulo, quantidade: b.quantidade, outros: false }));
    if (semAgrupar || nomeadas.length <= maximo) return nomeadas;
    const resto = nomeadas.slice(maximo - 1);
    return [
      ...nomeadas.slice(0, maximo - 1),
      { rotulo: `Outros (${resto.length})`, quantidade: resto.reduce((s, b) => s + b.quantidade, 0), outros: true },
    ];
  }, [barras, maximo, semAgrupar, semRotulo]);
  const maior = Math.max(1, ...linhas.map((l) => l.quantidade));

  return (
    <figure className="space-y-3" aria-label={titulo}>
      <figcaption className="flex items-center justify-between gap-3">
        <span className={`font-semibold text-gray-700 dark:text-gray-100 ${compacto ? "text-sm" : "text-base"}`}>{titulo}</span>
        {barras.length > 0 && (
          <button type="button" onClick={() => setTabela((t) => !t)} aria-pressed={tabela}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700">
            {tabela ? <BarChart3 size={14} /> : <Table2 size={14} />}{tabela ? "Ver gráfico" : "Ver tabela"}
          </button>
        )}
      </figcaption>

      {barras.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">Nenhum processo para mostrar.</p>
      ) : tabela ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-500 dark:text-gray-400">
              <th className="py-1 font-medium">Item</th>
              <th className="py-1 font-medium text-right">Quantidade</th>
              <th className="py-1 font-medium text-right">%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {barras.map((b, i) => (
              <tr key={i}>
                <td className="py-1 text-gray-700 dark:text-gray-200">{b.rotulo ?? semRotulo}</td>
                <td className="py-1 text-right tabular-nums text-gray-700 dark:text-gray-200">{b.quantidade.toLocaleString("pt-BR")}</td>
                <td className="py-1 text-right tabular-nums text-gray-500 dark:text-gray-400">{pct(b.quantidade, total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-medium text-gray-700 dark:text-gray-200">
              <td className="pt-2">Total</td>
              <td className="pt-2 text-right tabular-nums">{total.toLocaleString("pt-BR")}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      ) : (
        <ul className={`grid grid-cols-[minmax(6rem,14rem)_1fr] items-center gap-x-3 ${compacto ? "gap-y-1.5" : "gap-y-2"}`}>
          {linhas.map((l, i) => {
            const largura = `${(l.quantidade / maior) * 100}%`;
            const ativo = foco === i;
            return (
              <li key={i} className="contents">
                <span className={`truncate text-right text-xs ${l.outros ? "italic text-gray-500 dark:text-gray-400" : "text-gray-600 dark:text-gray-300"}`} title={l.rotulo}>
                  {l.rotulo}
                </span>
                <span className="relative flex items-center gap-2 py-1" tabIndex={0}
                  aria-label={`${l.rotulo}: ${l.quantidade} (${pct(l.quantidade, total)})`}
                  onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)}
                  onFocus={() => setFoco(i)} onBlur={() => setFoco(null)}>
                  <span className={`h-4 rounded-r min-w-[2px] transition-colors ${ativo ? "bg-brand-600 dark:bg-brand-300" : "bg-brand-500 dark:bg-brand-400"}`} style={{ width: largura }} />
                  <span className="text-xs font-medium tabular-nums text-gray-700 dark:text-gray-200">{l.quantidade.toLocaleString("pt-BR")}</span>
                  {ativo && (
                    <span role="tooltip" style={{ left: `min(calc(${largura} + 3rem), calc(100% - 15rem))` }}
                      className="absolute top-1/2 -translate-y-1/2 z-10 whitespace-nowrap rounded-lg bg-gray-900 px-2 py-1 text-xs text-white shadow dark:bg-gray-100 dark:text-gray-900">
                      {l.rotulo}: <strong>{l.quantidade.toLocaleString("pt-BR")}</strong> ({pct(l.quantidade, total)})
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </figure>
  );
}
