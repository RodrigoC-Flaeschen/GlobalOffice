/*
 * FormasPagamentoPage — CRUD de formas de pagamento.
 * Rota: /cadastros/formas-pagamento
 * Colunas: Descrição | Abreviatura | Nº Parcelas | Permite Desconto | Id | Ações
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, CreditCard, Check } from "lucide-react";
import {
  inputCls, labelCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls, checkboxCls, radioCls, checkLabelCls,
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
import { cn } from "../../utils";
import { usePermission } from "../../hooks/usePermission";

interface FormaPagamento {
  id: number;
  opcao: string | null;
  permiteDesconto: boolean;
  descricao: string;
  abreviatura: string | null;
  numParcelas: number | null;
  pagamentoTodoDia: number | null;
  intervaloParcelas: number | null;
  prazoPrimeiraParcela: number | null;
  modeloBoleto: string | null;
}

interface TabelaItem { id: number; descricao: string; }

const empty = () => ({
  opcao: "avista", permiteDesconto: false, descricao: "", abreviatura: "",
  numParcelas: "0", pagamentoTodoDia: "0", intervaloParcelas: "0", prazoPrimeiraParcela: "0",
  modeloBoleto: "",
});

export default function FormasPagamentoPage() {
  const pode = usePermission("formas-pagamento");
  const [items, setItems] = useState<FormaPagamento[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FormaPagamento | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [modelosBoleto] = useState<TabelaItem[]>([]);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/cadastros/formas-pagamento");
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
      (i.abreviatura ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => { setEditing(null); setForm(empty()); setFormError(""); campos.limparTodos(); setModalOpen(true); };
  const openEdit = (item: FormaPagamento) => {
    setEditing(item);
    setForm({
      opcao: item.opcao ?? "avista", permiteDesconto: item.permiteDesconto, descricao: item.descricao,
      abreviatura: item.abreviatura ?? "", numParcelas: String(item.numParcelas ?? 0),
      pagamentoTodoDia: String(item.pagamentoTodoDia ?? 0), intervaloParcelas: String(item.intervaloParcelas ?? 0),
      prazoPrimeiraParcela: String(item.prazoPrimeiraParcela ?? 0),
      modeloBoleto: item.modeloBoleto ?? "",
    });
    setFormError(""); campos.limparTodos(); setModalOpen(true);
  };
  const closeModal = () => setModalOpen(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.descricao.trim()) { campos.marcar("descricao", "Descrição é obrigatória."); return; }
    setSaving(true); setFormError(""); campos.limparTodos();
    try {
      const payload = {
        opcao: form.opcao, permiteDesconto: form.permiteDesconto, descricao: form.descricao.trim(),
        abreviatura: form.abreviatura || null, numParcelas: parseInt(form.numParcelas) || 0,
        pagamentoTodoDia: parseInt(form.pagamentoTodoDia) || 0,
        intervaloParcelas: parseInt(form.intervaloParcelas) || 0,
        prazoPrimeiraParcela: parseInt(form.prazoPrimeiraParcela) || 0,
        modeloBoleto: form.modeloBoleto || null,
      };
      if (editing) {
        await api.put(`/v1/cadastros/formas-pagamento/${editing.id}`, payload);
        showToast("success", "Forma de pagamento atualizada com sucesso!");
      } else {
        await api.post("/v1/cadastros/formas-pagamento", payload);
        showToast("success", "Forma de pagamento cadastrada com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: FormaPagamento) => {
    askConfirm({
      message: `Excluir forma de pagamento "${item.descricao}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/formas-pagamento/${item.id}`);
            showToast("success", "Excluída com sucesso!");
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

  const f = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Formas de Pagamento</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "registro" : "registros"}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por descrição ou abreviatura..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<CreditCard size={36} strokeWidth={1.5} />} titulo="Nenhuma forma de pagamento cadastrada" acao={pode.canCreate ? { rotulo: "Cadastrar forma de pagamento", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="descricao" className={thCls}>Descrição</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="abreviatura" className={thCls}>Abreviatura</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="numParcelas" className={cn(thCls, "text-right")}>Nº Parcelas</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="permiteDesconto" className={thCls}>Permite Desconto</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="intervaloParcelas" className={cn(thCls, "text-right")}>Intervalo Parcelas</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="pagamentoTodoDia" className={thCls}>Pgto Todo Dia</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="prazoPrimeiraParcela" className={cn(thCls, "text-right")}>Prazo 1ª Parcela</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.descricao}</td>
                    <td className={tdCls}>{item.abreviatura ?? "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{item.numParcelas ?? 0}</td>
                    <td className={tdCls}>
                      {item.permiteDesconto ? <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400"><Check size={13} /> Sim</span> : <span className="text-gray-400">Não</span>}
                    </td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{item.intervaloParcelas ?? 0}</td>
                    <td className={tdCls}>{item.pagamentoTodoDia ?? 0}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{item.prazoPrimeiraParcela ?? 0}</td>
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
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Forma de Pagamento" : "Nova Forma de Pagamento"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="p-6 space-y-4">
                <div className="flex items-end gap-6 flex-wrap">
                  <div className="flex flex-col gap-1">
                    <label className={labelCls}>Pagamentos</label>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
                        <input type="radio" name="opcao" value="avista" checked={form.opcao === "avista"} onChange={f("opcao")} className={radioCls} /> À vista
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
                        <input type="radio" name="opcao" value="aprazo" checked={form.opcao === "aprazo"} onChange={f("opcao")} className={radioCls} /> A prazo
                      </label>
                    </div>
                  </div>
                  <label className={`${checkLabelCls} mb-0.5`}>
                    <input type="checkbox" checked={form.permiteDesconto} onChange={e => setForm(prev => ({ ...prev, permiteDesconto: e.target.checked }))} className={checkboxCls} />
                    Permite Desconto
                  </label>
                  <div className="flex flex-col gap-1 ml-auto">
                    <label htmlFor="formas-pagamento-modelo-de-boleto" className={labelCls}>Modelo de Boleto</label>
                    <select id="formas-pagamento-modelo-de-boleto"
                      value={form.modeloBoleto}
                      onChange={e => setForm(prev => ({ ...prev, modeloBoleto: e.target.value }))}
                      className={`${inputCls} min-w-[180px]`}
                    >
                      <option value="">— Selecione —</option>
                      {modelosBoleto.map(m => (
                        <option key={m.id} value={m.descricao}>{m.descricao}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-3">
                  {/* Linha: Descrição | Abreviatura */}
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label htmlFor="formas-pagamento-descricao" className={labelCls}>Descrição *</label>
                      <input id="formas-pagamento-descricao" value={form.descricao} onChange={f("descricao")} placeholder="Ex: Cartão de Crédito" {...campos.props("descricao")} className={campos.cls("descricao", inputCls)} />
                      <MensagemCampo campos={campos} nome="descricao" />
                    </div>
                    <div className="w-36">
                      <label htmlFor="formas-pagamento-abreviatura" className={labelCls}>Abreviatura</label>
                      <input id="formas-pagamento-abreviatura" value={form.abreviatura} onChange={f("abreviatura")} placeholder="Ex: CC" className={inputCls} />
                    </div>
                  </div>
                  {/* Linha: 4 campos numéricos */}
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label htmlFor="formas-pagamento-n-parcelas" className={labelCls}>Nº Parcelas</label>
                      <input id="formas-pagamento-n-parcelas" type="text" inputMode="numeric" value={form.numParcelas} onChange={f("numParcelas")} className={inputCls} />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="formas-pagamento-pagamento-todo-dia" className={labelCls}>Pagamento Todo Dia</label>
                      <input id="formas-pagamento-pagamento-todo-dia" type="text" inputMode="numeric" value={form.pagamentoTodoDia} onChange={f("pagamentoTodoDia")} className={inputCls} />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="formas-pagamento-intervalo-parcelas-dias" className={labelCls}>Intervalo Parcelas (dias)</label>
                      <input id="formas-pagamento-intervalo-parcelas-dias" type="text" inputMode="numeric" value={form.intervaloParcelas} onChange={f("intervaloParcelas")} className={inputCls} />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="formas-pagamento-prazo-1-parcela-dias" className={labelCls}>Prazo 1ª Parcela (dias)</label>
                      <input id="formas-pagamento-prazo-1-parcela-dias" type="text" inputMode="numeric" value={form.prazoPrimeiraParcela} onChange={f("prazoPrimeiraParcela")} className={inputCls} />
                    </div>
                  </div>
                  {formError && <p className="text-xs text-red-500">{formError}</p>}
                </div>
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
