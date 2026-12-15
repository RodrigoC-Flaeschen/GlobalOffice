/*
 * ConsultaBoletosPage — Consulta e pesquisa de boletos com filtros avançados.
 * Rota: /financeiro/boletos/consulta
 */

import { useState, useMemo } from "react";
import { Search, X, Eye, FileText } from "lucide-react";
import {
  labelCls,
  iconBtnCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  searchInputCls,
  fmtDate,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { formatarMoeda as fmtCurrency } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";

interface Boleto {
  id: string;
  cliente: string;
  valor: number;
  vencimento: string;
  dataPagamento: string | null;
  status: "Aberto" | "Pago" | "Cancelado";
}

const MOCK_BOLETOS: Boleto[] = [];

type StatusFiltro = "Todos" | "Aberto" | "Pago" | "Cancelado";

const STATUS_OPTIONS: StatusFiltro[] = ["Todos", "Aberto", "Pago", "Cancelado"];

const statusBadge = (status: string) => <EtiquetaStatus status={status} />;

export default function ConsultaBoletosPage() {
  const [boletos] = useState<Boleto[]>(MOCK_BOLETOS);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [statusFiltro, setStatusFiltro] = useEstadoNaUrl<StatusFiltro>("status", "Todos");
  const [periodoDe, setPeriodoDe] = useEstadoNaUrl<string>("periodoDe", "");
  const [periodoAte, setPeriodoAte] = useEstadoNaUrl<string>("periodoAte", "");
  const { toast, showToast } = useToast();

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    return boletos.filter((b) => {
      const matchStatus = statusFiltro === "Todos" || b.status === statusFiltro;
      const matchDe = !periodoDe || b.vencimento >= periodoDe;
      const matchAte = !periodoAte || b.vencimento <= periodoAte;
      if (!matchStatus || !matchDe || !matchAte) return false;
      if (!q) return true;
      const campos = [b.id, b.cliente, b.status, fmtDate(b.vencimento), fmtDate(b.dataPagamento)].join(" ").toLowerCase();
      return campos.includes(q);
    });
  }, [boletos, busca, statusFiltro, periodoDe, periodoAte]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Boletos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Filter panel */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className={`${labelCls} block mb-1`}>Status</span>
            <div className="flex gap-4 flex-wrap">
              {STATUS_OPTIONS.map((s) => (
                <label key={s} className="flex items-center gap-1.5 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="status"
                    value={s}
                    checked={statusFiltro === s}
                    onChange={() => setStatusFiltro(s)}
                    className="accent-blue-600"
                  />
                  {s}
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-end gap-3">
            <div>
              <label htmlFor="consulta-boletos-vencimento-de" className={`${labelCls} block mb-1`}>Vencimento de</label>
              <DateInput id="consulta-boletos-vencimento-de" value={periodoDe} onChange={(e) => setPeriodoDe(e.target.value)} />
            </div>
            <div>
              <label htmlFor="consulta-boletos-ate" className={`${labelCls} block mb-1`}>Até</label>
              <DateInput id="consulta-boletos-ate" value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar boletos..."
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
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 dark:border-white/10">
              <tr>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valor" className={cn(thCls, "text-right")}>Valor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="vencimento" className={cn(thCls, "text-right")}>Vencimento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataPagamento" className={cn(thCls, "text-right")}>Data Pgto</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <FileText size={32} strokeWidth={1.5} />
                      <span className="text-sm">Nenhum registro encontrado</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((b) => (
                  <tr key={b.id} className={trRowCls}>
                    <td className={tdCls}>{b.cliente}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtCurrency(b.valor)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(b.vencimento)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(b.dataPagamento)}</td>
                    <td className={tdCls}>{statusBadge(b.status)}</td>
                    <td className={tdIdCls}><IdBadge id={b.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex gap-1 justify-end">
                        <button
                          className={iconBtnCls}
                          title="Visualizar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Eye size={14} />
                        </button>
                      </div>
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
