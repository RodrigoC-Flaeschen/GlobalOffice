/*
 * DocumentosRegistradosPage — Documentos Registrados
 * Somente leitura: visualizar (modal com HTML) e imprimir.
 * Sem botão Novo, sem criação/edição.
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import {
  btnSecondaryCls,
  iconBtnCls, thCls, tdCls, trRowCls, tableCardCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
import { Eye, Printer, Search, X } from "lucide-react";
import { htmlSeguroTrecho } from "../../utils/htmlSeguro";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { cn } from "../../utils";

interface DocumentoRegistrado {
  id: number;
  clienteNome: string;
  processo: string;
  titulo: string;
  conteudo: string;
  dataGeracao: string;
}

export default function DocumentosRegistradosPage() {
  const [items, setItems] = useState<DocumentoRegistrado[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [search, setSearch] = useEstadoNaUrl<string>("busca", "");
  const [viewing, setViewing] = useState<DocumentoRegistrado | null>(null);
  const { toast } = useToast();

  const carregar = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api.get("/v1/administrativo/documentos/registrados")
      .then((r) => setItems(Array.isArray(r.data) ? r.data : (r.data?.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const filtered = useMemo(() => {
    if (!search) return items;
    const s = search.toLowerCase();
    return items.filter(
      (i) =>
        i.clienteNome.toLowerCase().includes(s) ||
        i.titulo.toLowerCase().includes(s) ||
        i.processo.toLowerCase().includes(s)
    );
  }, [items, search]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Documentos Registrados</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
      </div>

      {/* Busca rápida */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {search && (
          <button aria-label="Limpar" onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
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
                <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Nome do Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="processo" className={thCls}>Processo</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="titulo" className={thCls}>Título do Documento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataGeracao" className={cn(thCls, "text-right")}>Data da Geração</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={6} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={6} oQue="os documentos" aoTentarDeNovo={carregar} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={6} titulo="Nenhum documento registrado" filtro={search.trim() ? { termo: search, aoLimpar: () => setSearch("") } : undefined} />
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={tdCls}>{item.clienteNome}</td>
                    <td className={tdCls}>{item.processo}</td>
                    <td className={tdCls}>{item.titulo}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.dataGeracao)}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        <button
                          className={iconBtnCls}
                          title="Visualizar"
                          onClick={() => setViewing(item)}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          className={iconBtnCls}
                          title="Imprimir"
                          onClick={() => window.print()}
                        >
                          <Printer size={14} />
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

      {/* View modal */}
      {viewing && (
        <Janela aoFechar={() => setViewing(null)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} max-w-4xl`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{viewing.titulo}</h2>
              <div className="flex items-center gap-2">
                <button onClick={() => window.print()} className={btnSecondaryCls} title="Imprimir">
                  <Printer size={15} /> Imprimir
                </button>
                <button aria-label="Fechar" onClick={() => setViewing(null)} className={iconBtnCls}>
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="p-6 max-h-[70vh] overflow-y-auto">
              <div className="text-xs text-gray-500 mb-4">
                Cliente: {viewing.clienteNome} | Processo: {viewing.processo} | Data: {viewing.dataGeracao}
              </div>
              <div
                className="prose prose-sm max-w-none text-gray-700 dark:text-gray-300"
                dangerouslySetInnerHTML={{ __html: htmlSeguroTrecho(viewing.conteudo) }}
              />
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
