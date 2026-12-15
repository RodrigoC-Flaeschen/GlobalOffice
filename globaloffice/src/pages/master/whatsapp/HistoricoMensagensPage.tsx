import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Search, MessageCircle, X, RotateCcw } from "lucide-react";
import { api } from "../../../services/api";
import { useAuthContext } from "../../../context/AuthContext";
import { ServicoNaoContratado } from "../../../components/master/ServicoNaoContratado";
import { usePagination } from "../../../hooks/usePagination";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { cn } from "../../../utils";
import { Pagination } from "../../../components/common/Pagination";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";

interface LogItem {
  id: number;
  emitente: string;
  destinatario: string;
  mensagem: string | null;
  arquivo: string | null;
  solicitacaoAt: string;
  envioAt: string | null;
  ocorrencia: string;
}

const formatDate = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return (
    d.toLocaleDateString("pt-BR") +
    " " +
    d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );
};

const HistoricoMensagensPage: React.FC = () => {
  const { user } = useAuthContext();
  const [items, setItems] = useState<LogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const temModulo =
    user?.isMasterTenant || (user?.modules ?? []).includes("whatsapp");

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/whatsapp/logs", { params: { limit: 0 } });
      // Backend envolve em { success, data: { data: [...], total } }
      const payload = res.data?.data ?? res.data;
      const data = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
      setItems(data);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (temModulo) load();
  }, [temModulo, load]);

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((item) =>
      [item.emitente, item.destinatario, item.mensagem, item.ocorrencia].some(
        (v) => String(v ?? "").toLowerCase().includes(q)
      )
    );
  }, [items, busca]);

  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  if (!temModulo) {
    return <ServicoNaoContratado titulo="Histórico de Mensagens" />;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Histórico de Mensagens WhatsApp
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} mensagem(ns) encontrada(s)
          </p>
        </div>
      </div>

      {/* Busca rápida */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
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

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<MessageCircle size={36} strokeWidth={1.5} />} titulo="Nenhuma mensagem encontrada" descricao={"As mensagens enviadas pelo sistema aparecerão aqui"} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {([
                    ["Emitente", "emitente"],
                    ["Destinatário", "destinatario"],
                    ["Mensagem", "mensagem"],
                    ["Arquivo", "arquivo"],
                    ["Solicitação", "solicitacaoAt"],
                    ["Envio", "envioAt"],
                    ["Ocorrência", "ocorrencia"],
                    ["ID", null],
                    ["Ações", null],
                  ] as [string, string | null][]).map(([h, campo]) => (
                    <ThOrdenavel
                      key={h}
                      ordem={ordem}
                      campo={campo}
                      className={cn(
                        "px-3 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap",
                        (h === "Solicitação" || h === "Envio") && "text-right",
                      )}
                    >
                      {h}
                    </ThOrdenavel>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-12 text-center text-sm text-gray-400 dark:text-gray-600"
                    >
                      Nenhum resultado para "{busca}"
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-gray-800 dark:text-white whitespace-nowrap">
                        {row.emitente || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {row.destinatario || "—"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[260px]">
                        <span className="line-clamp-2" title={row.mensagem ?? ""}>
                          {row.mensagem || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm max-w-[180px] truncate" title={row.arquivo ?? ""}>
                        {row.arquivo ? (
                          <span className="text-brand-600 font-medium">{row.arquivo}</span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap text-right tabular-nums">
                        {formatDate(row.solicitacaoAt)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap text-right tabular-nums">
                        {formatDate(row.envioAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            row.ocorrencia.toLowerCase().includes("sucesso")
                              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                          }`}
                        >
                          {row.ocorrencia}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 text-center">
                        {row.id}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          title="Reenviar mensagem"
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white transition"
                        >
                          <RotateCcw size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoricoMensagensPage;
