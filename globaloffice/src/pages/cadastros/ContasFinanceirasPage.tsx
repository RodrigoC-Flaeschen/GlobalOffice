/*
 * ContasFinanceirasPage — CRUD de contas financeiras (bancos, caixas).
 * Rota: /cadastros/contas-financeiras
 * Colunas: Conta (descrição) | Banco | Agência | Nº Conta | Saldo Inicial | Id | Ações
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Wallet } from "lucide-react";
import {
  inputCls, labelCls, selectCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls,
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
import { formatarMoeda as fmtVal } from "../../utils/formatar";
import { Janela } from "../../components/ui/Janela";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { MensagemCampo } from "../../components/ui/MensagemCampo";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { cn } from "../../utils";
import { usePermission } from "../../hooks/usePermission";

interface ContaFinanceira {
  id: number;
  descricao: string;
  banco: string | null;
  agencia: string | null;
  numeroConta: string | null;
  saldoInicial: number | null;
  saldoAtual: number | null;
  dataSaldoInicial: string | null;
  tipo: string | null;
  classificacao: string | null;
  contaMaeId: number | null;
  numeroBanco: string | null;
  codigoContabil: string | null;
}

const empty = () => ({
  descricao: "",
  classificacao: "",
  contaMaeId: "",
  tipo: "",
  saldoInicial: "0,00",
  numeroBanco: "",
  banco: "",
  agencia: "",
  numeroConta: "",
  codigoContabil: "",
  dataSaldoInicial: "",
});

const TIPOS = ["Banco", "Caixa"];
const CLASSIFICACOES = ["Conta Título", "Conta Movimento"];

export default function ContasFinanceirasPage() {
  const pode = usePermission("contas-financeiras");
  const [items, setItems] = useState<ContaFinanceira[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContaFinanceira | null>(null);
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
      const res = await api.get("/v1/cadastros/contas-financeiras");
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
      i.descricao.toLowerCase().includes(q) ||
      (i.banco ?? "").toLowerCase().includes(q) ||
      (i.numeroConta ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => { setEditing(null); setForm(empty()); setFormError(""); campos.limparTodos(); setModalOpen(true); };
  const openEdit = (item: ContaFinanceira) => {
    setEditing(item);
    const keys = Object.keys(empty()) as Array<keyof ReturnType<typeof empty>>;
    const picked = keys.reduce((acc, key) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (acc as any)[key] = (item as any)[key] != null ? String((item as any)[key]) : (empty() as any)[key];
      return acc;
    }, empty());
    if (item.saldoInicial != null) {
      picked.saldoInicial = Number(item.saldoInicial).toFixed(2).replace(".", ",");
    }
    setForm(picked);
    setFormError(""); campos.limparTodos(); setModalOpen(true);
  };
  const closeModal = () => setModalOpen(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.descricao.trim()) { campos.marcar("descricao", "Descrição é obrigatória."); return; }
    setSaving(true); setFormError(""); campos.limparTodos();
    try {
      const saldoStr = form.saldoInicial.replace(/\./g, "").replace(",", ".");
      const payload = {
        descricao: form.descricao.trim(),
        classificacao: form.classificacao || null,
        contaMaeId: form.contaMaeId ? Number(form.contaMaeId) : null,
        tipo: form.tipo || null,
        saldoInicial: saldoStr !== "" ? parseFloat(saldoStr) : null,
        numeroBanco: form.numeroBanco || null,
        banco: form.banco || null,
        agencia: form.agencia || null,
        numeroConta: form.numeroConta || null,
        codigoContabil: form.codigoContabil || null,
        dataSaldoInicial: form.dataSaldoInicial || null,
      };
      if (editing) {
        await api.put(`/v1/cadastros/contas-financeiras/${editing.id}`, payload);
        showToast("success", "Conta atualizada com sucesso!");
      } else {
        await api.post("/v1/cadastros/contas-financeiras", payload);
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

  const handleDelete = (item: ContaFinanceira) => {
    askConfirm({
      message: `Excluir conta "${item.descricao}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/contas-financeiras/${item.id}`);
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

  const f = (field: keyof ReturnType<typeof empty>) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Contas Financeiras</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "registro" : "registros"}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por descrição, banco ou número da conta..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Wallet size={36} strokeWidth={1.5} />} titulo="Nenhuma conta cadastrada" acao={pode.canCreate ? { rotulo: "Cadastrar conta", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="descricao" className={thCls}>Nome da Conta</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="numeroBanco" className={thCls}>Conta Banco</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="agencia" className={thCls}>Agência</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="numeroConta" className={thCls}>Conta Corrente</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="banco" className={thCls}>Banco</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="saldoInicial" className={cn(thCls, "text-right")}>Saldo de Abertura</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="saldoAtual" className={cn(thCls, "text-right")}>Saldo Atual</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.descricao}</td>
                    <td className={tdCls}>{item.numeroBanco ?? "—"}</td>
                    <td className={tdCls}>{item.agencia ?? "—"}</td>
                    <td className={tdCls}>{item.numeroConta ?? "—"}</td>
                    <td className={tdCls}>{item.banco ?? "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtVal(item.saldoInicial)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtVal(item.saldoAtual)}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir"><Trash2 size={15} /></button>}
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

      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className={modalBoxCls} style={{ width: "min(96vw, 800px)" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Conta Financeira" : "Nova Conta Financeira"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="p-6 space-y-3">
                {/* Linha 1: Nome da conta | Classificação | Conta mãe */}
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label htmlFor="contas-financeiras-nome-da-conta" className={labelCls}>Nome da conta *</label>
                    <input id="contas-financeiras-nome-da-conta" autoFocus value={form.descricao} onChange={f("descricao")} placeholder="Ex: Conta Corrente Bradesco" {...campos.props("descricao")} className={campos.cls("descricao", inputCls)} />
                    <MensagemCampo campos={campos} nome="descricao" />
                  </div>
                  <div className="w-44">
                    <label htmlFor="contas-financeiras-classificacao" className={labelCls}>Classificação</label>
                    <select id="contas-financeiras-classificacao" value={form.classificacao} onChange={f("classificacao")} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {CLASSIFICACOES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="w-48">
                    <label htmlFor="contas-financeiras-conta-mae" className={labelCls}>Conta mãe</label>
                    <select id="contas-financeiras-conta-mae" value={form.contaMaeId} onChange={f("contaMaeId")} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {items.filter(i => !editing || i.id !== editing.id).map(i => (
                        <option key={i.id} value={String(i.id)}>{i.descricao}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {/* Linha 2: Tipo | Saldo de abertura */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="contas-financeiras-tipo" className={labelCls}>Tipo</label>
                    <select id="contas-financeiras-tipo" value={form.tipo} onChange={f("tipo")} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="w-36">
                    <label htmlFor="contas-financeiras-saldo-de-abertura" className={labelCls}>Saldo de abertura</label>
                    <input id="contas-financeiras-saldo-de-abertura"
                      value={form.saldoInicial}
                      onChange={f("saldoInicial")}
                      onBlur={e => {
                        const v = parseFloat(e.target.value.replace(/\./g, "").replace(",", "."));
                        if (!isNaN(v)) setForm(p => ({ ...p, saldoInicial: v.toFixed(2).replace(".", ",") }));
                      }}
                      placeholder="0,00"
                      className={`${inputCls} text-right`}
                    />
                  </div>
                </div>
                {/* Linha 3: Número do Banco | Nome do Banco */}
                <div className="flex gap-3">
                  <div className="w-28">
                    <label htmlFor="contas-financeiras-numero-do-banco" className={labelCls}>Número do Banco</label>
                    <input id="contas-financeiras-numero-do-banco" value={form.numeroBanco} onChange={f("numeroBanco")} placeholder="Ex: 237" disabled={form.tipo !== "Banco"} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="contas-financeiras-nome-do-banco" className={labelCls}>Nome do Banco</label>
                    <input id="contas-financeiras-nome-do-banco" value={form.banco} onChange={f("banco")} placeholder="Ex: Bradesco" disabled={form.tipo !== "Banco"} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} />
                  </div>
                </div>
                {/* Linha 4: Agência | Conta corrente | Código contábil */}
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label htmlFor="contas-financeiras-agencia" className={labelCls}>Agência</label>
                    <input id="contas-financeiras-agencia" value={form.agencia} onChange={f("agencia")} placeholder="Ex: 0001" disabled={form.tipo !== "Banco"} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="contas-financeiras-conta-corrente" className={labelCls}>Conta corrente</label>
                    <input id="contas-financeiras-conta-corrente" value={form.numeroConta} onChange={f("numeroConta")} placeholder="Ex: 12345-6" disabled={form.tipo !== "Banco"} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="contas-financeiras-codigo-contabil" className={labelCls}>Código contábil</label>
                    <input id="contas-financeiras-codigo-contabil" value={form.codigoContabil} onChange={f("codigoContabil")} placeholder="Código contábil" className={inputCls} />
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
