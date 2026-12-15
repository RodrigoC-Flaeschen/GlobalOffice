import { useState, useEffect, useRef } from "react";
import { useEstadoNaUrl } from "./useEstadoNaUrl";

export const PAGE_SIZE = 15;

interface Opcoes {
  /** Guarda a página no endereço (?pagina=3), para voltar nela depois de abrir um registro. */
  naUrl?: boolean;
}

export function usePagination<T>(items: T[], pageSize = PAGE_SIZE, opcoes: Opcoes = {}) {
  const [paginaLocal, setPaginaLocal] = useState(1);
  const [paginaUrl, setPaginaUrl] = useEstadoNaUrl<number>("pagina", 1);
  const page = opcoes.naUrl ? paginaUrl : paginaLocal;
  const setPage = opcoes.naUrl ? setPaginaUrl : setPaginaLocal;

  // Volta para a página 1 quando a lista muda de tamanho (novo filtro, nova busca, etc.).
  // A primeira carga (lista vazia → lista cheia) não conta: assim a página que veio no
  // endereço continua valendo; e recarregar a lista depois de editar não tira a pessoa do lugar.
  const tamanhoAnterior = useRef(items.length);
  useEffect(() => {
    const antes = tamanhoAnterior.current;
    tamanhoAnterior.current = items.length;
    if (antes === items.length) return;
    if (opcoes.naUrl && antes === 0) return;
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const paginatedItems = items.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return {
    page: currentPage,
    setPage,
    totalPages,
    paginatedItems,
    total: items.length,
    pageSize,
  };
}
