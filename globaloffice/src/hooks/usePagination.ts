import { useState, useEffect } from "react";

export const PAGE_SIZE = 15;

export function usePagination<T>(items: T[], pageSize = PAGE_SIZE) {
  const [page, setPage] = useState(1);

  // Volta para a página 1 sempre que a lista mudar (novo filtro, nova busca, etc.)
  useEffect(() => {
    setPage(1);
  }, [items]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, totalPages);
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
