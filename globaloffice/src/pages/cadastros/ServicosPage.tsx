import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Briefcase } from "lucide-react";
import {
  inputCls, labelCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalOverlayCls, modalHeaderCls, modalTitleCls, modalFooterCls,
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

interface Servico {
  id: number;
  codigo: string | null;
  exigibilidade: string | null;
  identNaoExigibilidade: string | null;
  numeroProcesso: string | null;
  descricao: string;
  planoContas: string | null;
  cfop: string | null;
  codServico: string | null;
  itemListaServicos: string | null;
  codigoNbs: string | null;
  valor: number | string | null;
  moeda: string | null;
  csosn: string | null;
  issPct: number | null;
  pisPct: number | null;
  cofinsPct: number | null;
  cstPis: string | null;
  cstCofins: string | null;
  mvaSt: number | null;
  codigoCest: string | null;
  codTribNacional: string | null;
  clasTribBscbs: string | null;
  ibscbsCst: string | null;
  codServTribMun: string | null;
  operacaoOnerosa: boolean | null;
  cstIbsCbsTribRegular: string | null;
  clasTribTribRegular: string | null;
  creditoPresumido: string | null;
  codigoContabil: string | null;
  historicoPadrao: string | null;
}

interface TabelaItem { id: number; descricao: string; codigo?: string | null; }

const MOEDAS = ["BRL", "USD", "EUR"];

const IBSCBS_CST_OPTS = [
  { value: "Nenhum", label: "Nenhum" },
  { value: "000", label: "000 — Tributada pelo IBS e CBS" },
  { value: "010", label: "010 — Tributada pelo IBS e isenta do CBS" },
  { value: "011", label: "011 — Tributada pelo IBS e imune do CBS" },
  { value: "200", label: "200 — Isenta de IBS e tributada pela CBS" },
  { value: "220", label: "220 — Isenta de IBS e CBS" },
  { value: "221", label: "221 — Isenta de IBS e imune de CBS" },
  { value: "222", label: "222 — Isenta de IBS (decisão judicial) e imune de CBS" },
  { value: "400", label: "400 — Imune de IBS e tributada pela CBS" },
  { value: "410", label: "410 — Imune de IBS e isenta do CBS" },
  { value: "510", label: "510 — Imune de IBS e CBS" },
  { value: "515", label: "515 — Imune de IBS e CBS (templos/partidos)" },
  { value: "550", label: "550 — Não incidência de IBS e CBS" },
  { value: "620", label: "620 — Diferimento de IBS e CBS" },
  { value: "800", label: "800 — Suspensão de IBS e CBS" },
  { value: "810", label: "810 — Suspensão de IBS e tributada pela CBS" },
  { value: "811", label: "811 — Suspensão de IBS e isenta do CBS" },
  { value: "820", label: "820 — Suspensão do CBS e tributado pelo IBS" },
  { value: "830", label: "830 — Suspensão do CBS e isenta do IBS" },
];

const EXIGIBILIDADES = [
  { value: "1", label: "Exigível" },
  { value: "2", label: "Não incidência" },
  { value: "3", label: "Isenção" },
  { value: "4", label: "Exportação" },
  { value: "5", label: "Imunidade" },
  { value: "6", label: "Suspensa por Decisão Judicial" },
  { value: "7", label: "Suspensa por Procedimento Administrativo" },
];

const emptyForm = () => ({
  codigo: "", exigibilidade: "", identNaoExigibilidade: "", numeroProcesso: "",
  descricao: "", planoContas: "", cfop: "", codServico: "", itemListaServicos: "", codigoNbs: "",
  valor: null as string | null, moeda: "BRL", csosn: "",
  issPct: "", pisPct: "", cofinsPct: "",
  cstPis: "", cstCofins: "", mvaSt: "", codigoCest: "",
  codTribNacional: "", clasTribBscbs: "", ibscbsCst: "", codServTribMun: "",
  operacaoOnerosa: false,
  cstIbsCbsTribRegular: "", clasTribTribRegular: "", creditoPresumido: "",
  codigoContabil: "", historicoPadrao: "",
});

const divider = (label: string) => (
  <div className="border-t border-gray-200 dark:border-gray-700 pt-1 mt-1">
    <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</span>
  </div>
);

export default function ServicosPage() {
  const pode = usePermission("servicos");
  const [items, setItems] = useState<Servico[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Servico | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const [planoContasOpts, setPlanoContasOpts] = useState<TabelaItem[]>([]);
  const [cfopOpts, setCfopOpts] = useState<TabelaItem[]>([]);
  const [csosnOpts, setCsosnOpts] = useState<TabelaItem[]>([]);
  const [cstPisOpts, setCstPisOpts] = useState<TabelaItem[]>([]);
  const [cstCofinsOpts, setCstCofinsOpts] = useState<TabelaItem[]>([]);
  const [historicosOpts, setHistoricosOpts] = useState<TabelaItem[]>([]);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/cadastros/servicos");
      const data = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
      setItems(Array.isArray(data) ? data : []);
    } catch { setItems([]); setErroCarga(true); } finally { setLoading(false); }
  }, []);

  const loadTabela = (path: string, setter: (d: TabelaItem[]) => void) =>
    api.get(path).then(r => {
      const d = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      const arr: TabelaItem[] = Array.isArray(d) ? d : [];
      arr.sort((a, b) => {
        const na = parseFloat((a.codigo ?? "").replace(/\D/g, "")) || 0;
        const nb = parseFloat((b.codigo ?? "").replace(/\D/g, "")) || 0;
        if (na !== nb) return na - nb;
        return (a.descricao ?? "").localeCompare(b.descricao ?? "", "pt-BR");
      });
      setter(arr);
    }).catch(() => {});

  useEffect(() => {
    load();
    api.get("/v1/cadastros/plano-contas").then(r => {
      const d = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      const arr = (Array.isArray(d) ? d : [])
        .filter((p: any) => p.tipo === "Conta Movimento")
        .map((p: any) => ({ id: p.id, descricao: p.nome, codigo: p.indice ?? null }));
      setPlanoContasOpts(arr);
    }).catch(() => {});
    loadTabela("/v1/tabelas/cfop", setCfopOpts);
    loadTabela("/v1/tabelas/csosn", setCsosnOpts);
    loadTabela("/v1/tabelas/cst-pis", setCstPisOpts);
    loadTabela("/v1/tabelas/cst-cofins", setCstCofinsOpts);
    loadTabela("/v1/tabelas/historico-padrao", setHistoricosOpts);
  }, [load]);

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

  const setF = (field: keyof ReturnType<typeof emptyForm>) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const openNew = () => { setEditing(null); setForm(emptyForm()); setFormError(""); campos.limparTodos(); setModalOpen(true); };

  const openEdit = (item: Servico) => {
    setEditing(item);
    setForm({
      codigo: item.codigo ?? "",
      exigibilidade: item.exigibilidade ?? "",
      identNaoExigibilidade: item.identNaoExigibilidade ?? "",
      numeroProcesso: item.numeroProcesso ?? "",
      descricao: item.descricao,
      planoContas: item.planoContas ?? "",
      cfop: item.cfop ?? "",
      codServico: item.codServico ?? "",
      itemListaServicos: item.itemListaServicos ?? "",
      codigoNbs: item.codigoNbs ?? "",
      valor: item.valor != null ? formatCurrency(Number(item.valor)) : null,
      moeda: item.moeda ?? "BRL",
      csosn: item.csosn ?? "",
      issPct: item.issPct != null ? parseFloat(String(item.issPct)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "",
      pisPct: item.pisPct != null ? parseFloat(String(item.pisPct)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "",
      cofinsPct: item.cofinsPct != null ? parseFloat(String(item.cofinsPct)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "",
      cstPis: item.cstPis ?? "",
      cstCofins: item.cstCofins ?? "",
      mvaSt: item.mvaSt != null ? parseFloat(String(item.mvaSt)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "",
      codigoCest: item.codigoCest ?? "",
      codTribNacional: item.codTribNacional ?? "",
      clasTribBscbs: item.clasTribBscbs ?? "",
      ibscbsCst: item.ibscbsCst ?? "",
      codServTribMun: item.codServTribMun ?? "",
      operacaoOnerosa: item.operacaoOnerosa ?? false,
      cstIbsCbsTribRegular: item.cstIbsCbsTribRegular ?? "",
      clasTribTribRegular: item.clasTribTribRegular ?? "",
      creditoPresumido: item.creditoPresumido ?? "",
      codigoContabil: item.codigoContabil ?? "",
      historicoPadrao: item.historicoPadrao ?? "",
    });
    setFormError(""); campos.limparTodos(); setModalOpen(true);
  };

  const closeModal = () => setModalOpen(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.descricao.trim()) { campos.marcar("descricao", "Descrição é obrigatória."); return; }
    setSaving(true); setFormError(""); campos.limparTodos();
    try {
      const n = (v: string) => v !== "" ? parseFloat(v.replace(",", ".")) : null;
      const payload = {
        codigo: form.codigo || null,
        exigibilidade: form.exigibilidade || null,
        identNaoExigibilidade: form.identNaoExigibilidade || null,
        numeroProcesso: form.numeroProcesso || null,
        descricao: form.descricao.trim(),
        planoContas: form.planoContas || null,
        cfop: form.cfop || null,
        codServico: form.codServico || null,
        itemListaServicos: form.itemListaServicos || null,
        codigoNbs: form.codigoNbs || null,
        valor: form.valor ? Number(String(form.valor).replace(/\./g, "").replace(",", ".")) : null,
        moeda: form.moeda || null,
        csosn: form.csosn || null,
        issPct: n(form.issPct),
        pisPct: n(form.pisPct),
        cofinsPct: n(form.cofinsPct),
        cstPis: form.cstPis || null,
        cstCofins: form.cstCofins || null,
        mvaSt: n(form.mvaSt),
        codigoCest: form.codigoCest || null,
        codTribNacional: form.codTribNacional || null,
        clasTribBscbs: form.clasTribBscbs || null,
        ibscbsCst: form.ibscbsCst || null,
        codServTribMun: form.codServTribMun || null,
        operacaoOnerosa: form.operacaoOnerosa,
        cstIbsCbsTribRegular: form.cstIbsCbsTribRegular || null,
        clasTribTribRegular: form.clasTribTribRegular || null,
        creditoPresumido: form.creditoPresumido || null,
        codigoContabil: form.codigoContabil || null,
        historicoPadrao: form.historicoPadrao || null,
      };
      if (editing) {
        await api.put(`/v1/cadastros/servicos/${editing.id}`, payload);
        showToast("success", "Serviço atualizado com sucesso!");
      } else {
        await api.post("/v1/cadastros/servicos", payload);
        showToast("success", "Serviço cadastrado com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally { setSaving(false); }
  };

  const handleDelete = (item: Servico) => {
    askConfirm({
      message: `Excluir serviço "${item.descricao}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/servicos/${item.id}`);
            showToast("success", "Serviço excluído com sucesso!");
            load();
          } catch { showToast("error", "Erro ao excluir. Tente novamente."); }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const pctInput = (field: keyof ReturnType<typeof emptyForm>, label: string) => (
    <div>
      <label htmlFor="servicos-campo" className={labelCls}>{label}</label>
      <div className="relative">
        <input id="servicos-campo"
          type="text" inputMode="decimal"
          value={(form as any)[field]}
          onChange={setF(field)}
          placeholder="0,00"
          className={`${inputCls} pr-7`}
        />
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">%</span>
      </div>
    </div>
  );

  /** Lista de uma tabela. Com `cadastro`, ganha o "+" para cadastrar o item na hora. */
  const sel = (
    field: keyof ReturnType<typeof emptyForm>, label: string, opts: TabelaItem[],
    cadastro?: { tipo: string; nomeItem: string; setOpts: React.Dispatch<React.SetStateAction<TabelaItem[]>> },
  ) => {
    const lista = (
      <select id="servicos-campo-2" value={(form as any)[field] ?? ""} onChange={setF(field)} className={inputCls}>
        <option value="">— Selecione —</option>
        {opts.map(o => <option key={o.id} value={o.descricao}>{o.codigo ? `${o.codigo} — ` : ""}{o.descricao}</option>)}
      </select>
    );
    return (
      <div>
        <label htmlFor="servicos-campo-2" className={labelCls}>{label}</label>
        {cadastro ? (
          <ComCadastroRapido tipo={cadastro.tipo} nomeItem={cadastro.nomeItem} aoCriar={(i) => { cadastro.setOpts((l) => comItemNovo(l, i)); setForm((prev) => ({ ...prev, [field]: i.descricao })); }}>
            {lista}
          </ComCadastroRapido>
        ) : lista}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Serviços</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "registro" : "registros"}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por código ou descrição..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Briefcase size={36} strokeWidth={1.5} />} titulo="Nenhum serviço cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar serviço", aoClicar: openNew } : undefined} />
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
                    <td className={`${tdCls} font-mono`}>{item.codigo ?? "—"}</td>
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

      {/* ── Modal ─────────────────────────────────────────────────────────── */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl flex flex-col"
            style={{ width: "min(96vw, 900px)", maxHeight: "calc(100vh - 48px)" }}>

            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Serviço" : "Novo Serviço"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>

            <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6 space-y-3">

                {/* Linha 1: Código | Exigibilidade | Ident. não exigibilidade | Nº do Processo */}
                <div className="flex gap-3">
                  <div className="w-28">
                    <label htmlFor="servicos-codigo" className={labelCls}>Código</label>
                    <input id="servicos-codigo" value={form.codigo} onChange={setF("codigo")} placeholder="Ex: SRV001" className={inputCls} />
                  </div>
                  <div className="w-56">
                    <label htmlFor="servicos-exigibilidade" className={labelCls}>Exigibilidade</label>
                    <select id="servicos-exigibilidade" value={form.exigibilidade} onChange={setF("exigibilidade")} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {EXIGIBILIDADES.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label htmlFor="servicos-ident-nao-exigibilidade" className={labelCls}>Ident. não exigibilidade</label>
                    <input id="servicos-ident-nao-exigibilidade" value={form.identNaoExigibilidade} onChange={setF("identNaoExigibilidade")} placeholder="Identificação" className={inputCls} />
                  </div>
                  <div className="w-44">
                    <label htmlFor="servicos-numero-do-processo" className={labelCls}>Número do Processo</label>
                    <input id="servicos-numero-do-processo" value={form.numeroProcesso} onChange={setF("numeroProcesso")} placeholder="Nº processo" className={inputCls} />
                  </div>
                </div>

                {/* Linha 2: Descrição | Plano de Contas */}
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label htmlFor="servicos-descricao" className={labelCls}>Descrição</label>
                    <input id="servicos-descricao" value={form.descricao} onChange={setF("descricao")} placeholder="Descrição do serviço" {...campos.props("descricao")} className={campos.cls("descricao", inputCls)} />
                    <MensagemCampo campos={campos} nome="descricao" />
                  </div>
                  <div className="w-64">
                    {sel("planoContas", "Plano de Contas", planoContasOpts)}
                  </div>
                </div>

                {/* Linha 3: CFOP | Cód. Serviço | Item Lista de Serviços | Código NBS */}
                <div className="flex gap-3">
                  <div className="max-w-[200px] flex-1">
                    {sel("cfop", "CFOP", cfopOpts)}
                  </div>
                  <div className="w-36">
                    <label htmlFor="servicos-cod-servico" className={labelCls}>Cód. Serviço</label>
                    <input id="servicos-cod-servico" value={form.codServico} onChange={setF("codServico")} placeholder="Código" className={inputCls} />
                  </div>
                  <div className="max-w-[130px] flex-1">
                    <label htmlFor="servicos-item-lista-de-servicos" className={labelCls}>Item Lista de Serviços</label>
                    <input id="servicos-item-lista-de-servicos" value={form.itemListaServicos} onChange={setF("itemListaServicos")} placeholder="Item LC116" className={inputCls} />
                  </div>
                  <div className="w-36">
                    <label htmlFor="servicos-codigo-nbs" className={labelCls}>Código NBS</label>
                    <input id="servicos-codigo-nbs" value={form.codigoNbs} onChange={setF("codigoNbs")} placeholder="NBS" className={inputCls} />
                  </div>
                </div>

                {/* Linha 4: Valor | Moeda | CSOSN */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="servicos-valor" className={labelCls}>Valor</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">R$</span>
                      <input id="servicos-valor"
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
                  <div className="w-28">
                    <label htmlFor="servicos-moeda" className={labelCls}>Moeda</label>
                    <select id="servicos-moeda" value={form.moeda} onChange={setF("moeda")} className={inputCls}>
                      {MOEDAS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    {sel("csosn", "CSOSN", csosnOpts)}
                  </div>
                </div>

                {/* Separador Tributação */}
                {divider("Tributação")}

                {/* Linha 5: ISS % | PIS % | COFINS % */}
                <div className="flex gap-3">
                  <div className="flex-1">{pctInput("issPct", "ISS %")}</div>
                  <div className="flex-1">{pctInput("pisPct", "PIS %")}</div>
                  <div className="flex-1">{pctInput("cofinsPct", "COFINS %")}</div>
                </div>

                {/* Linha 6: CST_PIS | CST_COFINS | MVA ST % | Código CEST */}
                <div className="flex gap-3">
                  <div className="flex-1">{sel("cstPis", "CST PIS", cstPisOpts)}</div>
                  <div className="flex-1">{sel("cstCofins", "CST COFINS", cstCofinsOpts)}</div>
                  <div className="w-28">{pctInput("mvaSt", "MVA ST %")}</div>
                  <div className="w-36">
                    <label htmlFor="servicos-codigo-cest" className={labelCls}>Código CEST</label>
                    <input id="servicos-codigo-cest" value={form.codigoCest} onChange={setF("codigoCest")} placeholder="CEST" className={inputCls} />
                  </div>
                </div>

                {/* Linha 7: Cód.Trib Nacional | Clas.Trib BSCBS | IBSCBS_CST | Operação Onerosa */}
                <div className="flex gap-3 items-end">
                  <div className="w-44">
                    <label htmlFor="servicos-cod-trib-nacional" className={labelCls}>Cód. Trib. Nacional</label>
                    <input id="servicos-cod-trib-nacional" value={form.codTribNacional} onChange={setF("codTribNacional")} placeholder="Código trib." className={inputCls} />
                  </div>
                  <div className="w-44">
                    <label htmlFor="servicos-clas-trib-bscbs" className={labelCls}>Clas. Trib. BSCBS</label>
                    <input id="servicos-clas-trib-bscbs" value={form.clasTribBscbs} onChange={setF("clasTribBscbs")} placeholder="Classificação" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="servicos-ibscbs-cst" className={labelCls}>IBSCBS CST</label>
                    <select id="servicos-ibscbs-cst" value={form.ibscbsCst ?? ""} onChange={setF("ibscbsCst")} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {IBSCBS_CST_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pb-1.5 shrink-0">
                    <input
                      type="checkbox"
                      id="operacaoOnerosa"
                      checked={!!form.operacaoOnerosa}
                      onChange={e => setForm(prev => ({ ...prev, operacaoOnerosa: e.target.checked }))}
                      className="w-4 h-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                    />
                    <label htmlFor="operacaoOnerosa" className="text-xs text-gray-600 dark:text-gray-300 cursor-pointer select-none">
                      Operação onerosa
                    </label>
                  </div>
                </div>

                {/* Linha 8: Cód.Serv.Trib.Mun | CST IBS/CBS Trib.Regular | Clas.Trib Trib.Regular | Crédito presumido */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="servicos-cod-serv-trib-mun" className={labelCls}>Cód. Serv. Trib. Mun.</label>
                    <input id="servicos-cod-serv-trib-mun" value={form.codServTribMun} onChange={setF("codServTribMun")} placeholder="Cód. trib. municipal" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="servicos-cst-ibs-cbs-trib-regular" className={labelCls}>CST IBS/CBS - Trib. Regular</label>
                    <select id="servicos-cst-ibs-cbs-trib-regular" value={form.cstIbsCbsTribRegular ?? ""} onChange={setF("cstIbsCbsTribRegular")} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {IBSCBS_CST_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="w-44">
                    <label htmlFor="servicos-clas-trib-trib-regular" className={labelCls}>Clas. Trib - Trib. Regular</label>
                    <input id="servicos-clas-trib-trib-regular" value={form.clasTribTribRegular} onChange={setF("clasTribTribRegular")} placeholder="Classificação" className={inputCls} />
                  </div>
                  <div className="w-44">
                    <label htmlFor="servicos-credito-presumido" className={labelCls}>Crédito presumido</label>
                    <select id="servicos-credito-presumido" value={form.creditoPresumido ?? ""} onChange={setF("creditoPresumido")} className={inputCls}>
                      <option value="">— Selecione —</option>
                      <option value="Nenhum">Nenhum</option>
                      {["cp01","cp02","cp03","cp04","cp05","cp06","cp07","cp08","cp09","cp10","cp11","cp12","cp13"].map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Separador Contabilidade */}
                {divider("Contabilidade")}

                {/* Linha 9: Código Contábil | Histórico Padrão */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="servicos-codigo-contabil" className={labelCls}>Código Contábil</label>
                    <input id="servicos-codigo-contabil" value={form.codigoContabil} onChange={setF("codigoContabil")} placeholder="Código contábil" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    {sel("historicoPadrao", "Histórico Padrão", historicosOpts, { tipo: "historico-padrao", nomeItem: "histórico padrão", setOpts: setHistoricosOpts })}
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
