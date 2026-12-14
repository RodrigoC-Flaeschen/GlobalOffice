/*
 * EstornosDespesasPage — Estorno de despesas quitadas.
 * Rota: /financeiro/despesas/estornos
 * Mostra despesas com status='quitado'. "Estornar" reverte para 'aberto'.
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  searchInputCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { RotateCcw, Loader2, Search, X } from "lucide-react";

interface Despesa {
  id: number;
  data: string | null;
  numeroDocumento: string | null;
  fornecedor: string | null;
  escritorio: string | null;
  totalCompra: number | null;
  centroCusto: string | null;
  observacoes: string | null;
  status: string;
}

const statusBadge = (s: string) => {
  const map: Record<string, string> = {
    aberto: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    quitado: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    cancelado: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    ativo: "bg-green-100 text-green-800",
    encerrado: "bg-gray-100 text-gray-800",
    fechado: "bg-blue-100 text-blue-800",
  };
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
        map[s] ?? "bg-gray-100 text-gray-800"
      }`}
    >
      {s}
    </span>
  );
};

const fmtMoney = (v: number | null | undefined) =>
  v != null
    ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
    : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

export default function EstornosDespesasPage() {
  const [items, setItems] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState("");

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/v1/financeiro/despesas");
      const all: Despesa[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setItems(all.filter((d) => d.status === "quitado"));
    } catch {
      showToast("error", "Erro ao carregar despesas.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    if (!q) return items;
    return items.filter(
      (d) =>
        d.fornecedor?.toLowerCase().includes(q) ||
        d.numeroDocumento?.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } =
    usePagination(filtered);

  const handleEstornar = (item: Despesa) => {
    askConfirm({
      title: "Estornar despesa",
      message: `Estornar a despesa de "${item.fornecedor ?? "fornecedor"}"? Ela voltará ao status 'em aberto'.`,
      confirmLabel: "Estornar",
      variant: "warning",
      onConfirm: async () => {
        closeDialog();
        try {
          await api.put(`/v1/financeiro/despesas/${item.id}`, { status: "aberto" });
          showToast("success", "Despesa estornada com sucesso.");
          load();
        } catch {
          showToast("error", "Erro ao estornar despesa.");
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog {...dialog} onCancel={closeDialog} />

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Estornos de Despesas
        </h1>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
        />
        <input
          type="text"
          placeholder="Buscar por fornecedor ou documento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button aria-label="Limpar"
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-400">
            <Loader2 size={28} className="animate-spin" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <th className={thCls}>Data</th>
                    <th className={thCls}>Documento</th>
                    <th className={thCls}>Fornecedor</th>
                    <th className={thCls}>Valor Total</th>
                    <th className={thCls}>Status</th>
                    <th className={thIdCls}>Id</th>
                    <th className={thAcoesCls}>Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                  {paginatedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-400 text-sm">
                        Nenhuma despesa quitada encontrada.
                      </td>
                    </tr>
                  ) : (
                    paginatedItems.map((item) => (
                      <tr key={item.id} className={trRowCls}>
                        <td className={tdCls}>{fmtDate(item.data)}</td>
                        <td className={tdCls}>{item.numeroDocumento ?? "—"}</td>
                        <td className={tdCls}>{item.fornecedor ?? "—"}</td>
                        <td className={tdCls}>{fmtMoney(item.totalCompra)}</td>
                        <td className={tdCls}>{statusBadge(item.status)}</td>
                        <td className={tdIdCls}>
                          <IdBadge id={item.id} />
                        </td>
                        <td className={tdAcoesCls}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleEstornar(item)}
                              className="p-1.5 text-gray-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-lg transition"
                              title="Estornar"
                            >
                              <RotateCcw size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
