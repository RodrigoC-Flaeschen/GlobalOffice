/*
 * PlanoContasPage — CRUD do plano de contas contábil/financeiro.
 * Rota: /cadastros/plano-contas
 * Colunas: Índice | Nome da Conta | Nível | Tipo | Id | Ações
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, BookOpen } from "lucide-react";
import {
  inputCls, labelCls, selectCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls, radioCls,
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
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { MensagemCampo } from "../../components/ui/MensagemCampo";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { usePermission } from "../../hooks/usePermission";

interface PlanoConta {
  id: number;
  opcao: string | null;
  tipo: string | null;
  indice: string | null;
  nome: string;
  nivel: number | null;
  contaMaeId: number | null;
}

const empty = () => ({
  opcao: "Balanço", tipo: "Conta Título", indice: "", nome: "", nivel: "1", contaMaeId: "",
});

const OPCOES = ["Balanço", "Despesa", "Receita"];
const TIPOS = ["Conta Título", "Conta Movimento"];
const NIVEIS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export default function PlanoContasPage() {
  const pode = usePermission("plano-contas");
  const [items, setItems] = useState<PlanoConta[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PlanoConta | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/cadastros/plano-contas");
      setItems(Array.isArray(res.data) ? res.data : res.data.data ?? []);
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
      i.nome.toLowerCase().includes(q) ||
      (i.indice ?? "").toLowerCase().includes(q) ||
      (i.tipo ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => { setEditing(null); setForm(empty()); setFormError(""); campos.limparTodos(); setModalOpen(true); };
  const openEdit = (item: PlanoConta) => {
    setEditing(item);
    setForm({
      opcao: item.opcao ?? "Balanço", tipo: item.tipo ?? "Conta Título", indice: item.indice ?? "",
      nome: item.nome, nivel: item.nivel != null ? String(item.nivel) : "1",
      contaMaeId: item.contaMaeId != null ? String(item.contaMaeId) : "",
    });
    setFormError(""); campos.limparTodos(); setModalOpen(true);
  };
  const closeModal = () => setModalOpen(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim()) { campos.marcar("nome", "Nome da Conta é obrigatório."); return; }
    setSaving(true); setFormError(""); campos.limparTodos();
    try {
      const payload = {
        opcao: form.opcao, tipo: form.tipo, indice: form.indice || null, nome: form.nome.trim(),
        nivel: form.nivel ? parseInt(form.nivel) : null,
        contaMaeId: form.contaMaeId ? parseInt(form.contaMaeId) : null,
      };
      if (editing) {
        await api.put(`/v1/cadastros/plano-contas/${editing.id}`, payload);
        showToast("success", "Conta atualizada com sucesso!");
      } else {
        await api.post("/v1/cadastros/plano-contas", payload);
        showToast("success", "Conta cadastrada com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: PlanoConta) => {
    askConfirm({
      message: `Excluir conta "${item.nome}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/plano-contas/${item.id}`);
            showToast("success", "Conta excluída com sucesso!");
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

  const f = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  // Contas títulos disponíveis para seleção como conta mãe
  const contasMae = useMemo(() =>
    items.filter(i => i.tipo === "Conta Título" && (!editing || i.id !== editing.id)),
  [items, editing]);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Plano de Contas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {filtered.length} {filtered.length === 1 ? "conta" : "contas"}
            {filtered.length !== items.length ? ` de ${items.length}` : ""}
          </p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por nome, índice ou tipo..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<BookOpen size={36} strokeWidth={1.5} />} titulo="Nenhuma conta no plano" acao={pode.canCreate ? { rotulo: "Cadastrar conta", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia filtro={{ termo: busca, aoLimpar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="indice" className={thCls}>Índice</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome da Conta</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="nivel" className={thCls}>Nível</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="opcao" className={thCls}>Opção</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="tipo" className={thCls}>Tipo</ThOrdenavel>
                  <th className={thCls}>Conta Mãe</th>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => {
                  const contaMaeNome = item.contaMaeId
                    ? (items.find(i => i.id === item.contaMaeId)?.nome ?? `#${item.contaMaeId}`)
                    : "—";
                  return (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-mono font-semibold text-brand-600 dark:text-brand-400`}>{item.indice ?? "—"}</td>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.nome}</td>
                    <td className={tdCls}>{item.nivel ?? "—"}</td>
                    <td className={tdCls}>{item.opcao ?? "—"}</td>
                    <td className={tdCls}>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${item.tipo === "Conta Título" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"}`}>
                        {item.tipo ?? "—"}
                      </span>
                    </td>
                    <td className={tdCls}>{contaMaeNome}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir"><Trash2 size={15} /></button>}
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

      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Conta" : "Nova Conta no Plano"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="p-6 space-y-4">
                {/* Linha 1: Opção | Tipo | Conta Mãe */}
                <div className="flex gap-4 items-end">
                  <div className="flex flex-col gap-1">
                    <label className={labelCls}>Opção</label>
                    <div className="flex items-center gap-6 h-[34px]">
                      {OPCOES.map(op => (
                        <label key={op} className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
                          <input type="radio" name="opcao" value={op} checked={form.opcao === op} onChange={f("opcao")} className={radioCls} /> {op}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="flex-1">
                    <label htmlFor="plano-contas-tipo" className={labelCls}>Tipo</label>
                    <select id="plano-contas-tipo" value={form.tipo} onChange={f("tipo")} className={selectCls}>
                      {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label htmlFor="plano-contas-conta-mae" className={labelCls}>Conta Mãe</label>
                    <select id="plano-contas-conta-mae" value={form.contaMaeId} onChange={f("contaMaeId")} className={selectCls}>
                      <option value="">— Nenhuma —</option>
                      {contasMae.map(c => (
                        <option key={c.id} value={String(c.id)}>{c.indice ? `${c.indice} - ` : ""}{c.nome}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {/* Linha 2: Índice | Nome da Conta | Nível */}
                <div className="flex gap-4">
                  <div className="w-36">
                    <label htmlFor="plano-contas-indice" className={labelCls}>Índice</label>
                    <input id="plano-contas-indice" value={form.indice} onChange={f("indice")} placeholder="Ex: 1.1.2" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="plano-contas-nome-da-conta" className={labelCls}>Nome da Conta *</label>
                    <input id="plano-contas-nome-da-conta" value={form.nome} onChange={f("nome")} placeholder="Nome da conta" {...campos.props("nome")} className={campos.cls("nome", inputCls)} />
                    <MensagemCampo campos={campos} nome="nome" />
                  </div>
                  <div className="w-28">
                    <label htmlFor="plano-contas-nivel" className={labelCls}>Nível</label>
                    <select id="plano-contas-nivel" value={form.nivel} onChange={f("nivel")} className={selectCls}>
                      {NIVEIS.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                </div>
                {formError && <p className="text-xs text-red-500">{formError}</p>}
              </div>
              <div className={modalFooterCls}>
                <button type="button" onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
                {(editing ? pode.canEdit : pode.canCreate) && <button type="submit" disabled={saving} className={btnPrimaryCls}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  Gravar
                </button>}
              </div>
            </form>
          </div>
        </Janela>
      )}
    </div>
  );
}
