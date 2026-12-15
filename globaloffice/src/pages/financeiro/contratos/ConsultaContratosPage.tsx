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
import { Search, X, Eye } from "lucide-react";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";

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

const statusBadge = (s: string) => <EtiquetaStatus status={s} />;

const STATUS_OPTIONS = ["Todos", "ativo", "encerrado", "cancelado"];

export default function ConsultaContratosPage() {
  const [items, setItems] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [statusFiltro, setStatusFiltro] = useState("Todos");
  const [periodoDE, setPeriodoDE] = useEstadoNaUrl<string>("periodoDE", "");
  const [periodoATE, setPeriodoATE] = useEstadoNaUrl<string>("periodoATE", "");
  const [detailItem, setDetailItem] = useState<Contrato | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { toast } = useToast();

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/financeiro/contratos")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => { setItems([]); setErroCarga(true); })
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

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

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
                <ThOrdenavel ordem={ordem} campo="dataInicio" className={cn(thCls, "text-right")}>Data Início</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numero" className={thCls}>Número</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valor" className={cn(thCls, "text-right")}>Valor</ThOrdenavel>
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
                    <p className="text-sm text-gray-400">Nenhum contrato encontrado</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(c.dataInicio)}</td>
                    <td className={tdCls}>{c.numero || "—"}</td>
                    <td className={tdCls}>{c.cliente || "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(c.valor)}</td>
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
        <Janela aoFechar={() => setDetailOpen(false)} className={modalOverlayCls}>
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
        </Janela>
      )}
    </div>
  );
}
