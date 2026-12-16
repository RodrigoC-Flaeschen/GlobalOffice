import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, BarChart2, Search as SearchIcon } from "lucide-react";
import {
  inputCls, labelCls, iconBtnCls, btnPrimaryCls, btnSecondaryCls, selectCls, radioCls,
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

interface ContaRef { id: number; indice: string | null; nome: string; }

interface EstruturaDre {
  id: number | string;
  codigo: string | null;
  descricao: string;
  contaResultado: string | null;
  opcaoVinculacao: string | null;
  contasReferenciadas: ContaRef[] | null;
  contaResultado1: string | null;
  operacao: string | null;
  contaResultado2: string | null;
}

interface PlanoConta { id: number; indice: string | null; nome: string; tipo: string | null; }

const emptyForm = (): Omit<EstruturaDre, "id"> => ({
  codigo: "",
  descricao: "",
  contaResultado: "",
  opcaoVinculacao: "Conta título",
  contasReferenciadas: [],
  contaResultado1: "",
  operacao: "+",
  contaResultado2: "",
});

const OPERACOES = ["+", "-", "*", "/"];
const OPCOES_VINC = ["Conta título", "Conta movimento"];

const EstruturaDrePage: React.FC = () => {
  const pode = usePermission("estrutura-dre");
  const [items, setItems] = useState<EstruturaDre[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EstruturaDre | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [planoContas, setPlanoContas] = useState<PlanoConta[]>([]);
  const [buscaConta, setBuscaConta] = useState("");
  const [showLookup, setShowLookup] = useState(false);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/cadastros/estrutura-dre");
      const data = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
      setItems(Array.isArray(data) ? data : []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPlanoContas = useCallback(async () => {
    try {
      const res = await api.get("/v1/cadastros/plano-contas");
      const data = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
      setPlanoContas(Array.isArray(data) ? data : []);
    } catch { setPlanoContas([]); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(i =>
      i.descricao.toLowerCase().includes(q) ||
      (i.codigo ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError("");
    setBuscaConta("");
    setShowLookup(false);
    loadPlanoContas();
    setModalOpen(true);
  };

  const openEdit = (item: EstruturaDre) => {
    setEditing(item);
    setForm({
      codigo: item.codigo ?? "",
      descricao: item.descricao,
      contaResultado: item.contaResultado ?? "",
      opcaoVinculacao: item.opcaoVinculacao ?? "Conta título",
      contasReferenciadas: item.contasReferenciadas ?? [],
      contaResultado1: item.contaResultado1 ?? "",
      operacao: item.operacao ?? "+",
      contaResultado2: item.contaResultado2 ?? "",
    });
    setFormError("");
    setBuscaConta("");
    setShowLookup(false);
    loadPlanoContas();
    setModalOpen(true);
  };

  const closeModal = () => { setModalOpen(false); setEditing(null); setFormError(""); setShowLookup(false); };

  const f = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [field]: e.target.value }));

  const contasFiltradas = useMemo(() => {
    if (!buscaConta.trim()) return planoContas;
    const q = buscaConta.toLowerCase();
    return planoContas.filter(c => c.nome.toLowerCase().includes(q) || (c.indice ?? "").includes(q));
  }, [planoContas, buscaConta]);

  const addConta = (conta: PlanoConta) => {
    const already = (form.contasReferenciadas ?? []).some(c => c.id === conta.id);
    if (!already) {
      setForm(p => ({ ...p, contasReferenciadas: [...(p.contasReferenciadas ?? []), { id: conta.id, indice: conta.indice, nome: conta.nome }] }));
    }
    setBuscaConta("");
    setShowLookup(false);
  };

  const removeConta = (id: number) =>
    setForm(p => ({ ...p, contasReferenciadas: (p.contasReferenciadas ?? []).filter(c => c.id !== id) }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setFormError("");
    try {
      const payload = {
        codigo: form.codigo?.trim() || null,
        descricao: form.contaResultado?.trim() || form.codigo?.trim() || "",
        contaResultado: form.contaResultado?.trim() || null,
        opcaoVinculacao: form.opcaoVinculacao,
        contasReferenciadas: form.contasReferenciadas ?? [],
        contaResultado1: form.contaResultado1?.trim() || null,
        operacao: form.operacao,
        contaResultado2: form.contaResultado2?.trim() || null,
      };
      if (editing) {
        await api.put(`/v1/cadastros/estrutura-dre/${editing.id}`, payload);
        showToast("success", "Registro alterado com sucesso!");
      } else {
        await api.post("/v1/cadastros/estrutura-dre", payload);
        showToast("success", "Registro cadastrado com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: EstruturaDre) => {
    askConfirm({
      message: `Excluir "${item.descricao}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/estrutura-dre/${item.id}`);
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

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Estrutura DRE</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "registro" : "registros"} cadastrados</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={4} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<BarChart2 size={36} strokeWidth={1.5} />} titulo="Nenhum registro cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar registro", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="codigo" className={thCls}>Código</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="contaResultado" className={thCls}>Conta Resultado</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-mono text-brand-600 dark:text-brand-400`}>{item.codigo ?? "—"}</td>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.contaResultado ?? "—"}</td>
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
          <div className={modalBoxCls} style={{ width: "min(96vw, 760px)", maxHeight: "calc(100vh - 48px)" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Estrutura DRE" : "Nova Estrutura DRE"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="p-6 space-y-5 overflow-y-auto" style={{ maxHeight: "calc(100vh - 200px)" }}>

                {/* Linha 1: Código | Conta Resultado */}
                <div className="flex gap-3">
                  <div className="w-36">
                    <label htmlFor="estrutura-dre-codigo" className={labelCls}>Código</label>
                    <input id="estrutura-dre-codigo" autoFocus value={form.codigo ?? ""} onChange={f("codigo")} placeholder="Ex: 1.1" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="estrutura-dre-conta-resultado" className={labelCls}>Conta Resultado</label>
                    <input id="estrutura-dre-conta-resultado" value={form.contaResultado ?? ""} onChange={f("contaResultado")} placeholder="Conta resultado" className={inputCls} />
                  </div>
                </div>

                {/* Seção Indexação */}
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-sm font-semibold text-brand-600 dark:text-brand-400">Indexação</span>
                    <div className="flex-1 border-t border-gray-200 dark:border-gray-600" />
                  </div>

                  {/* Opção vinculação */}
                  <div className="flex flex-col gap-1 mb-4">
                    <label className={labelCls}>Opção para vinculação ao plano de contas</label>
                    <div className="flex items-center gap-6">
                      {OPCOES_VINC.map(op => (
                        <label key={op} className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
                          <input type="radio" name="opcaoVinculacao" value={op} checked={form.opcaoVinculacao === op}
                            onChange={() => setForm(p => ({ ...p, opcaoVinculacao: op }))} className={radioCls} />
                          {op}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Lista de Contas referenciadas */}
                  <div className="mb-1">
                    <label className={labelCls}>Lista de Contas referenciadas</label>
                  </div>
                  <div className="border border-gray-200 dark:border-gray-600 rounded-lg overflow-hidden">
                    <div className="flex items-center">
                      <table className="flex-1">
                        <thead className="bg-gray-50 dark:bg-gray-700">
                          <tr>
                            <th className={thCls}>Índice</th>
                            <th className={thCls}>Nome da Conta</th>
                            <th className="w-10" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                          {(form.contasReferenciadas ?? []).length === 0 ? (
                            <ListaVazia comoLinha compacto colunas={3} titulo="Nenhuma conta adicionada" />
                          ) : (form.contasReferenciadas ?? []).map(c => (
                            <tr key={c.id} className={trRowCls}>
                              <td className={`${tdCls} font-mono text-brand-600 dark:text-brand-400`}>{c.indice ?? "—"}</td>
                              <td className={`${tdCls} text-gray-800 dark:text-white`}>{c.nome}</td>
                              <td className="px-2">
                                <button type="button" onClick={() => removeConta(c.id)} className={iconBtnCls} title="Remover"><X size={13} /></button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="px-3 self-start pt-2">
                        <button
                          type="button"
                          onClick={() => setShowLookup(v => !v)}
                          className="p-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white transition"
                          title="Buscar conta"
                        >
                          <SearchIcon size={15} />
                        </button>
                      </div>
                    </div>
                    {showLookup && (
                      <div className="border-t border-gray-200 dark:border-gray-600 p-3 space-y-2 bg-gray-50 dark:bg-gray-800">
                        <div className="relative">
                          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                          <input
                            autoFocus
                            type="text"
                            placeholder="Pesquisar no plano de contas..."
                            value={buscaConta}
                            onChange={e => setBuscaConta(e.target.value)}
                            className={`${inputCls} pl-8`}
                          />
                        </div>
                        <div className="max-h-40 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                          {contasFiltradas.length === 0 ? (
                            <p className="text-center text-xs text-gray-400 py-4">Nenhuma conta encontrada</p>
                          ) : contasFiltradas.map(c => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => addConta(c)}
                              className="w-full text-left px-3 py-2 text-sm hover:bg-brand-50 dark:hover:bg-brand-900/20 flex gap-3"
                            >
                              <span className="font-mono text-brand-600 dark:text-brand-400 w-20 shrink-0">{c.indice ?? "—"}</span>
                              <span className="text-gray-800 dark:text-white">{c.nome}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Separador Ou */}
                  <div className="flex items-center gap-3 my-4">
                    <div className="flex-1 border-t border-gray-200 dark:border-gray-600" />
                    <span className="text-xs text-gray-400 font-medium">Ou</span>
                    <div className="flex-1 border-t border-gray-200 dark:border-gray-600" />
                  </div>

                  {/* Conta resultante de operação */}
                  <div className="flex flex-col gap-1">
                    <label className={labelCls}>Conta resultante de operação</label>
                    <div className="flex gap-3 items-end">
                      <div className="flex-1">
                        <label htmlFor="estrutura-dre-conta-resultado-1" className={labelCls}>Conta resultado 1</label>
                        <select id="estrutura-dre-conta-resultado-1" value={form.contaResultado1 ?? ""} onChange={f("contaResultado1")} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {planoContas.map(c => (
                            <option key={c.id} value={String(c.id)}>{c.indice ? `${c.indice} - ` : ""}{c.nome}</option>
                          ))}
                        </select>
                      </div>
                      <div className="w-24">
                        <label htmlFor="estrutura-dre-operacao" className={labelCls}>Operação</label>
                        <select id="estrutura-dre-operacao" value={form.operacao ?? "+"} onChange={f("operacao")} className={selectCls}>
                          {OPERACOES.map(op => <option key={op} value={op}>{op}</option>)}
                        </select>
                      </div>
                      <div className="flex-1">
                        <label htmlFor="estrutura-dre-conta-resultado-2" className={labelCls}>Conta resultado 2</label>
                        <select id="estrutura-dre-conta-resultado-2" value={form.contaResultado2 ?? ""} onChange={f("contaResultado2")} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {planoContas.map(c => (
                            <option key={c.id} value={String(c.id)}>{c.indice ? `${c.indice} - ` : ""}{c.nome}</option>
                          ))}
                        </select>
                      </div>
                    </div>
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
};

export default EstruturaDrePage;
