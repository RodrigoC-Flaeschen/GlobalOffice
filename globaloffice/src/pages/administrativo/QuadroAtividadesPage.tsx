/*
 * QuadroAtividadesPage — Quadro de Atividades
 * Exibe tarefas em tabela com cores por situação e legenda de cores.
 * Filtros: prazo, executor, situação.
 * Botão Editar abre TarefaModal na própria página.
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import {
  inputCls, labelCls, selectCls, btnSecondaryCls,
  iconBtnCls, thCls, tdCls, tableCardCls, trRowCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  radioCls, checkLabelCls,
  fmtDate,
} from "../../styles/form";
import { IdBadge } from "../../components/common/IdBadge";
import { Pencil, Trash2, X, Search, Eraser } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { TarefaModal } from "../../components/administrativo/TarefaModal";
import type { Tarefa } from "../../components/administrativo/TarefaModal";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { cn } from "../../utils";

import { SemaforoPrazo } from "../../components/ui/SemaforoPrazo";
import { usePermission } from "../../hooks/usePermission";
const getRowCls = (situacao: string) => {
  if (situacao === "atrasada")
    return "bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 transition";
  if (situacao === "concluida")
    return "bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 transition";
  return trRowCls;
};

const SITUACAO_OPTIONS = [
  { label: "Todas", value: "" },
  { label: "Em andamento", value: "em-andamento" },
  { label: "Concluída", value: "concluida" },
  { label: "Atrasada", value: "atrasada" },
];

const emptyFilters = { prazoDe: "", prazoAte: "", executor: "", situacao: "" };

export default function QuadroAtividadesPage() {
  const pode = usePermission("quadro-atividades");
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [search, setSearch] = useEstadoNaUrl<string>("busca", "");
  const [filters, setFilters] = useState(emptyFilters);
  const [optsExecutor, setOptsExecutor] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTarefa, setEditingTarefa] = useState<Tarefa | null>(null);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const pick = (res: { data: unknown }, field: string): string[] => {
    const outer = (res.data as { data?: unknown })?.data ?? res.data;
    const d = Array.isArray(outer) ? outer : ((outer as { data?: unknown })?.data ?? outer);
    return (Array.isArray(d) ? d : []).map((x: Record<string, string>) => x[field]).filter(Boolean).sort() as string[];
  };

  const loadData = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api.get("/v1/administrativo/tarefas")
      .then((r) => setTarefas(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadData();
    api.get("/v1/users?page=1&limit=100").then((r) => setOptsExecutor(pick(r, "nome"))).catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const f = filters;
    const q = search.toLowerCase();
    return tarefas.filter((t) => {
      if (f.prazoDe && t.prazo < f.prazoDe) return false;
      if (f.prazoAte && t.prazo > f.prazoAte) return false;
      if (f.executor && t.executor !== f.executor) return false;
      if (f.situacao && t.situacao !== f.situacao) return false;
      if (q) {
        const fields = [t.executor, t.tipoTarefa, t.atividade, t.situacao, t.clienteNome, t.materia, t.assunto];
        return fields.some((v) => v?.toLowerCase().includes(q));
      }
      return true;
    });
  }, [tarefas, filters, search]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const handleDelete = useCallback((id: number) => {
    askConfirm({
      message: "Deseja excluir esta atividade?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/tarefas/${id}`);
            setTarefas((prev) => prev.filter((t) => t.id !== id));
            showToast("success", "Atividade excluída");
          } catch {
            showToast("error", "Erro ao excluir");
          }
        } finally {
          closeDialog();
        }
      },
    });
  }, [showToast, askConfirm, closeDialog]);

  const clearFilters = () => setFilters(emptyFilters);
  const setF = (k: keyof typeof emptyFilters, v: string) => setFilters((p) => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Quadro de Atividades</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        <button onClick={clearFilters} className={btnSecondaryCls}>
          <Eraser size={15} /> Apagar filtro
        </button>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className={`${labelCls} block mb-2`}>Prazo Final</label>
            <div className="flex items-center gap-2">
              <DateInput value={filters.prazoDe} onChange={(e) => setF("prazoDe", e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={filters.prazoAte} onChange={(e) => setF("prazoAte", e.target.value)} />
            </div>
          </div>
          <div className="w-[215px]">
            <label htmlFor="quadro-atividades-executor" className={labelCls}>Executor</label>
            <select id="quadro-atividades-executor" className={selectCls} value={filters.executor} onChange={(e) => setF("executor", e.target.value)}>
              <option value="">-- Selecione --</option>
              {optsExecutor.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Situação</label>
            <div className="flex gap-4 mt-1">
              {SITUACAO_OPTIONS.map((o) => (
                <label key={o.value} className={checkLabelCls}>
                  <input type="radio" name="situacao-quadro" value={o.value}
                    checked={filters.situacao === o.value}
                    onChange={() => setF("situacao", o.value)}
                    className={radioCls} />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        </div>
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

      {/* Busca */}
      <div className="relative w-full">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          className={inputCls + " pl-9 pr-8"}
          placeholder="Pesquisar em todos os campos..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button aria-label="Limpar" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={14} />
          </button>
        )}
      </div>

      {/* Tabela */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="prazo" className={cn(thCls, "text-right")}>Prazo final</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="executor" className={thCls}>Executor responsável</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tipoTarefa" className={thCls}>Tarefa</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataSolicitacao" className={cn(thCls, "text-right")}>Data solicitação</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="atividade" className={thCls}>Atividade</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="statusKanban" className="pl-2 pr-0 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap text-center w-10">Status</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={8} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={8} aoTentarDeNovo={() => loadData()} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={8} titulo="Nenhuma atividade no quadro" filtro={search.trim() || Object.values(filters).some(Boolean) ? { termo: search, aoLimpar: () => { setSearch(""); clearFilters(); } } : undefined} />
              ) : (
                paginatedItems.map((t) => (
                  <tr key={t.id} className={getRowCls(t.situacao)}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(t.prazo)} <SemaforoPrazo prazo={t.prazo} cumprido={t.situacao === "concluida"} className="ml-1" /></td>
                    <td className={tdCls}>{t.executor}</td>
                    <td className={tdCls}>{t.tipoTarefa}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(t.dataSolicitacao)}</td>
                    <td className={tdCls}>{t.atividade}</td>
                    <td className="pl-2 pr-0 py-3 text-center">
                      <span title={{ novas: "Nova", andamento: "Andamento", conferencia: "Conferência", concluidas: "Concluída" }[t.statusKanban] ?? t.statusKanban}
                        className={`inline-block w-3 h-3 rounded-full ${{ novas: "bg-blue-500", andamento: "bg-yellow-500", conferencia: "bg-orange-500", concluidas: "bg-green-500" }[t.statusKanban] ?? "bg-gray-400"}`} />
                    </td>
                    <td className={tdIdCls}><IdBadge id={t.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        <button className={iconBtnCls} title="Editar" onClick={() => { setEditingTarefa(t); setModalOpen(true); }}><Pencil size={14} /></button>
                        {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => handleDelete(t.id)}><Trash2 size={14} /></button>}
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

      {/* Legenda de cores */}
      <div className="flex gap-4 text-xs mt-2 text-gray-500 dark:text-gray-400">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-red-400 inline-block" />Atrasada
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-green-400 inline-block" />Concluída
        </span>
      </div>

      <TarefaModal
        open={modalOpen}
        tarefa={editingTarefa}
        onClose={() => { setModalOpen(false); setEditingTarefa(null); }}
        onSaved={loadData}
      />
    </div>
  );
}
