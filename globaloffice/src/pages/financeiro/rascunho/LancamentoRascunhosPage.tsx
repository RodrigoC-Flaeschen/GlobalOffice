/*
 * LancamentoRascunhosPage — Lançamento e gestão de rascunhos financeiros.
 * Rota: /financeiro/rascunho/lancamento
 * API: GET/POST/PUT/DELETE /v1/financeiro/rascunhos
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  iconBtnDangerCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  modalOverlayCls,
  modalFooterCls,
  searchInputCls,
  textareaCls,
  tabActiveCls,
  tabCls,
  tabBarCls,
  fmtDate,
  maskCurrency,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useAcaoUnica } from "../../../hooks/useAcaoUnica";
import { usePagination } from "../../../hooks/usePagination";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Loader2, Search, X, Eye, Pencil, Trash2, CheckCircle2, Plus } from "lucide-react";
import { formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";
import { usePermission } from "../../../hooks/usePermission";
import { ComCadastroRapido } from "../../../components/common/CadastroRapidoTabela";
import { comOpcaoNova } from "../../../components/common/cadastroRapido";

interface Rascunho {
  id: number;
  data: string | null;
  dataVencimento: string | null;
  dataFechamento: string | null;
  cliente: string | null;
  clienteId: number | null;
  favorecido: string | null;
  favorecidoId: number | null;
  processo: string | null;
  escritorio: string | null;
  escritorioId: number | null;
  formaPagamento: string | null;
  formaPagamentoId: number | null;
  centroCustos: string | null;
  centroCustoId: number | null;
  valorTotal: number | null;
  situacao: string;
  observacoes: string | null;
}

interface OpcaoSimples {
  id: number;
  nome: string;
}

interface RascunhoItem {
  id: number;
  codigo: string | null;
  descricao: string;
  complemento: string | null;
  um: string;
  qtd: number;
  valorUnitario: number;
  valorTotal: number;
}

interface RascunhoParcela {
  id: number;
  numeroParcela: number;
  vencimento: string;
  valor: number;
}

interface CatalogoItem {
  id: number;
  codigo: string | null;
  descricao: string;
  valor: number | null;
  um: string | null;
  origem: string;
}

type Tab = "corpo" | "itens" | "parcelas";

const statusBadge = (s: string) => <EtiquetaStatus status={s} />;

const hojeISO = () => new Date().toISOString().slice(0, 10);

const parseCurrencyBR = (v: string): number => {
  const d = v.replace(/\D/g, "");
  return d ? parseInt(d, 10) / 100 : 0;
};

const toMaskedCurrency = (v: number): string => maskCurrency(String(Math.round(v * 100)));

const empty = () => ({
  data: "",
  clienteId: null as number | null,
  clienteNome: "",
  favorecidoId: null as number | null,
  favorecidoNome: "",
  escritorioId: "" as number | "",
  processo: "",
  formaPagamentoId: "" as number | "",
  centroCustoId: "" as number | "",
  valorTotal: "",
  situacao: "aberto",
  dataFechamento: "" as string | null,
  observacoes: "",
});

export default function LancamentoRascunhosPage() {
  const pode = usePermission("rascunho-lancamento");
  const [items, setItems] = useState<Rascunho[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("corpo");
  const [editing, setEditing] = useState<Rascunho | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  // ─── Opções (Escritório, Forma de pagamento, Centro de custos) ──────────
  const [escritorios, setEscritorios] = useState<OpcaoSimples[]>([]);
  const [formasPagamento, setFormasPagamento] = useState<OpcaoSimples[]>([]);
  const [centrosCusto, setCentrosCusto] = useState<OpcaoSimples[]>([]);

  useEffect(() => {
    api.get("/v1/escritorios").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setEscritorios(lista.map((e: { id: number; escritorio: string }) => ({ id: e.id, nome: e.escritorio })));
    }).catch(() => {});
    api.get("/v1/cadastros/formas-pagamento").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setFormasPagamento(lista.map((f: { id: number; descricao: string }) => ({ id: f.id, nome: f.descricao })));
    }).catch(() => {});
    api.get("/v1/tabelas/centros-custos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setCentrosCusto(lista.map((c: { id: number; descricao: string }) => ({ id: c.id, nome: c.descricao })));
    }).catch(() => {});
  }, []);

  // ─── Autocomplete Cliente ────────────────────────────────────────────────
  const [clienteSugestoes, setClienteSugestoes] = useState<OpcaoSimples[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipClienteRef = useRef(false);

  useEffect(() => {
    if (skipClienteRef.current) { skipClienteRef.current = false; return; }
    const q = form.clienteNome.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdown(false); return; }
    const timer = setTimeout(() => {
      api.get("/v1/pessoas", { params: { nome: q, limit: 10 } })
        .then((res) => {
          const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
          setClienteSugestoes(lista.map((p: { id: number; nome: string }) => ({ id: p.id, nome: p.nome })));
          setClienteDropdown(true);
        })
        .catch(() => setClienteSugestoes([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [form.clienteNome]);

  // ─── Autocomplete Favorecido ─────────────────────────────────────────────
  const [favorecidoSugestoes, setFavorecidoSugestoes] = useState<OpcaoSimples[]>([]);
  const [favorecidoDropdown, setFavorecidoDropdown] = useState(false);
  const favorecidoRef = useRef<HTMLDivElement>(null);
  const skipFavorecidoRef = useRef(false);

  useEffect(() => {
    if (skipFavorecidoRef.current) { skipFavorecidoRef.current = false; return; }
    const q = form.favorecidoNome.trim();
    if (q.length < 2) { setFavorecidoSugestoes([]); setFavorecidoDropdown(false); return; }
    const timer = setTimeout(() => {
      api.get("/v1/pessoas", { params: { nome: q, limit: 10 } })
        .then((res) => {
          const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
          setFavorecidoSugestoes(lista.map((p: { id: number; nome: string }) => ({ id: p.id, nome: p.nome })));
          setFavorecidoDropdown(true);
        })
        .catch(() => setFavorecidoSugestoes([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [form.favorecidoNome]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
      if (favorecidoRef.current && !favorecidoRef.current.contains(e.target as Node)) setFavorecidoDropdown(false);
      if (itemRef.current && !itemRef.current.contains(e.target as Node)) setItemDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ─── Itens do rascunho ───────────────────────────────────────────────────
  const emptyItemForm = () => ({ item: "", codigo: "", descricao: "", complemento: "", um: "UN", qtd: "1", valorUnitario: "" });
  const [itensRascunho, setItensRascunho] = useState<RascunhoItem[]>([]);
  const [itensLoading, setItensLoading] = useState(false);
  const [itemForm, setItemForm] = useState(emptyItemForm());
  const [editandoItemId, setEditandoItemId] = useState<number | null>(null);
  const [gravandoItem, setGravandoItem] = useState(false);
  const tempItemIdRef = useRef(0);
  const nextTempItemId = () => --tempItemIdRef.current;

  const [catalogo, setCatalogo] = useState<CatalogoItem[]>([]);
  useEffect(() => {
    const normalizar = (data: unknown): { id: number; codigo?: string; descricao: string; valor?: number; unidade?: string }[] =>
      Array.isArray(data) ? data : (data as { data?: unknown[] })?.data as never[] ?? [];
    const mapear = (origem: string) => (s: { id: number; codigo?: string; descricao: string; valor?: number; unidade?: string }): CatalogoItem => ({
      id: s.id, codigo: s.codigo ?? null, descricao: s.descricao, valor: s.valor != null ? Number(s.valor) : null, um: s.unidade ?? null, origem,
    });
    Promise.all([
      api.get("/v1/cadastros/servicos").then((res) => normalizar(res.data).map(mapear("Serviço"))).catch(() => []),
      api.get("/v1/cadastros/produtos").then((res) => normalizar(res.data).map(mapear("Produto"))).catch(() => []),
    ]).then(([servicos, produtos]) => setCatalogo([...servicos, ...produtos]));
  }, []);

  const [itemSugestoes, setItemSugestoes] = useState<CatalogoItem[]>([]);
  const [itemDropdown, setItemDropdown] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);

  const buscarItem = (texto: string) => {
    setItemForm((f) => ({ ...f, item: texto, codigo: "", descricao: texto }));
    const q = texto.trim().toLowerCase();
    if (q.length < 2) { setItemSugestoes([]); setItemDropdown(false); return; }
    setItemSugestoes(catalogo.filter((c) => c.descricao.toLowerCase().includes(q)).slice(0, 10));
    setItemDropdown(true);
  };

  const selecionarItemCatalogo = (c: CatalogoItem) => {
    setItemForm((f) => ({
      ...f,
      item: c.descricao,
      codigo: c.codigo ?? "",
      descricao: c.descricao,
      um: c.um ?? "UN",
      valorUnitario: c.valor != null ? toMaskedCurrency(c.valor) : f.valorUnitario,
    }));
    setItemDropdown(false);
  };

  const loadItens = useCallback((rascunhoId: number) => {
    setItensLoading(true);
    api.get(`/v1/financeiro/rascunhos/${rascunhoId}/itens`)
      .then((res) => setItensRascunho(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setItensRascunho([]))
      .finally(() => setItensLoading(false));
  }, []);

  const abrirEditarItem = (it: RascunhoItem) => {
    setEditandoItemId(it.id);
    setItemForm({
      item: it.descricao, codigo: it.codigo ?? "", descricao: it.descricao,
      complemento: it.complemento ?? "", um: it.um, qtd: String(it.qtd), valorUnitario: toMaskedCurrency(it.valorUnitario),
    });
  };

  const cancelarEdicaoItem = () => {
    setEditandoItemId(null);
    setItemForm(emptyItemForm());
  };

  const handleGravarItem = async () => {
    if (!itemForm.descricao.trim()) {
      showToast("error", "Informe o item.");
      return;
    }
    const qtd = parseFloat(itemForm.qtd.replace(",", ".")) || 0;
    const valorUnitario = parseCurrencyBR(itemForm.valorUnitario);
    const valorTotal = qtd * valorUnitario;
    const payload = { codigo: itemForm.codigo || null, descricao: itemForm.descricao, complemento: itemForm.complemento || null, um: itemForm.um, qtd, valorUnitario };

    setGravandoItem(true);
    try {
      if (editandoItemId != null) {
        if (editandoItemId <= 0) {
          setItensRascunho((prev) => prev.map((it) => (it.id === editandoItemId ? { ...it, ...payload, valorTotal } : it)));
        } else {
          await api.put(`/v1/financeiro/rascunhos/itens/${editandoItemId}`, payload);
          if (editing) loadItens(editing.id);
        }
      } else if (editing) {
        await api.post(`/v1/financeiro/rascunhos/${editing.id}/itens`, payload);
        loadItens(editing.id);
      } else {
        setItensRascunho((prev) => [...prev, { id: nextTempItemId(), ...payload, valorTotal }]);
      }
      if (editing) load();
      cancelarEdicaoItem();
    } catch {
      showToast("error", "Erro ao gravar item.");
    } finally {
      setGravandoItem(false);
    }
  };

  const handleRemoverItem = async (it: RascunhoItem) => {
    if (it.id <= 0) {
      setItensRascunho((prev) => prev.filter((i) => i.id !== it.id));
      return;
    }
    try {
      await api.delete(`/v1/financeiro/rascunhos/itens/${it.id}`);
      if (editing) { loadItens(editing.id); load(); }
    } catch {
      showToast("error", "Erro ao remover item.");
    }
  };

  const valorTotalItens = useMemo(() => itensRascunho.reduce((s, it) => s + Number(it.valorTotal), 0), [itensRascunho]);

  // ─── Controle de parcelas ────────────────────────────────────────────────
  const [parcelas, setParcelas] = useState<RascunhoParcela[]>([]);
  const [parcelasLoading, setParcelasLoading] = useState(false);
  const [parcelaForm, setParcelaForm] = useState({ primeiroVencimento: "", qtdParcelas: "" });
  const [gravandoParcelas, setGravandoParcelas] = useState(false);
  const [editandoParcela, setEditandoParcela] = useState<RascunhoParcela | null>(null);
  const tempParcelaIdRef = useRef(0);
  const nextTempParcelaId = () => --tempParcelaIdRef.current;

  const loadParcelas = useCallback((rascunhoId: number) => {
    setParcelasLoading(true);
    api.get(`/v1/financeiro/rascunhos/${rascunhoId}/parcelas`)
      .then((res) => setParcelas(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setParcelas([]))
      .finally(() => setParcelasLoading(false));
  }, []);

  const gerarParcelasPreview = (primeiroVencimento: string, qtdParcelas: number, valorTotal: number): RascunhoParcela[] => {
    const valorBase = Math.floor((valorTotal / qtdParcelas) * 100) / 100;
    const lista: RascunhoParcela[] = [];
    for (let i = 0; i < qtdParcelas; i++) {
      const vencimento = new Date(primeiroVencimento + "T12:00:00");
      vencimento.setDate(vencimento.getDate() + i * 30);
      const valor = i === qtdParcelas - 1 ? Math.round((valorTotal - valorBase * (qtdParcelas - 1)) * 100) / 100 : valorBase;
      lista.push({ id: nextTempParcelaId(), numeroParcela: i + 1, vencimento: vencimento.toISOString().slice(0, 10), valor });
    }
    return lista;
  };

  const handleGerarParcelas = async () => {
    const qtdParcelas = parseInt(parcelaForm.qtdParcelas, 10) || 0;
    if (!parcelaForm.primeiroVencimento || qtdParcelas < 1) {
      showToast("error", "Informe o 1º vencimento e a quantidade de parcelas.");
      return;
    }
    const valorTotal = editing ? Number(editing.valorTotal) || 0 : valorTotalItens;
    setGravandoParcelas(true);
    try {
      if (editing) {
        await api.post(`/v1/financeiro/rascunhos/${editing.id}/parcelas/gerar`, {
          primeiroVencimento: parcelaForm.primeiroVencimento, qtdParcelas, valorTotal,
        });
        loadParcelas(editing.id);
      } else {
        setParcelas(gerarParcelasPreview(parcelaForm.primeiroVencimento, qtdParcelas, valorTotal));
      }
      showToast("success", "Parcelas geradas.");
    } catch {
      showToast("error", "Erro ao gerar parcelas.");
    } finally {
      setGravandoParcelas(false);
    }
  };

  const abrirEditarParcela = (p: RascunhoParcela) => setEditandoParcela(p);

  // Trava o "Salvar parcela" enquanto grava.
  const gravacaoParcela = useAcaoUnica();
  const handleSalvarEdicaoParcela = () => gravacaoParcela.executar(async () => {
    if (!editandoParcela) return;
    if (editandoParcela.id <= 0) {
      setParcelas((prev) => prev.map((p) => (p.id === editandoParcela.id ? editandoParcela : p)));
      setEditandoParcela(null);
      return;
    }
    try {
      await api.put(`/v1/financeiro/parcelas-rascunho/${editandoParcela.id}`, { vencimento: editandoParcela.vencimento, valor: editandoParcela.valor });
      if (editing) loadParcelas(editing.id);
      setEditandoParcela(null);
    } catch {
      showToast("error", "Erro ao editar parcela.");
    }
  });

  const handleRemoverParcela = async (p: RascunhoParcela) => {
    if (p.id <= 0) {
      setParcelas((prev) => prev.filter((x) => x.id !== p.id));
      return;
    }
    try {
      await api.delete(`/v1/financeiro/parcelas-rascunho/${p.id}`);
      if (editing) loadParcelas(editing.id);
    } catch {
      showToast("error", "Erro ao remover parcela.");
    }
  };

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/financeiro/rascunhos")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => { setItems([]); setErroCarga(true); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((r) => r.cliente?.toLowerCase().includes(q) || r.processo?.toLowerCase().includes(q));
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => {
    setEditing(null);
    setForm(empty());
    setFormError("");
    setActiveTab("corpo");
    setItensRascunho([]);
    setParcelas([]);
    cancelarEdicaoItem();
    setParcelaForm({ primeiroVencimento: "", qtdParcelas: "" });
    setModalOpen(true);
  };

  const openEdit = (r: Rascunho) => {
    setEditing(r);
    setForm({
      data: r.data ?? "",
      clienteId: r.clienteId,
      clienteNome: r.cliente ?? "",
      favorecidoId: r.favorecidoId,
      favorecidoNome: r.favorecido ?? "",
      escritorioId: r.escritorioId ?? "",
      processo: r.processo ?? "",
      formaPagamentoId: r.formaPagamentoId ?? "",
      centroCustoId: r.centroCustoId ?? "",
      valorTotal: r.valorTotal != null ? String(r.valorTotal) : "",
      situacao: r.situacao,
      dataFechamento: r.dataFechamento,
      observacoes: r.observacoes ?? "",
    });
    setFormError("");
    setActiveTab("corpo");
    cancelarEdicaoItem();
    setParcelaForm({ primeiroVencimento: "", qtdParcelas: "" });
    loadItens(r.id);
    loadParcelas(r.id);
    setModalOpen(true);
  };

  const montarPayload = () => ({
    data: form.data,
    clienteId: form.clienteId,
    favorecidoId: form.favorecidoId,
    escritorioId: form.escritorioId || null,
    processo: form.processo || null,
    formaPagamentoId: form.formaPagamentoId || null,
    centroCustoId: form.centroCustoId || null,
    valorTotal: parseFloat(form.valorTotal) || 0,
    situacao: form.situacao,
    dataFechamento: form.dataFechamento || null,
    observacoes: form.observacoes || null,
  });

  const handleSave = async () => {
    if (!form.data) {
      setFormError("Data é obrigatória.");
      return;
    }
    setFormError("");
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/v1/financeiro/rascunhos/${editing.id}`, montarPayload());
        showToast("success", "Rascunho atualizado com sucesso.");
      } else {
        const res = await api.post("/v1/financeiro/rascunhos", montarPayload());
        const salvo: Rascunho = res.data?.data ?? res.data;
        for (const it of itensRascunho) {
          await api.post(`/v1/financeiro/rascunhos/${salvo.id}/itens`, {
            codigo: it.codigo, descricao: it.descricao, complemento: it.complemento,
            um: it.um, qtd: it.qtd, valorUnitario: it.valorUnitario,
          });
        }
        const qtdParcelas = parseInt(parcelaForm.qtdParcelas, 10) || 0;
        if (parcelaForm.primeiroVencimento && qtdParcelas > 0) {
          await api.post(`/v1/financeiro/rascunhos/${salvo.id}/parcelas/gerar`, {
            primeiroVencimento: parcelaForm.primeiroVencimento,
            qtdParcelas,
            valorTotal: valorTotalItens,
          });
        }
        showToast("success", "Rascunho criado com sucesso.");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar rascunho.");
    } finally {
      setSaving(false);
    }
  };

  const handleFechamento = async () => {
    if (editing) {
      try {
        await api.put(`/v1/financeiro/rascunhos/${editing.id}`, { ...montarPayload(), situacao: "fechado", dataFechamento: hojeISO() });
        showToast("success", "Rascunho fechado.");
        setForm((f) => ({ ...f, situacao: "fechado", dataFechamento: hojeISO() }));
        load();
      } catch {
        showToast("error", "Erro ao fechar rascunho.");
      }
    } else {
      setForm((f) => ({ ...f, situacao: "fechado", dataFechamento: hojeISO() }));
      showToast("success", "O rascunho será gravado como fechado.");
    }
  };

  const handleDelete = (r: Rascunho) => {
    askConfirm({
      title: "Excluir Rascunho",
      message: `Deseja excluir o rascunho${r.cliente ? ` de "${r.cliente}"` : ""}?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(`/v1/financeiro/rascunhos/${r.id}`);
          showToast("success", "Rascunho excluído.");
          load();
        } catch {
          showToast("error", "Erro ao excluir rascunho.");
        } finally {
          closeDialog();
        }
      },
    });
  };

  const set = <K extends keyof ReturnType<typeof empty>>(field: K, value: ReturnType<typeof empty>[K]) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Lançamento de Rascunhos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        {pode.canCreate && <button className={btnPrimaryCls} onClick={openNew}>
          <Plus size={16} /> Novo
        </button>}
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por cliente ou processo..."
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
                <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valorTotal" className={cn(thCls, "text-right")}>Valor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="centroCustos" className={thCls}>Centro de Custos</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="processo" className={thCls}>Processo</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="situacao" className={thCls}>Situação</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={8} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={8} aoTentarDeNovo={() => load()} />
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12">
                    <p className="text-sm text-gray-400">Nenhum rascunho encontrado</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((r) => (
                  <tr key={r.id} className={trRowCls}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(r.data)}</td>
                    <td className={tdCls}>{r.cliente || "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(r.valorTotal)}</td>
                    <td className={tdCls}>{r.centroCustos || "—"}</td>
                    <td className={tdCls}>{r.processo || "—"}</td>
                    <td className={tdCls}>{statusBadge(r.situacao)}</td>
                    <td className={tdIdCls}>
                      <IdBadge id={r.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button className={iconBtnCls} title="Ver detalhes" onClick={() => openEdit(r)}>
                          <Eye size={15} />
                        </button>
                        <button className={iconBtnCls} title="Editar" onClick={() => openEdit(r)}>
                          <Pencil size={15} />
                        </button>
                        {pode.canDelete && <button className={iconBtnDangerCls} title="Excluir" onClick={() => handleDelete(r)}>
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

      {/* Modal de lançamento */}
      {modalOpen && (
        <Janela aoFechar={() => setModalOpen(false)} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-[96vw] xl:max-w-[1100px] shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <div>
                <h2 className="text-lg font-semibold text-gray-800 dark:text-white">Rascunho de Vendas</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">Lançamentos</p>
              </div>
              <button aria-label="Fechar" onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={20} />
              </button>
            </div>

            <div className={`${tabBarCls} justify-between`}>
              <div className="flex items-center gap-2">
                <button className={activeTab === "corpo" ? tabActiveCls : tabCls} onClick={() => setActiveTab("corpo")}>
                  Corpo do rascunho
                </button>
                <button className={activeTab === "itens" ? tabActiveCls : tabCls} onClick={() => setActiveTab("itens")}>
                  Ítens do rascunho
                </button>
                <button className={activeTab === "parcelas" ? tabActiveCls : tabCls} onClick={() => setActiveTab("parcelas")}>
                  Controle de parcelas
                </button>
              </div>
              <button className={`${btnSecondaryCls} -translate-y-1.5`} onClick={handleFechamento} disabled={form.situacao === "fechado"}>
                <CheckCircle2 size={15} /> {form.situacao === "fechado" ? "Fechado" : "Fechamento"}
              </button>
            </div>

            {activeTab === "corpo" && (
              <div className="p-6 space-y-4">
                {formError && (
                  <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">
                    {formError}
                  </div>
                )}

                <div className="flex flex-wrap gap-4">
                  <div>
                    <label htmlFor="lancamento-rascunhos-data" className={labelCls}>Data</label>
                    <DateInput id="lancamento-rascunhos-data" value={form.data} onChange={(e) => set("data", e.target.value)} />
                  </div>
                  <div ref={clienteRef} className="relative w-80">
                    <label className={labelCls}>Cliente</label>
                    <div className="relative">
                      <input
                        type="text"
                        className={inputCls}
                        value={form.clienteNome}
                        onChange={(e) => { set("clienteNome", e.target.value); set("clienteId", null); setClienteDropdown(true); }}
                        onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
                        autoComplete="off"
                      />
                      {form.clienteNome && (
                        <button aria-label="Fechar"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          onClick={() => { set("clienteNome", ""); set("clienteId", null); }}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                    {clienteDropdown && clienteSugestoes.length > 0 && (
                      <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                        {clienteSugestoes.map((c) => (
                          <li
                            key={c.id}
                            className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                            onMouseDown={() => { skipClienteRef.current = true; set("clienteNome", c.nome); set("clienteId", c.id); setClienteDropdown(false); }}
                          >
                            {c.nome}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div ref={favorecidoRef} className="relative w-56">
                    <label className={labelCls}>Favorecido</label>
                    <div className="relative">
                      <input
                        type="text"
                        className={inputCls}
                        value={form.favorecidoNome}
                        onChange={(e) => { set("favorecidoNome", e.target.value); set("favorecidoId", null); setFavorecidoDropdown(true); }}
                        onFocus={() => favorecidoSugestoes.length > 0 && setFavorecidoDropdown(true)}
                        autoComplete="off"
                      />
                      {form.favorecidoNome && (
                        <button aria-label="Fechar"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                          onClick={() => { set("favorecidoNome", ""); set("favorecidoId", null); }}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                    {favorecidoDropdown && favorecidoSugestoes.length > 0 && (
                      <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                        {favorecidoSugestoes.map((f) => (
                          <li
                            key={f.id}
                            className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                            onMouseDown={() => { skipFavorecidoRef.current = true; set("favorecidoNome", f.nome); set("favorecidoId", f.id); setFavorecidoDropdown(false); }}
                          >
                            {f.nome}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="w-48">
                    <label htmlFor="lancamento-rascunhos-escritorio" className={labelCls}>Escritório</label>
                    <select id="lancamento-rascunhos-escritorio" className={selectCls} value={form.escritorioId} onChange={(e) => set("escritorioId", e.target.value ? Number(e.target.value) : "")}>
                      <option value="">-- Selecione --</option>
                      {escritorios.map((o) => (
                        <option key={o.id} value={o.id}>{o.nome}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="lancamento-rascunhos-processo" className={labelCls}>Processo</label>
                    <input id="lancamento-rascunhos-processo" type="text" className={inputCls} value={form.processo} onChange={(e) => set("processo", e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="lancamento-rascunhos-forma-de-pagamento" className={labelCls}>Forma de pagamento</label>
                    <select id="lancamento-rascunhos-forma-de-pagamento" className={selectCls} value={form.formaPagamentoId} onChange={(e) => set("formaPagamentoId", e.target.value ? Number(e.target.value) : "")}>
                      <option value="">-- Selecione --</option>
                      {formasPagamento.map((o) => (
                        <option key={o.id} value={o.id}>{o.nome}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lancamento-rascunhos-centro-de-custos" className={labelCls}>Centro de custos</label>
                    <ComCadastroRapido tipo="centros-custos" nomeItem="centro de custos" aoCriar={(i) => { setCentrosCusto((l) => comOpcaoNova(l, i)); set("centroCustoId", i.id); }}>
                      <select id="lancamento-rascunhos-centro-de-custos" className={selectCls} style={{ width: 192 }} value={form.centroCustoId} onChange={(e) => set("centroCustoId", e.target.value ? Number(e.target.value) : "")}>
                        <option value="">-- Selecione --</option>
                        {centrosCusto.map((o) => (
                          <option key={o.id} value={o.id}>{o.nome}</option>
                        ))}
                      </select>
                    </ComCadastroRapido>
                  </div>
                </div>

                <div>
                  <label htmlFor="lancamento-rascunhos-observacoes" className={labelCls}>Observações</label>
                  <textarea id="lancamento-rascunhos-observacoes"
                    className={textareaCls}
                    value={form.observacoes}
                    onChange={(e) => set("observacoes", e.target.value)}
                  />
                </div>
              </div>
            )}

            {activeTab === "itens" && (
              <div className="p-6 space-y-4">
                <div ref={itemRef} className="relative w-[520px] max-w-full">
                  <label htmlFor="lancamento-rascunhos-item" className={labelCls}>Item</label>
                  <input id="lancamento-rascunhos-item"
                    type="text"
                    className={inputCls}
                    value={itemForm.item}
                    onChange={(e) => buscarItem(e.target.value)}
                    onFocus={() => itemSugestoes.length > 0 && setItemDropdown(true)}
                    autoComplete="off"
                  />
                  {itemDropdown && itemSugestoes.length > 0 && (
                    <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                      {itemSugestoes.map((c) => (
                        <li
                          key={`${c.origem}-${c.id}`}
                          className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300 flex items-center justify-between gap-2"
                          onMouseDown={() => selecionarItemCatalogo(c)}
                        >
                          <span>{c.descricao}</span>
                          <span className="text-2xs text-gray-400">{c.origem}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="w-[520px] max-w-full">
                  <label htmlFor="lancamento-rascunhos-complemento" className={labelCls}>Complemento</label>
                  <input id="lancamento-rascunhos-complemento" type="text" className={inputCls} value={itemForm.complemento} onChange={(e) => setItemForm((f) => ({ ...f, complemento: e.target.value }))} />
                </div>

                <div className="flex flex-wrap items-end gap-4">
                  <div className="w-24">
                    <label htmlFor="lancamento-rascunhos-qtd" className={labelCls}>QTD</label>
                    <input id="lancamento-rascunhos-qtd"
                      type="text"
                      inputMode="numeric"
                      className={inputCls}
                      value={itemForm.qtd}
                      onChange={(e) => setItemForm((f) => ({ ...f, qtd: e.target.value.replace(/[^\d.,]/g, "") }))}
                    />
                  </div>
                  <div className="w-64">
                    <label htmlFor="lancamento-rascunhos-valor" className={labelCls}>Valor</label>
                    <input id="lancamento-rascunhos-valor"
                      type="text"
                      inputMode="numeric"
                      className={inputCls}
                      value={itemForm.valorUnitario}
                      onChange={(e) => setItemForm((f) => ({ ...f, valorUnitario: maskCurrency(e.target.value) }))}
                    />
                  </div>
                  <div className="flex justify-end gap-2 ml-auto">
                    {editandoItemId != null && (
                      <button className={btnSecondaryCls} onClick={cancelarEdicaoItem}>Cancelar edição</button>
                    )}
                    {pode.canEdit && <button className={btnPrimaryCls} onClick={handleGravarItem} disabled={gravandoItem}>
                      {gravandoItem && <Loader2 size={14} className="animate-spin" />}
                      <Plus size={14} /> {editandoItemId != null ? "Salvar item" : "Adicionar item"}
                    </button>}
                  </div>
                </div>

                <div className={tableCardCls}>
                  {itensLoading ? (
                    <EsqueletoTabela linhas={3} colunas={8} />
                  ) : (
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                        <tr>
                          <th className={thCls}>Código</th>
                          <th className={thCls}>Descrição</th>
                          <th className={thCls}>UM</th>
                          <th className={thCls}>QTD</th>
                          <th className={thCls}>Valor Unitário</th>
                          <th className={thCls}>Valor Total</th>
                          <th className={thIdCls}>Id</th>
                          <th className={thAcoesCls}>Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                        {itensRascunho.length === 0 ? (
                          <ListaVazia comoLinha colunas={8} titulo="Nenhum item incluído" />
                        ) : (
                          itensRascunho.map((it) => (
                            <tr key={it.id} className={trRowCls}>
                              <td className={tdCls}>{it.codigo || "—"}</td>
                              <td className={tdCls}>{it.descricao}</td>
                              <td className={tdCls}>{it.um}</td>
                              <td className={tdCls}>{Number(it.qtd)}</td>
                              <td className={tdCls}>{fmtMoney(it.valorUnitario)}</td>
                              <td className={tdCls}>{fmtMoney(it.valorTotal)}</td>
                              <td className={tdIdCls}>{it.id > 0 ? <IdBadge id={it.id} /> : "—"}</td>
                              <td className={tdAcoesCls}>
                                <div className="flex items-center justify-center gap-1">
                                  <button className={iconBtnCls} title="Editar" onClick={() => abrirEditarItem(it)}>
                                    <Pencil size={14} />
                                  </button>
                                  {pode.canEdit && <button className={iconBtnDangerCls} title="Excluir" onClick={() => handleRemoverItem(it)}>
                                    <Trash2 size={14} />
                                  </button>}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {activeTab === "parcelas" && (
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div>
                    <label htmlFor="lancamento-rascunhos-1-vencimento" className={labelCls}>1º Vencimento</label>
                    <DateInput id="lancamento-rascunhos-1-vencimento" value={parcelaForm.primeiroVencimento} onChange={(e) => setParcelaForm((f) => ({ ...f, primeiroVencimento: e.target.value }))} />
                  </div>
                  <div>
                    <label htmlFor="lancamento-rascunhos-qtd-parcelas" className={labelCls}>QTD Parcelas</label>
                    <input id="lancamento-rascunhos-qtd-parcelas" type="number" min="1" step="1" className={inputCls} value={parcelaForm.qtdParcelas} onChange={(e) => setParcelaForm((f) => ({ ...f, qtdParcelas: e.target.value }))} />
                  </div>
                  <div>
                    <label htmlFor="lancamento-rascunhos-valor-total" className={labelCls}>Valor Total</label>
                    <input id="lancamento-rascunhos-valor-total" type="text" readOnly className={inputCls} value={fmtMoney(editing ? editing.valorTotal : valorTotalItens)} />
                  </div>
                  <div className="flex justify-end">
                    {pode.canEdit && <button className={btnPrimaryCls} onClick={handleGerarParcelas} disabled={gravandoParcelas}>
                      {gravandoParcelas && <Loader2 size={14} className="animate-spin" />}
                      <Plus size={14} /> Gerar parcelas
                    </button>}
                  </div>
                </div>

                {editandoParcela && (
                  <div className="flex flex-wrap items-end gap-4 bg-gray-50 dark:bg-gray-700/40 rounded-xl p-3">
                    <div>
                      <label htmlFor="lancamento-rascunhos-vencimento" className={labelCls}>Vencimento</label>
                      <DateInput id="lancamento-rascunhos-vencimento" value={editandoParcela.vencimento} onChange={(e) => setEditandoParcela((p) => p && { ...p, vencimento: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor="lancamento-rascunhos-valor-2" className={labelCls}>Valor</label>
                      <input id="lancamento-rascunhos-valor-2"
                        type="number"
                        min="0"
                        step="0.01"
                        className={inputCls}
                        value={editandoParcela.valor}
                        onChange={(e) => setEditandoParcela((p) => p && { ...p, valor: Number(e.target.value) })}
                      />
                    </div>
                    {pode.canEdit && <button className={btnPrimaryCls} disabled={gravacaoParcela.ocupado} onClick={handleSalvarEdicaoParcela}>Salvar parcela</button>}
                    <button className={btnSecondaryCls} onClick={() => setEditandoParcela(null)}>Cancelar</button>
                  </div>
                )}

                <div className={tableCardCls}>
                  {parcelasLoading ? (
                    <EsqueletoTabela linhas={3} colunas={4} />
                  ) : (
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                        <tr>
                          <th className={thCls}>Vencimento</th>
                          <th className={thCls}>Valor</th>
                          <th className={thIdCls}>Id</th>
                          <th className={thAcoesCls}>Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                        {parcelas.length === 0 ? (
                          <ListaVazia comoLinha colunas={4} titulo="Nenhuma parcela gerada" />
                        ) : (
                          parcelas.map((p) => (
                            <tr key={p.id} className={trRowCls}>
                              <td className={tdCls}>{fmtDate(p.vencimento)}</td>
                              <td className={tdCls}>{fmtMoney(p.valor)}</td>
                              <td className={tdIdCls}>{p.id > 0 ? <IdBadge id={p.id} /> : "—"}</td>
                              <td className={tdAcoesCls}>
                                <div className="flex items-center justify-center gap-1">
                                  <button className={iconBtnCls} title="Editar" onClick={() => abrirEditarParcela(p)}>
                                    <Pencil size={14} />
                                  </button>
                                  {pode.canEdit && <button className={iconBtnDangerCls} title="Excluir" onClick={() => handleRemoverParcela(p)}>
                                    <Trash2 size={14} />
                                  </button>}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            <div className={modalFooterCls}>
              {(editing ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                Registrar rascunho
              </button>}
              <button className={btnSecondaryCls} onClick={() => setModalOpen(false)} disabled={saving}>
                Cancelar
              </button>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
