import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, useLocation } from "react-router";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import {
  inputCls, labelCls, selectCls,
  btnPrimaryCls, btnSecondaryCls,
  iconBtnCls,
  thCls, tdCls, tableCardCls, trRowCls,
  radioCls, checkLabelCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
import { Plus, Pencil, Trash2, X, Search, Eraser } from "lucide-react";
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

const SITUACAO_FILTER = [
  { label: "Em andamento", value: "em-andamento" },
  { label: "Atrasada", value: "atrasada" },
  { label: "Concluída", value: "concluida" },
  { label: "Todas", value: "" },
];

const emptyFilters = { prazoDe: "", prazoAte: "", executor: "", situacao: "em-andamento" };

export default function RegistroTarefasPage() {
  const pode = usePermission("registro-tarefas");
  const location = useLocation();
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Tarefa | null>(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [activeFilters, setActiveFilters] = useState(emptyFilters);
  const [executoresOpts, setExecutoresOpts] = useState<string[]>([]);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get("novo") === "1") {
      setEditing(null);
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api.get("/v1/users?page=1&limit=100")
      .then((r) => {
        const lista = r.data?.data?.data ?? r.data?.data ?? [];
        setExecutoresOpts((lista as { nome: string }[]).map((u) => u.nome).filter(Boolean).sort());
      })
      .catch(() => {});
  }, []);

  const loadData = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api.get("/v1/administrativo/tarefas")
      .then((r) => setTarefas(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    const editId = (location.state as { editId?: number } | null)?.editId;
    if (!editId || tarefas.length === 0) return;
    const t = tarefas.find((x) => x.id === editId);
    if (t) {
      setEditing(t);
      setModalOpen(true);
      window.history.replaceState({}, "");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarefas, location.state]);

  const filtered = useMemo(() => {
    const f = activeFilters;
    return tarefas.filter((t) => {
      if (f.prazoDe && t.prazo < f.prazoDe) return false;
      if (f.prazoAte && t.prazo > f.prazoAte) return false;
      if (f.executor && !t.executor.toLowerCase().includes(f.executor.toLowerCase())) return false;
      if (f.situacao && t.situacao !== f.situacao) return false;
      if (busca.trim()) {
        const q = busca.toLowerCase();
        if (![t.clienteNome, t.executor, t.setorResponsavel, t.tipoTarefa, t.gestor, t.materia, t.assunto, t.numeroRegistro]
          .some((v) => v?.toLowerCase().includes(q))) return false;
      }
      return true;
    });
  }, [tarefas, activeFilters, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const handleDelete = useCallback((id: number) => {
    askConfirm({
      message: "Deseja excluir esta tarefa?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/tarefas/${id}`);
            setTarefas((prev) => prev.filter((t) => t.id !== id));
            showToast("success", "Tarefa excluída");
          } catch {
            showToast("error", "Erro ao excluir");
          }
        } finally {
          closeDialog();
        }
      },
    });
  }, [showToast, askConfirm, closeDialog]);

  const clearFilters = () => { setFilters(emptyFilters); setActiveFilters(emptyFilters); };
  const setF = (k: keyof typeof emptyFilters, v: string) => setFilters((p) => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Registro de Tarefas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={clearFilters} className={btnSecondaryCls}><Eraser size={15} /> Apagar Filtros</button>
          <button className={btnSecondaryCls}>Redistribuir tarefas</button>
          {pode.canCreate && <button onClick={() => { setEditing(null); setModalOpen(true); }} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className={`${labelCls} block mb-2`}>Prazo Final</label>
            <div className="flex items-center gap-2">
              <DateInput
                value={filters.prazoDe}
                onChange={(e) => { setF("prazoDe", e.target.value); setActiveFilters((p) => ({ ...p, prazoDe: e.target.value })); }}
              />
              <span className="text-xs text-gray-400">até</span>
              <DateInput
                value={filters.prazoAte}
                onChange={(e) => { setF("prazoAte", e.target.value); setActiveFilters((p) => ({ ...p, prazoAte: e.target.value })); }}
              />
            </div>
          </div>
          <div className="w-52">
            <label htmlFor="registro-tarefas-executor" className={labelCls}>Executor</label>
            <select id="registro-tarefas-executor" className={selectCls} value={filters.executor}
              onChange={(e) => { setF("executor", e.target.value); setActiveFilters((p) => ({ ...p, executor: e.target.value })); }}>
              <option value="">-- Selecione --</option>
              {executoresOpts.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
          <div className="ml-6">
            <label className={labelCls}>Situação</label>
            <div className="flex flex-wrap gap-3 mt-1">
              {SITUACAO_FILTER.map((o) => (
                <label key={o.value} className={checkLabelCls}>
                  <input type="radio" className={radioCls} name="sit" value={o.value}
                    checked={filters.situacao === o.value}
                    onChange={() => { setF("situacao", o.value); setActiveFilters((p) => ({ ...p, situacao: o.value })); }}
                  />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Busca rápida */}
      <div className="relative w-full">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={inputCls + " pl-9 pr-8"}
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      {/* Tabela */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="prazo" className={cn(thCls, "text-right")}>Prazo</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="executor" className={thCls}>Executor responsável</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="setorResponsavel" className={thCls}>Setor responsável</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tipoTarefa" className={thCls}>Tarefa</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataSolicitacao" className={thCls}>Solicitação</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="statusKanban" className="pl-2 pr-0 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap text-center w-10">Status</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={9} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={9} aoTentarDeNovo={() => loadData()} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={9} titulo="Nenhuma tarefa cadastrada" acao={{ rotulo: "Cadastrar tarefa", aoClicar: () => { setEditing(null); setModalOpen(true); } }} filtro={busca.trim() || Object.values(activeFilters).some(Boolean) ? { termo: busca, aoLimpar: () => { setBusca(""); clearFilters(); } } : undefined} />
              ) : (
                paginatedItems.map((t) => (
                  <tr key={t.id} className={getRowCls(t.situacao)}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(t.prazo)} <SemaforoPrazo prazo={t.prazo} cumprido={t.situacao === "concluida"} className="ml-1" /></td>
                    <td className={tdCls}>{t.executor}</td>
                    <td className={tdCls}>{t.setorResponsavel}</td>
                    <td className={tdCls}>{t.clienteNome}</td>
                    <td className={tdCls}>{t.tipoTarefa}</td>
                    <td className={tdCls}>{fmtDate(t.dataSolicitacao)}</td>
                    <td className="pl-2 pr-0 py-3 text-center">
                      <span title={{ novas: "Nova", andamento: "Andamento", conferencia: "Conferência", concluidas: "Concluída" }[t.statusKanban] ?? t.statusKanban}
                        className={`inline-block w-3 h-3 rounded-full ${{ novas: "bg-blue-500", andamento: "bg-yellow-500", conferencia: "bg-orange-500", concluidas: "bg-green-500" }[t.statusKanban] ?? "bg-gray-400"}`} />
                    </td>
                    <td className={tdIdCls}><IdBadge id={t.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        <button className={iconBtnCls} title="Editar" onClick={() => { setEditing(t); setModalOpen(true); }}><Pencil size={14} /></button>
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

      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      <TarefaModal
        open={modalOpen}
        tarefa={editing}
        onClose={() => { setModalOpen(false); setEditing(null); }}
        onSaved={loadData}
      />
    </div>
  );
}
