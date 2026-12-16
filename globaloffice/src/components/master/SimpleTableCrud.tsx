/*
 * SimpleTableCrud — CRUD inline para tabelas com campo único
 * O campo de adicionar/editar fica sempre visível no topo, sem modal.
 * Editar um item preenche o campo e destaca a linha selecionada.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Plus, Pencil, Trash2, Loader2, List, X, Search, Check } from "lucide-react";
import { inputCls, labelCls } from '../../styles/form';
import { api } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { usePagination } from '../../hooks/usePagination';
import { IdBadge } from '../common/IdBadge';
import { Pagination } from '../common/Pagination';
import { Toast } from '../common/Toast';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ListaVazia } from '../ui/ListaVazia';
import { MensagemCampo } from '../ui/MensagemCampo';
import { campoComErroCls } from '../../hooks/useErrosCampos';
import { cn } from '../../utils';
import { EsqueletoTabela } from "../ui/Esqueleto";
import { ErroCarregamento } from "../ui/ErroCarregamento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { usePermissionDaRota } from "../../hooks/usePermission";

interface SimpleItem {
  id: number | string;
  descricao: string;
}

interface Props {
  title: string;
  apiPath: string;
  itemLabel: string;
  feminine?: boolean;
}

export const SimpleTableCrud: React.FC<Props> = ({ title, apiPath, itemLabel, feminine = false }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const pode = usePermissionDaRota();
  const [items, setItems] = useState<SimpleItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [editingItem, setEditingItem] = useState<SimpleItem | null>(null);
  const [descricao, setDescricao] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const { toast, showToast } = useToast();
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; item: SimpleItem | null }>({ open: false, item: null });

  const itemsFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(i =>
      String(i.id).includes(q) || i.descricao.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(itemsFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const load = useCallback(async () => {
    setIsLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get(apiPath);
      const data = res.data;
      setItems(Array.isArray(data) ? data : data.data || []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setIsLoading(false);
    }
  }, [apiPath]);

  useEffect(() => { load(); }, [load]);

  const startEdit = (item: SimpleItem) => {
    setEditingItem(item);
    setDescricao(item.descricao);
    setFormError("");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const cancelEdit = () => {
    setEditingItem(null);
    setDescricao("");
    setFormError("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const desc = descricao.trim();
    if (!desc) {
      setFormError("Descrição é obrigatória.");
      inputRef.current?.focus();
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      if (editingItem) {
        await api.put(`${apiPath}/${editingItem.id}`, { descricao: desc });
        showToast('success', 'Registro alterado com sucesso!');
      } else {
        await api.post(apiPath, { descricao: desc });
        showToast('success', 'Registro cadastrado com sucesso!');
      }
      setEditingItem(null);
      setDescricao("");
      load();
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Erro ao salvar. Tente novamente.";
      const msgStr = Array.isArray(msg) ? msg.join(", ") : msg;
      setFormError(msgStr);
      showToast('error', msgStr);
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
        await api.delete(`${apiPath}/${item.id}`);
        if (editingItem?.id === item.id) cancelEdit();
        load();
        showToast('success', `"${item.descricao}" excluído com sucesso!`);
      } catch {
        showToast('error', 'Erro ao excluir. Tente novamente.');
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

      {/* Header */}
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">{title}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          {items.length} {items.length === 1 ? "registro" : "registros"} cadastrados
        </p>
      </div>

      {/* Formulário inline: aparece para incluir ou enquanto altera um item */}
      {(pode.canCreate || isEditing) && (
      <form onSubmit={handleSave} className="mb-5">
        {isEditing && (
          <p className="text-xs text-brand-600 dark:text-brand-400 mb-1.5 font-medium">
            Editando: <span className="font-semibold">#{editingItem.id}</span>
          </p>
        )}
        <div className="flex gap-2 items-end">
          <div className="w-1/3">
            <label htmlFor="simple-table-crud-campo" className={labelCls}>{itemLabel}</label>
            <input id="simple-table-crud-campo"
              ref={inputRef}
              value={descricao}
              onChange={(e) => { setDescricao(e.target.value); setFormError(""); }}
              placeholder={isEditing ? `Editar ${itemLabel.toLowerCase()}...` : `Digite a descrição ${feminine ? "da nova" : "do novo"} ${itemLabel.toLowerCase()}...`}
              className={cn(inputCls, isEditing && "border-brand-400 ring-1 ring-brand-400 dark:border-brand-500 dark:ring-brand-500", formError && campoComErroCls)}
              disabled={saving}
              aria-invalid={formError ? true : undefined}
              aria-describedby={formError ? "erro-campo-descricao" : undefined}
            />
            <MensagemCampo id="erro-campo-descricao" mensagem={formError} />
          </div>

          <button
            type="submit"
            disabled={saving || !descricao.trim()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-lg transition text-xs font-medium whitespace-nowrap"
          >
            {saving
              ? <Loader2 size={13} className="animate-spin" />
              : isEditing ? <Check size={13} /> : <Plus size={13} />
            }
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
      </form>
      )}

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
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia
            icone={<List size={36} strokeWidth={1.5} />}
            titulo={`${feminine ? "Nenhuma" : "Nenhum"} ${itemLabel.toLowerCase()} ${feminine ? "cadastrada" : "cadastrado"}`}
            descricao={pode.canCreate ? `Use o campo acima para adicionar ${feminine ? "a primeira" : "o primeiro"} ${itemLabel.toLowerCase()}.` : undefined}
            acao={pode.canCreate ? { rotulo: `Cadastrar ${itemLabel.toLowerCase()}`, aoClicar: () => inputRef.current?.focus() } : undefined}
          />
        ) : itemsFiltrados.length === 0 ? (
          <ListaVazia
            icone={<Search size={36} strokeWidth={1.5} />}
            titulo={`Nenhum resultado para "${busca}"`}
            descricao="Confira a grafia ou tente outro termo."
            acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca(""), icone: <X size={15} aria-hidden="true" /> }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="descricao" className="text-left px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Descrição</ThOrdenavel>
                  <th className="text-right px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-16 whitespace-nowrap">
                    ID
                  </th>
                  <th className="text-right px-6 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-24 whitespace-nowrap">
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
                      className={`transition ${selected
                        ? "bg-brand-50 dark:bg-brand-900/20"
                        : "hover:bg-gray-50 dark:hover:bg-gray-700/50"
                      }`}
                    >
                      <td className={`px-6 py-4 text-sm font-medium ${selected ? "text-brand-700 dark:text-brand-300" : "text-gray-800 dark:text-white"}`}>
                        {item.descricao}
                        {selected && (
                          <span className="ml-2 text-xs text-brand-500">← editando</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <IdBadge id={item.id} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {pode.canEdit && (
                          <button
                            onClick={() => selected ? cancelEdit() : startEdit(item)}
                            className={`p-1.5 rounded-lg transition ${selected
                              ? "text-brand-500 bg-brand-50 dark:bg-brand-900/30"
                              : "text-gray-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20"
                            }`}
                            title={selected ? "Cancelar edição" : "Editar"}
                          >
                            {selected ? <X size={15} /> : <Pencil size={15} />}
                          </button>
                          )}
                          {pode.canDelete && (
                          <button
                            onClick={() => handleDelete(item)}
                            className="p-1.5 text-gray-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg transition"
                            title="Excluir"
                          >
                            <Trash2 size={15} />
                          </button>
                          )}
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

export default SimpleTableCrud;
