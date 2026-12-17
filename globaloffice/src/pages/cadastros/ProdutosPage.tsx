import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Package } from "lucide-react";
import {
  inputCls, labelCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalOverlayCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  searchInputCls, fieldErrorCls,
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

interface Produto {
  id: number;
  codigo: string | null;
  tipoTributacao: string | null;
  descricao: string;
  planoContas: string | null;
  unidade: string | null;
  cfop: string | null;
  ncm: string | null;
  valor: number | string | null;
  moeda: string | null;
  csosn: string | null;
  icmsPct: number | null;
  cstIcms: string | null;
  reducaoPct: number | null;
  reposicao: string | null;
  pisPct: number | null;
  cstPis: string | null;
  mvaSt: number | null;
  codigoCest: string | null;
  cofinsPct: number | null;
  cstCofins: string | null;
  origem: string | null;
  ipiPct: number | null;
  cstIpi: string | null;
  ean: string | null;
  codigoContabil: string | null;
  historicoPadrao: string | null;
  marca: string | null;
  referencia: string | null;
  photoUrl: string | null;
  valorUnitario: number | null;
}

interface TabelaItem { id: number; descricao: string; codigo?: string | null; }

const MOEDAS = ["BRL", "USD", "EUR"];
const TIPOS_TRIB = ["Normal", "Isento", "Retida", "Substituta"];

const emptyForm = () => ({
  codigo: "", tipoTributacao: "", descricao: "", planoContas: "",
  unidade: "", cfop: "", ncm: "",
  valor: null as string | null, moeda: "BRL", csosn: "",
  icmsPct: "", cstIcms: "", reducaoPct: "", reposicao: "",
  pisPct: "", cstPis: "", mvaSt: "", codigoCest: "",
  cofinsPct: "", cstCofins: "", origem: "",
  ipiPct: "", cstIpi: "", ean: "",
  codigoContabil: "", historicoPadrao: "",
  marca: "", referencia: "",
});

const divider = (label: string) => (
  <div className="border-t border-gray-200 dark:border-gray-700 pt-1 mt-1">
    <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</span>
  </div>
);

export default function ProdutosPage() {
  const pode = usePermission("produtos");
  const [erroFoto, setErroFoto] = useState("");
  const [items, setItems] = useState<Produto[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Produto | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const [planoContasOpts, setPlanoContasOpts] = useState<TabelaItem[]>([]);
  const [cfopOpts, setCfopOpts] = useState<TabelaItem[]>([]);
  const [csosnOpts, setCsosnOpts] = useState<TabelaItem[]>([]);
  const [cstIcmsOpts, setCstIcmsOpts] = useState<TabelaItem[]>([]);
  const [cstPisOpts, setCstPisOpts] = useState<TabelaItem[]>([]);
  const [cstCofinsOpts, setCstCofinsOpts] = useState<TabelaItem[]>([]);
  const [origemOpts, setOrigemOpts] = useState<TabelaItem[]>([]);
  const [cstIpiOpts, setCstIpiOpts] = useState<TabelaItem[]>([]);
  const [historicosOpts, setHistoricosOpts] = useState<TabelaItem[]>([]);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");

  const resolvePhotoUrl = (url: string) => {
    if (!url) return "";
    if (url.startsWith("http") || url.startsWith("blob:")) return url;
    const apiBase = (import.meta.env.VITE_API_URL as string) ?? "http://localhost:3000/api";
    return `${apiBase.replace(/\/api$/, "")}${url}`;
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErroFoto("A foto deve ter no máximo 10 MB. Escolha uma imagem menor.");
      e.target.value = "";
      return;
    }
    setErroFoto("");
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/cadastros/produtos");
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
    loadTabela("/v1/tabelas/cst-icms", setCstIcmsOpts);
    loadTabela("/v1/tabelas/cst-pis", setCstPisOpts);
    loadTabela("/v1/tabelas/cst-cofins", setCstCofinsOpts);
    loadTabela("/v1/tabelas/origem-mercadorias", setOrigemOpts);
    loadTabela("/v1/tabelas/cst-ipi", setCstIpiOpts);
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

  const openNew = () => { setEditing(null); setForm(emptyForm()); setFormError(""); campos.limparTodos(); setPhotoFile(null); setPhotoPreview(""); setModalOpen(true); };

  const openEdit = (item: Produto) => {
    setEditing(item);
    setForm({
      codigo: item.codigo ?? "",
      tipoTributacao: item.tipoTributacao ?? "",
      descricao: item.descricao,
      planoContas: item.planoContas ?? "",
      unidade: item.unidade ?? "",
      cfop: item.cfop ?? "",
      ncm: item.ncm ?? "",
      valor: item.valor != null ? formatCurrency(Number(item.valor)) : null,
      moeda: item.moeda ?? "BRL",
      csosn: item.csosn ?? "",
      icmsPct: item.icmsPct != null ? String(item.icmsPct) : "",
      cstIcms: item.cstIcms ?? "",
      reducaoPct: item.reducaoPct != null ? String(item.reducaoPct) : "",
      reposicao: item.reposicao ?? "",
      pisPct: item.pisPct != null ? String(item.pisPct) : "",
      cstPis: item.cstPis ?? "",
      mvaSt: item.mvaSt != null ? String(item.mvaSt) : "",
      codigoCest: item.codigoCest ?? "",
      cofinsPct: item.cofinsPct != null ? String(item.cofinsPct) : "",
      cstCofins: item.cstCofins ?? "",
      origem: item.origem ?? "",
      ipiPct: item.ipiPct != null ? String(item.ipiPct) : "",
      cstIpi: item.cstIpi ?? "",
      ean: item.ean ?? "",
      codigoContabil: item.codigoContabil ?? "",
      historicoPadrao: item.historicoPadrao ?? "",
      marca: item.marca ?? "",
      referencia: item.referencia ?? "",
    });
    setPhotoFile(null);
    setPhotoPreview(item.photoUrl ? resolvePhotoUrl(item.photoUrl) : "");
    setFormError(""); campos.limparTodos(); setModalOpen(true);
  };

  const closeModal = () => setModalOpen(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.descricao.trim()) { campos.marcar("descricao", "Descrição é obrigatória."); return; }
    setSaving(true); setFormError(""); campos.limparTodos();
    try {
      const n = (v: string) => v !== "" ? parseFloat(v) : null;
      const payload = {
        codigo: form.codigo || null,
        tipoTributacao: form.tipoTributacao || null,
        descricao: form.descricao.trim(),
        planoContas: form.planoContas || null,
        unidade: form.unidade || null,
        cfop: form.cfop || null,
        ncm: form.ncm || null,
        valor: form.valor ? Number(String(form.valor).replace(/\./g, "").replace(",", ".")) : null,
        moeda: form.moeda || null,
        csosn: form.csosn || null,
        icmsPct: n(form.icmsPct),
        cstIcms: form.cstIcms || null,
        reducaoPct: n(form.reducaoPct),
        reposicao: form.reposicao || null,
        pisPct: n(form.pisPct),
        cstPis: form.cstPis || null,
        mvaSt: n(form.mvaSt),
        codigoCest: form.codigoCest || null,
        cofinsPct: n(form.cofinsPct),
        cstCofins: form.cstCofins || null,
        origem: form.origem || null,
        ipiPct: n(form.ipiPct),
        cstIpi: form.cstIpi || null,
        ean: form.ean || null,
        codigoContabil: form.codigoContabil || null,
        historicoPadrao: form.historicoPadrao || null,
        marca: form.marca || null,
        referencia: form.referencia || null,
      };
      let savedId: number;
      if (editing) {
        await api.put(`/v1/cadastros/produtos/${editing.id}`, payload);
        savedId = editing.id;
      } else {
        const res = await api.post("/v1/cadastros/produtos", payload);
        savedId = res.data?.data?.id ?? res.data?.id;
      }
      if (photoFile && savedId) {
        try {
          const fd = new FormData();
          fd.append("photo", photoFile);
          await api.patch(`/v1/cadastros/produtos/${savedId}/photo`, fd, {
            transformRequest: [(data, headers) => { if (headers) delete (headers as any)["Content-Type"]; return data; }],
          });
        } catch { showToast("error", "Dados salvos, mas houve um erro ao salvar a foto."); }
      }
      showToast("success", editing ? "Produto atualizado com sucesso!" : "Produto cadastrado com sucesso!");
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally { setSaving(false); }
  };

  const handleDelete = (item: Produto) => {
    askConfirm({
      message: `Excluir produto "${item.descricao}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/produtos/${item.id}`);
            showToast("success", "Produto excluído com sucesso!");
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
      <label htmlFor="produtos-campo" className={labelCls}>{label}</label>
      <div className="relative">
        <input id="produtos-campo"
          type="text"
          inputMode="decimal"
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
      <select id="produtos-campo-2" value={(form as any)[field] ?? ""} onChange={setF(field)} className={inputCls}>
        <option value="">— Selecione —</option>
        {opts.map(o => <option key={o.id} value={o.descricao}>{o.codigo ? `${o.codigo} — ` : ""}{o.descricao}</option>)}
      </select>
    );
    return (
      <div>
        <label htmlFor="produtos-campo-2" className={labelCls}>{label}</label>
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
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Produtos</h1>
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
          <EsqueletoTabela colunas={7} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Package size={36} strokeWidth={1.5} />} titulo="Nenhum produto cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar produto", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="codigo" className={thCls}>Código</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="descricao" className={thCls}>Descrição</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="unidade" className={thCls}>UM</ThOrdenavel>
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
                    <td className={tdCls}>{item.unidade ?? "—"}</td>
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
              <h2 className={modalTitleCls}>{editing ? "Editar Produto" : "Novo Produto"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>

            <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6 space-y-3">

                {/* Linha 1: Código | Tipo de Tributação | Foto */}
                <div className="flex gap-3 items-end">
                  <div className="w-36">
                    <label htmlFor="produtos-codigo" className={labelCls}>Código</label>
                    <input id="produtos-codigo" value={form.codigo} onChange={setF("codigo")} placeholder="Ex: PROD001" className={inputCls} />
                  </div>
                  <div className="w-48">
                    <label htmlFor="produtos-tipo-de-tributacao" className={labelCls}>Tipo de Tributação</label>
                    <select id="produtos-tipo-de-tributacao" value={form.tipoTributacao} onChange={setF("tipoTributacao")} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {TIPOS_TRIB.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="flex-1 flex items-center gap-3 justify-end">
                    <div className="flex flex-col items-end">
                      <label htmlFor="produtos-foto-do-produto" className={labelCls}>Foto do produto</label>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-dashed border-brand-400 text-brand-600 dark:text-brand-400 text-2xs font-medium cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 transition">
                        <span>📷 Selecionar imagem</span>
                        <input id="produtos-foto-do-produto" type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
                      </label>
                      {erroFoto && <p role="alert" className={fieldErrorCls}>{erroFoto}</p>}
                    </div>
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-600 flex-shrink-0 border-2 border-gray-300 dark:border-gray-500">
                      {photoPreview
                        ? <img src={photoPreview} alt="Foto" className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">Foto</div>
                      }
                    </div>
                  </div>
                </div>

                {/* Linha 2: Descrição | Plano de Contas */}
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label htmlFor="produtos-descricao" className={labelCls}>Descrição</label>
                    <input id="produtos-descricao" value={form.descricao} onChange={setF("descricao")} placeholder="Descrição do produto" {...campos.props("descricao")} className={campos.cls("descricao", inputCls)} />
                    <MensagemCampo campos={campos} nome="descricao" />
                  </div>
                  <div className="flex-1">
                    {sel("planoContas", "Plano de Contas", planoContasOpts)}
                  </div>
                </div>

                {/* Linha 3: UM | CFOP | NCM */}
                <div className="flex gap-3">
                  <div className="w-24">
                    <label htmlFor="produtos-um" className={labelCls}>UM</label>
                    <input id="produtos-um" value={form.unidade} onChange={setF("unidade")} placeholder="UN, KG..." className={inputCls} />
                  </div>
                  <div className="flex-1 max-w-[396px]">
                    {sel("cfop", "CFOP", cfopOpts)}
                  </div>
                  <div className="w-36">
                    <label htmlFor="produtos-ncm" className={labelCls}>NCM</label>
                    <input id="produtos-ncm" value={form.ncm} onChange={setF("ncm")} placeholder="NCM" className={inputCls} />
                  </div>
                </div>

                {/* Linha 4: Valor | Moeda | CSOSN */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="produtos-valor" className={labelCls}>Valor</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">R$</span>
                      <input id="produtos-valor"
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
                    <label htmlFor="produtos-moeda" className={labelCls}>Moeda</label>
                    <select id="produtos-moeda" value={form.moeda} onChange={setF("moeda")} className={inputCls}>
                      {MOEDAS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    {sel("csosn", "CSOSN", csosnOpts)}
                  </div>
                </div>

                {/* Separador fiscal */}
                {divider("Tributação")}

                {/* ICMS: % | CST_ICMS | Redução % | Reposição */}
                <div className="flex gap-3">
                  <div className="w-28">{pctInput("icmsPct", "ICMS %")}</div>
                  <div className="flex-1">{sel("cstIcms", "CST ICMS", cstIcmsOpts)}</div>
                  <div className="w-28">{pctInput("reducaoPct", "Redução %")}</div>
                  <div className="w-32">
                    <label htmlFor="produtos-reposicao" className={labelCls}>Reposição</label>
                    <input id="produtos-reposicao" value={form.reposicao} onChange={setF("reposicao")} placeholder="Reposição" className={inputCls} />
                  </div>
                </div>

                {/* PIS: % | CST_PIS | MVA ST % | Código CEST */}
                <div className="flex gap-3">
                  <div className="w-28">{pctInput("pisPct", "PIS %")}</div>
                  <div className="flex-1">{sel("cstPis", "CST PIS", cstPisOpts)}</div>
                  <div className="w-28">{pctInput("mvaSt", "MVA ST %")}</div>
                  <div className="w-32">
                    <label htmlFor="produtos-codigo-cest" className={labelCls}>Código CEST</label>
                    <input id="produtos-codigo-cest" value={form.codigoCest} onChange={setF("codigoCest")} placeholder="CEST" className={inputCls} />
                  </div>
                </div>

                {/* COFINS: % | CST_COFINS | Origem */}
                <div className="flex gap-3">
                  <div className="w-28">{pctInput("cofinsPct", "COFINS %")}</div>
                  <div className="flex-1">{sel("cstCofins", "CST COFINS", cstCofinsOpts)}</div>
                  <div className="flex-1">{sel("origem", "Origem", origemOpts)}</div>
                </div>

                {/* IPI: % | CST_IPI | EAN */}
                <div className="flex gap-3">
                  <div className="w-28">{pctInput("ipiPct", "IPI %")}</div>
                  <div className="flex-1">{sel("cstIpi", "CST IPI", cstIpiOpts)}</div>
                  <div className="w-48">
                    <label htmlFor="produtos-ean" className={labelCls}>EAN</label>
                    <input id="produtos-ean" value={form.ean} onChange={setF("ean")} placeholder="Código de barras" className={inputCls} />
                  </div>
                </div>

                {/* Separador contábil */}
                {divider("Contabilidade")}

                {/* Código Contábil | Histórico Padrão */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="produtos-codigo-contabil" className={labelCls}>Código Contábil</label>
                    <input id="produtos-codigo-contabil" value={form.codigoContabil} onChange={setF("codigoContabil")} placeholder="Código contábil" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    {sel("historicoPadrao", "Histórico Padrão", historicosOpts, { tipo: "historico-padrao", nomeItem: "histórico padrão", setOpts: setHistoricosOpts })}
                  </div>
                </div>

                {/* Marca | Referência */}
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label htmlFor="produtos-marca" className={labelCls}>Marca</label>
                    <input id="produtos-marca" value={form.marca} onChange={setF("marca")} placeholder="Marca" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="produtos-referencia" className={labelCls}>Referência</label>
                    <input id="produtos-referencia" value={form.referencia} onChange={setF("referencia")} placeholder="Referência" className={inputCls} />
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
