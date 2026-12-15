import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

type Primitivo = string | number | boolean | null;

function ler<T extends Primitivo>(bruto: string | null, inicial: T): T {
  if (bruto === null) return inicial;
  // Valor inicial vazio (null) é usado para códigos escolhidos numa lista (ex.: id do cliente).
  if (typeof inicial === "number" || inicial === null) {
    const n = Number(bruto);
    return (Number.isFinite(n) ? n : inicial) as T;
  }
  if (typeof inicial === "boolean") return (bruto === "1") as T;
  return bruto as T;
}

function escrever(valor: Primitivo): string {
  if (typeof valor === "boolean") return valor ? "1" : "0";
  return String(valor);
}

/**
 * Igual ao useState, mas guarda o valor no endereço da página (?busca=...&status=...).
 * Assim, ao abrir um registro e voltar, a busca, os filtros e a página continuam iguais,
 * e dá para mandar o link já filtrado para um colega.
 * O valor inicial não vai para o endereço, para ele ficar limpo.
 */
export function useEstadoNaUrl<T extends Primitivo>(
  chave: string,
  inicial: T,
): [T, (novo: T | ((atual: T) => T)) => void] {
  const [params, setParams] = useSearchParams();
  const valor = useMemo(() => ler(params.get(chave), inicial), [params, chave, inicial]);

  const definir = useCallback(
    (novo: T | ((atual: T) => T)) => {
      setParams(
        (atuais) => {
          const proximos = new URLSearchParams(atuais);
          const anterior = ler(atuais.get(chave), inicial);
          const v = typeof novo === "function" ? (novo as (a: T) => T)(anterior) : novo;
          if (v === inicial || v === "" || v === null || v === undefined) proximos.delete(chave);
          else proximos.set(chave, escrever(v));
          return proximos;
        },
        { replace: true },
      );
    },
    [setParams, chave, inicial],
  );

  return [valor, definir];
}
