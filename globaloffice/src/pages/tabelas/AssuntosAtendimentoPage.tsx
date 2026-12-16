import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Plus, Pencil, Trash2, Loader2, List, X, Search, Check } from "lucide-react";
import { iconBtnCls, inputCls, labelCls, selectCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls } from "../../styles/form";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { IdBadge } from "../../components/common/IdBadge";
import { Pagination } from "../../components/common/Pagination";
import { Toast } from "../../components/common/Toast";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { usePermissionDaRota } from "../../hooks/usePermission";

interface SimpleItem {
  id: number;
  descricao: string;
  parentId?: number | null;
}

const AssuntosAtendimentoPage: React.FC = () => {
  const pode = usePermissionDaRota();
  const inputRef = useRef<HTMLInputElement>(null);
  const [especialidades, setEspecialidades] = useState<SimpleItem[]>([]);
  const [items, setItems] = useState<SimpleItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [editingItem, setEditingItem] = useState<SimpleItem | null>(null);
  const [descricao, setDescricao] = useState("");
  const [especialidadeId, setEspecialidadeId] = useState<number | "">("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const { toast, showToast } = useToast();
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; item: SimpleItem | null }>({
    open: false,
    item: null,
  });

  const loadEspecialidades = useCallback(async () => {
    try {
      const res = await api.get("/v1/tabelas/especialidades-advogados");
      const data = res.data;
      setEspecialidades(Array.isArray(data) ? data : data.data || []);
    } catch {
      setEspecialidades([]);
    }
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/tabelas/assuntos-atendimento");
      const data = res.data;
      setItems(Array.isArray(data) ? data : data.data || []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadEspecialidades(); }, [loadEspecialidades]);
  useEffect(() => { load(); }, [load]);

  const getEspecialidadeLabel = (id?: number | null) => {
    if (!id) return "—";
    return especialidades.find((e) => e.id === id)?.descricao ?? "—";
  };

  const itemsFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (i) =>
        String(i.id).includes(q) ||
        i.descricao.toLowerCase().includes(q) ||
        getEspecialidadeLabel(i.parentId).toLowerCase().includes(q)
    );
  }, [items, busca, especialidades]);

  const ordem = useOrdenacao(itemsFiltrados);
  const { page, totalPages, paginatedItems, total, pageSize, setPage } = usePagination(ordem.itens, undefined, { naUrl: true });

  const startEdit = (item: SimpleItem) => {
    setEditingItem(item);
    setDescricao(item.descricao);
    setEspecialidadeId(item.parentId ?? "");
    setFormError("");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const cancelEdit = () => {
    setEditingItem(null);
    setDescricao("");
    setEspecialidadeId("");
    setFormError("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const desc = descricao.trim();
    if (!desc) { setFormError("Descrição é obrigatória."); inputRef.current?.focus(); return; }
    if (!especialidadeId) { setFormError("Selecione uma especialidade."); return; }
    setSaving(true);
    setFormError("");
    try {
      const payload = { descricao: desc, parentId: Number(especialidadeId) };
      if (editingItem) {
        await api.put(`/v1/tabelas/assuntos-atendimento/${editingItem.id}`, payload);
        showToast("success", "Registro alterado com sucesso!");
      } else {
        await api.post("/v1/tabelas/assuntos-atendimento", payload);
        showToast("success", "Registro cadastrado com sucesso!");
      }
      setEditingItem(null);
      setDescricao("");
      setEspecialidadeId("");
      load();
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Erro ao salvar. Tente novamente.";
      const msgStr = Array.isArray(msg) ? msg.join(", ") : msg;
      setFormError(msgStr);
      showToast("error", msgStr);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: SimpleItem) => setConfirmDialog({ open: true, item });

  const confirmDelete = async () => {
    const item = confirmDialog.item;
    // A janela só fecha no fim, mostrando o andamento enquanto grava.
    try {
      if (!item) return;
      try {
        await api.delete(`/v1/tabelas/assuntos-atendimento/${item.id}`);
        if (editingItem?.id === item.id) cancelEdit();
        load();
        showToast("success", `"${item.descricao}" excluído com sucesso!`);
      } catch {
        showToast("error", "Erro ao excluir. Tente novamente.");
      }
    } finally {
      setConfirmDialog({ open: false, item: null });
    }
  };

  const isEditing = !!editingItem;

  return (
    <div>
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={confirmDialog.open}
        message={`Tem certeza que deseja excluir "${confirmDialog.item?.descricao}"? Esta ação não pode ser desfeita.`}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDialog({ open: false, item: null })}
      />

      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Assuntos do Atendimento</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          {items.length} {items.length === 1 ? "registro" : "registros"} cadastrados
        </p>
      </div>

      {/* Formulário inline */}
      {(pode.canCreate || isEditing) && <form onSubmit={handleSave} className="mb-5">
        {isEditing && (
          <p className="text-xs text-brand-600 dark:text-brand-400 mb-1.5 font-medium">
            Editando: <span className="font-semibold">#{editingItem.id}</span>
          </p>
        )}
        <div className="flex gap-2 items-end">
          {/* Select Especialidade */}
          <div className="w-1/4">
            <label htmlFor="assuntos-atendimento-especialidade" className={labelCls}>Especialidade</label>
            <select id="assuntos-atendimento-especialidade"
              value={especialidadeId}
              onChange={(e) => { setEspecialidadeId(e.target.value ? Number(e.target.value) : ""); setFormError(""); }}
              className={selectCls}
              disabled={saving}
            >
              <option value="">-- Selecionar --</option>
              {especialidades.map((esp) => (
                <option key={esp.id} value={esp.id}>{esp.descricao}</option>
              ))}
            </select>
          </div>

          {/* Input Assunto */}
          <div className="w-1/4">
            <label htmlFor="assuntos-atendimento-assunto" className={labelCls}>Assunto</label>
            <input id="assuntos-atendimento-assunto"
              ref={inputRef}
              value={descricao}
              onChange={(e) => { setDescricao(e.target.value); setFormError(""); }}
              placeholder={isEditing ? "Editar assunto..." : "Digite o novo assunto..."}
              className={`${inputCls} ${isEditing ? "border-brand-400 ring-1 ring-brand-400 dark:border-brand-500 dark:ring-brand-500" : ""}`}
              disabled={saving}
            />
          </div>

          <button
            type="submit"
            disabled={saving || !descricao.trim() || !especialidadeId}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-lg transition text-xs font-medium whitespace-nowrap"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : isEditing ? <Check size={13} /> : <Plus size={13} />}
            {isEditing ? "Gravar" : "Adicionar"}
          </button>

          {isEditing && (
            <button
              type="button"
              onClick={cancelEdit}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition text-xs font-medium whitespace-nowrap"
            >
              <X size={13} />
              Cancelar
            </button>
          )}
        </div>
        {formError && <p className="text-xs text-red-500 mt-1.5">{formError}</p>}
      </form>}

      {/* Busca */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      {/* Tabela */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <EsqueletoTabela colunas={4} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<List size={36} strokeWidth={1.5} />} titulo="Nenhum registro ainda" descricao={pode.canCreate ? "Use os campos acima para adicionar o primeiro assunto" : undefined} acao={pode.canCreate ? { rotulo: "Cadastrar assunto", aoClicar: () => inputRef.current?.focus() } : undefined} />
        ) : itemsFiltrados.length === 0 ? (
          <ListaVazia filtro={{ termo: busca, aoLimpar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Especialidade</th>
                  <ThOrdenavel ordem={ordem} campo="descricao" className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Assunto</ThOrdenavel>
                  <th className={thIdCls}>
                    ID
                  </th>
                  <th className={thAcoesCls}>
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((item) => {
                  const selected = editingItem?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={`transition ${selected ? "bg-brand-50 dark:bg-brand-900/20" : "hover:bg-gray-50 dark:hover:bg-gray-700/50"}`}
                    >
                      <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">
                        {getEspecialidadeLabel(item.parentId)}
                      </td>
                      <td className={`px-3 py-3 text-sm font-medium ${selected ? "text-brand-700 dark:text-brand-300" : "text-gray-800 dark:text-white"}`}>
                        {item.descricao}
                        {selected && <span className="ml-2 text-xs text-brand-500">← editando</span>}
                      </td>
                      <td className={tdIdCls}>
                        <IdBadge id={item.id} />
                      </td>
                      <td className={tdAcoesCls}>
                        <div className="flex items-center justify-end gap-2">
                          {pode.canEdit && <button
                            onClick={() => (selected ? cancelEdit() : startEdit(item))}
                            className={`p-1.5 rounded-lg transition ${selected ? "text-brand-500 bg-brand-50 dark:bg-brand-900/30" : "text-gray-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20"}`}
                            title={selected ? "Cancelar edição" : "Editar"}
                          >
                            {selected ? <X size={15} /> : <Pencil size={15} />}
                          </button>}
                          {pode.canDelete && <button
                            onClick={() => handleDelete(item)}
                            className={iconBtnCls}
                            title="Excluir"
                          >
                            <Trash2 size={15} />
                          </button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
  );
};

export default AssuntosAtendimentoPage;
