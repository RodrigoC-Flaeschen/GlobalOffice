/*
 * EmpresaAtivaPage — Visualização de empresas cadastradas no módulo financeiro.
 * Rota: /financeiro/config/empresa-ativa
 * API: GET /v1/empresas
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  searchInputCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { Search, X, Info } from "lucide-react";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";

interface Empresa {
  id: number;
  nomeEmpresa: string | null;
  cnpj: string | null;
  nomeFantasia: string | null;
  telefone: string | null;
  principal: boolean | null;
}

export default function EmpresaAtivaPage() {
  const [items, setItems] = useState<Empresa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const { toast } = useToast();

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/empresas")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => { setItems([]); setErroCarga(true); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (e) =>
        e.nomeEmpresa?.toLowerCase().includes(q) ||
        e.cnpj?.toLowerCase().includes(q) ||
        e.nomeFantasia?.toLowerCase().includes(q),
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Empresa Ativa — Configuração
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          {total} empresa{total !== 1 ? "s" : ""} encontrada{total !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Info notice */}
      <div className="flex items-start gap-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
        <Info size={18} className="text-blue-500 mt-0.5 flex-shrink-0" />
        <p className="text-sm text-blue-700 dark:text-blue-300">
          Esta página exibe as empresas disponíveis para uso no módulo financeiro. Para editar cadastros, acesse o módulo Cadastros.
        </p>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por nome, CNPJ ou nome fantasia..."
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
                <ThOrdenavel ordem={ordem} campo="nomeEmpresa" className={thCls}>Nome Empresa</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cnpj" className={thCls}>CNPJ</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="nomeFantasia" className={thCls}>Nome Fantasia</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="telefone" className={thCls}>Telefone</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="principal" className={thCls}>Principal</ThOrdenavel>
                <th className={thIdCls}>Id</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={6} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={6} aoTentarDeNovo={() => load()} />
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12">
                    <p className="text-sm text-gray-400">Nenhuma empresa encontrada</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((e) => (
                  <tr key={e.id} className={trRowCls}>
                    <td className={tdCls}>{e.nomeEmpresa || "—"}</td>
                    <td className={tdCls}>{e.cnpj || "—"}</td>
                    <td className={tdCls}>{e.nomeFantasia || "—"}</td>
                    <td className={tdCls}>{e.telefone || "—"}</td>
                    <td className={tdCls}>
                      {e.principal ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                          Sim
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={tdIdCls}>
                      <IdBadge id={e.id} />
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
