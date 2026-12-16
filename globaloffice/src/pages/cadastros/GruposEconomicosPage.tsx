import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Check, List, Users2, Save } from "lucide-react";
import {
  inputCls, labelCls, iconBtnCls, btnPrimaryCls, btnSecondaryCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  searchInputCls,
} from "../../styles/form";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { usePermission } from "../../hooks/usePermission";

interface GrupoEconomico {
  id: number | string;
  descricao: string;
}

interface Empresa {
  id: number;
  razaoSocial: string;
  fantasia?: string | null;
}

interface Integrante {
  id: number;
  grupoEconomicoId: number;
  grupoEconomicoNome: string | null;
  empresaId: number;
  empresaNome: string | null;
}

const GruposEconomicosPage: React.FC = () => {
  const pode = usePermission("grupos-economicos");
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<GrupoEconomico[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [editingItem, setEditingItem] = useState<GrupoEconomico | null>(null);
  const [descricao, setDescricao] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [integrantesModal, setIntegrantesModal] = useState<GrupoEconomico | null>(null);
  const [integrantes, setIntegrantes] = useState<Integrante[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaId, setEmpresaId] = useState("");
  const [savingIntegrante, setSavingIntegrante] = useState(false);
  const [editingIntegrante, setEditingIntegrante] = useState<Integrante | null>(null);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/tabelas/grupos-economicos");
      const data = res.data;
      setItems(Array.isArray(data) ? data : data.data ?? []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(i =>
      i.descricao.toLowerCase().includes(q) || String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const startEdit = (item: GrupoEconomico) => {
    setEditingItem(item);
    setDescricao(item.descricao);
    setFormError("");
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const cancelEdit = () => { setEditingItem(null); setDescricao(""); setFormError(""); };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const desc = descricao.trim();
    if (!desc) { setFormError("Descrição é obrigatória."); inputRef.current?.focus(); return; }
    setSaving(true); setFormError("");
    try {
      if (editingItem) {
        await api.put(`/v1/tabelas/grupos-economicos/${editingItem.id}`, { descricao: desc });
        showToast("success", "Registro alterado com sucesso!");
      } else {
        await api.post("/v1/tabelas/grupos-economicos", { descricao: desc });
        showToast("success", "Registro cadastrado com sucesso!");
      }
      cancelEdit(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: GrupoEconomico) => {
    askConfirm({
      message: `Excluir grupo econômico "${item.descricao}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/tabelas/grupos-economicos/${item.id}`);
            if (editingItem?.id === item.id) cancelEdit();
            showToast("success", "Excluído com sucesso!");
            load();
          } catch {
            showToast("error", "Erro ao excluir. Tente novamente.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const isEditing = !!editingItem;

  const loadIntegrantes = useCallback(async (grupoId: number | string) => {
    try {
      const res = await api.get(`/v1/cadastros/grupo-economico-integrantes/${grupoId}`);
      const d = res.data?.data ?? res.data ?? [];
      setIntegrantes(Array.isArray(d) ? d : []);
    } catch { setIntegrantes([]); }
  }, []);

  const openIntegrantesModal = (item: GrupoEconomico) => {
    setIntegrantesModal(item);
    setEmpresaId("");
    setEditingIntegrante(null);
    loadIntegrantes(item.id);
    api.get("/v1/empresas").then(r => {
      const d = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      setEmpresas(Array.isArray(d) ? d : []);
    }).catch(() => {});
  };

  const handleGravar = async () => {
    if (!empresaId || !integrantesModal) return;
    const empresa = empresas.find(e => String(e.id) === empresaId);
    setSavingIntegrante(true);
    try {
      if (editingIntegrante) {
        await api.delete(`/v1/cadastros/grupo-economico-integrantes/${editingIntegrante.id}`);
      }
      await api.post("/v1/cadastros/grupo-economico-integrantes", {
        grupoEconomicoId: integrantesModal.id,
        grupoEconomicoNome: integrantesModal.descricao,
        empresaId: Number(empresaId),
        empresaNome: empresa?.razaoSocial || null,
      });
      setEmpresaId("");
      setEditingIntegrante(null);
      loadIntegrantes(integrantesModal.id);
      showToast("success", editingIntegrante ? "Integrante alterado com sucesso!" : "Integrante adicionado com sucesso!");
    } catch (err: any) {
      showToast("error", err?.response?.data?.message ?? "Erro ao salvar integrante.");
    } finally {
      setSavingIntegrante(false);
    }
  };

  const handleRemoveIntegrante = async (id: number) => {
    try {
      await api.delete(`/v1/cadastros/grupo-economico-integrantes/${id}`);
      if (integrantesModal) loadIntegrantes(integrantesModal.id);
      showToast("success", "Integrante removido.");
    } catch {
      showToast("error", "Erro ao remover integrante.");
    }
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Grupos Econômicos</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "registro" : "registros"} cadastrados</p>
      </div>

      {/* Formulário inline */}
      {(pode.canCreate || isEditing) && <form onSubmit={handleSave}>
        {isEditing && (
          <p className="text-xs text-brand-600 dark:text-brand-400 mb-1.5 font-medium">
            Editando: <span className="font-semibold">#{editingItem.id}</span>
          </p>
        )}
        <div className="flex gap-2 items-end">
          <div className="w-1/3">
            <label htmlFor="grupos-economicos-grupo-economico" className={labelCls}>Grupo Econômico</label>
            <input id="grupos-economicos-grupo-economico"
              ref={inputRef}
              value={descricao}
              onChange={e => { setDescricao(e.target.value); setFormError(""); }}
              placeholder={isEditing ? "Editar grupo econômico..." : "Digite a descrição do novo grupo econômico..."}
              className={`${inputCls} ${isEditing ? "border-brand-400 ring-1 ring-brand-400 dark:border-brand-500 dark:ring-brand-500" : ""}`}
              disabled={saving}
            />
            {formError && <p className="text-xs text-red-500 mt-1">{formError}</p>}
          </div>
          <button
            type="submit"
            disabled={saving || !descricao.trim()}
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
              <X size={13} /> Cancelar
            </button>
          )}
        </div>
      </form>}

      {/* Busca */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<List size={36} strokeWidth={1.5} />} titulo="Nenhum grupo econômico cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar grupo econômico", aoClicar: () => inputRef.current?.focus() } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="descricao" className={thCls}>Descrição</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => {
                  const selected = editingItem?.id === item.id;
                  return (
                    <tr key={item.id} className={selected ? "bg-brand-50 dark:bg-brand-900/20" : trRowCls}>
                      <td className={`${tdCls} font-medium ${selected ? "text-brand-700 dark:text-brand-300" : "text-gray-800 dark:text-white"}`}>
                        {item.descricao}
                        {selected && <span className="ml-2 text-xs text-brand-500">← editando</span>}
                      </td>
                      <td className={tdIdCls}><IdBadge id={item.id} /></td>
                      <td className={tdAcoesCls}>
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => openIntegrantesModal(item)}
                            className={iconBtnCls}
                            title="Definir integrantes do grupo econômico"
                          >
                            <Users2 size={15} />
                          </button>
                          {pode.canEdit && <button
                            onClick={() => selected ? cancelEdit() : startEdit(item)}
                            className={iconBtnCls}
                            title={selected ? "Cancelar edição" : "Editar"}
                          >
                            {selected ? <X size={15} /> : <Pencil size={15} />}
                          </button>}
                          {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir">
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

      {/* Modal Integrantes */}
      {integrantesModal && (
        <Janela aoFechar={() => setIntegrantesModal(null)} className={modalOverlayCls}>
          <div className={modalBoxCls} style={{ width: "min(96vw, 860px)", maxHeight: "calc(100vh - 48px)" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>
                <Users2 size={18} className="inline mr-2" />
                Integrantes do Grupo Econômico
              </h2>
              <button aria-label="Fechar" onClick={() => setIntegrantesModal(null)} className={iconBtnCls}><X size={18} /></button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              {/* Linha 1: Grupo Econômico (readonly) | Empresa (dropdown) */}
              {editingIntegrante && (
                <p className="text-xs text-brand-600 dark:text-brand-400 font-medium">
                  Editando integrante <span className="font-semibold">#{editingIntegrante.id}</span> —{" "}
                  <button type="button" onClick={() => { setEditingIntegrante(null); setEmpresaId(""); }} className="underline hover:no-underline">Cancelar edição</button>
                </p>
              )}
              <div className="flex gap-3">
                <div className="w-64">
                  <label htmlFor="grupos-economicos-grupo-economico-2" className={labelCls}>Grupo Econômico</label>
                  <input id="grupos-economicos-grupo-economico-2" value={integrantesModal.descricao} readOnly className={`${inputCls} bg-gray-100 dark:bg-gray-700 cursor-default`} />
                </div>
                <div className="flex-1">
                  <label htmlFor="grupos-economicos-empresa" className={labelCls}>Empresa</label>
                  <select id="grupos-economicos-empresa" value={empresaId} onChange={e => setEmpresaId(e.target.value)} className={`${inputCls} ${editingIntegrante ? "border-brand-400 ring-1 ring-brand-400 dark:border-brand-500 dark:ring-brand-500" : ""}`}>
                    <option value="">— Selecione —</option>
                    {empresas.map(e => (
                      <option key={e.id} value={String(e.id)}>
                        {e.razaoSocial}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Grid de integrantes */}
              <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className={thCls}>Grupo Econômico</th>
                      <th className={thCls}>Empresa</th>
                      <th className={thIdCls}>ID</th>
                      <th className={thAcoesCls}>Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {integrantes.length === 0 ? (
                      <ListaVazia comoLinha colunas={4} titulo="Nenhum integrante adicionado ainda" />
                    ) : integrantes.map(i => (
                      <tr key={i.id} className={trRowCls}>
                        <td className={tdCls}>{i.grupoEconomicoNome ?? "—"}</td>
                        <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{i.empresaNome ?? "—"}</td>
                        <td className={tdIdCls}><IdBadge id={i.id} /></td>
                        <td className={tdAcoesCls}>
                          <div className="flex items-center justify-center gap-1">
                            {pode.canEdit && <button
                              onClick={() => { setEditingIntegrante(i); setEmpresaId(String(i.empresaId)); }}
                              className={iconBtnCls}
                              title="Editar"
                            >
                              <Pencil size={15} />
                            </button>}
                            {pode.canDelete && <button onClick={() => handleRemoveIntegrante(i.id)} className={iconBtnCls} title="Remover">
                              <Trash2 size={15} />
                            </button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button type="button" onClick={() => setIntegrantesModal(null)} className={btnSecondaryCls}>Fechar</button>
              {(editingIntegrante ? pode.canEdit : pode.canCreate) && <button
                type="button"
                onClick={handleGravar}
                disabled={!empresaId || savingIntegrante}
                className={btnPrimaryCls}
              >
                {savingIntegrante ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
};

export default GruposEconomicosPage;
