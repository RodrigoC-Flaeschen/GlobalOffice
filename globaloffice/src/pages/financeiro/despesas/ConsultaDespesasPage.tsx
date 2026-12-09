/*
 * ConsultaDespesasPage — Consulta de despesas (somente leitura).
 * Rota: /financeiro/despesas/consulta
 * Filtros: status radio, período de/até, busca por fornecedor
 * Colunas: Data | Documento | Fornecedor | Valor Total | Status | Id | Ações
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

const STATUS_OPTIONS = ["Todos", "Em aberto", "Quitados", "Cancelados"] as const;

export default function ConsultaDespesasPage() {
  const [items, setItems] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState("");
  const [statusFiltro, setStatusFiltro] = useState<(typeof STATUS_OPTIONS)[number]>("Todos");
  const [periodoDE, setPeriodoDE] = useState("");
  const [periodoATE, setPeriodoATE] = useState("");
  const [detailItem, setDetailItem] = useState<Despesa | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { toast, showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/v1/financeiro/despesas");
      setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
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
    let list = [...items];

    if (statusFiltro !== "Todos") {
      const map: Record<string, string> = {
        "Em aberto": "aberto",
        Quitados: "quitado",
        Cancelados: "cancelado",
      };
      const target = map[statusFiltro];
      list = list.filter((d) => d.status === target);
    }

    if (periodoDE) {
      list = list.filter((d) => d.data && d.data >= periodoDE);
    }
    if (periodoATE) {
      list = list.filter((d) => d.data && d.data <= periodoATE);
    }

    const q = busca.toLowerCase().trim();
    if (q) {
      list = list.filter((d) => d.fornecedor?.toLowerCase().includes(q));
    }

    return list;
  }, [items, statusFiltro, periodoDE, periodoATE, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } =
    usePagination(filtered);

  const openDetail = (item: Despesa) => {
    setDetailItem(item);
    setDetailOpen(true);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Consulta de Despesas
        </h1>
      </div>

      {/* Filters card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          {/* Status radios */}
          <div>
            <p className={labelCls}>Status</p>
            <div className="flex flex-wrap gap-3 mt-1">
              {STATUS_OPTIONS.map((opt) => (
                <label
                  key={opt}
                  className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="radio"
                    name="statusFiltro"
                    value={opt}
                    checked={statusFiltro === opt}
                    onChange={() => setStatusFiltro(opt)}
                    className="w-3 h-3 text-brand-600"
                  />
                  {opt}
                </label>
              ))}
            </div>
          </div>

          {/* Período De */}
          <div className="min-w-[140px]">
            <label className={labelCls}>Período De</label>
            <DateInput
              value={periodoDE}
              onChange={e => setPeriodoDE(e.target.value)}
              placeholder="dd/mm/aaaa"
            />
          </div>

          {/* Período Até */}
          <div className="min-w-[140px]">
            <label className={labelCls}>Período Até</label>
            <DateInput
              value={periodoATE}
              onChange={e => setPeriodoATE(e.target.value)}
              placeholder="dd/mm/aaaa"
            />
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
        />
        <input
          type="text"
          placeholder="Buscar por fornecedor..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button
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
                        Nenhuma despesa encontrada.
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
                              onClick={() => openDetail(item)}
                              className={iconBtnCls}
                              title="Ver detalhes"
                            >
                              <Eye size={15} />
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

      {/* Detail modal */}
      {detailOpen && detailItem && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes da Despesa</h2>
              <button
                onClick={() => setDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                <div>
                  <dt className={labelCls}>Data</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {fmtDate(detailItem.data)}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Nº Documento</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {detailItem.numeroDocumento ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Fornecedor</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {detailItem.fornecedor ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Escritório</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {detailItem.escritorio ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Total da Compra</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {fmtMoney(detailItem.totalCompra)}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Centro de Custo</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {detailItem.centroCusto ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Status</dt>
                  <dd className="text-sm">{statusBadge(detailItem.status)}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className={labelCls}>Observações</dt>
                  <dd className="text-sm text-gray-800 dark:text-white whitespace-pre-wrap">
                    {detailItem.observacoes ?? "—"}
                  </dd>
                </div>
              </dl>
            </div>
            <div className={modalFooterCls}>
              <button onClick={() => setDetailOpen(false)} className={btnSecondaryCls}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
