/*
 * TabelasCorrecaoPage — tabelas de correção (listagem e manutenção)
 * Rota: /tabelas/tabelas-correcao
 * Select de tabela (13 opções), botão Publicar, formulário de inclusão e tabela de registros
 */

import React, { useState, useCallback, useMemo } from "react";
import { Plus, Trash2, Loader2, Table2, Send, Search, X } from "lucide-react";
import { iconBtnCls, inputCls, labelCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, fmtDate } from '../../../styles/form';
import { api } from '../../../services/api';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { useConfirmDialog } from '../../../hooks/useConfirmDialog';
import { IdBadge } from '../../../components/common/IdBadge';
import { usePagination } from '../../../hooks/usePagination';
import { Pagination } from '../../../components/common/Pagination';
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";

import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { cn } from "../../../utils";
import { DateInput } from "../../../components/ui/DateInput";
interface RegistroCorrecao {
  id: number | string;
  data: string;
  valor: string | number;
  percentual: string | number;
  moeda: string;
}

const TABELAS = [
  "Associação dos Advogados de SP (INPC)",
  "IGP-M (FGV)",
  "Justiça Comum - TJ-DF (INPC)",
  "Justiça Federal - IPCA-E",
  "Poupança (TR)",
  "SELIC",
  "IGPDI",
  "INPC",
  "IPCA",
  "IPCAE",
  "CDI",
  "TR",
  "Personalizada",
];


/** Colunas de número e data: alinhadas à direita. */
const DIREITA = new Set(["Data", "Valor", "Percentual"]);
const TabelasCorrecaoPage: React.FC = () => {
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [tabelaSelecionada, setTabelaSelecionada] = useState(TABELAS[0]);
  const [items, setItems] = useState<RegistroCorrecao[]>([]);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((r) =>
      String(r.data ?? "").toLowerCase().includes(q) ||
      String(r.valor ?? "").toLowerCase().includes(q) ||
      String(r.percentual ?? "").toLowerCase().includes(q) ||
      r.moeda?.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  // Form de inclusão
  const [formData, setFormData] = useState("");
  const [formValor, setFormValor] = useState("");
  const [formPercentual, setFormPercentual] = useState("");
  const [formMoeda, setFormMoeda] = useState("R$");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    setMsg("");
    setError("");
    try {
      const params = new URLSearchParams({ tabela: tabelaSelecionada });
      const res = await api.get(`/v1/tabelas/tabelas-correcao?${params}`);
      setItems(Array.isArray(res.data) ? res.data : res.data.data || []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, [tabelaSelecionada]);

  const handlePublish = async () => {
    setPublishing(true);
    setMsg("");
    setError("");
    try {
      await api.post('/v1/tabelas/tabelas-correcao/publicar', { tabela: tabelaSelecionada });
      setMsg("Tabela publicada com sucesso!");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Erro ao publicar tabela.");
    } finally {
      setPublishing(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData || !formValor) return;
    setAdding(true);
    setMsg("");
    setError("");
    try {
      await api.post('/v1/tabelas/tabelas-correcao', {
        tabela: tabelaSelecionada,
        data: formData,
        valor: formValor,
        percentual: formPercentual,
        moeda: formMoeda,
      });
      setFormData("");
      setFormValor("");
      setFormPercentual("");
      setFormMoeda("R$");
      setMsg("Registro incluído com sucesso!");
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Erro ao incluir registro.");
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = (item: RegistroCorrecao) => {
    askConfirm({
      message: `Excluir registro de ${fmtDate(item.data)}?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/tabelas/tabelas-correcao/${item.id}`);
            load();
          } catch {
            setError("Não foi possível excluir o registro. Tente de novo.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // Load when table selection changes
  React.useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/20 rounded-xl flex items-center justify-center">
          <Table2 size={20} className="text-brand-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Tabelas de Correção
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Gerencie as tabelas de correção monetária
          </p>
        </div>
      </div>

      {/* Seleção de tabela + publicar */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-5 mb-5">
        <div className="flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1">
            <label htmlFor="tabelas-correcao-tabela-de-correcao" className={labelCls}>
              Tabela de correção
            </label>
            <select id="tabelas-correcao-tabela-de-correcao" value={tabelaSelecionada} onChange={(e) => setTabelaSelecionada(e.target.value)} className={inputCls}>
              {TABELAS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <button
            onClick={handlePublish}
            disabled={publishing}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium"
          >
            {publishing ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            Publicar tabelas de índices
          </button>
        </div>

        {msg && <div className="mt-4 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-sm rounded-xl p-3">{msg}</div>}
        {error && <div className="mt-4 bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">{error}</div>}
      </div>

      {/* Formulário de inclusão */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-5 mb-5">
        <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-gray-700 pb-3 mb-4">
          Inclusão de registro
        </h2>
        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="tabelas-correcao-data" className={labelCls}>Data</label>
            <DateInput id="tabelas-correcao-data" required value={formData} onChange={(e) => setFormData(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="tabelas-correcao-valor" className={labelCls}>Valor</label>
            <input id="tabelas-correcao-valor" type="number" step="0.000001" required value={formValor} onChange={(e) => setFormValor(e.target.value)} placeholder="0.000000" className={inputCls} />
          </div>
          <div>
            <label htmlFor="tabelas-correcao-percentual" className={labelCls}>Percentual</label>
            <input id="tabelas-correcao-percentual" type="number" step="0.0001" value={formPercentual} onChange={(e) => setFormPercentual(e.target.value)} placeholder="0.0000" className={inputCls} />
          </div>
          <div>
            <label htmlFor="tabelas-correcao-moeda" className={labelCls}>Moeda</label>
            <input id="tabelas-correcao-moeda" value={formMoeda} onChange={(e) => setFormMoeda(e.target.value)} placeholder="R$" className={inputCls} />
          </div>
          <div className="md:col-span-4">
            <button type="submit" disabled={adding} className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium">
              {adding ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              Incluir registro
            </button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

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

      {/* Tabela de registros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Table2 size={36} strokeWidth={1.5} />} titulo="Nenhum registro encontrado" descricao={"Adicione registros acima ou selecione outra tabela"} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {([["Data", "data"], ["Valor", "valor"], ["Percentual", "percentual"], ["Moeda", "moeda"], ["Id", null], ["Ações", null]] as [string, string | null][]).map(([h, campo]) => (
                    <ThOrdenavel key={h} ordem={ordem} campo={campo} className={cn(h === "Id" ? thIdCls : h === "Ações" ? thAcoesCls : "px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-left", DIREITA.has(h) && "text-right")}>{h}</ThOrdenavel>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                    <td className="px-3 py-3 text-sm font-medium text-gray-800 dark:text-white text-right tabular-nums">{fmtDate(item.data)}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 text-right tabular-nums">{item.valor}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 text-right tabular-nums">{item.percentual}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.moeda}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex justify-end">
                        <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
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

export default TabelasCorrecaoPage;
