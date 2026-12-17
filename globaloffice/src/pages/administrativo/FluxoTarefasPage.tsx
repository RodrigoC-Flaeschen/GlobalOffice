/*
 * FluxoTarefasPage — Fluxo de Tarefas
 * CRUD completo com modal contendo abas: Identificação do Fluxo | Tarefas Vinculadas.
 */

import { useState, useEffect, useMemo, useCallback } from "react";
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
  iconBtnCls, modalOverlayCls, modalBoxCls,
  modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls,
  tabActiveCls, tabCls, tabBarCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
} from "../../styles/form";
import { Plus, Pencil, Trash2, Loader2, Search, X } from "lucide-react";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { MensagemCampo } from "../../components/ui/MensagemCampo";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { usePermission } from "../../hooks/usePermission";
import { ComCadastroRapido } from "../../components/common/CadastroRapidoTabela";
import { comTextoNovo } from "../../components/common/cadastroRapido";

interface TarefaVinculada {
  localId: number;
  tarefa: string;
  assunto: string;
  executor: string;
  setor: string;
  prazoDesejavel: string;
  prazoFinal: string;
  objetoDemanda: string;
}

interface FluxoTarefa {
  id: number;
  titulo: string;
  classificacao: string;
  materia: string;
  gestor: string;
  tarefasVinculadas?: TarefaVinculada[];
}

const emptyForm = { titulo: "", classificacao: "", materia: "", gestor: "" };
const emptyTarefaForm = {
  tarefa: "", assunto: "", executor: "", setor: "",
  prazoDesejavel: "", prazoFinal: "", objetoDemanda: "",
};

export default function FluxoTarefasPage() {
  const pode = usePermission("fluxo-tarefas");
  const [items, setItems] = useState<FluxoTarefa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useEstadoNaUrl<string>("busca", "");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FluxoTarefa | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [activeTab, setActiveTab] = useState("Identificação do Fluxo");
  const [tarefasVinculadas, setTarefasVinculadas] = useState<TarefaVinculada[]>([]);
  const [tarefaForm, setTarefaForm] = useState(emptyTarefaForm);
  const [nextLocalId, setNextLocalId] = useState(1);
  const [editingTarefaId, setEditingTarefaId] = useState<number | null>(null);
  const [optsMateria, setOptsMateria] = useState<string[]>([]);
  const [optsGestor, setOptsGestor] = useState<string[]>([]);
  const [optsTipoTarefa, setOptsTipoTarefa] = useState<string[]>([]);
  const [optsAssunto, setOptsAssunto] = useState<string[]>([]);
  const [optsSetor, setOptsSetor] = useState<string[]>([]);
  const [optsClassificacao, setOptsClassificacao] = useState<string[]>([]);
  const { toast, showToast } = useToast();
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const pick = (res: { data: unknown }, field: string): string[] => {
    const outer = (res.data as { data?: unknown })?.data ?? res.data;
    const d = Array.isArray(outer) ? outer : ((outer as { data?: unknown })?.data ?? outer);
    return (Array.isArray(d) ? d : []).map((x: Record<string, string>) => x[field]).filter(Boolean).sort() as string[];
  };

  const loadData = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api.get("/v1/administrativo/fluxos-tarefas")
      .then((r) => setItems(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadData();
    api.get("/v1/tabelas/materias").then((r) => setOptsMateria(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/tipos-tarefa").then((r) => setOptsTipoTarefa(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/assuntos-tarefas").then((r) => setOptsAssunto(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/estrutura-organizacional").then((r) => setOptsSetor(pick(r, "setor"))).catch(() => {});
    api.get("/v1/users?page=1&limit=100").then((r) => setOptsGestor(pick(r, "nome"))).catch(() => {});
    api.get("/v1/tabelas/class-tarefas").then((r) => setOptsClassificacao(pick(r, "descricao"))).catch(() => {});
  }, [loadData]);


  const filtered = useMemo(() =>
    items.filter((i) => {
      if (!search) return true;
      const q = search.toLowerCase();
      const campos = [i.titulo, i.classificacao, i.materia, i.gestor].join(" ").toLowerCase();
      return campos.includes(q);
    }),
    [items, search]
  );

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setTarefasVinculadas([]);
    setTarefaForm(emptyTarefaForm);
    setNextLocalId(1);
    setActiveTab("Identificação do Fluxo");
    campos.limparTodos(); setModalOpen(true);
  };

  const openEdit = async (item: FluxoTarefa) => {
    setEditing(item);
    setForm({ titulo: item.titulo, classificacao: item.classificacao, materia: item.materia, gestor: item.gestor });
    setTarefasVinculadas([]);
    setTarefaForm(emptyTarefaForm);
    setEditingTarefaId(null);
    setActiveTab("Identificação do Fluxo");
    campos.limparTodos(); setModalOpen(true);
    try {
      const res = await api.get(`/v1/administrativo/fluxos-tarefas/${item.id}`);
      const full: FluxoTarefa = res.data?.data ?? res.data;
      const tv = (full.tarefasVinculadas ?? []).map((t, i) => ({ ...t, localId: i + 1 }));
      setTarefasVinculadas(tv);
      setNextLocalId(tv.length + 1);
    } catch {
      // mantém tarefas vazias se endpoint não retornar dados completos
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setTarefasVinculadas([]);
    setTarefaForm(emptyTarefaForm);
  };

  const handleSave = async () => {
    if (!form.titulo.trim()) { campos.marcar("titulo", "Informe o título do fluxo."); return; }
    setSaving(true);
    const payload = { ...form, tarefasVinculadas };
    try {
      if (editing) {
        await api.put(`/v1/administrativo/fluxos-tarefas/${editing.id}`, payload);
        showToast("success", "Fluxo atualizado");
      } else {
        await api.post("/v1/administrativo/fluxos-tarefas", payload);
        showToast("success", "Fluxo criado");
      }
      closeModal();
      loadData();
    } catch {
      showToast("error", "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const handleAddTarefa = () => {
    if (!tarefaForm.tarefa) { showToast("error", "Selecione uma tarefa"); return; }
    if (editingTarefaId !== null) {
      setTarefasVinculadas((prev) =>
        prev.map((t) => t.localId === editingTarefaId ? { ...tarefaForm, localId: editingTarefaId } : t)
      );
      setEditingTarefaId(null);
    } else {
      setTarefasVinculadas((prev) => [...prev, { ...tarefaForm, localId: nextLocalId }]);
      setNextLocalId((n) => n + 1);
    }
    setTarefaForm(emptyTarefaForm);
  };

  const handleEditTarefa = (t: TarefaVinculada) => {
    setTarefaForm({
      tarefa: t.tarefa, assunto: t.assunto, executor: t.executor, setor: t.setor,
      prazoDesejavel: t.prazoDesejavel, prazoFinal: t.prazoFinal, objetoDemanda: t.objetoDemanda,
    });
    setEditingTarefaId(t.localId);
  };

  const handleCancelEditTarefa = () => {
    setTarefaForm(emptyTarefaForm);
    setEditingTarefaId(null);
  };

  const handleRemoveTarefa = (localId: number) => {
    setTarefasVinculadas((prev) => prev.filter((t) => t.localId !== localId));
    if (editingTarefaId === localId) { setTarefaForm(emptyTarefaForm); setEditingTarefaId(null); }
  };

  const handleDelete = useCallback((id: number) => {
    askConfirm({
      message: "Deseja excluir este fluxo?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/fluxos-tarefas/${id}`);
            setItems((prev) => prev.filter((i) => i.id !== id));
            showToast("success", "Fluxo excluído");
          } catch {
            showToast("error", "Erro ao excluir");
          }
        } finally {
          closeDialog();
        }
      },
    });
  }, [showToast, askConfirm, closeDialog]);

  const setF = (k: keyof typeof emptyForm, v: string) => setForm((p) => ({ ...p, [k]: v }));
  const setTF = (k: keyof typeof emptyTarefaForm, v: string) => setTarefaForm((p) => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Fluxo de Tarefas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      {/* Search */}
      <div className="relative">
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
                <ThOrdenavel ordem={ordem} campo="titulo" className={thCls}>Título do Fluxo</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="classificacao" className={thCls}>Classificação</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="materia" className={thCls}>Matéria</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="gestor" className={thCls}>Gestor</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={6} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={6} aoTentarDeNovo={() => loadData()} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={6} titulo="Nenhum fluxo de tarefas cadastrado" acao={{ rotulo: "Cadastrar fluxo", aoClicar: openNew }} filtro={search.trim() ? { termo: search, aoLimpar: () => setSearch("") } : undefined} />
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={tdCls}>{item.titulo}</td>
                    <td className={tdCls}>{item.classificacao}</td>
                    <td className={tdCls}>{item.materia}</td>
                    <td className={tdCls}>{item.gestor}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        <button className={iconBtnCls} title="Editar" onClick={() => openEdit(item)}><Pencil size={14} /></button>
                        {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => handleDelete(item.id)}><Trash2 size={14} /></button>}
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

      {/* Modal */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className={`${modalBoxCls} max-w-5xl`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Fluxo de Tarefas" : "Novo Fluxo de Tarefas"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>

            <div className={tabBarCls}>
              {["Identificação do Fluxo", "Tarefas Vinculadas"].map((tab) => (
                <button key={tab} className={activeTab === tab ? tabActiveCls : tabCls} onClick={() => setActiveTab(tab)}>
                  {tab}
                  {tab === "Tarefas Vinculadas" && tarefasVinculadas.length > 0 && (
                    <span className="ml-1.5 text-xs bg-brand-100 text-brand-700 rounded-full px-1.5 py-0.5">
                      {tarefasVinculadas.length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto max-h-[60vh]">
              {activeTab === "Identificação do Fluxo" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <label htmlFor="fluxo-tarefas-titulo" className={labelCls}>Título <span className="text-red-500">*</span></label>
                    <input id="fluxo-tarefas-titulo" {...campos.props("titulo")} className={campos.cls("titulo", inputCls)} value={form.titulo} onChange={(e) => setF("titulo", e.target.value)} placeholder="Título do fluxo" />
                    <MensagemCampo campos={campos} nome="titulo" />
                  </div>
                  <div>
                    <label htmlFor="fluxo-tarefas-classificacao" className={labelCls}>Classificação</label>
                    <ComCadastroRapido tipo="class-tarefas" nomeItem="classificação de tarefa" aoCriar={(i) => { setOptsClassificacao((l) => comTextoNovo(l, i.descricao)); setF("classificacao", i.descricao); }}>
                      <select id="fluxo-tarefas-classificacao" className={selectCls} value={form.classificacao} onChange={(e) => setF("classificacao", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {optsClassificacao.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div>
                    <label htmlFor="fluxo-tarefas-materia" className={labelCls}>Matéria</label>
                    <ComCadastroRapido tipo="materias" nomeItem="matéria" aoCriar={(i) => { setOptsMateria((l) => comTextoNovo(l, i.descricao)); setF("materia", i.descricao); }}>
                      <select id="fluxo-tarefas-materia" className={selectCls} value={form.materia} onChange={(e) => setF("materia", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {optsMateria.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div>
                    <label htmlFor="fluxo-tarefas-gestor" className={labelCls}>Gestor</label>
                    <select id="fluxo-tarefas-gestor" className={selectCls} value={form.gestor} onChange={(e) => setF("gestor", e.target.value)}>
                      <option value="">-- Selecione --</option>
                      {optsGestor.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Formulário para adicionar tarefa */}
                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                      {editingTarefaId !== null ? "Editando Tarefa" : "Adicionar Tarefa"}
                    </p>

                    {/* Linha 1: 4 selects + 2 prazos */}
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                      <div>
                        <label htmlFor="fluxo-tarefas-tarefa" className={labelCls}>Tarefa</label>
                        <ComCadastroRapido tipo="tipos-tarefa" nomeItem="tipo de tarefa" aoCriar={(i) => { setOptsTipoTarefa((l) => comTextoNovo(l, i.descricao)); setTF("tarefa", i.descricao); }}>
                          <select id="fluxo-tarefas-tarefa" className={selectCls} value={tarefaForm.tarefa} onChange={(e) => setTF("tarefa", e.target.value)}>
                            <option value="">-- Selecione --</option>
                            {optsTipoTarefa.map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </ComCadastroRapido>
                      </div>
                      <div>
                        <label htmlFor="fluxo-tarefas-assunto" className={labelCls}>Assunto</label>
                        <ComCadastroRapido tipo="assuntos-tarefas" nomeItem="assunto de tarefa" aoCriar={(i) => { setOptsAssunto((l) => comTextoNovo(l, i.descricao)); setTF("assunto", i.descricao); }}>
                          <select id="fluxo-tarefas-assunto" className={selectCls} value={tarefaForm.assunto} onChange={(e) => setTF("assunto", e.target.value)}>
                            <option value="">-- Selecione --</option>
                            {optsAssunto.map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </ComCadastroRapido>
                      </div>
                      <div>
                        <label htmlFor="fluxo-tarefas-executor" className={labelCls}>Executor</label>
                        <select id="fluxo-tarefas-executor" className={selectCls} value={tarefaForm.executor} onChange={(e) => setTF("executor", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {optsGestor.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="fluxo-tarefas-setor" className={labelCls}>Setor</label>
                        <select id="fluxo-tarefas-setor" className={selectCls} value={tarefaForm.setor} onChange={(e) => setTF("setor", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {optsSetor.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="fluxo-tarefas-prazo-desejavel-dias" className={labelCls + " whitespace-nowrap"}>Prazo Desejável (dias)</label>
                        <input id="fluxo-tarefas-prazo-desejavel-dias" type="number" min="0" className={inputCls} value={tarefaForm.prazoDesejavel} onChange={(e) => setTF("prazoDesejavel", e.target.value)} placeholder="0" />
                      </div>
                      <div>
                        <label htmlFor="fluxo-tarefas-prazo-final-dias" className={labelCls + " whitespace-nowrap"}>Prazo Final (dias)</label>
                        <input id="fluxo-tarefas-prazo-final-dias" type="number" min="0" className={inputCls} value={tarefaForm.prazoFinal} onChange={(e) => setTF("prazoFinal", e.target.value)} placeholder="0" />
                      </div>
                    </div>

                    {/* Linha 3: objeto da demanda */}
                    <div>
                      <label htmlFor="fluxo-tarefas-objeto-da-demanda" className={labelCls}>Objeto da Demanda</label>
                      <textarea id="fluxo-tarefas-objeto-da-demanda"
                        rows={3}
                        value={tarefaForm.objetoDemanda}
                        onChange={(e) => setTF("objetoDemanda", e.target.value)}
                        className={textareaCls}
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      {editingTarefaId !== null && (
                        <button onClick={handleCancelEditTarefa} className={btnSecondaryCls}>
                          Cancelar
                        </button>
                      )}
                      <button onClick={handleAddTarefa} className={btnPrimaryCls}>
                        <Plus size={14} /> {editingTarefaId !== null ? "Gravar" : "Adicionar"}
                      </button>
                    </div>
                  </div>

                  {/* Grid de tarefas adicionadas */}
                  {tarefasVinculadas.length > 0 ? (
                    <div className={tableCardCls}>
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead className="bg-gray-50 dark:bg-gray-700">
                            <tr>
                              <th className={thCls}>Tarefa</th>
                              <th className={thCls}>Assunto</th>
                              <th className={thCls}>Executor</th>
                              <th className={thCls}>Setor</th>
                              <th className={thCls}>P. Desejável</th>
                              <th className={thCls}>P. Final</th>
                              <th className={thCls}>Objeto</th>
                              <th className={thAcoesCls}>Ações</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                            {tarefasVinculadas.map((t) => (
                              <tr key={t.localId} className={trRowCls}>
                                <td className={tdCls}>{t.tarefa || "—"}</td>
                                <td className={tdCls}>{t.assunto || "—"}</td>
                                <td className={tdCls}>{t.executor || "—"}</td>
                                <td className={tdCls}>{t.setor || "—"}</td>
                                <td className={tdCls}>{t.prazoDesejavel || "—"}</td>
                                <td className={tdCls}>{t.prazoFinal || "—"}</td>
                                <td className={tdCls}>{t.objetoDemanda || "—"}</td>
                                <td className={tdAcoesCls}>
                                  <div className="flex items-center gap-1">
                                    <button className={iconBtnCls} title="Editar" onClick={() => handleEditTarefa(t)}>
                                      <Pencil size={14} />
                                    </button>
                                    <button className={iconBtnCls} title="Remover" onClick={() => handleRemoveTarefa(t.localId)}>
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-sm text-gray-400 py-8 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
                      Nenhuma tarefa adicionada. Use o formulário acima para incluir tarefas.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className={modalFooterCls}>
              <button onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
              {(editing ? pode.canEdit : pode.canCreate) && <button onClick={handleSave} disabled={saving} className={btnPrimaryCls}>
                {saving && <Loader2 size={14} className="animate-spin" />} Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
