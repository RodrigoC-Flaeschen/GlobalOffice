/*
 * RegistroEventosPage.tsx
 * CRUD de registro de eventos do calendário (feriados, datas comemorativas, etc).
 * Interface simples: dia (dd/mm) + descrição do evento.
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Pencil, Trash2, Loader2, X, Check, Lock, Search } from "lucide-react";
import { api } from "../../services/api";
import { useAuthContext } from "../../context/AuthContext";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import {
  inputCls, labelCls, btnPrimaryCls, btnSecondaryCls,
  iconBtnCls, modalOverlayCls, modalBoxCls,
  modalHeaderCls, modalTitleCls, modalFooterCls, thCls, tdCls,
  trRowCls, tableCardCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { usePermission } from "../../hooks/usePermission";

interface Evento {
  id: number;
  dia: string;
  evento: string;
  /** Item global (feriado nacional, tabela fiscal), mantido pela Qualidata. */
  global?: boolean;
}

const emptyForm = { dia: "", evento: "" };

const RegistroEventosPage: React.FC = () => {
  const pode = usePermission("registro-eventos");
  const { user } = useAuthContext();
  const [items, setItems] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Evento | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/administrativo/eventos");
      setItems(Array.isArray(res.data) ? res.data : res.data.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((e) =>
      e.dia?.toLowerCase().includes(q) ||
      e.evento?.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };
  const openEdit = (item: Evento) => { setEditing(item); setForm({ dia: item.dia, evento: item.evento }); setModalOpen(true); };

  const handleSave = async () => {
    if (!form.dia.trim() || !form.evento.trim()) {
      showToast("error", "Preencha todos os campos");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/v1/administrativo/eventos/${editing.id}`, form);
        showToast("success", "Evento atualizado");
      } else {
        await api.post("/v1/administrativo/eventos", form);
        showToast("success", "Evento criado");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar evento");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: number) => {
    askConfirm({
      message: "Confirmar exclusão do evento?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/eventos/${id}`);
            showToast("success", "Evento excluído");
            load();
          } catch {
            showToast("error", "Erro ao excluir evento");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Registro de Eventos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}>
          <Plus size={16} /> Novo
        </button>}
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

      <div className={tableCardCls}>
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-700">
            <tr>
              <ThOrdenavel ordem={ordem} campo="dia" className={thCls} style={{ width: 90 }}>Dia</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="evento" className={thCls}>Evento</ThOrdenavel>
              <th className={thIdCls}>Id</th>
              <th className={thAcoesCls}>Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <EsqueletoTabela comoLinhas colunas={4} />
            ) : erroCarga ? (
              <ErroCarregamento comoLinha colunas={4} aoTentarDeNovo={() => load()} />
            ) : paginatedItems.length === 0 ? (
              <ListaVazia comoLinha colunas={4} titulo="Nenhum evento cadastrado" acao={{ rotulo: "Cadastrar evento", aoClicar: openNew }} filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
            ) : paginatedItems.map(item => (
              <tr key={item.id} className={trRowCls}>
                <td className={tdCls} style={{ width: 90 }}>{fmtDate(item.dia)}</td>
                <td className={tdCls}>{item.evento}</td>
                <td className={tdIdCls}><IdBadge id={item.id} /></td>
                <td className={tdAcoesCls}>
                  <div className="flex gap-1 items-center">
                    {item.global && !user?.isMasterTenant ? (
                      <span className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500 px-1.5" title="Feriado nacional — não editável">
                        <Lock size={13} /> Sistema
                      </span>
                    ) : (
                      <>
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar">
                          <Pencil size={14} />
                        </button>
                        {pode.canDelete && <button onClick={() => handleDelete(item.id)} className={iconBtnCls} title="Excluir">
                          <Trash2 size={14} />
                        </button>}
                        <button
                          onClick={() => showToast("success", `Evento ${item.id} selecionado`)}
                          className={iconBtnCls}
                          title="Selecionar"
                        >
                          <Check size={14} />
                        </button>
                      </>
                    )}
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
        <Janela aoFechar={() => setModalOpen(false)}
          className={modalOverlayCls}
          onClick={e => e.target === e.currentTarget && setModalOpen(false)}
        >
          <div className={modalBoxCls} style={{ maxWidth: 480 }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Inclusão de eventos</h2>
              <button aria-label="Fechar" onClick={() => setModalOpen(false)} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div>
                <label htmlFor="registro-eventos-dia" className={labelCls}>Dia</label>
                <input id="registro-eventos-dia"
                  value={form.dia}
                  onChange={e => setForm(p => ({ ...p, dia: e.target.value }))}
                  className={inputCls}
                  placeholder="dd/mm"
                  maxLength={5}
                />
              </div>
              <div>
                <label htmlFor="registro-eventos-evento" className={labelCls}>Evento</label>
                <input id="registro-eventos-evento"
                  value={form.evento}
                  onChange={e => setForm(p => ({ ...p, evento: e.target.value }))}
                  className={inputCls}
                  placeholder="Descrição do evento"
                />
              </div>
            </div>
            <div className={modalFooterCls}>
              <button onClick={() => setModalOpen(false)} className={btnSecondaryCls}>
                Cancelar
              </button>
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

export default RegistroEventosPage;
