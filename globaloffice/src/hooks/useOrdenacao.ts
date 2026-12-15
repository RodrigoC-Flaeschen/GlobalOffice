import { useCallback, useMemo, useState } from "react";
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

interface OpcoesOrdenacao {
  /**
   * Guarda a coluna e a direção no endereço (padrão). Use false nas tabelas de dentro de uma
   * janela (itens, parcelas), para não misturar com a ordem da lista principal.
   */
  naUrl?: boolean;
}

function ordenar<T>(lista: T[], coluna: string | null, direcao: Direcao): T[] {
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
}

/** 1º clique: crescente; 2º: decrescente; 3º: volta à ordem original. */
function proximo(atual: string | null, dir: Direcao, nova: string): { coluna: string | null; direcao: Direcao } {
  if (atual !== nova) return { coluna: nova, direcao: "asc" };
  if (dir !== "desc") return { coluna: nova, direcao: "desc" };
  return { coluna: null, direcao: "asc" };
}

/**
 * Ordena uma lista pela coluna clicada. A coluna e a direção ficam no endereço da página
 * (?ordem=valor&dir=desc), junto com os filtros. Use com o <ThOrdenavel>.
 */
export function useOrdenacao<T>(lista: T[], { naUrl = true }: OpcoesOrdenacao = {}): Ordenacao<T> {
  const [params, setParams] = useSearchParams();
  const [local, setLocal] = useState<{ coluna: string | null; direcao: Direcao }>({ coluna: null, direcao: "asc" });
  const coluna = naUrl ? params.get("ordem") : local.coluna;
  const direcao: Direcao = naUrl ? (params.get("dir") === "desc" ? "desc" : "asc") : local.direcao;

  const itens = useMemo(() => ordenar(lista, coluna, direcao), [lista, coluna, direcao]);

  const alternar = useCallback(
    (nova: string) => {
      if (!naUrl) {
        setLocal((a) => proximo(a.coluna, a.direcao, nova));
        return;
      }
      setParams(
        (atuais) => {
          const p = new URLSearchParams(atuais);
          const r = proximo(atuais.get("ordem"), atuais.get("dir") === "desc" ? "desc" : "asc", nova);
          if (r.coluna) p.set("ordem", r.coluna);
          else p.delete("ordem");
          if (r.coluna && r.direcao === "desc") p.set("dir", "desc");
          else p.delete("dir");
          p.delete("pagina"); // nova ordem começa da primeira página
          return p;
        },
        { replace: true },
      );
    },
    [naUrl, setParams],
  );

  return { itens, coluna, direcao, alternar };
}
