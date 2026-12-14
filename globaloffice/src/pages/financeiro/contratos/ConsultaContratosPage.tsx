/*
 * ConsultaContratosPage — Consulta de contratos (somente leitura).
 * Rota: /financeiro/contratos/consulta
 * API: GET /v1/financeiro/contratos
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  labelCls,
  btnSecondaryCls,
  iconBtnCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Loader2, Search, X, Eye } from "lucide-react";

interface Contrato {
  id: number;
  numero: string | null;
  cliente: string | null;
  dataInicio: string | null;
  dataFim: string | null;
  valor: number | null;
  indiceCorrecao: string | null;
  status: string;
  observacoes: string | null;
}

const statusBadge = (s: string) => {
  const map: Record<string, string> = {
    aberto: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    quitado: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    cancelado: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    ativo: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    encerrado: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
    fechado: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[s] ?? "bg-gray-100 text-gray-800"}`}>
      {s}
    </span>
  );
};

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

const STATUS_OPTIONS = ["Todos", "ativo", "encerrado", "cancelado"];

export default function ConsultaContratosPage() {
  const [items, setItems] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("Todos");
  const [periodoDE, setPeriodoDE] = useState("");
  const [periodoATE, setPeriodoATE] = useState("");
  const [detailItem, setDetailItem] = useState<Contrato | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { toast } = useToast();

  const load = useCallback(() => {
    setLoading(true);
    api
      .get("/v1/financeiro/contratos")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return items.filter((c) => {
      if (statusFiltro !== "Todos" && c.status !== statusFiltro) return false;
      if (periodoDE && c.dataInicio && c.dataInicio < periodoDE) return false;
      if (periodoATE && c.dataInicio && c.dataInicio > periodoATE) return false;
      if (busca.trim()) {
        const q = busca.toLowerCase();
        return (
          c.cliente?.toLowerCase().includes(q) ||
          c.numero?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, statusFiltro, periodoDE, periodoATE, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered);

  const openDetail = (c: Contrato) => {
    setDetailItem(c);
    setDetailOpen(true);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Contratos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 flex flex-wrap gap-4 items-end">
        {/* Period */}
        <div>
          <label className={`${labelCls} block mb-2`}>Período entre</label>
          <div className="flex items-center gap-2">
            <DateInput value={periodoDE} onChange={(e) => setPeriodoDE(e.target.value)} />
            <span className="text-xs text-gray-400">até</span>
            <DateInput value={periodoATE} onChange={(e) => setPeriodoATE(e.target.value)} />
          </div>
        </div>

        {/* Status radios */}
        <div>
          <label className={labelCls}>Status</label>
          <div className="flex gap-3 mt-1">
            {STATUS_OPTIONS.map((s) => (
              <label
                key={s}
                className="flex items-center gap-1.5 text-xs cursor-pointer text-gray-700 dark:text-gray-300"
              >
                <input
                  type="radio"
                  name="statusFiltro"
                  value={s}
                  checked={statusFiltro === s}
                  onChange={() => setStatusFiltro(s)}
                  className="w-3 h-3 text-brand-600"
                />
                {s}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por cliente ou número..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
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
                <th className={thCls}>Data Início</th>
                <th className={thCls}>Número</th>
                <th className={thCls}>Cliente</th>
                <th className={thCls}>Valor</th>
                <th className={thCls}>Status</th>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <Loader2 size={24} className="animate-spin text-gray-400 mx-auto" />
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <p className="text-sm text-gray-400">Nenhum contrato encontrado</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(c.dataInicio)}</td>
                    <td className={tdCls}>{c.numero || "—"}</td>
                    <td className={tdCls}>{c.cliente || "—"}</td>
                    <td className={tdCls}>{fmtMoney(c.valor)}</td>
                    <td className={tdCls}>{statusBadge(c.status)}</td>
                    <td className={tdIdCls}>
                      <IdBadge id={c.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      <button className={iconBtnCls} title="Ver detalhes" onClick={() => openDetail(c)}>
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {/* Detail Modal */}
      {detailOpen && detailItem && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes do Contrato</h2>
              <button aria-label="Fechar"
                onClick={() => setDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              <div>
                <p className={labelCls}>Número</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.numero || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Status</p>
                <div>{statusBadge(detailItem.status)}</div>
              </div>
              <div>
                <p className={labelCls}>Cliente</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.cliente || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Índice de Correção</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.indiceCorrecao || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Data Início</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtDate(detailItem.dataInicio)}</p>
              </div>
              <div>
                <p className={labelCls}>Data Fim</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtDate(detailItem.dataFim)}</p>
              </div>
              <div>
                <p className={labelCls}>Valor</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtMoney(detailItem.valor)}</p>
              </div>
              <div className="col-span-2">
                <p className={labelCls}>Observações</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.observacoes || "—"}</p>
              </div>
            </div>
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setDetailOpen(false)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
