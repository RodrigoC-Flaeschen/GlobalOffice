/*
 * IndicesCorrecaoPage — índices de correção (listagem e manutenção)
 * Rota: /tabelas/indices-correcao
 */

import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { Loader2, TrendingUp, RefreshCw, Upload, CheckCircle2, AlertCircle, Search, X } from "lucide-react";
import { inputCls, labelCls, thIdCls, tdIdCls } from '../../../styles/form';
import { api } from '../../../services/api';
import { IdBadge } from '../../../components/common/IdBadge';
import { usePagination } from '../../../hooks/usePagination';
import { Pagination } from '../../../components/common/Pagination';
import { formatarMesAno as fmtMes, formatarNumero as fmtNum } from "../../../utils/formatar";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";

import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { cn } from "../../../utils";
interface IndiceCorrecao {
  id: number | string;
  mes: string;
  percentual: number | string;
  fator: number | string;
  fatorAcumulado: number | string;
}

interface ResultadoAtualizacao {
  indice: string;
  inseridos: number;
  atualizados: number;
  erro?: string;
}

const INDICES = ["IGPDI", "IGPM", "INCCM", "INPC", "IPCA", "IPCAE", "SELIC"];


/** Colunas de número e data: alinhadas à direita. */
const DIREITA = new Set(["Período", "Percentual (%)", "Fator", "Fator Acumulado"]);
const IndicesCorrecaoPage: React.FC = () => {
  const [indice, setIndice] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [variacao, setVariacao] = useState("");
  const [items, setItems] = useState<IndiceCorrecao[]>([]);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((r) =>
      String(r.mes ?? "").toLowerCase().includes(q) ||
      String(r.percentual ?? "").toLowerCase().includes(q) ||
      String(r.fator ?? "").toLowerCase().includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });
  const [loading, setLoading] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [resultados, setResultados] = useState<ResultadoAtualizacao[] | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const loadRef = useRef<(() => Promise<void>) | undefined>(undefined);

  const load = useCallback(async () => {
    if (!indice) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ indice });
      if (periodo) params.set("periodo", periodo);
      if (variacao) params.set("variacao", variacao);
      const res = await api.get(`/v1/indices-correcao?${params}`);
      const data = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setItems(data);
    } catch {
      setItems([]);
      setError("Erro ao carregar os dados.");
    } finally {
      setLoading(false);
    }
  }, [indice, periodo, variacao]);

  // Sempre mantém a ref atualizada com a versão mais recente do load
  useEffect(() => { loadRef.current = load; }, [load]);

  // Recarrega automaticamente quando troca o índice ou o período (só se um índice foi selecionado)
  useEffect(() => {
    if (indice) loadRef.current?.();
  }, [indice, periodo]);

  const handleAtualizar = async () => {
    setAtualizando(true);
    setResultados(null);
    setError("");
    try {
      const res = await api.post('/v1/indices-correcao/atualizar');
      const lista: ResultadoAtualizacao[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setResultados(lista);
      await load();
    } catch {
      setError("Erro ao buscar dados do Banco Central. Tente novamente.");
    } finally {
      setAtualizando(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    formData.append("indice", indice);
    setError("");
    try {
      await api.post('/v1/indices-correcao/importar', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      await load();
    } catch {
      setError("Erro ao importar planilha.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/20 rounded-xl flex items-center justify-center">
          <TrendingUp size={20} className="text-brand-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Índices de Correção
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Gerencie os índices de correção monetária (IPCA, IGPM, SELIC, etc.)
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-5 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="indices-correcao-indice-de-correcao" className={labelCls}>Índice de correção</label>
            <select id="indices-correcao-indice-de-correcao" value={indice} onChange={(e) => setIndice(e.target.value)} className={inputCls}>
              <option value="">-- Selecionar --</option>
              {INDICES.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="indices-correcao-periodo" className={labelCls}>Período</label>
            <input id="indices-correcao-periodo" type="month" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="indices-correcao-variacao-mensal" className={labelCls}>Variação mensal</label>
            <input id="indices-correcao-variacao-mensal" type="number" step="0.0001" value={variacao} onChange={(e) => setVariacao(e.target.value)} placeholder="0.0000" className={inputCls} />
          </div>
        </div>

        {/* Resultado da atualização */}
        {resultados && (
          <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl">
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Resultado da atualização:</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {resultados.map(r => (
                <div key={r.indice} className={`flex items-start gap-2 p-2 rounded-lg text-xs ${r.erro ? 'bg-red-50 dark:bg-red-900/20' : 'bg-green-50 dark:bg-green-900/20'}`}>
                  {r.erro
                    ? <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
                    : <CheckCircle2 size={14} className="text-green-600 mt-0.5 shrink-0" />
                  }
                  <div>
                    <span className="font-bold text-gray-800 dark:text-white">{r.indice}</span>
                    {r.erro
                      ? <p className="text-red-600 dark:text-red-400">{r.erro}</p>
                      : <p className="text-gray-600 dark:text-gray-400">{r.inseridos} novos · {r.atualizados} atualizados</p>
                    }
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <div className="mt-4 bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">{error}</div>}

        <div className="flex flex-wrap gap-3 mt-5 pt-4 border-t border-gray-100 dark:border-gray-700">
          <button
            onClick={handleAtualizar}
            disabled={atualizando}
            title="Busca dados atualizados de todos os índices no Banco Central do Brasil"
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium"
          >
            {atualizando ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
            {atualizando ? "Buscando no Banco Central..." : "Atualizar índices (BCB)"}
          </button>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <TrendingUp size={15} />}
            Pesquisar
          </button>
          <button onClick={() => fileRef.current?.click()} className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium">
            <Upload size={15} />
            Importar Planilha Excel
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileChange} />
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
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      {/* Tabela */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading || atualizando ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="animate-spin text-brand-500" size={32} />
            {atualizando && <p className="text-sm text-gray-500">Buscando dados no Banco Central do Brasil...</p>}
          </div>
        ) : items.length === 0 ? (
          <ListaVazia icone={<TrendingUp size={36} strokeWidth={1.5} />} titulo="Nenhum índice encontrado" />
        ) : (
          <div className="overflow-x-auto">
            <div className="px-6 py-3 border-b border-gray-100 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
              {items.length} registro(s) — {indice}
            </div>
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {([["Período", "mes"], ["Percentual (%)", "percentual"], ["Fator", "fator"], ["Fator Acumulado", "fatorAcumulado"], ["Id", null]] as [string, string | null][]).map(([h, campo]) => (
                    <ThOrdenavel key={h} ordem={ordem} campo={campo} className={cn(h === "Id" ? thIdCls : "px-3 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider", DIREITA.has(h) && "text-right")}>{h}</ThOrdenavel>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                    <td className="px-3 py-3 text-sm font-medium text-gray-800 dark:text-white text-right tabular-nums">{fmtMes(item.mes)}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 text-right tabular-nums">{fmtNum(item.percentual, 4)}%</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 text-right tabular-nums">{fmtNum(item.fator, 8)}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 text-right tabular-nums">{fmtNum(item.fatorAcumulado, 8)}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
  );
};

export default IndicesCorrecaoPage;
