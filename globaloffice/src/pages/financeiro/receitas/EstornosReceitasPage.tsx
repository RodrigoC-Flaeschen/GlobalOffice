/*
 * EstornosReceitasPage — Estorno de receitas quitadas.
 * Rota: /financeiro/receitas/estornos
 * Mostra receitas com status='quitado'. "Estornar" reverte para status='aberto'.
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
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { Search, X, RotateCcw } from "lucide-react";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";
import { usePermission } from "../../../hooks/usePermission";

interface Receita {
  id: number;
  data: string | null;
  numeroDocumento: string | null;
  cliente: string | null;
  escritorio: string | null;
  totalLiquido: number | null;
  centroCusto: string | null;
  formaPagamento: string | null;
  observacoes: string | null;
  status: string;
  dataRecebimento?: string | null;
  valorRecebido?: number | null;
}

const statusBadge = (s: string) => <EtiquetaStatus status={s} />;

export default function EstornosReceitasPage() {
  const pode = usePermission("receitas-lancamento");
  const [items, setItems] = useState<Receita[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/financeiro/receitas")
      .then((res) => {
        const all: Receita[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setItems(all.filter((r) => r.status === "quitado"));
      })
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (item) =>
        item.cliente?.toLowerCase().includes(q) ||
        item.numeroDocumento?.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const handleEstornar = (item: Receita) => {
    askConfirm({
      title: "Estornar Receita",
      message: `Estornar a receita de ${item.cliente || "cliente"}? Ela voltará ao status 'em aberto'.`,
      confirmLabel: "Estornar",
      variant: "warning",
      onConfirm: async () => {
        try {
          await api.put(`/v1/financeiro/receitas/${item.id}`, { status: "aberto" });
          showToast("success", "Receita estornada com sucesso!");
          load();
        } catch {
          showToast("error", "Erro ao estornar receita");
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={() => { dialog.onConfirm(); closeDialog(); }}
        onCancel={closeDialog}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Estornos de Receitas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} receita{total !== 1 ? "s" : ""} quitada{total !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por cliente ou nº documento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar"
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Nº Doc</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="totalLiquido" className={cn(thCls, "text-right")}>Total Líquido</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={7} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={7} aoTentarDeNovo={() => load()} />
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <RotateCcw size={32} className="text-gray-300 mx-auto mb-2" />
                    <p className="text-sm text-gray-400">Nenhuma receita quitada encontrada</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.data)}</td>
                    <td className={tdCls}>{item.numeroDocumento || "—"}</td>
                    <td className={tdCls}>{item.cliente || "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(item.totalLiquido)}</td>
                    <td className={tdCls}>{statusBadge(item.status)}</td>
                    <td className={tdIdCls}>
                      <IdBadge id={item.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      {pode.canEdit && <button
                        className="p-1.5 text-gray-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-lg transition"
                        title="Estornar"
                        onClick={() => handleEstornar(item)}
                      >
                        <RotateCcw size={15} />
                      </button>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>
    </div>
  );
}
