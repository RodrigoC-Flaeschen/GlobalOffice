import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

export type Direcao = "asc" | "desc";

export interface Ordenacao<T> {
  /** A lista já ordenada (ou a original, sem coluna escolhida). */
  itens: T[];
  coluna: string | null;
  direcao: Direcao;
  /** Clique no título: 1º crescente, 2º decrescente, 3º volta à ordem original. */
  alternar: (coluna: string) => void;
}

const DATA_BR = /^(\d{2})\/(\d{2})\/(\d{4})/;

function valorDe(item: unknown, caminho: string): unknown {
  let atual: unknown = item;
  for (const parte of caminho.split(".")) {
    if (atual == null || typeof atual !== "object") return undefined;
    atual = (atual as Record<string, unknown>)[parte];
  }
  return atual;
}

function normalizar(v: unknown): number | string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v instanceof Date) return v.getTime();
  const s = String(v).trim();
  const br = DATA_BR.exec(s);
  if (br) return `${br[3]}-${br[2]}-${br[1]}${s.slice(10)}`;
  // Valores numéricos que a API manda como texto ("1500.00").
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

const colador = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

/** Compara dois valores no jeito brasileiro: números, datas e textos (sem ligar para acento). */
export function compararValores(a: unknown, b: unknown): number {
  const x = normalizar(a);
  const y = normalizar(b);
  if (x === null && y === null) return 0;
  if (x === null) return 1; // vazios sempre no fim
  if (y === null) return -1;
  if (typeof x === "number" && typeof y === "number") return x - y;
  return colador.compare(String(x), String(y));
}

/**
 * Ordena uma lista pela coluna clicada. A coluna e a direção ficam no endereço da página
 * (?ordem=valor&dir=desc), junto com os filtros. Use com o <ThOrdenavel>.
 */
export function useOrdenacao<T>(lista: T[]): Ordenacao<T> {
  const [params, setParams] = useSearchParams();
  const coluna = params.get("ordem");
  const direcao: Direcao = params.get("dir") === "desc" ? "desc" : "asc";

  const itens = useMemo(() => {
    if (!coluna) return lista;
    const fator = direcao === "desc" ? -1 : 1;
    return lista
      .map((item, i) => ({ item, i }))
      .sort((p, q) => {
        const va = valorDe(p.item, coluna);
        const vb = valorDe(q.item, coluna);
        // Vazios ficam no fim nas duas direções.
        const vazioA = normalizar(va) === null;
        const vazioB = normalizar(vb) === null;
        if (vazioA || vazioB) return vazioA === vazioB ? p.i - q.i : vazioA ? 1 : -1;
        return compararValores(va, vb) * fator || p.i - q.i;
      })
      .map((p) => p.item);
  }, [lista, coluna, direcao]);

  const alternar = useCallback(
    (nova: string) => {
      setParams(
        (atuais) => {
          const p = new URLSearchParams(atuais);
          const atual = atuais.get("ordem");
          const dir = atuais.get("dir");
          if (atual !== nova) {
            p.set("ordem", nova);
            p.delete("dir");
          } else if (dir !== "desc") {
            p.set("dir", "desc");
          } else {
            p.delete("ordem");
            p.delete("dir");
          }
          p.delete("pagina"); // nova ordem começa da primeira página
          return p;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  return { itens, coluna, direcao, alternar };
}
