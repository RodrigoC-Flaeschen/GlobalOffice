/*
 * EstruturaOrgPage — estrutura organizacional (setores) por empresa
 * Rota: /cadastros/estrutura-organizacional
 * Lista: Escritório | Setor | Sigla | Coordenador | Id | Ações
 * Modal: Escritório (select filtrado pela empresa), Setor, Sigla, Coordenador
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Pencil, Trash2, Loader2, Network, X, Search, Building, ChevronDown } from "lucide-react";
import { inputCls, labelCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, iconBtnCls } from '../../../styles/form';
import { IdBadge } from '../../../components/common/IdBadge';
import { api } from '../../../services/api';
import { useToast } from '../../../hooks/useToast';
import { usePagination } from '../../../hooks/usePagination';
import { Toast } from '../../../components/common/Toast';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { Pagination } from '../../../components/common/Pagination';
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";

import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";
interface Empresa {
  id: number;
  razaoSocial: string;
  fantasia?: string;
  principal?: boolean;
}

interface Escritorio {
  id: number | string;
  escritorio: string;
  empresaId?: number | null;
}

interface Setor {
  id: number | string;
  empresaId?: number | null;
  escritorioId: number | string;
  escritorioNome?: string;
  setor: string;
  sigla?: string;
  coordenadorId?: number | string;
  coordenadorNome?: string;
}

interface Coordenador {
  id: number | string;
  nome: string;
}

const EstruturaOrgPage: React.FC = () => {
  const pode = usePermission("estrutura-org");
  const [items, setItems] = useState<Setor[]>([]);
  const [todasEscritorios, setTodasEscritorios] = useState<Escritorio[]>([]);
  const [coordenadores, setCoordenadores] = useState<Coordenador[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Setor | null>(null);
  const [form, setForm] = useState({ escritorioId: "", setor: "", sigla: "", coordenadorId: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaSelecionada, setEmpresaSelecionada] = useState<Empresa | null>(null);
  const { toast, showToast } = useToast();
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; label: string; onConfirm: () => void | Promise<unknown> }>({
    open: false, label: "", onConfirm: () => {},
  });

  // Escritórios filtrados pela empresa selecionada
  const escritoriosFiltrados = useMemo(
    () => todasEscritorios.filter(e => !empresaSelecionada || e.empresaId === empresaSelecionada.id),
    [todasEscritorios, empresaSelecionada]
  );

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(item =>
      [item.setor, item.sigla, item.escritorioNome, item.coordenadorNome].some(v => String(v ?? '').toLowerCase().includes(q))
    );
  }, [items, busca]);

  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  useEffect(() => {
    const loadEmpresas = async () => {
      try {
        const res = await api.get('/v1/empresas');
        const lista: Empresa[] = Array.isArray(res.data) ? res.data : res.data.data || [];
        setEmpresas(lista);
        const principal = lista.find(e => e.principal) || lista[0] || null;
        setEmpresaSelecionada(principal);
      } catch {
        setEmpresas([]);
      }
    };
    loadEmpresas();
  }, []);

  const load = useCallback(async (empresaId?: number) => {
    setLoading(true);
    setErroCarga(false);
    try {
      const [setoresRes, escritoriosRes, coordRes] = await Promise.all([
        api.get(empresaId ? `/v1/estrutura-organizacional?empresaId=${empresaId}` : '/v1/estrutura-organizacional'),
        api.get('/v1/escritorios'),
        api.get('/v1/users'),
      ]);
      setItems(Array.isArray(setoresRes.data) ? setoresRes.data : setoresRes.data.data || []);
      setTodasEscritorios(Array.isArray(escritoriosRes.data) ? escritoriosRes.data : escritoriosRes.data.data || []);
      const coordData = coordRes.data?.data;
      setCoordenadores(Array.isArray(coordData) ? coordData : coordData?.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (empresaSelecionada) load(empresaSelecionada.id);
  }, [load, empresaSelecionada]);

  const openCreate = () => {
    setEditing(null);
    setForm({ escritorioId: "", setor: "", sigla: "", coordenadorId: "" });
    setFormError(""); campos.limparTodos();
    setModalOpen(true);
  };

  const openEdit = (item: Setor) => {
    setEditing(item);
    setForm({
      escritorioId: String(item.escritorioId || ""),
      setor: item.setor || "",
      sigla: item.sigla || "",
      coordenadorId: String(item.coordenadorId || ""),
    });
    setFormError(""); campos.limparTodos();
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setFormError(""); campos.limparTodos();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campos.validar({
      escritorioId: !form.escritorioId && "Escolha o escritório.",
      setor: !form.setor.trim() && "Informe o nome do setor.",
    })) return;
    setSaving(true);
    setFormError(""); campos.limparTodos();
    try {
      const payload = { ...form, empresaId: empresaSelecionada?.id ?? null };
      if (editing) {
        await api.put(`/v1/estrutura-organizacional/${editing.id}`, payload);
      } else {
        await api.post('/v1/estrutura-organizacional', payload);
      }
      closeModal();
      if (empresaSelecionada) load(empresaSelecionada.id);
      showToast('success', editing ? 'Setor alterado com sucesso!' : 'Setor cadastrado com sucesso!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Erro ao salvar.";
      setFormError(msg);
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: Setor) => {
    setConfirmDialog({
      open: true,
      label: item.setor,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/estrutura-organizacional/${item.id}`);
            if (empresaSelecionada) load(empresaSelecionada.id);
            showToast('success', `"${item.setor}" excluído com sucesso!`);
          } catch {
            showToast('error', 'Erro ao excluir. Tente novamente.');
          }
        } finally {
          setConfirmDialog((prev) => ({ ...prev, open: false }));
        }
      },
    });
  };

  return (
    <div>
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={confirmDialog.open}
        message={`Tem certeza que deseja excluir "${confirmDialog.label}"? Esta ação não pode ser desfeita.`}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Estrutura Organizacional — Setores
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {items.length} setor(es) cadastrado(s)
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Seletor de empresa */}
          {empresas.length > 0 && (
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-2xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
                Selecione a empresa para trabalhar
              </span>
              <div className="relative">
                <Building size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none" />
                <select
                  value={empresaSelecionada?.id ?? ''}
                  onChange={e => {
                    const found = empresas.find(emp => emp.id === Number(e.target.value));
                    setEmpresaSelecionada(found || null);
                  }}
                  className="pl-7 pr-7 py-2 text-sm font-medium border-2 border-brand-400 dark:border-brand-600 rounded-xl bg-white dark:bg-gray-800 text-brand-700 dark:text-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500 appearance-none cursor-pointer shadow-sm"
                >
                  {empresas.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.razaoSocial}{emp.principal ? ' ★' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none" />
              </div>
            </div>
          )}
          {pode.canCreate && <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl transition text-sm font-medium"
          >
            <Plus size={16} />
            Novo
          </button>}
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

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Network size={36} strokeWidth={1.5} />} titulo="Nenhum setor cadastrado" descricao={empresaSelecionada ? `Nenhum setor encontrado para ${empresaSelecionada.razaoSocial}` : undefined} acao={pode.canCreate ? { rotulo: "Cadastrar setor", aoClicar: openCreate } : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {([["Escritório", "escritorioNome"], ["Setor", "setor"], ["Sigla", "sigla"], ["Coordenador", "coordenadorNome"], ["Id", null], ["Ações", null]] as [string, string | null][]).map(([h, campo]) => (
                    <ThOrdenavel key={h} ordem={ordem} campo={campo} className={h === "Id" ? thIdCls : h === "Ações" ? thAcoesCls : "px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-left"}>
                      {h}
                    </ThOrdenavel>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                    <td className="px-3 py-3 text-sm text-gray-600 dark:text-gray-300">{item.escritorioNome || item.escritorioId}</td>
                    <td className="px-3 py-3 text-sm font-medium text-gray-800 dark:text-white">{item.setor}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.sigla || "—"}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.coordenadorNome || "—"}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar">
                          <Pencil size={15} />
                        </button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir">
                          <Trash2 size={15} />
                        </button>}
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

      {/* Modal */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-14 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <div>
                <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                  {editing ? "Editar Setor" : "Novo Setor"}
                </h2>
                {empresaSelecionada && (
                  <p className="text-xs text-gray-400 mt-0.5">{empresaSelecionada.razaoSocial}</p>
                )}
              </div>
              <button aria-label="Fechar" onClick={closeModal} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave} noValidate className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">{formError}</div>
              )}
              <div>
                <label htmlFor="estrutura-org-escritorio" className={labelCls}>Escritório *</label>
                <select id="estrutura-org-escritorio" value={form.escritorioId} onChange={(e) => setForm((p) => ({ ...p, escritorioId: e.target.value }))} {...campos.props("escritorioId")} className={campos.cls("escritorioId", inputCls)}>
                  <option value="">Selecione o escritório</option>
                  {escritoriosFiltrados.map((e) => (
                    <option key={e.id} value={String(e.id)}>{e.escritorio}</option>
                  ))}
                </select>
                <MensagemCampo campos={campos} nome="escritorioId" />
                {escritoriosFiltrados.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1">Nenhum escritório cadastrado para esta empresa.</p>
                )}
              </div>
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-8">
                  <label htmlFor="estrutura-org-setor" className={labelCls}>Setor *</label>
                  <input id="estrutura-org-setor" required value={form.setor} onChange={(e) => setForm((p) => ({ ...p, setor: e.target.value }))} placeholder="Nome do setor" {...campos.props("setor")} className={campos.cls("setor", inputCls)} />
                  <MensagemCampo campos={campos} nome="setor" />
                </div>
                <div className="col-span-4">
                  <label htmlFor="estrutura-org-sigla" className={labelCls}>Sigla</label>
                  <input id="estrutura-org-sigla" value={form.sigla} onChange={(e) => setForm((p) => ({ ...p, sigla: e.target.value }))} placeholder="Sigla" className={inputCls} />
                </div>
              </div>
              <div>
                <label htmlFor="estrutura-org-coordenador" className={labelCls}>Coordenador</label>
                <select id="estrutura-org-coordenador" value={form.coordenadorId} onChange={(e) => setForm((p) => ({ ...p, coordenadorId: e.target.value }))} className={inputCls}>
                  <option value="">Selecione o coordenador</option>
                  {coordenadores.map((c) => (
                    <option key={c.id} value={String(c.id)}>{c.nome}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeModal} className="flex-1 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium">
                  Cancelar
                </button>
                {(editing ? pode.canEdit : pode.canCreate) && <button type="submit" disabled={saving} className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium flex items-center justify-center gap-2">
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  Gravar
                </button>}
              </div>
            </form>
          </div>
        </Janela>
      )}
    </div>
  );
};

export default EstruturaOrgPage;
