import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Receipt } from "lucide-react";
import {
  inputCls, labelCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls,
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
import { formatarNumero as formatCurrency } from "../../utils/formatar";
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
import { ComCadastroRapido } from "../../components/common/CadastroRapidoTabela";
import { comItemNovo } from "../../components/common/cadastroRapido";

interface Imposto {
  id: number;
  codigo: string | null;
  descricao: string;
  planoContas: string | null;
  valor: number | string | null;
  moeda: string | null;
  codigoContabil: string | null;
  historicoPadrao: string | null;
  sigla: string | null;
}

interface PlanoContasItem { id: number; nome: string; indice?: string | null; tipo?: string | null; }
interface TabelaItem { id: number; descricao: string; }

const MOEDAS = ["BRL", "USD", "EUR"];

const empty = (): Omit<Imposto, "id"> => ({
  codigo: "", descricao: "", planoContas: "", valor: null, moeda: "BRL",
  codigoContabil: "", historicoPadrao: "", sigla: "",
});

export default function ImpostosPage() {
  const pode = usePermission("impostos");
  const [items, setItems] = useState<Imposto[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Imposto | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [planoContasOpts, setPlanoContasOpts] = useState<PlanoContasItem[]>([]);
  const [historicosOpts, setHistoricosOpts] = useState<TabelaItem[]>([]);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/cadastros/impostos");
      const data = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
      setItems(Array.isArray(data) ? data : []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    api.get("/v1/cadastros/plano-contas").then(r => {
      const d = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      setPlanoContasOpts(Array.isArray(d) ? d : []);
    }).catch(() => {});
    api.get("/v1/tabelas/historico-padrao").then(r => {
      const d = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      setHistoricosOpts(Array.isArray(d) ? d : []);
    }).catch(() => {});
  }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(i =>
      i.descricao.toLowerCase().includes(q) ||
      (i.codigo ?? "").toLowerCase().includes(q) ||
      (i.sigla ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const setF = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const openNew = () => { setEditing(null); setForm(empty()); setFormError(""); campos.limparTodos(); setModalOpen(true); };
  const openEdit = (item: Imposto) => {
    setEditing(item);
    setForm({
      codigo: item.codigo ?? "",
      descricao: item.descricao,
      planoContas: item.planoContas ?? "",
      valor: item.valor != null ? formatCurrency(Number(item.valor)) : null,
      moeda: item.moeda ?? "BRL",
      codigoContabil: item.codigoContabil ?? "",
      historicoPadrao: item.historicoPadrao ?? "",
      sigla: item.sigla ?? "",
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
        codigo: form.codigo || null,
        descricao: form.descricao.trim(),
        planoContas: form.planoContas || null,
        valor: form.valor ? Number(String(form.valor).replace(/\./g, "").replace(",", ".")) : null,
        moeda: form.moeda || null,
        codigoContabil: form.codigoContabil || null,
        historicoPadrao: form.historicoPadrao || null,
        sigla: form.sigla || null,
      };
      if (editing) {
        await api.put(`/v1/cadastros/impostos/${editing.id}`, payload);
        showToast("success", "Imposto atualizado com sucesso!");
      } else {
        await api.post("/v1/cadastros/impostos", payload);
        showToast("success", "Imposto cadastrado com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: Imposto) => {
    askConfirm({
      message: `Excluir imposto "${item.descricao}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/impostos/${item.id}`);
            showToast("success", "Imposto excluído com sucesso!");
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

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Impostos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "registro" : "registros"}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por código, descrição ou sigla..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Receipt size={36} strokeWidth={1.5} />} titulo="Nenhum imposto cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar imposto", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="codigo" className={thCls}>Código</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="descricao" className={thCls}>Descrição</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="valor" className={cn(thCls, "text-right")}>Valor</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="moeda" className={thCls}>Moeda</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={tdCls}>{item.codigo ?? "—"}</td>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.descricao}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{item.valor != null ? `R$ ${Number(item.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}</td>
                    <td className={tdCls}>{item.moeda ?? "—"}</td>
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
              <h2 className={modalTitleCls}>{editing ? "Editar Imposto" : "Novo Imposto"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="p-6 space-y-4">

                {/* Linha 1: Código | Descrição | Plano de Contas */}
                <div className="flex gap-3">
                  <div className="w-32">
                    <label htmlFor="impostos-codigo" className={labelCls}>Código</label>
                    <input id="impostos-codigo" value={form.codigo ?? ""} onChange={setF("codigo")} placeholder="Ex: IR" className={inputCls} />
                  </div>
                  <div className="flex-[1.69]">
                    <label htmlFor="impostos-descricao" className={labelCls}>Descrição</label>
                    <input id="impostos-descricao" value={form.descricao} onChange={setF("descricao")} placeholder="Ex: Imposto de Renda" {...campos.props("descricao")} className={campos.cls("descricao", inputCls)} />
                    <MensagemCampo campos={campos} nome="descricao" />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="impostos-plano-de-contas" className={labelCls}>Plano de Contas</label>
                    <select id="impostos-plano-de-contas" value={form.planoContas ?? ""} onChange={setF("planoContas")} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {planoContasOpts.filter(p => p.tipo === "Conta Movimento").map(p => (
                        <option key={p.id} value={p.nome}>{p.indice ? `${p.indice} — ` : ""}{p.nome}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Linha 2: Valor | Moeda */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="impostos-valor" className={labelCls}>Valor</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">R$</span>
                      <input id="impostos-valor"
                        value={form.valor != null ? String(form.valor) : ""}
                        onChange={e => {
                          const raw = e.target.value.replace(/\D/g, "");
                          if (!raw) { setForm(prev => ({ ...prev, valor: null })); return; }
                          const num = parseInt(raw, 10) / 100;
                          setForm(prev => ({ ...prev, valor: formatCurrency(num) }));
                        }}
                        placeholder="0,00"
                        className={`${inputCls} pl-8`}
                      />
                    </div>
                  </div>
                  <div className="w-32">
                    <label htmlFor="impostos-moeda" className={labelCls}>Moeda</label>
                    <select id="impostos-moeda" value={form.moeda ?? "BRL"} onChange={setF("moeda")} className={inputCls}>
                      {MOEDAS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </div>

                {/* Separador */}
                <div className="border-t border-gray-200 dark:border-gray-700 pt-1" />

                {/* Linha 3: Código Contábil | Histórico Padrão */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="impostos-codigo-contabil" className={labelCls}>Código Contábil</label>
                    <input id="impostos-codigo-contabil" value={form.codigoContabil ?? ""} onChange={setF("codigoContabil")} placeholder="Código contábil" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="impostos-historico-padrao" className={labelCls}>Histórico Padrão</label>
                    <ComCadastroRapido tipo="historico-padrao" nomeItem="histórico padrão" aoCriar={(i) => { setHistoricosOpts((l) => comItemNovo(l, i)); setForm((prev) => ({ ...prev, historicoPadrao: i.descricao })); }}>
                      <select id="impostos-historico-padrao" value={form.historicoPadrao ?? ""} onChange={setF("historicoPadrao")} className={inputCls}>
                        <option value="">— Selecione —</option>
                        {historicosOpts.map(h => (
                          <option key={h.id} value={h.descricao}>{h.descricao}</option>
                        ))}
                      </select>
                    </ComCadastroRapido>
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
