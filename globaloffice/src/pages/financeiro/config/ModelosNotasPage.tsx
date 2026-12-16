import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Search, X, Pencil, Star, Trash2, Loader2 } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  textareaCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  iconBtnDangerCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";

interface ModeloNota {
  id: number;
  nome: string;
  tipo: "NF-e" | "NFS-e" | "Recibo";
  conteudo: string | null;
  padrao: boolean;
}

const emptyForm = () => ({
  nome: "",
  tipo: "NF-e" as "NF-e" | "NFS-e" | "Recibo",
  conteudo: "",
  padrao: false,
});

export default function ModelosNotasPage() {
  const pode = usePermission("modelos-notas");
  const [items, setItems] = useState<ModeloNota[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ModeloNota | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/financeiro/config/modelos-notas");
      setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (m) =>
        m.nome.toLowerCase().includes(q) ||
        m.tipo.toLowerCase().includes(q),
    );
  }, [items, busca]);
  const ordem = useOrdenacao(filtered);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (m: ModeloNota) => {
    setEditing(m);
    setForm({ nome: m.nome, tipo: m.tipo, conteudo: m.conteudo ?? "", padrao: m.padrao });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.nome.trim()) {
      showToast("error", "Informe o nome do modelo.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/v1/financeiro/config/modelos-notas/${editing.id}`, form);
        showToast("success", "Modelo atualizado.");
      } else {
        await api.post("/v1/financeiro/config/modelos-notas", form);
        showToast("success", "Modelo criado.");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao gravar modelo.");
    } finally {
      setSaving(false);
    }
  };

  const handleSetPadrao = async (id: number) => {
    try {
      await api.put(`/v1/financeiro/config/modelos-notas/${id}/padrao`);
      showToast("success", "Modelo definido como padrão.");
      load();
    } catch {
      showToast("error", "Erro ao definir modelo padrão.");
    }
  };

  const handleDelete = (m: ModeloNota) => {
    askConfirm({
      title: "Excluir modelo de nota",
      message: `Excluir o modelo "${m.nome}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/financeiro/config/modelos-notas/${m.id}`);
            showToast("success", "Modelo excluído.");
            load();
          } catch {
            showToast("error", "Erro ao excluir modelo.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const set = (field: keyof ReturnType<typeof emptyForm>, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog {...dialog} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Modelos de Notas</h1>
        {pode.canCreate && <button className={btnPrimaryCls} onClick={openNew}>
          <Plus size={16} />
          Novo Modelo
        </button>}
      </div>

      <div className={tableCardCls}>
        <div className="p-4 pb-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Buscar por nome, tipo..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className={searchInputCls}
            />
            {busca && (
              <button aria-label="Limpar"
                onClick={() => setBusca("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 dark:border-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tipo" className={thCls}>Tipo</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="padrao" className={thCls}>Padrão</ThOrdenavel>
                <th className={thCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={4} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={4} aoTentarDeNovo={() => load()} />
              ) : filtered.length === 0 ? (
                <ListaVazia comoLinha colunas={4} titulo="Nenhum modelo cadastrado" acao={{ rotulo: "Cadastrar modelo", aoClicar: openNew }} filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                ordem.itens.map((m) => (
                  <tr key={m.id} className={trRowCls}>
                    <td className={tdCls}>{m.nome}</td>
                    <td className={tdCls}>{m.tipo}</td>
                    <td className={tdCls}>
                      {m.padrao ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400">
                          Padrão
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">—</span>
                      )}
                    </td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-1">
                        <button
                          className={iconBtnCls}
                          title="Editar"
                          onClick={() => openEdit(m)}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          className={iconBtnCls}
                          title="Definir como padrão"
                          onClick={() => handleSetPadrao(m.id)}
                        >
                          <Star className={`w-4 h-4 ${m.padrao ? "fill-yellow-400 text-yellow-400" : ""}`} />
                        </button>
                        {pode.canDelete && <button
                          className={iconBtnDangerCls}
                          title="Excluir"
                          onClick={() => handleDelete(m)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <Janela aoFechar={() => setModalOpen(false)} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Modelo de Nota" : "Novo Modelo de Nota"}</h2>
              <button aria-label="Fechar"
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-4 space-y-4">
              <div>
                <label htmlFor="modelos-notas-nome" className={labelCls}>Nome</label>
                <input id="modelos-notas-nome"
                  type="text"
                  className={inputCls}
                  placeholder="Nome do modelo"
                  value={form.nome}
                  onChange={(e) => set("nome", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="modelos-notas-tipo" className={labelCls}>Tipo</label>
                <select id="modelos-notas-tipo"
                  className={selectCls}
                  value={form.tipo}
                  onChange={(e) => set("tipo", e.target.value)}
                >
                  <option value="NF-e">NF-e</option>
                  <option value="NFS-e">NFS-e</option>
                  <option value="Recibo">Recibo</option>
                </select>
              </div>
              <div>
                <label htmlFor="modelos-notas-conteudo" className={labelCls}>Conteúdo</label>
                <textarea id="modelos-notas-conteudo"
                  className={textareaCls}
                  placeholder="Conteúdo do modelo de nota..."
                  value={form.conteudo}
                  onChange={(e) => set("conteudo", e.target.value)}
                  rows={8}
                  style={{ minHeight: 180 }}
                />
              </div>
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={form.padrao}
                  onChange={(e) => set("padrao", e.target.checked)}
                  className="w-3.5 h-3.5 accent-blue-600"
                />
                Definir como modelo padrão
              </label>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setModalOpen(false)} disabled={saving}>
                Cancelar
              </button>
              {(editing ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
