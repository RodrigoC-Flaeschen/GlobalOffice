/*
 * CadastroContratosPage — Cadastro e gestão de contratos financeiros.
 * Rota: /financeiro/contratos/cadastro
 * API: GET/POST/PUT/DELETE /v1/financeiro/contratos
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  modalOverlayCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  tabActiveCls,
  tabCls,
  tabBarCls,
  searchInputCls,
  textareaCls,
  maskCurrency,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Loader2, Plus, Search, X, Eye, Pencil, Trash2, CircleStop } from "lucide-react";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { usePermission } from "../../../hooks/usePermission";
import { ComCadastroRapido } from "../../../components/common/CadastroRapidoTabela";
import { comItemNovo } from "../../../components/common/cadastroRapido";

interface Contrato {
  id: number;
  numero: string | null;
  cliente: string | null;
  dataInicio: string | null;
  dataFim: string | null;
  valor: number | null;
  indiceCorrecao: string | null;
  status: string;
  observacoes: string | null;
}

const statusBadge = (s: string) => <EtiquetaStatus status={s} />;

const emptyForm = () => ({
  numero: "",
  assinatura: "",
  validade: "",
  cliente: "",
  modeloBoleto: "",
  indiceCorrecao: "",
  tipo: "",
  serie: "",
  centroCusto: "",
  classificacao: "",
  formaPagamento: "",
  naturezaOperacao: "",
  administrador: "",
  vendedor: "",
  objeto: "",
  observacao: "",
  infoAdicionais: "",
  status: "ativo",
});

export default function CadastroContratosPage() {
  const pode = usePermission("contratos-cadastro");
  const [items, setItems] = useState<Contrato[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"contratos" | "itens" | "documentos">("contratos");
  const [editing, setEditing] = useState<Contrato | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [statusFiltro, setStatusFiltro] = useState("todos");
  const [detailItem, setDetailItem] = useState<Contrato | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [clienteSugestoes, setClienteSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [clienteDropdownAberto, setClienteDropdownAberto] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);

  const [todosVendedores, setTodosVendedores] = useState<{ id: number; nome: string }[]>([]);
  const [vendedorSugestoes, setVendedorSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [vendedorDropdown, setVendedorDropdown] = useState(false);
  const vendedorRef = useRef<HTMLDivElement>(null);

  const [todosServicos, setTodosServicos] = useState<{ id: number; codigo: string | null; descricao: string }[]>([]);
  const [itemSugestoes, setItemSugestoes] = useState<{ id: number; codigo: string | null; descricao: string }[]>([]);
  const [itemDropdown, setItemDropdown] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);

  const [tiposDocumento, setTiposDocumento] = useState<{ id: number; descricao: string }[]>([]);

  const [documentosContrato, setDocumentosContrato] = useState<
    { id: number; dataRegistro: string; tipoDocumento: string; nomeArquivo: string; descricao: string }[]
  >([]);
  const [docForm, setDocForm] = useState({ dataRegistro: "", tipoDocumento: "", arquivo: null as File | null, descricao: "" });

  const [itensContrato, setItensContrato] = useState<
    { id: number; codigo: string; descricao: string; quantidade: string; valorUnitario: string; complemento: string }[]
  >([]);
  const [itemForm, setItemForm] = useState({ item: "", codigo: "", descricao: "", quantidade: "1", valorUnitario: "", complemento: "" });

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  useEffect(() => {
    document.body.style.overflow = modalOpen || detailOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [modalOpen, detailOpen]);

  useEffect(() => {
    const q = form.cliente.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdownAberto(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: 'true' } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setClienteDropdownAberto(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [form.cliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) {
        setClienteDropdownAberto(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    api.get("/v1/tabelas/tipos-documentos")
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setTiposDocumento(lista.filter((t: any) => t.ativo !== false).map((t: any) => ({ id: t.id, descricao: t.descricao ?? "" })));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    api.get("/v1/cadastros/servicos")
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setTodosServicos(lista.map((s: any) => ({ id: s.id, codigo: s.codigo ?? null, descricao: s.descricao ?? "" })));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (itemRef.current && !itemRef.current.contains(e.target as Node)) setItemDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    api.get("/v1/pessoas?tipoVendedor=true")
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setTodosVendedores(lista.map((p: any) => ({ id: p.id, nome: p.nome ?? p.razaoSocial ?? "" })));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (vendedorRef.current && !vendedorRef.current.contains(e.target as Node)) {
        setVendedorDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/financeiro/contratos")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => { setItems([]); setErroCarga(true); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    let lista = items;
    if (statusFiltro !== "todos") {
      lista = lista.filter((c) => c.status === statusFiltro);
    }
    if (busca.trim()) {
      const q = busca.toLowerCase();
      lista = lista.filter(
        (c) =>
          c.cliente?.toLowerCase().includes(q) ||
          c.numero?.toLowerCase().includes(q),
      );
    }
    return lista;
  }, [items, busca, statusFiltro]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError("");
    setActiveTab("contratos");
    setModalOpen(true);
  };

  const openEdit = (c: Contrato) => {
    setEditing(c);
    setForm({
      ...emptyForm(),
      numero: c.numero ?? "",
      assinatura: c.dataInicio ?? "",
      validade: c.dataFim ?? "",
      cliente: c.cliente ?? "",
      indiceCorrecao: c.indiceCorrecao ?? "",
      observacao: c.observacoes ?? "",
      status: c.status,
    });
    setFormError("");
    setActiveTab("contratos");
    setModalOpen(true);
  };

  const openDetail = (c: Contrato) => {
    setDetailItem(c);
    setDetailOpen(true);
  };

  const handleSave = async () => {
    if (!form.cliente.trim()) {
      setFormError("Cliente é obrigatório.");
      return;
    }
    setFormError("");
    setSaving(true);
    const payload = {
      numero: form.numero || null,
      cliente: form.cliente,
      dataInicio: form.assinatura || null,
      dataFim: form.validade || null,
      valor: 0,
      indiceCorrecao: form.indiceCorrecao || null,
      status: form.status,
      observacoes: form.observacao || null,
    };
    try {
      if (editing) {
        await api.put(`/v1/financeiro/contratos/${editing.id}`, payload);
        showToast("success", "Contrato atualizado com sucesso.");
      } else {
        await api.post("/v1/financeiro/contratos", payload);
        showToast("success", "Contrato criado com sucesso.");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar contrato.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (c: Contrato) => {
    askConfirm({
      title: "Excluir Contrato",
      message: `Deseja excluir o contrato${c.cliente ? ` de "${c.cliente}"` : ""}?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(`/v1/financeiro/contratos/${c.id}`);
          showToast("success", "Contrato excluído.");
          load();
        } catch {
          showToast("error", "Erro ao excluir contrato.");
        }
      },
    });
  };

  const handleEncerrar = (c: Contrato) => {
    askConfirm({
      title: "Encerrar Contrato",
      message: `Deseja encerrar o contrato${c.cliente ? ` de "${c.cliente}"` : ""}? Ele deixa de aparecer entre os ativos.`,
      confirmLabel: "Encerrar",
      variant: "warning",
      onConfirm: async () => {
        try {
          await api.put(`/v1/financeiro/contratos/${c.id}`, { status: "encerrado" });
          showToast("success", "Contrato encerrado.");
          load();
        } catch {
          showToast("error", "Erro ao encerrar contrato.");
        }
      },
    });
  };

  const set = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleVendedorChange = (v: string) => {
    set("vendedor", v);
    if (v.trim().length >= 1) {
      const q = v.toLowerCase();
      setVendedorSugestoes(todosVendedores.filter((p) => p.nome.toLowerCase().includes(q)).slice(0, 10));
      setVendedorDropdown(true);
    } else {
      setVendedorDropdown(false);
    }
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={() => { dialog.onConfirm(); closeDialog(); }}
        onCancel={closeDialog}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Cadastro de Contratos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {pode.canCreate && <button className={btnPrimaryCls} onClick={openNew}>
            <Plus size={15} />
            Novo
          </button>}
        </div>
      </div>

      {/* Filter panel */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div>
          <label className={`${labelCls} block mb-2`}>Contratos</label>
          <div className="flex flex-wrap gap-4">
            {[
              { value: "todos", label: "Todos" },
              { value: "ativo", label: "Ativos" },
              { value: "encerrado", label: "Encerrados" },
              { value: "cancelado", label: "Cancelados" },
            ].map((op) => (
              <label key={op.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="statusContrato"
                  value={op.value}
                  checked={statusFiltro === op.value}
                  onChange={() => setStatusFiltro(op.value)}
                  className="accent-blue-600"
                />
                {op.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por cliente ou número..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button aria-label="Limpar"
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="dataInicio" className={thCls}>Assinatura</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numero" className={thCls}>Número</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataFim" className={thCls}>Validade</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={7} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={7} aoTentarDeNovo={() => load()} />
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <p className="text-sm text-gray-400">Nenhum contrato encontrado</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(c.dataInicio)}</td>
                    <td className={tdCls}>{c.numero || "—"}</td>
                    <td className={tdCls}>{c.cliente || "—"}</td>
                    <td className={tdCls}>{fmtDate(c.dataFim)}</td>
                    <td className={tdCls}>{statusBadge(c.status)}</td>
                    <td className={tdIdCls}>
                      <IdBadge id={c.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button className={iconBtnCls} title="Ver detalhes" onClick={() => openDetail(c)}>
                          <Eye size={15} />
                        </button>
                        <button className={iconBtnCls} title="Editar" onClick={() => openEdit(c)}>
                          <Pencil size={15} />
                        </button>
                        {pode.canEdit && c.status === "ativo" && <button className={iconBtnCls} title="Encerrar contrato" onClick={() => handleEncerrar(c)}>
                          <CircleStop size={15} />
                        </button>}
                        {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => handleDelete(c)}>
                          <Trash2 size={15} />
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {/* Form Modal */}
      {modalOpen && (
        <Janela aoFechar={() => setModalOpen(false)} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-5xl shadow-xl">
            {/* Header */}
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Contrato" : "Novo Contrato"}</h2>
              <button aria-label="Fechar"
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tabs */}
            <div className={tabBarCls}>
              <button
                className={activeTab === "contratos" ? tabActiveCls : tabCls}
                onClick={() => setActiveTab("contratos")}
              >
                Contratos
              </button>
              <button
                className={activeTab === "itens" ? tabActiveCls : tabCls}
                onClick={() => setActiveTab("itens")}
              >
                Itens do contrato
              </button>
              <button
                className={activeTab === "documentos" ? tabActiveCls : tabCls}
                onClick={() => setActiveTab("documentos")}
              >
                Documentos
              </button>
            </div>

            {/* Tab Content */}
            <div className="p-6 space-y-4 overflow-y-auto max-h-[65vh]">
              {formError && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">
                  {formError}
                </div>
              )}

              {activeTab === "contratos" && (
                <>
                  {/* Row 1: Número | Assinatura | Validade | Botões */}
                  <div className="flex items-end gap-3 flex-wrap">
                    <div>
                      <label htmlFor="cadastro-contratos-numero" className={labelCls}>Número</label>
                      <input id="cadastro-contratos-numero"
                        type="text"
                        className={inputCls + " !w-32"}
                        value={form.numero}
                        onChange={(e) => set("numero", e.target.value)}
                        placeholder="Nº"
                      />
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-assinatura" className={labelCls}>Assinatura</label>
                      <DateInput id="cadastro-contratos-assinatura"
                        value={form.assinatura}
                        onChange={(e) => set("assinatura", e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-validade" className={labelCls}>Validade</label>
                      <DateInput id="cadastro-contratos-validade"
                        value={form.validade}
                        onChange={(e) => set("validade", e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Row 2: Cliente | Modelo de boleto | Índice de correção */}
                  <div className="grid grid-cols-4 gap-3">
                    <div className="col-span-2">
                      <label htmlFor="cadastro-contratos-cliente" className={labelCls}>Cliente *</label>
                      <div ref={clienteRef} className="relative">
                        <input id="cadastro-contratos-cliente"
                          type="text"
                          className={inputCls}
                          placeholder="Pesquisar cliente..."
                          value={form.cliente}
                          onChange={(e) => { set("cliente", e.target.value); setClienteDropdownAberto(true); }}
                          onFocus={() => clienteSugestoes.length > 0 && setClienteDropdownAberto(true)}
                          autoComplete="off"
                        />
                        {clienteDropdownAberto && clienteSugestoes.length > 0 && (
                          <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                            {clienteSugestoes.map((c) => (
                              <li
                                key={c.id}
                                className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                                onMouseDown={() => { set("cliente", c.nome); setClienteDropdownAberto(false); }}
                              >
                                {c.nome}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-modelo-de-boleto" className={labelCls}>Modelo de boleto</label>
                      <select id="cadastro-contratos-modelo-de-boleto" className={selectCls} value={form.modeloBoleto} onChange={(e) => set("modeloBoleto", e.target.value)}>
                        <option value="">-- Selecione --</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-indice-de-correcao" className={labelCls}>Índice de correção</label>
                      <select id="cadastro-contratos-indice-de-correcao" className={selectCls} value={form.indiceCorrecao} onChange={(e) => set("indiceCorrecao", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        <option value="IGPM">IGPM</option>
                        <option value="IPCA">IPCA</option>
                        <option value="INPC">INPC</option>
                        <option value="SELIC">SELIC</option>
                      </select>
                    </div>
                  </div>

                  {/* Row 3: Tipo | Série | Centro de Custo | Classificação */}
                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="cadastro-contratos-tipo" className={labelCls}>Tipo</label>
                      <select id="cadastro-contratos-tipo" className={selectCls} value={form.tipo} onChange={(e) => set("tipo", e.target.value)}>
                        <option value="">-- Selecione --</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-serie" className={labelCls}>Série</label>
                      <select id="cadastro-contratos-serie" className={selectCls} value={form.serie} onChange={(e) => set("serie", e.target.value)}>
                        <option value="">-- Selecione --</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-centro-de-custo" className={labelCls}>Centro de Custo</label>
                      <select id="cadastro-contratos-centro-de-custo" className={selectCls} value={form.centroCusto} onChange={(e) => set("centroCusto", e.target.value)}>
                        <option value="">-- Selecione --</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-classificacao" className={labelCls}>Classificação</label>
                      <select id="cadastro-contratos-classificacao" className={selectCls} value={form.classificacao} onChange={(e) => set("classificacao", e.target.value)}>
                        <option value="">-- Selecione --</option>
                      </select>
                    </div>
                  </div>

                  {/* Row 4: Forma de Pagamento | Natureza da Operação | Administrador | Vendedor */}
                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="cadastro-contratos-forma-de-pagamento" className={labelCls}>Forma de Pagamento</label>
                      <select id="cadastro-contratos-forma-de-pagamento" className={selectCls} value={form.formaPagamento} onChange={(e) => set("formaPagamento", e.target.value)}>
                        <option value="">-- Selecione --</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-natureza-da-operacao" className={labelCls}>Natureza da Operação</label>
                      <select id="cadastro-contratos-natureza-da-operacao" className={selectCls} value={form.naturezaOperacao} onChange={(e) => set("naturezaOperacao", e.target.value)}>
                        <option value="">-- Selecione --</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-administrador" className={labelCls}>Administrador</label>
                      <select id="cadastro-contratos-administrador" className={selectCls} value={form.administrador} onChange={(e) => set("administrador", e.target.value)}>
                        <option value="">-- Selecione --</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-vendedor" className={labelCls}>Vendedor</label>
                      <div className="relative" ref={vendedorRef}>
                        <input id="cadastro-contratos-vendedor"
                          type="text"
                          className={inputCls}
                          value={form.vendedor}
                          onChange={(e) => handleVendedorChange(e.target.value)}
                          onFocus={() => {
                            if (form.vendedor.trim()) {
                              const q = form.vendedor.toLowerCase();
                              setVendedorSugestoes(todosVendedores.filter((p) => p.nome.toLowerCase().includes(q)).slice(0, 10));
                              setVendedorDropdown(true);
                            }
                          }}
                          placeholder="Vendedor"
                          autoComplete="off"
                        />
                        {vendedorDropdown && vendedorSugestoes.length > 0 && (
                          <div className="absolute z-10 left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                            {vendedorSugestoes.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
                                onMouseDown={() => {
                                  set("vendedor", p.nome);
                                  setVendedorDropdown(false);
                                }}
                              >
                                {p.nome}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row 5: Objeto | Observação | Informações Adicionais */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="cadastro-contratos-objeto" className={labelCls}>Objeto</label>
                      <textarea id="cadastro-contratos-objeto"
                        className={textareaCls + " !min-h-[80px]"}
                        value={form.objeto}
                        onChange={(e) => set("objeto", e.target.value)}
                        placeholder="Objeto do contrato..."
                      />
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-observacao" className={labelCls}>Observação</label>
                      <textarea id="cadastro-contratos-observacao"
                        className={textareaCls + " !min-h-[80px]"}
                        value={form.observacao}
                        onChange={(e) => set("observacao", e.target.value)}
                        placeholder="Observações..."
                      />
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-informacoes-adicionais" className={labelCls}>Informações Adicionais</label>
                      <textarea id="cadastro-contratos-informacoes-adicionais"
                        className={textareaCls + " !min-h-[80px]"}
                        value={form.infoAdicionais}
                        onChange={(e) => set("infoAdicionais", e.target.value)}
                        placeholder="Informações adicionais..."
                      />
                    </div>
                  </div>
                </>
              )}

              {activeTab === "itens" && (
                <div className="space-y-4">
                  {/* Formulário de inclusão */}
                  <div className="grid grid-cols-4 gap-3">
                    <div className="col-span-2">
                      <label htmlFor="cadastro-contratos-item" className={labelCls}>Item</label>
                      <div className="relative" ref={itemRef}>
                        <input id="cadastro-contratos-item"
                          type="text"
                          className={inputCls}
                          placeholder="Pesquisar serviço..."
                          value={itemForm.item}
                          autoComplete="off"
                          onChange={(e) => {
                            const v = e.target.value;
                            setItemForm((p) => ({ ...p, item: v }));
                            if (v.trim().length >= 1) {
                              const q = v.toLowerCase();
                              setItemSugestoes(
                                todosServicos
                                  .filter((s) =>
                                    s.descricao.toLowerCase().includes(q) ||
                                    (s.codigo ?? "").toLowerCase().includes(q)
                                  )
                                  .slice(0, 10)
                              );
                              setItemDropdown(true);
                            } else {
                              setItemDropdown(false);
                            }
                          }}
                          onFocus={() => {
                            if (itemForm.item.trim() && itemSugestoes.length > 0) setItemDropdown(true);
                          }}
                        />
                        {itemDropdown && itemSugestoes.length > 0 && (
                          <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                            {itemSugestoes.map((s) => (
                              <li
                                key={s.id}
                                className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                                onMouseDown={() => {
                                  const label = s.codigo ? `${s.codigo} - ${s.descricao}` : s.descricao;
                                  setItemForm((p) => ({ ...p, item: label, codigo: s.codigo ?? "", descricao: s.descricao }));
                                  setItemDropdown(false);
                                }}
                              >
                                {s.codigo ? `${s.codigo} - ${s.descricao}` : s.descricao}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-quantidade" className={labelCls}>Quantidade</label>
                      <input id="cadastro-contratos-quantidade"
                        type="text"
                        className={inputCls + " !w-28"}
                        value={itemForm.quantidade}
                        onChange={(e) => setItemForm((p) => ({ ...p, quantidade: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label htmlFor="cadastro-contratos-valor-unitario" className={labelCls}>Valor unitário</label>
                      <input id="cadastro-contratos-valor-unitario"
                        type="text"
                        className={inputCls + " !w-[130px]"}
                        placeholder="R$ 0,00"
                        value={itemForm.valorUnitario}
                        onChange={(e) => setItemForm((p) => ({ ...p, valorUnitario: maskCurrency(e.target.value) }))}
                      />
                    </div>
                  </div>
                  <div className="flex items-end gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-contratos-complemento" className={labelCls}>Complemento</label>
                      <input id="cadastro-contratos-complemento"
                        type="text"
                        className={inputCls}
                        placeholder="Informação complementar"
                        value={itemForm.complemento}
                        onChange={(e) => setItemForm((p) => ({ ...p, complemento: e.target.value }))}
                      />
                    </div>
                    <button
                      className={btnPrimaryCls}
                      onClick={() => {
                        if (!itemForm.item.trim()) return;
                        setItensContrato((prev) => [
                          ...prev,
                          {
                            id: Date.now(),
                            codigo: itemForm.codigo,
                            descricao: itemForm.descricao || itemForm.item,
                            quantidade: itemForm.quantidade,
                            valorUnitario: itemForm.valorUnitario,
                            complemento: itemForm.complemento,
                          },
                        ]);
                        setItemForm({ item: "", codigo: "", descricao: "", quantidade: "1", valorUnitario: "", complemento: "" });
                      }}
                    >
                      <Plus size={14} />
                      Incluir
                    </button>
                  </div>

                  {/* Grid de itens */}
                  <div className="border border-gray-100 dark:border-gray-700 rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 dark:bg-gray-700">
                        <tr>
                          <th className={thCls}>Código</th>
                          <th className={thCls}>Descrição</th>
                          <th className={thCls}>Quantidade</th>
                          <th className={thCls}>Valor Unitário</th>
                          <th className={thCls}>Valor Total</th>
                          <th className={thIdCls}>Id</th>
                          <th className={thAcoesCls}>Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                        {itensContrato.length === 0 ? (
                          <ListaVazia comoLinha colunas={7} titulo="Nenhum item incluído" />
                        ) : (
                          itensContrato.map((it) => {
                            const qtd = parseFloat(it.quantidade.replace(",", ".")) || 0;
                            const vu = parseFloat((it.valorUnitario || "0").replace(/\./g, "").replace(",", ".")) || 0;
                            const total = `R$ ${(qtd * vu).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
                            return (
                              <tr key={it.id} className={trRowCls}>
                                <td className={tdCls}>{it.codigo || "—"}</td>
                                <td className={tdCls}>{it.descricao || "—"}</td>
                                <td className={tdCls}>{it.quantidade}</td>
                                <td className={tdCls}>{it.valorUnitario || "—"}</td>
                                <td className={tdCls}>{total}</td>
                                <td className={tdIdCls}><IdBadge id={it.id} /></td>
                                <td className={tdAcoesCls}>
                                  <button
                                    className={iconBtnCls}
                                    title="Remover"
                                    onClick={() => setItensContrato((prev) => prev.filter((x) => x.id !== it.id))}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === "documentos" && (
                <div className="space-y-4">
                  {/* Formulário */}
                  <div className="space-y-3">
                    {/* Linha 1: Data + Tipo */}
                    <div className="flex gap-3">
                      <div>
                        <label htmlFor="cadastro-contratos-data-registro" className={labelCls}>Data Registro</label>
                        <DateInput id="cadastro-contratos-data-registro"
                          value={docForm.dataRegistro}
                          onChange={(e) => setDocForm((p) => ({ ...p, dataRegistro: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="cadastro-contratos-tipo-de-documento" className={labelCls}>Tipo de Documento</label>
                        <ComCadastroRapido tipo="tipos-documentos" nomeItem="tipo de documento" aoCriar={(i) => { setTiposDocumento((l) => comItemNovo(l, i)); setDocForm((p) => ({ ...p, tipoDocumento: i.descricao })); }}>
                          <select id="cadastro-contratos-tipo-de-documento"
                            className={selectCls}
                            value={docForm.tipoDocumento}
                            onChange={(e) => setDocForm((p) => ({ ...p, tipoDocumento: e.target.value }))}
                          >
                            <option value="">-- Selecione --</option>
                            {tiposDocumento.map((t) => (
                              <option key={t.id} value={t.descricao}>{t.descricao}</option>
                            ))}
                          </select>
                        </ComCadastroRapido>
                      </div>
                    </div>
                    {/* Linha 2: Documento */}
                    <div>
                      <label htmlFor="cadastro-contratos-documento" className={labelCls}>Documento</label>
                      <input id="cadastro-contratos-documento"
                        type="file"
                        className="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-brand-50 file:text-brand-600 hover:file:bg-brand-100 dark:file:bg-brand-900/20 dark:file:text-brand-400 cursor-pointer"
                        onChange={(e) => setDocForm((p) => ({ ...p, arquivo: e.target.files?.[0] ?? null }))}
                      />
                    </div>
                    {/* Linha 3: Descrição + Incluir */}
                    <div className="flex items-end gap-3">
                      <div className="flex-1">
                        <label htmlFor="cadastro-contratos-descricao-do-documento" className={labelCls}>Descrição do documento</label>
                        <input id="cadastro-contratos-descricao-do-documento"
                          type="text"
                          className={inputCls}
                          placeholder="Descrição do documento"
                          value={docForm.descricao}
                          onChange={(e) => setDocForm((p) => ({ ...p, descricao: e.target.value }))}
                        />
                      </div>
                      <button
                        className={btnPrimaryCls}
                        onClick={() => {
                          if (!docForm.arquivo) return;
                          setDocumentosContrato((prev) => [
                            ...prev,
                            {
                              id: Date.now(),
                              dataRegistro: docForm.dataRegistro,
                              tipoDocumento: docForm.tipoDocumento,
                              nomeArquivo: docForm.arquivo!.name,
                              descricao: docForm.descricao,
                            },
                          ]);
                          setDocForm({ dataRegistro: "", tipoDocumento: "", arquivo: null, descricao: "" });
                        }}
                      >
                        <Plus size={14} />
                        Incluir
                      </button>
                    </div>
                  </div>

                  {/* Grid */}
                  <div className="border border-gray-100 dark:border-gray-700 rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 dark:bg-gray-700">
                        <tr>
                          <th className={thCls}>Data Registro</th>
                          <th className={thCls}>Tipo</th>
                          <th className={thCls}>Arquivo</th>
                          <th className={thCls}>Descrição</th>
                          <th className={thIdCls}>Id</th>
                          <th className={thAcoesCls}>Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                        {documentosContrato.length === 0 ? (
                          <ListaVazia comoLinha colunas={6} titulo="Nenhum documento incluído" />
                        ) : (
                          documentosContrato.map((doc) => (
                            <tr key={doc.id} className={trRowCls}>
                              <td className={tdCls}>{doc.dataRegistro ? fmtDate(doc.dataRegistro) : "—"}</td>
                              <td className={tdCls}>{doc.tipoDocumento || "—"}</td>
                              <td className={tdCls}>{doc.nomeArquivo}</td>
                              <td className={tdCls}>{doc.descricao || "—"}</td>
                              <td className={tdIdCls}><IdBadge id={doc.id} /></td>
                              <td className={tdAcoesCls}>
                                <button
                                  className={iconBtnCls}
                                  title="Remover"
                                  onClick={() => setDocumentosContrato((prev) => prev.filter((x) => x.id !== doc.id))}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setModalOpen(false)} disabled={saving}>
                Cancelar
              </button>
              {(editing ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving && <Loader2 size={13} className="animate-spin" />}
                {saving ? "Gravando..." : "Gravar Dados"}
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {/* Detail Modal */}
      {detailOpen && detailItem && (
        <Janela aoFechar={() => setDetailOpen(false)} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-xl">
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes do Contrato</h2>
              <button aria-label="Fechar"
                onClick={() => setDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              <div>
                <p className={labelCls}>Número</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.numero || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Status</p>
                <div>{statusBadge(detailItem.status)}</div>
              </div>
              <div>
                <p className={labelCls}>Cliente</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.cliente || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Índice de Correção</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.indiceCorrecao || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Assinatura</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtDate(detailItem.dataInicio)}</p>
              </div>
              <div>
                <p className={labelCls}>Validade</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtDate(detailItem.dataFim)}</p>
              </div>
              <div>
                <p className={labelCls}>Valor</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtMoney(detailItem.valor)}</p>
              </div>
              <div className="col-span-2">
                <p className={labelCls}>Observações</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.observacoes || "—"}</p>
              </div>
            </div>
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setDetailOpen(false)}>
                Fechar
              </button>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
