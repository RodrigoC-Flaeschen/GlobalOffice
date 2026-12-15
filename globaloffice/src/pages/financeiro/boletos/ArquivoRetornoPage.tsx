/*
 * ArquivoRetornoPage — Processamento de arquivo de retorno bancário de boletos.
 * Rota: /financeiro/boletos/retorno
 */

import { useState, useMemo } from "react";
import { Search, X, Eye, FileText } from "lucide-react";
import {
  iconBtnCls,
  btnPrimaryCls,
  labelCls,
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
import { FileDropZone } from "../../../components/ui/FileDropZone";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";

interface RetornoItem {
  id: string;
  data: string;
  arquivo: string;
}

const MOCK_RETORNO: RetornoItem[] = [];

export default function ArquivoRetornoPage() {
  const [itens] = useState<RetornoItem[]>(MOCK_RETORNO);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [arquivoRet, setArquivoRet] = useState<File | null>(null);
  const { toast, showToast } = useToast();

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    if (!q) return itens;
    return itens.filter((r) => {
      const campos = [r.id, r.arquivo, fmtDate(r.data)].join(" ").toLowerCase();
      return campos.includes(q);
    });
  }, [itens, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Arquivo de Retorno</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          className={btnPrimaryCls}
          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
        >
          Processar retorno
        </button>
      </div>

      {/* File upload panel */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <label className={labelCls}>Documento</label>
        <FileDropZone
          file={arquivoRet}
          onChange={setArquivoRet}
          accept=".ret,.RET,.txt"
          maxSizeMB={10}
        />
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar registros..."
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
                <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="arquivo" className={thCls}>Arquivo</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <FileText size={32} strokeWidth={1.5} />
                      <span className="text-sm">Nenhum registro encontrado</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((r) => (
                  <tr key={r.id} className={trRowCls}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(r.data)}</td>
                    <td className={tdCls}>{r.arquivo}</td>
                    <td className={tdIdCls}><IdBadge id={r.id} /></td>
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
