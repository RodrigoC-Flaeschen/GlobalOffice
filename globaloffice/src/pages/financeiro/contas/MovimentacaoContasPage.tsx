/*
 * MovimentacaoContasPage — Visão combinada de movimentações financeiras.
 * Rota: /financeiro/contas/movimentacao
 * Lê de /v1/financeiro/receitas e /v1/financeiro/despesas combinados.
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  inputCls,
  labelCls,
  btnPrimaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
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
import { Loader2, Search, X } from "lucide-react";

interface Movimentacao {
  id: number;
  data: string | null;
  tipo: "Receita" | "Despesa";
  historico: string | null;
  valor: number | null;
  status: string;
}

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

function StatusBadge({ status }: { status: string }) {
  const s = (status ?? "").toLowerCase();
  const cls =
    s === "pago" || s === "recebido" || s === "quitado"
      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
      : s === "pendente" || s === "aberto"
      ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
      : s === "cancelado"
      ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
      : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${cls}`}>
      {status || "—"}
    </span>
  );
}

export default function MovimentacaoContasPage() {
  const [items, setItems] = useState<Movimentacao[]>([]);
  const [loading, setLoading] = useState(false);
  const [periodoDE, setPeriodoDE] = useState("");
  const [periodoATE, setPeriodoATE] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState<"Todos" | "Receita" | "Despesa">("Todos");
  const [busca, setBusca] = useState("");
  const { toast, showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [recRes, despRes] = await Promise.all([
        api.get("/v1/financeiro/receitas"),
        api.get("/v1/financeiro/despesas"),
      ]);
      const receitas: Movimentacao[] = (
        Array.isArray(recRes.data) ? recRes.data : recRes.data?.data ?? []
      ).map((r: any) => ({
        id: r.id,
        data: r.data,
        tipo: "Receita" as const,
        historico: r.cliente ?? r.numeroDocumento ?? "Receita",
        valor: r.totalLiquido ?? r.totalCompra ?? null,
        status: r.status ?? "",
      }));
      const despesas: Movimentacao[] = (
        Array.isArray(despRes.data) ? despRes.data : despRes.data?.data ?? []
      ).map((d: any) => ({
        id: d.id,
        data: d.data,
        tipo: "Despesa" as const,
        historico: d.fornecedor ?? d.numeroDocumento ?? "Despesa",
        valor: d.totalCompra ?? null,
        status: d.status ?? "",
      }));
      setItems(
        [...receitas, ...despesas].sort((a, b) =>
          (b.data ?? "").localeCompare(a.data ?? "")
        )
      );
    } catch {
      showToast("error", "Erro ao carregar movimentações");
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
      if (tipoFiltro !== "Todos" && item.tipo !== tipoFiltro) return false;
      if (periodoDE && (item.data ?? "") < periodoDE) return false;
      if (periodoATE && (item.data ?? "") > periodoATE) return false;
      if (busca.trim()) {
        const q = busca.toLowerCase();
        return (
          item.historico?.toLowerCase().includes(q) ||
          item.tipo?.toLowerCase().includes(q) ||
          item.status?.toLowerCase().includes(q) ||
          String(item.id).includes(q)
        );
      }
      return true;
    });
  }, [items, tipoFiltro, periodoDE, periodoATE, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Movimentação de Contas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Filter card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          {/* Tipo radios */}
          <div>
            <label className={labelCls}>Tipo</label>
            <div className="flex gap-4 mt-1">
              {(["Todos", "Receita", "Despesa"] as const).map(op => (
                <label key={op} className={checkLabelCls}>
                  <input
                    type="radio"
                    className={radioCls}
                    name="tipoFiltro"
                    value={op}
                    checked={tipoFiltro === op}
                    onChange={() => setTipoFiltro(op)}
                  />
                  {op}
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
          <button className={btnPrimaryCls} onClick={load} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : null}
            Atualizar
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por histórico, tipo, status..."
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
                <th className={thCls}>Tipo</th>
                <th className={thCls}>Histórico</th>
                <th className={thCls + " text-right"}>Valor</th>
                <th className={thCls}>Status</th>
                <th className={thIdCls}>ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <Loader2 size={24} className="animate-spin mx-auto text-gray-400" />
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-gray-400">
                    Nenhuma movimentação encontrada
                  </td>
                </tr>
              ) : (
                paginatedItems.map(item => (
                  <tr key={`${item.tipo}-${item.id}`} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(item.data)}</td>
                    <td className={tdCls}>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                          item.tipo === "Receita"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                            : "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                        }`}
                      >
                        {item.tipo}
                      </span>
                    </td>
                    <td className={tdCls}>{item.historico || "—"}</td>
                    <td className={tdCls + " text-right font-medium " + (item.tipo === "Receita" ? "text-green-600" : "text-red-600")}>
                      {fmtMoney(item.valor)}
                    </td>
                    <td className={tdCls}>
                      <StatusBadge status={item.status} />
                    </td>
                    <td className={tdIdCls}>
                      <IdBadge id={item.id} />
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
