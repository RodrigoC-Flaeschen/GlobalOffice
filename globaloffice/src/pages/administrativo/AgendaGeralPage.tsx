/*
 * AgendaGeralPage.tsx
 * CRUD de agenda geral.
 * Suporta seleção em massa para exclusão, filtros por executor,
 * compromisso, período, situação, cliente e fontes.
 */

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Plus, Pencil, Trash2, Loader2, Search, X, Filter, Eraser,
} from "lucide-react";
import { LinkReuniaoCampo } from "../../components/administrativo/LinkReuniaoCampo";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import {
  inputCls, labelCls, selectCls, textareaCls, btnPrimaryCls, btnSecondaryCls,
  iconBtnCls, modalOverlayCls, modalBoxCls, modalHeaderCls,
  modalTitleCls, modalFooterCls, thCls, tdCls, trRowCls, tableCardCls,
  checkboxCls, radioCls, checkLabelCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";

import { DateInput } from "../../components/ui/DateInput";
import { usePermission } from "../../hooks/usePermission";
interface AgendaGeral {
  id: number;
  data: string;
  horaInicio: string;
  horaFim: string;
  executor: string;
  compromisso: string;
  clienteNome: string;
  detalhamento: string;
  fonte: string;
  cor: string;
  local: string;
  linkReuniao?: string | null;
  confirmado: boolean;
}

const emptyForm: Omit<AgendaGeral, "id"> = {
  data: "",
  horaInicio: "",
  horaFim: "",
  executor: "",
  compromisso: "",
  clienteNome: "",
  detalhamento: "",
  fonte: "",
  cor: "Azul",
  local: "",
  linkReuniao: "",
  confirmado: false,
};

const CORES = ["Azul", "Verde", "Vermelho", "Amarelo", "Roxo", "Laranja"];
const FONTES_OPCOES = ["Agenda atendimento", "compromissos", "tarefas"];

const AgendaGeralPage: React.FC = () => {
  const pode = usePermission("agenda");
  const [items, setItems] = useState<AgendaGeral[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AgendaGeral | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const [filterExecutor, setFilterExecutor] = useEstadoNaUrl<string>("executor", "");
  const [filterCompromisso, setFilterCompromisso] = useEstadoNaUrl<string>("compromisso", "");
  const [filterDataInicio, setFilterDataInicio] = useEstadoNaUrl<string>("dataInicio", "");
  const [filterDataFim, setFilterDataFim] = useEstadoNaUrl<string>("dataFim", "");
  const [filterSituacao, setFilterSituacao] = useEstadoNaUrl<string>("situacao", "Todos");
  const [filterCliente, setFilterCliente] = useEstadoNaUrl<string>("cliente", "");
  const [filterFontes, setFilterFontes] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/administrativo/agenda-geral");
      setItems(Array.isArray(res.data) ? res.data : res.data.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    return items.filter(item => {
      if (filterExecutor && !item.executor.toLowerCase().includes(filterExecutor.toLowerCase())) return false;
      if (filterCompromisso && !item.compromisso.toLowerCase().includes(filterCompromisso.toLowerCase())) return false;
      if (filterDataInicio && item.data < filterDataInicio) return false;
      if (filterDataFim && item.data > filterDataFim) return false;
      if (filterSituacao === "Confirmados" && !item.confirmado) return false;
      if (filterSituacao === "Não confirmados" && item.confirmado) return false;
      if (filterCliente && !item.clienteNome.toLowerCase().includes(filterCliente.toLowerCase())) return false;
      if (filterFontes.size > 0 && !filterFontes.has(item.fonte)) return false;
      if (busca) {
        const q = busca.toLowerCase();
        const campos = [
          item.executor, item.compromisso, item.clienteNome, item.detalhamento,
          item.fonte, fmtDate(item.data), item.horaInicio, item.horaFim,
        ].join(" ").toLowerCase();
        if (!campos.includes(q)) return false;
      }
      return true;
    });
  }, [items, filterExecutor, filterCompromisso, filterDataInicio, filterDataFim, filterSituacao, filterCliente, filterFontes, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered, undefined, { naUrl: true });

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(paginatedItems.map(i => i.id)));
    }
  };

  const toggleFonte = (fonte: string) => {
    setFilterFontes(prev => {
      const next = new Set(prev);
      next.has(fonte) ? next.delete(fonte) : next.add(fonte);
      return next;
    });
  };

  const clearFilters = () => {
    setFilterExecutor("");
    setFilterCompromisso("");
    setFilterDataInicio("");
    setFilterDataFim("");
    setFilterSituacao("Todos");
    setFilterCliente("");
    setFilterFontes(new Set());
    setBusca("");
  };

  const openNew = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };
  const openEdit = (item: AgendaGeral) => { setEditing(item); setForm({ ...item, linkReuniao: item.linkReuniao ?? "" }); setModalOpen(true); };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/v1/administrativo/agenda-geral/${editing.id}`, form);
        showToast("success", "Atualizado com sucesso");
      } else {
        await api.post("/v1/administrativo/agenda-geral", form);
        showToast("success", "Criado com sucesso");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: number) => {
    askConfirm({
      message: "Confirmar exclusão?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/agenda-geral/${id}`);
            showToast("success", "Excluído com sucesso");
            load();
          } catch {
            showToast("error", "Erro ao excluir");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleDeleteSelected = () => {
    if (selectedIds.size === 0) return;
    askConfirm({
      message: `Excluir ${selectedIds.size} registro(s) selecionado(s)?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            for (const id of Array.from(selectedIds)) {
              await api.delete(`/v1/administrativo/agenda-geral/${id}`);
            }
            showToast("success", "Registros excluídos");
            setSelectedIds(new Set());
            load();
          } catch {
            showToast("error", "Erro ao excluir registros");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const setField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(p => ({ ...p, [key]: value }));
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Agenda Geral</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex gap-2">
          {pode.canDelete && <button
            onClick={handleDeleteSelected}
            disabled={selectedIds.size === 0}
            className="flex items-center gap-2 px-4 py-2 border border-red-200 dark:border-red-700 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-40 disabled:cursor-not-allowed transition text-sm font-medium"
          >
            <Trash2 size={16} /> Excluir marcados
          </button>}
          <button onClick={() => setShowFilters(v => !v)} className={btnSecondaryCls}>
            <Filter size={16} /> Filtrar
          </button>
          <button onClick={clearFilters} className={btnSecondaryCls}>
            <Eraser size={16} /> Apagar Filtros
          </button>
          {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}>
            <Plus size={16} /> Novo
          </button>}
        </div>
      </div>

      {showFilters && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label htmlFor="agenda-geral-executor" className={labelCls}>Executor</label>
              <input id="agenda-geral-executor" value={filterExecutor} onChange={e => setFilterExecutor(e.target.value)} className={inputCls} placeholder="Executor..." />
            </div>
            <div>
              <label htmlFor="agenda-geral-compromisso" className={labelCls}>Compromisso</label>
              <input id="agenda-geral-compromisso" value={filterCompromisso} onChange={e => setFilterCompromisso(e.target.value)} className={inputCls} placeholder="Compromisso..." />
            </div>
            <div>
              <label htmlFor="agenda-geral-periodo-inicio" className={labelCls}>Período início</label>
              <DateInput id="agenda-geral-periodo-inicio" value={filterDataInicio} onChange={e => setFilterDataInicio(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="agenda-geral-periodo-fim" className={labelCls}>Período fim</label>
              <DateInput id="agenda-geral-periodo-fim" value={filterDataFim} onChange={e => setFilterDataFim(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="agenda-geral-cliente" className={labelCls}>Cliente</label>
              <input id="agenda-geral-cliente" value={filterCliente} onChange={e => setFilterCliente(e.target.value)} className={inputCls} placeholder="Cliente..." />
            </div>
          </div>
          <div className="flex flex-wrap gap-6">
            <div>
              <label className={labelCls}>Situação</label>
              <div className="flex gap-4 mt-1">
                {["Todos", "Confirmados", "Não confirmados"].map(op => (
                  <label key={op} className={checkLabelCls}>
                    <input type="radio" name="situacaoGeral" value={op} checked={filterSituacao === op} onChange={() => setFilterSituacao(op)} className={radioCls} />
                    {op}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className={labelCls}>Fontes</label>
              <div className="flex gap-4 mt-1">
                {FONTES_OPCOES.map(f => (
                  <label key={f} className={checkLabelCls}>
                    <input type="checkbox" checked={filterFontes.has(f)} onChange={() => toggleFonte(f)} className={checkboxCls} />
                    {f}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={busca}
          onChange={e => setBusca(e.target.value)}
          placeholder="Buscar por executor, compromisso, cliente..."
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      <div className={tableCardCls}>
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-700">
            <tr>
              <th className={thCls}>
                <input type="checkbox" className={checkboxCls} checked={paginatedItems.length > 0 && selectedIds.size === paginatedItems.length} onChange={toggleSelectAll} />
              </th>
              <th className={thCls}>Data</th>
              <th className={thCls}>Início</th>
              <th className={thCls}>Fim</th>
              <th className={thCls}>Executor</th>
              <th className={thCls}>Compromisso</th>
              <th className={thCls}>Cliente</th>
              <th className={thCls}>Detalhamento</th>
              <th className={thCls}>Fonte</th>
              <th className={thIdCls}>Id</th>
              <th className={thAcoesCls}>Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <EsqueletoTabela comoLinhas colunas={11} />
            ) : erroCarga ? (
              <ErroCarregamento comoLinha colunas={11} aoTentarDeNovo={() => load()} />
            ) : paginatedItems.length === 0 ? (
              <ListaVazia comoLinha colunas={11} titulo="Nenhum compromisso na agenda" acao={{ rotulo: "Cadastrar compromisso", aoClicar: openNew }} filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
            ) : paginatedItems.map(item => (
              <tr key={item.id} className={trRowCls}>
                <td className={tdCls}>
                  <input type="checkbox" className={checkboxCls} checked={selectedIds.has(item.id)} onChange={() => toggleSelect(item.id)} />
                </td>
                <td className={tdCls}>{fmtDate(item.data)}</td>
                <td className={tdCls}>{item.horaInicio}</td>
                <td className={tdCls}>{item.horaFim}</td>
                <td className={tdCls}>{item.executor}</td>
                <td className={tdCls}>{item.compromisso}</td>
                <td className={tdCls}>{item.clienteNome}</td>
                <td className={tdCls} style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis" }}>{item.detalhamento}</td>
                <td className={tdCls}>{item.fonte}</td>
                <td className={tdIdCls}><IdBadge id={item.id} /></td>
                <td className={tdAcoesCls}>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={14} /></button>
                    {pode.canDelete && <button onClick={() => handleDelete(item.id)} className={iconBtnCls} title="Excluir"><Trash2 size={14} /></button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />

      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      {modalOpen && (
        <Janela aoFechar={() => setModalOpen(false)} className={modalOverlayCls} onClick={e => e.target === e.currentTarget && setModalOpen(false)}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar" : "Nova"} Agenda Geral</h2>
              <button aria-label="Fechar" onClick={() => setModalOpen(false)} className={iconBtnCls}><X size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div>
                <label htmlFor="agenda-geral-cliente-2" className={labelCls}>Cliente</label>
                <input id="agenda-geral-cliente-2" value={form.clienteNome} onChange={e => setField("clienteNome", e.target.value)} className={inputCls} placeholder="Nome do cliente" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="agenda-geral-data" className={labelCls}>Data</label>
                  <DateInput id="agenda-geral-data" value={form.data} onChange={e => setField("data", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="agenda-geral-cor" className={labelCls}>Cor</label>
                  <select id="agenda-geral-cor" value={form.cor} onChange={e => setField("cor", e.target.value)} className={selectCls}>
                    {CORES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="agenda-geral-hora-inicio" className={labelCls}>Hora Início</label>
                  <input id="agenda-geral-hora-inicio" type="time" value={form.horaInicio} onChange={e => setField("horaInicio", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="agenda-geral-hora-fim" className={labelCls}>Hora Fim</label>
                  <input id="agenda-geral-hora-fim" type="time" value={form.horaFim} onChange={e => setField("horaFim", e.target.value)} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Opção</label>
                <div className="flex gap-4 mt-1">
                  {["Virtual", "Presencial"].map(op => (
                    <label key={op} className={checkLabelCls}>
                      <input type="radio" name="opcaoGeral" value={op} checked={form.fonte === op} onChange={() => setField("fonte", op)} className={radioCls} />
                      {op}
                    </label>
                  ))}
                </div>
              </div>
              {form.fonte === "Virtual" && (
                <LinkReuniaoCampo
                  id="agenda-geral-link-reuniao"
                  valor={form.linkReuniao ?? ""}
                  aoMudar={(link) => setField("linkReuniao", link)}
                  reuniao={{ topico: [form.compromisso, form.clienteNome].filter(Boolean).join(" — "), data: form.data, horaInicio: form.horaInicio, horaFim: form.horaFim }}
                />
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="agenda-geral-executor-2" className={labelCls}>Executor</label>
                  <input id="agenda-geral-executor-2" value={form.executor} onChange={e => setField("executor", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="agenda-geral-local" className={labelCls}>Local</label>
                  <input id="agenda-geral-local" value={form.local} onChange={e => setField("local", e.target.value)} className={inputCls} />
                </div>
              </div>
              <div>
                <label htmlFor="agenda-geral-detalhamento" className={labelCls}>Detalhamento</label>
                <textarea id="agenda-geral-detalhamento" value={form.detalhamento} onChange={e => setField("detalhamento", e.target.value)} className={textareaCls} />
              </div>
            </div>
            <div className={modalFooterCls}>
              <button onClick={() => setModalOpen(false)} className={btnSecondaryCls}>Cancelar</button>
              {(editing ? pode.canEdit : pode.canCreate) && <button onClick={handleSave} disabled={saving} className={btnPrimaryCls}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
};

export default AgendaGeralPage;
