/*
 * ConsultaRascunhosPage — Consulta de rascunhos financeiros (somente leitura).
 * Rota: /financeiro/rascunho/consulta
 * API: GET /v1/financeiro/rascunhos
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  inputCls,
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
  radioCls,
  checkLabelCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Eye, Loader2, Search, X } from "lucide-react";

interface Rascunho {
  id: number;
  data: string | null;
  cliente: string | null;
  valor: number | null;
  centroCustos: string | null;
  situacao: string;
  escritorio: string | null;
  formaPagamento: string | null;
  observacoes: string | null;
}

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

type SituacaoFiltro = "Todos" | "aberto" | "fechado";

function SituacaoBadge({ situacao }: { situacao: string }) {
  const s = (situacao ?? "").toLowerCase();
  const cls =
    s === "aberto"
      ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
      : s === "fechado"
      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
      : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${cls}`}
    >
      {situacao || "—"}
    </span>
  );
}

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <span className={labelCls}>{label}</span>
      <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{value || "—"}</p>
    </div>
  );
}

export default function ConsultaRascunhosPage() {
  const [items, setItems] = useState<Rascunho[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState("");
  const [situacaoFiltro, setSituacaoFiltro] = useState<SituacaoFiltro>("Todos");
  const [periodoDE, setPeriodoDE] = useState("");
  const [periodoATE, setPeriodoATE] = useState("");
  const [detailItem, setDetailItem] = useState<Rascunho | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const { toast, showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/v1/financeiro/rascunhos");
      const raw = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setItems(raw as Rascunho[]);
    } catch {
      showToast("error", "Erro ao carregar rascunhos");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return items.filter(item => {
      if (situacaoFiltro !== "Todos" && item.situacao?.toLowerCase() !== situacaoFiltro) return false;
      if (periodoDE && (item.data ?? "") < periodoDE) return false;
      if (periodoATE && (item.data ?? "") > periodoATE) return false;
      if (busca.trim()) {
        const q = busca.toLowerCase();
        return item.cliente?.toLowerCase().includes(q) || false;
      }
      return true;
    });
  }, [items, situacaoFiltro, periodoDE, periodoATE, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered);

  const openDetail = (item: Rascunho) => {
    setDetailItem(item);
    setDetailOpen(true);
  };

  const closeDetail = () => {
    setDetailOpen(false);
    setDetailItem(null);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
            Consulta de Rascunhos
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Filter card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          {/* Situação radios */}
          <div>
            <label className={labelCls}>Situação</label>
            <div className="flex gap-4 mt-1">
              {(["Todos", "aberto", "fechado"] as SituacaoFiltro[]).map(op => (
                <label key={op} className={checkLabelCls}>
                  <input
                    type="radio"
                    className={radioCls}
                    name="situacaoFiltro"
                    value={op}
                    checked={situacaoFiltro === op}
                    onChange={() => setSituacaoFiltro(op)}
                  />
                  {op === "Todos" ? "Todos" : op.charAt(0).toUpperCase() + op.slice(1)}
                </label>
              ))}
            </div>
          </div>
          {/* Period */}
          <div>
            <label className={labelCls}>Período De</label>
            <DateInput
              value={periodoDE}
              onChange={e => setPeriodoDE(e.target.value)}
              placeholder="dd/mm/aaaa"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Até</label>
            <DateInput
              value={periodoATE}
              onChange={e => setPeriodoATE(e.target.value)}
              placeholder="dd/mm/aaaa"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por cliente..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button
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
                <th className={thCls}>Data</th>
                <th className={thCls}>Cliente</th>
                <th className={thCls + " text-right"}>Valor</th>
                <th className={thCls}>Centro de Custos</th>
                <th className={thCls}>Situação</th>
                <th className={thIdCls}>ID</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <Loader2 size={24} className="animate-spin mx-auto text-gray-400" />
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-gray-400">
                    Nenhum rascunho encontrado
                  </td>
                </tr>
              ) : (
                paginatedItems.map(item => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(item.data)}</td>
                    <td className={tdCls}>{item.cliente || "—"}</td>
                    <td className={tdCls + " text-right font-medium"}>{fmtMoney(item.valor)}</td>
                    <td className={tdCls}>{item.centroCustos || "—"}</td>
                    <td className={tdCls}>
                      <SituacaoBadge situacao={item.situacao} />
                    </td>
                    <td className={tdIdCls}>
                      <IdBadge id={item.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          className={iconBtnCls}
                          title="Visualizar"
                          onClick={() => openDetail(item)}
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
      </div>

      {/* Detail modal (read-only) */}
      {detailOpen && detailItem && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            {/* Header */}
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes do Rascunho</h2>
              <button
                onClick={closeDetail}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <DetailField label="Data" value={fmtDate(detailItem.data)} />
              <DetailField label="Cliente" value={detailItem.cliente} />
              <DetailField label="Valor" value={fmtMoney(detailItem.valor)} />
              <DetailField label="Centro de Custos" value={detailItem.centroCustos} />
              <DetailField label="Situação" value={detailItem.situacao} />
              <DetailField label="Escritório" value={detailItem.escritorio} />
              <DetailField label="Forma de Pagamento" value={detailItem.formaPagamento} />
              <div className="sm:col-span-2">
                <DetailField label="Observações" value={detailItem.observacoes} />
              </div>
            </div>

            {/* Footer */}
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={closeDetail}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
