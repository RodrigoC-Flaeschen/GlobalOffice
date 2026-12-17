/*
 * LancamentoDespesasPage — Lançamento e gestão de despesas.
 * Rota: /financeiro/despesas/lancamento
 * API: GET/POST/PUT/DELETE /v1/financeiro/despesas
 *      GET/POST/DELETE /v1/financeiro/despesas/:id/itens
 *      GET /v1/financeiro/despesas/:id/parcelas, POST /v1/financeiro/despesas/:id/parcelas/gerar
 *      PUT /v1/financeiro/parcelas-despesa/:id, /quitar, /estornar
 *      POST/GET/DELETE /v1/financeiro/despesas/:id/anexo
 *
 * Para uma despesa nova, as 3 abas (Corpo da Nota / Ítens de compra / Fatura-
 * Duplicatas) ficam liberadas desde o início; itens e forma de pagamento vão
 * sendo guardados localmente e só são enviados ao servidor no clique final em
 * "Gravar" (ver handleSalvarCabecalho). Ao editar uma despesa já
 * existente, cada aba grava suas alterações imediatamente, como um sub-CRUD.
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
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  tabActiveCls,
  tabCls,
  tabBarCls,
  searchInputCls,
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
import { FileDropZone } from "../../../components/ui/FileDropZone";
import {
  Plus, Pencil, Trash2, Loader2, Search, X, Eye,
  CheckCircle2, RotateCcw, Paperclip, Check, Eraser,
} from "lucide-react";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";
import { usePermission } from "../../../hooks/usePermission";
import { ComCadastroRapido } from "../../../components/common/CadastroRapidoTabela";
import { comOpcaoNova } from "../../../components/common/cadastroRapido";

interface Despesa {
  id: number;
  dataCompra: string | null;
  numeroDocumento: string | null;
  docInterno: string | null;
  fornecedorId: number | null;
  fornecedor: string | null;
  escritorioId: number | null;
  escritorio: string | null;
  centroCustoId: number | null;
  centroCusto: string | null;
  totalCompra: number | null;
  status: string;
  observacoes: string | null;
  anexoNome: string | null;
  vencimento: string | null;
}

interface DespesaItem {
  id: number;
  codigo: string | null;
  descricao: string;
  complemento: string | null;
  um: string;
  qtd: number;
  valorUnitario: number;
  valorTotal: number;
}

interface DespesaParcela {
  id: number;
  numeroParcela: number;
  valor: number;
  vencimento: string;
  dataPagamento: string | null;
  valorPago: number | null;
  contaId: number | null;
  formaPagamentoId: number | null;
  documento: string | null;
  status: string;
}

interface OpcaoSimples {
  id: number;
  nome: string;
  opcao?: string | null;
  numParcelas?: number | null;
  intervaloParcelas?: number | null;
}
interface Servico { id: number; codigo: string | null; descricao: string; valor: number | null; origem: string }

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const parseCurrencyBR = (v: string): number => {
  const d = v.replace(/\D/g, "");
  return d ? parseInt(d, 10) / 100 : 0;
};

const formatCurrencyBR = (n: number): string => maskCurrency(String(Math.round(n * 100)));

const statusBadge = (s: string) => <EtiquetaStatus status={s} />;

const emptyHeaderForm = () => ({
  dataCompra: "",
  numeroDocumento: "",
  docInterno: "",
  fornecedorId: null as number | null,
  fornecedor: "",
  escritorioId: "" as string | number,
  centroCustoId: "" as string | number,
  observacoes: "",
});

const emptyItemForm = () => ({
  item: "",
  codigo: "",
  descricao: "",
  complemento: "",
  um: "UN",
  qtd: "1",
  valorUnitario: "",
});

const emptyFaturaForm = () => ({ formaPagamentoId: "", primeiroVencimento: "" });

const emptyQuitacaoForm = () => ({
  parcelaId: null as number | null,
  opcaoPagamento: "",
  valorPago: "",
  contaId: "",
  dataPagamento: "",
  documento: "",
});

const emptyEditarParcelaForm = () => ({
  parcelaId: null as number | null,
  numeroParcela: 0,
  vencimento: "",
});

export default function LancamentoDespesasPage() {
  const pode = usePermission("despesas-lancamento");
  const [items, setItems] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"nota" | "itens" | "fatura">("nota");
  const [editing, setEditing] = useState<Despesa | null>(null);
  const [form, setForm] = useState(emptyHeaderForm());
  const [savingHeader, setSavingHeader] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [filtroFornecedor, setFiltroFornecedor] = useEstadoNaUrl<string>("fornecedor", "");
  const [filtroVencimentoDe, setFiltroVencimentoDe] = useEstadoNaUrl<string>("vencimentoDe", "");
  const [filtroVencimentoAte, setFiltroVencimentoAte] = useEstadoNaUrl<string>("vencimentoAte", "");
  const [filtroStatus, setFiltroStatus] = useEstadoNaUrl<"todos" | "aberto" | "quitado">("status", "todos");
  const [quitandoTodos, setQuitandoTodos] = useState(false);
  const [detailItem, setDetailItem] = useState<Despesa | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItens, setDetailItens] = useState<DespesaItem[]>([]);
  const [detailItensLoading, setDetailItensLoading] = useState(false);
  const [detailParcelas, setDetailParcelas] = useState<DespesaParcela[]>([]);
  const [detailParcelasLoading, setDetailParcelasLoading] = useState(false);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const params: Record<string, string> = {};
      if (filtroStatus !== "todos") params.status = filtroStatus;
      if (filtroVencimentoDe) params.vencimento_de = filtroVencimentoDe;
      if (filtroVencimentoAte) params.vencimento_ate = filtroVencimentoAte;
      const res = await api.get("/v1/financeiro/despesas", { params });
      setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, [filtroStatus, filtroVencimentoDe, filtroVencimentoAte]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApagarFiltro = () => {
    setBusca("");
    setFiltroFornecedor("");
    setFiltroVencimentoDe("");
    setFiltroVencimentoAte("");
    setFiltroStatus("todos");
  };

  const handleQuitarTodos = () => {
    const alvo = filtered.filter((d) => d.status !== "quitado");
    if (alvo.length === 0) {
      showToast("error", "Não há despesas em aberto na lista para quitar.");
      return;
    }
    askConfirm({
      title: "Quitar todas as despesas",
      message: `Quitar ${alvo.length} despesa(s) em aberto da lista atual? Todas as parcelas em aberto serão marcadas como pagas hoje.`,
      confirmLabel: "Quitar Todos",
      variant: "primary",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          setQuitandoTodos(true);
          try {
            for (const item of alvo) {
              await api.put(`/v1/financeiro/despesas/${item.id}/quitar`);
            }
            showToast("success", `${alvo.length} despesa(s) quitada(s) com sucesso.`);
            load();
          } catch {
            showToast("error", "Erro ao quitar despesas.");
          } finally {
            setQuitandoTodos(false);
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    const qFornecedor = filtroFornecedor.toLowerCase().trim();
    return items.filter((d) => {
      if (q && !(d.fornecedor?.toLowerCase().includes(q) || d.numeroDocumento?.toLowerCase().includes(q))) return false;
      if (qFornecedor && !d.fornecedor?.toLowerCase().includes(qFornecedor)) return false;
      return true;
    });
  }, [items, busca, filtroFornecedor]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } =
    usePagination(ordem.itens, undefined, { naUrl: true });

  // ─── Escritórios / Centros de Custo (selects da aba Corpo da Nota) ──────────

  const [escritorios, setEscritorios] = useState<OpcaoSimples[]>([]);
  const [centrosCusto, setCentrosCusto] = useState<OpcaoSimples[]>([]);

  useEffect(() => {
    api.get("/v1/escritorios").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setEscritorios(lista.map((e: any) => ({ id: e.id, nome: e.escritorio })));
    }).catch(() => {});
    api.get("/v1/tabelas/centros-custos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setCentrosCusto(lista.map((c: any) => ({ id: c.id, nome: c.descricao })));
    }).catch(() => {});
  }, []);

  // ─── Fornecedor — autocomplete (Pessoas com tipoFornecedor=true) ───────────

  const [fornecedorSugestoes, setFornecedorSugestoes] = useState<OpcaoSimples[]>([]);
  const [fornecedorDropdown, setFornecedorDropdown] = useState(false);
  const fornecedorRef = useRef<HTMLDivElement>(null);
  const skipFornecedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipFornecedorSearchRef.current) { skipFornecedorSearchRef.current = false; return; }
    const q = form.fornecedor.trim();
    if (q.length < 2) { setFornecedorSugestoes([]); setFornecedorDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoFornecedor: "true" } });
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setFornecedorSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setFornecedorDropdown(true);
      } catch { setFornecedorSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.fornecedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (fornecedorRef.current && !fornecedorRef.current.contains(e.target as Node)) setFornecedorDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Filtro Fornecedor — autocomplete (mesmo padrão da aba Corpo da Nota) ──

  const [filtroFornecedorSugestoes, setFiltroFornecedorSugestoes] = useState<OpcaoSimples[]>([]);
  const [filtroFornecedorDropdown, setFiltroFornecedorDropdown] = useState(false);
  const filtroFornecedorRef = useRef<HTMLDivElement>(null);
  const skipFiltroFornecedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipFiltroFornecedorSearchRef.current) { skipFiltroFornecedorSearchRef.current = false; return; }
    const q = filtroFornecedor.trim();
    if (q.length < 2) { setFiltroFornecedorSugestoes([]); setFiltroFornecedorDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoFornecedor: "true" } });
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setFiltroFornecedorSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setFiltroFornecedorDropdown(true);
      } catch { setFiltroFornecedorSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroFornecedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (filtroFornecedorRef.current && !filtroFornecedorRef.current.contains(e.target as Node)) setFiltroFornecedorDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const set = (k: keyof ReturnType<typeof emptyHeaderForm>, v: string | number | null) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  // ─── Modal: abrir novo / editar ─────────────────────────────────────────────

  const resetTudo = () => {
    setForm(emptyHeaderForm());
    setFormError("");
    setActiveTab("nota");
    setItensDespesa([]);
    setItemForm(emptyItemForm());
    setEditandoItemId(null);
    setParcelas([]);
    setFaturaForm(emptyFaturaForm());
    setQuitacaoForm(emptyQuitacaoForm());
    setEditarParcelaForm(emptyEditarParcelaForm());
    setAnexoPendente(null);
  };

  const openNew = () => {
    setEditing(null);
    resetTudo();
    setModalOpen(true);
  };

  const openEdit = (item: Despesa) => {
    setEditing(item);
    skipFornecedorSearchRef.current = true;
    setForm({
      dataCompra: item.dataCompra ? item.dataCompra.slice(0, 10) : "",
      numeroDocumento: item.numeroDocumento ?? "",
      docInterno: item.docInterno ?? "",
      fornecedorId: item.fornecedorId,
      fornecedor: item.fornecedor ?? "",
      escritorioId: item.escritorioId ?? "",
      centroCustoId: item.centroCustoId ?? "",
      observacoes: item.observacoes ?? "",
    });
    setFormError("");
    setActiveTab("nota");
    setModalOpen(true);
  };

  const openDetail = (item: Despesa) => {
    setDetailItem(item);
    setDetailOpen(true);

    setDetailItensLoading(true);
    api.get(`/v1/financeiro/despesas/${item.id}/itens`)
      .then((res) => setDetailItens(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setDetailItens([]))
      .finally(() => setDetailItensLoading(false));

    setDetailParcelasLoading(true);
    api.get(`/v1/financeiro/despesas/${item.id}/parcelas`)
      .then((res) => setDetailParcelas(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setDetailParcelas([]))
      .finally(() => setDetailParcelasLoading(false));
  };

  const fecharModal = () => {
    setModalOpen(false);
    setEditing(null);
    resetTudo();
    load();
  };

  // Para uma despesa nova, este botão grava tudo de uma vez só: o cabeçalho
  // (Corpo da Nota), os itens que foram incluídos na aba "Ítens de compra" e,
  // se preenchida, a forma de pagamento/1º vencimento da aba "Fatura / Duplicatas".
  // Para uma despesa existente, ele apenas atualiza o cabeçalho (itens e parcelas
  // já são gravados imediatamente por suas próprias ações nesse caso).
  const handleSalvarCabecalho = async () => {
    if (!form.dataCompra) {
      campos.marcar("dataCompra", "Informe a data da compra.");
      return;
    }
    setFormError("");
    setSavingHeader(true);

    const payload = {
      dataCompra: form.dataCompra,
      numeroDocumento: form.numeroDocumento || null,
      docInterno: form.docInterno || null,
      fornecedorId: form.fornecedorId,
      escritorioId: form.escritorioId ? Number(form.escritorioId) : null,
      centroCustoId: form.centroCustoId ? Number(form.centroCustoId) : null,
      observacoes: form.observacoes || null,
    };

    try {
      if (editing) {
        const res = await api.put(`/v1/financeiro/despesas/${editing.id}`, payload);
        const salvo: Despesa = res.data?.data ?? res.data;
        setEditing(salvo);

        if (anexoPendente) {
          await handleAnexoChange(anexoPendente, salvo.id);
          setAnexoPendente(null);
        }

        showToast("success", "Despesa alterada com sucesso.");
        fecharModal();
        return;
      }

      const res = await api.post("/v1/financeiro/despesas", payload);
      const salvo: Despesa = res.data?.data ?? res.data;

      for (const it of itensDespesa) {
        await api.post(`/v1/financeiro/despesas/${salvo.id}/itens`, {
          codigo: it.codigo,
          descricao: it.descricao,
          complemento: it.complemento,
          um: it.um,
          qtd: it.qtd,
          valorUnitario: it.valorUnitario,
        });
      }

      if (anexoPendente) {
        await handleAnexoChange(anexoPendente, salvo.id);
        setAnexoPendente(null);
      }

      if (faturaForm.formaPagamentoId && faturaForm.primeiroVencimento) {
        await api.post(`/v1/financeiro/despesas/${salvo.id}/parcelas/gerar`, {
          formaPagamentoId: Number(faturaForm.formaPagamentoId),
          primeiroVencimento: faturaForm.primeiroVencimento,
        });
      }

      showToast("success", "Despesa incluída com sucesso.");
      fecharModal();
    } catch {
      showToast("error", "Erro ao gravar despesa.");
    } finally {
      setSavingHeader(false);
    }
  };

  const handleDelete = (item: Despesa) => {
    askConfirm({
      title: "Excluir despesa",
      message: `Excluir a despesa de "${item.fornecedor ?? "fornecedor"}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/financeiro/despesas/${item.id}`);
            showToast("success", "Despesa excluída.");
            load();
          } catch {
            showToast("error", "Erro ao excluir despesa.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleQuitarDespesa = (item: Despesa) => {
    askConfirm({
      title: "Quitar despesa",
      message: `Quitar a despesa de "${item.fornecedor ?? "fornecedor"}"? Todas as parcelas em aberto serão marcadas como pagas hoje.`,
      confirmLabel: "Quitar",
      variant: "primary",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.put(`/v1/financeiro/despesas/${item.id}/quitar`);
            showToast("success", "Despesa quitada.");
            load();
          } catch {
            showToast("error", "Erro ao quitar despesa.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleEstornarDespesa = (item: Despesa) => {
    askConfirm({
      title: "Estornar despesa",
      message: `Estornar a quitação da despesa de "${item.fornecedor ?? "fornecedor"}"? As parcelas voltarão para o status aberto.`,
      confirmLabel: "Estornar",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.put(`/v1/financeiro/despesas/${item.id}/estornar`);
            showToast("success", "Quitação estornada.");
            load();
          } catch {
            showToast("error", "Erro ao estornar despesa.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // ─── Anexo de documento ──────────────────────────────────────────────────────

  // Arquivo escolhido antes de a despesa ter sido gravada (sem id ainda);
  // enviado junto no clique de "Gravar" (ver handleSalvarCabecalho).
  const [anexoPendente, setAnexoPendente] = useState<File | null>(null);
  const [enviandoAnexo, setEnviandoAnexo] = useState(false);

  const handleAnexoChange = async (file: File | null, despesaId?: number) => {
    const id = despesaId ?? editing?.id;
    if (!file || !id) return;
    setEnviandoAnexo(true);
    try {
      const fd = new FormData();
      fd.append("arquivo", file);
      const res = await api.post(`/v1/financeiro/despesas/${id}/anexo`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const atualizado: Despesa = res.data?.data ?? res.data;
      setEditing(atualizado);
      showToast("success", "Documento anexado.");
    } catch {
      showToast("error", "Erro ao anexar documento.");
    } finally {
      setEnviandoAnexo(false);
    }
  };

  const handleVerAnexo = async () => {
    if (!editing) return;
    try {
      const res = await api.get(`/v1/financeiro/despesas/${editing.id}/anexo`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      window.open(url, "_blank");
    } catch {
      showToast("error", "Não foi possível abrir o documento.");
    }
  };

  const handleVerAnexoDespesa = async (item: Despesa) => {
    try {
      const res = await api.get(`/v1/financeiro/despesas/${item.id}/anexo`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      window.open(url, "_blank");
    } catch {
      showToast("error", "Não foi possível abrir o documento.");
    }
  };

  const handleRemoverAnexo = async () => {
    if (!editing) return;
    try {
      await api.delete(`/v1/financeiro/despesas/${editing.id}/anexo`);
      setEditing((prev) => (prev ? { ...prev, anexoNome: null } : prev));
      showToast("success", "Documento removido.");
    } catch {
      showToast("error", "Erro ao remover documento.");
    }
  };

  // ─── Aba: Ítens de compra ────────────────────────────────────────────────────

  // Enquanto a despesa ainda não foi gravada (sem id), os itens ficam guardados
  // aqui com um id temporário negativo e só são enviados ao servidor junto com
  // o clique final em "Gravar" (ver handleSalvarCabecalho).
  const tempItemIdRef = useRef(0);
  const nextTempId = () => --tempItemIdRef.current;

  const [itensDespesa, setItensDespesa] = useState<DespesaItem[]>([]);
  const [itensLoading, setItensLoading] = useState(false);
  const [itemForm, setItemForm] = useState(emptyItemForm());
  const [gravandoItem, setGravandoItem] = useState(false);
  const [editandoItemId, setEditandoItemId] = useState<number | null>(null);

  // Busca unificada: Serviços + Impostos + Produtos + Taxas na mesma caixa de busca.
  const [servicos, setServicos] = useState<Servico[]>([]);
  useEffect(() => {
    const normalizarLista = (data: any): any[] =>
      Array.isArray(data) ? data : (data?.data ?? []);
    const mapear = (origem: string) => (s: any): Servico => ({
      id: s.id,
      codigo: s.codigo ?? null,
      descricao: s.descricao,
      valor: s.valor != null ? Number(s.valor) : null,
      origem,
    });
    Promise.all([
      api.get("/v1/cadastros/servicos").then((res) => normalizarLista(res.data).map(mapear("Serviço"))).catch(() => []),
      api.get("/v1/cadastros/impostos").then((res) => normalizarLista(res.data).map(mapear("Imposto"))).catch(() => []),
      api.get("/v1/cadastros/produtos").then((res) => normalizarLista(res.data).map(mapear("Produto"))).catch(() => []),
      api.get("/v1/cadastros/taxas").then((res) => normalizarLista(res.data).map(mapear("Taxa"))).catch(() => []),
    ]).then(([servicosRes, impostosRes, produtosRes, taxasRes]) => {
      setServicos([...servicosRes, ...impostosRes, ...produtosRes, ...taxasRes]);
    });
  }, []);

  const [itemSugestoes, setItemSugestoes] = useState<Servico[]>([]);
  const [itemDropdown, setItemDropdown] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (itemRef.current && !itemRef.current.contains(e.target as Node)) setItemDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const loadItens = useCallback(async (despesaId: number) => {
    setItensLoading(true);
    try {
      const res = await api.get(`/v1/financeiro/despesas/${despesaId}/itens`);
      setItensDespesa(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
    } catch {
      showToast("error", "Erro ao carregar itens.");
    } finally {
      setItensLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (editing?.id && modalOpen) loadItens(editing.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id, modalOpen]);

  const ordemItens = useOrdenacao(itensDespesa, { naUrl: false });
  const {
    page: itemPage, setPage: setItemPage, totalPages: itemTotalPages,
    paginatedItems: itensPaginados, total: itemTotal, pageSize: itemPageSize,
  } = usePagination(ordemItens.itens, undefined);

  const abrirEditarItem = (item: DespesaItem) => {
    setEditandoItemId(item.id);
    setItemForm({
      item: item.codigo ? `${item.codigo} - ${item.descricao}` : item.descricao,
      codigo: item.codigo || "",
      descricao: item.descricao,
      complemento: item.complemento || "",
      um: item.um || "UN",
      qtd: String(item.qtd),
      valorUnitario: formatCurrencyBR(item.valorUnitario),
    });
  };

  const cancelarEdicaoItem = () => {
    setEditandoItemId(null);
    setItemForm(emptyItemForm());
  };

  const handleGravarItem = async () => {
    const descricao = itemForm.descricao || itemForm.item;
    if (!descricao.trim()) return;
    const qtd = parseFloat(itemForm.qtd.replace(",", ".")) || 0;
    const valorUnitario = parseCurrencyBR(itemForm.valorUnitario);

    // Editando um item que já está na lista (gravado no servidor ou ainda pendente).
    if (editandoItemId != null) {
      if (editandoItemId <= 0) {
        setItensDespesa((prev) => prev.map((it) => it.id === editandoItemId
          ? { ...it, codigo: itemForm.codigo || null, descricao, complemento: itemForm.complemento || null, um: itemForm.um || "UN", qtd, valorUnitario, valorTotal: qtd * valorUnitario }
          : it));
        cancelarEdicaoItem();
        return;
      }
      if (!editing) return;
      setGravandoItem(true);
      try {
        await api.put(`/v1/financeiro/despesas/itens/${editandoItemId}`, {
          codigo: itemForm.codigo || null,
          descricao,
          complemento: itemForm.complemento || null,
          um: itemForm.um || "UN",
          qtd,
          valorUnitario,
        });
        cancelarEdicaoItem();
        await loadItens(editing.id);
        const res = await api.get(`/v1/financeiro/despesas/${editing.id}`);
        const atualizado: Despesa = res.data?.data ?? res.data;
        setEditing(atualizado);
        showToast("success", "Item atualizado.");
      } catch {
        showToast("error", "Erro ao atualizar item.");
      } finally {
        setGravandoItem(false);
      }
      return;
    }

    // Despesa ainda não gravada: guarda o item localmente até o "Gravar".
    if (!editing) {
      setItensDespesa((prev) => [
        ...prev,
        {
          id: nextTempId(),
          codigo: itemForm.codigo || null,
          descricao,
          complemento: itemForm.complemento || null,
          um: itemForm.um || "UN",
          qtd,
          valorUnitario,
          valorTotal: qtd * valorUnitario,
        },
      ]);
      setItemForm(emptyItemForm());
      return;
    }

    setGravandoItem(true);
    try {
      await api.post(`/v1/financeiro/despesas/${editing.id}/itens`, {
        codigo: itemForm.codigo || null,
        descricao,
        complemento: itemForm.complemento || null,
        um: itemForm.um || "UN",
        qtd,
        valorUnitario,
      });
      setItemForm(emptyItemForm());
      await loadItens(editing.id);
      const res = await api.get(`/v1/financeiro/despesas/${editing.id}`);
      const atualizado: Despesa = res.data?.data ?? res.data;
      setEditing(atualizado);
      showToast("success", "Item gravado.");
    } catch {
      showToast("error", "Erro ao gravar item.");
    } finally {
      setGravandoItem(false);
    }
  };

  const handleRemoverItem = (item: DespesaItem) => {
    // Item ainda não gravado no servidor: remove só da lista local.
    if (!editing) {
      askConfirm({
        title: "Remover item",
        message: `Remover o item "${item.descricao}"?`,
        confirmLabel: "Remover",
        variant: "danger",
        onConfirm: () => {
          closeDialog();
          setItensDespesa((prev) => prev.filter((it) => it.id !== item.id));
        },
      });
      return;
    }
    askConfirm({
      title: "Remover item",
      message: `Remover o item "${item.descricao}"?`,
      confirmLabel: "Remover",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/financeiro/despesas/itens/${item.id}`);
            await loadItens(editing.id);
            const res = await api.get(`/v1/financeiro/despesas/${editing.id}`);
            const atualizado: Despesa = res.data?.data ?? res.data;
            setEditing(atualizado);
            showToast("success", "Item removido.");
          } catch {
            showToast("error", "Erro ao remover item.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // ─── Aba: Fatura / Duplicatas ────────────────────────────────────────────────

  const [parcelas, setParcelas] = useState<DespesaParcela[]>([]);
  const [parcelasLoading, setParcelasLoading] = useState(false);
  const [faturaForm, setFaturaForm] = useState(emptyFaturaForm());
  const [gravandoParcelas, setGravandoParcelas] = useState(false);
  const [quitacaoForm, setQuitacaoForm] = useState(emptyQuitacaoForm());
  const [editarParcelaForm, setEditarParcelaForm] = useState(emptyEditarParcelaForm());
  const [salvandoEdicaoParcela, setSalvandoEdicaoParcela] = useState(false);

  const [formasPagamento, setFormasPagamento] = useState<OpcaoSimples[]>([]);
  const [contasFinanceiras, setContasFinanceiras] = useState<OpcaoSimples[]>([]);
  const [opcoesPagamento, setOpcoesPagamento] = useState<OpcaoSimples[]>([]);

  useEffect(() => {
    api.get("/v1/cadastros/formas-pagamento").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setFormasPagamento(lista.map((f: any) => ({
        id: f.id, nome: f.descricao, opcao: f.opcao,
        numParcelas: f.numParcelas, intervaloParcelas: f.intervaloParcelas,
      })));
    }).catch(() => {});
    api.get("/v1/cadastros/contas-financeiras").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setContasFinanceiras(lista.map((c: any) => ({ id: c.id, nome: c.descricao })));
    }).catch(() => {});
    api.get("/v1/tabelas/opcoes-pagamento").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setOpcoesPagamento(lista.map((o: any) => ({ id: o.id, nome: o.descricao })));
    }).catch(() => {});
  }, []);

  const loadParcelas = useCallback(async (despesaId: number) => {
    setParcelasLoading(true);
    try {
      const res = await api.get(`/v1/financeiro/despesas/${despesaId}/parcelas`);
      const lista: DespesaParcela[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setParcelas(lista);
      // Preenche Forma de pagamento / 1º Vencimento com os dados já usados
      // para gerar as parcelas existentes, em vez de deixar em branco.
      const primeira = lista.find((p) => p.numeroParcela === 1) ?? lista[0];
      if (primeira) {
        setFaturaForm({
          formaPagamentoId: primeira.formaPagamentoId ? String(primeira.formaPagamentoId) : "",
          primeiroVencimento: primeira.vencimento.slice(0, 10),
        });
      }
    } catch {
      showToast("error", "Erro ao carregar parcelas.");
    } finally {
      setParcelasLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (editing?.id && modalOpen) loadParcelas(editing.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id, modalOpen]);

  const ordemParcelas = useOrdenacao(parcelas, { naUrl: false });
  const {
    page: parcelaPage, setPage: setParcelaPage, totalPages: parcelaTotalPages,
    paginatedItems: parcelasPaginadas, total: parcelaTotal, pageSize: parcelaPageSize,
  } = usePagination(ordemParcelas.itens, undefined);

  // Enquanto a despesa ainda não foi gravada, "Gravar parcelas" apenas
  // simula na tela o mesmo cálculo que o servidor faz (mesma regra de
  // parcelamento da forma de pagamento escolhida), com id temporário
  // negativo. A gravação de fato acontece no clique final em "Gravar".
  const tempParcelaIdRef = useRef(0);
  const nextTempParcelaId = () => --tempParcelaIdRef.current;

  const gerarParcelasPreview = (formaPagamentoId: number, primeiroVencimento: string, valorTotal: number): DespesaParcela[] => {
    const forma = formasPagamento.find((f) => f.id === formaPagamentoId);
    const numParcelas = Number(forma?.numParcelas) || 1;
    const intervaloDias = Number(forma?.intervaloParcelas) > 0 ? Number(forma!.intervaloParcelas) : 30;
    const valorBase = Math.floor((valorTotal / numParcelas) * 100) / 100;

    const geradas: DespesaParcela[] = [];
    for (let i = 0; i < numParcelas; i++) {
      const vencimento = new Date(primeiroVencimento + "T12:00:00");
      vencimento.setDate(vencimento.getDate() + i * intervaloDias);
      const valor = i === numParcelas - 1
        ? Math.round((valorTotal - valorBase * (numParcelas - 1)) * 100) / 100
        : valorBase;
      geradas.push({
        id: nextTempParcelaId(),
        numeroParcela: i + 1,
        valor,
        vencimento: vencimento.toISOString().slice(0, 10),
        dataPagamento: null,
        valorPago: null,
        contaId: null,
        formaPagamentoId,
        documento: null,
        status: "aberto",
      });
    }
    return geradas;
  };

  const handleGravarParcelas = async () => {
    if (!faturaForm.formaPagamentoId || !faturaForm.primeiroVencimento) {
      showToast("error", "Selecione a forma de pagamento e o 1º vencimento.");
      return;
    }

    // Despesa ainda não gravada: mostra na grid como as parcelas vão ficar;
    // a gravação de fato acontece no clique final em "Gravar".
    if (!editing) {
      setParcelas(gerarParcelasPreview(Number(faturaForm.formaPagamentoId), faturaForm.primeiroVencimento, valorTotalCalculado));
      showToast("success", "Parcelas registradas. Serão gravadas de fato ao gravar a despesa.");
      return;
    }

    setGravandoParcelas(true);
    try {
      await api.post(`/v1/financeiro/despesas/${editing.id}/parcelas/gerar`, {
        formaPagamentoId: Number(faturaForm.formaPagamentoId),
        primeiroVencimento: faturaForm.primeiroVencimento,
      });
      await loadParcelas(editing.id);
      showToast("success", "Parcelas geradas.");
    } catch (err: any) {
      showToast("error", err?.response?.data?.message || "Erro ao gerar parcelas.");
    } finally {
      setGravandoParcelas(false);
    }
  };

  const abrirQuitar = (p: DespesaParcela) => {
    setQuitacaoForm({
      parcelaId: p.id,
      opcaoPagamento: "",
      valorPago: formatCurrencyBR(p.valor),
      contaId: p.contaId ? String(p.contaId) : "",
      dataPagamento: "",
      documento: "",
    });
  };

  const handleEstornar = (p: DespesaParcela) => {
    if (!editing) return;
    askConfirm({
      title: "Estornar parcela",
      message: `Estornar a quitação da parcela ${p.numeroParcela}?`,
      confirmLabel: "Estornar",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.put(`/v1/financeiro/parcelas-despesa/${p.id}/estornar`);
            await loadParcelas(editing.id);
            showToast("success", "Parcela estornada.");
          } catch {
            showToast("error", "Erro ao estornar parcela.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const abrirEditarParcela = (p: DespesaParcela) => {
    setEditarParcelaForm({
      parcelaId: p.id,
      numeroParcela: p.numeroParcela,
      vencimento: p.vencimento.slice(0, 10),
    });
  };

  const handleConfirmarEdicaoParcela = async () => {
    if (!editing || !editarParcelaForm.parcelaId) return;
    setSalvandoEdicaoParcela(true);
    try {
      await api.put(`/v1/financeiro/parcelas-despesa/${editarParcelaForm.parcelaId}`, {
        vencimento: editarParcelaForm.vencimento,
        valor: editing.totalCompra,
      });
      setEditarParcelaForm(emptyEditarParcelaForm());
      await loadParcelas(editing.id);
      showToast("success", "Parcela atualizada.");
    } catch {
      showToast("error", "Erro ao atualizar parcela.");
    } finally {
      setSalvandoEdicaoParcela(false);
    }
  };

  const formaPagamentoSelecionada = formasPagamento.find((f) => f.id === Number(faturaForm.formaPagamentoId));
  const quitacaoHabilitada = formaPagamentoSelecionada?.opcao === "avista";
  const valorTotalCalculado = itensDespesa.reduce((soma, it) => soma + Number(it.valorTotal || 0), 0);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog {...dialog} onCancel={closeDialog} />

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Lançamento de Despesas
        </h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          {pode.canEdit && <button className={btnSecondaryCls} onClick={handleQuitarTodos} disabled={quitandoTodos}>
            {quitandoTodos && <Loader2 size={14} className="animate-spin" />}
            Quitar Todos
          </button>}
          {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}>
            <Plus size={16} />
            Novo
          </button>}
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-[420px]">
            <label className={labelCls}>Fornecedor</label>
            <div ref={filtroFornecedorRef} className="relative flex items-center gap-2">
              <input
                type="text"
                className={inputCls}
                placeholder="Pesquisar fornecedor..."
                value={filtroFornecedor}
                autoComplete="off"
                onChange={(e) => { setFiltroFornecedor(e.target.value); setFiltroFornecedorDropdown(true); }}
                onFocus={() => filtroFornecedorSugestoes.length > 0 && setFiltroFornecedorDropdown(true)}
              />
              {filtroFornecedor && (
                <button
                  type="button"
                  onClick={() => { skipFiltroFornecedorSearchRef.current = true; setFiltroFornecedor(""); }}
                  className="text-gray-400 hover:text-red-600 transition"
                  title="Limpar fornecedor"
                >
                  <X size={16} />
                </button>
              )}
              {filtroFornecedorDropdown && filtroFornecedorSugestoes.length > 0 && (
                <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                  {filtroFornecedorSugestoes.map((f) => (
                    <li
                      key={f.id}
                      className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                      onMouseDown={() => { skipFiltroFornecedorSearchRef.current = true; setFiltroFornecedor(f.nome); setFiltroFornecedorDropdown(false); }}
                    >
                      {f.nome}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Vencimento Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={filtroVencimentoDe} onChange={(e) => setFiltroVencimentoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={filtroVencimentoAte} onChange={(e) => setFiltroVencimentoAte(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Status</label>
            <div className="flex flex-wrap gap-3">
              {([
                { value: "todos", label: "Todos" },
                { value: "aberto", label: "Aberto" },
                { value: "quitado", label: "Quitado" },
              ] as const).map((opt) => (
                <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="filtroStatus"
                    value={opt.value}
                    checked={filtroStatus === opt.value}
                    onChange={() => setFiltroStatus(opt.value)}
                    className="accent-blue-600"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
        />
        <input
          type="text"
          placeholder="Buscar por fornecedor ou documento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button aria-label="Limpar"
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <ThOrdenavel ordem={ordem} campo="dataCompra" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Nº Doc</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="fornecedor" className={thCls}>Fornecedor</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="totalCompra" className={cn(thCls, "text-right")}>Valor Total</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="vencimento" className={cn(thCls, "text-right")}>Vencimento</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="escritorio" className={thCls}>Escritório</ThOrdenavel>
                    <th className={thIdCls}>Id</th>
                    <th className={thAcoesCls}>Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                  {paginatedItems.length === 0 ? (
                    <ListaVazia comoLinha colunas={9} titulo="Nenhuma despesa lançada" acao={{ rotulo: "Lançar despesa", aoClicar: openNew }} filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
                  ) : (
                    paginatedItems.map((item) => (
                      <tr key={item.id} className={trRowCls}>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.dataCompra)}</td>
                        <td className={tdCls}>{item.numeroDocumento ?? "—"}</td>
                        <td className={tdCls}>{item.fornecedor ?? "—"}</td>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(item.totalCompra)}</td>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.vencimento)}</td>
                        <td className={tdCls}>{statusBadge(item.status)}</td>
                        <td className={tdCls}>{item.escritorio ?? "—"}</td>
                        <td className={tdIdCls}>
                          <IdBadge id={item.id} />
                        </td>
                        <td className={tdAcoesCls}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => openDetail(item)}
                              className={iconBtnCls}
                              title="Ver detalhes"
                            >
                              <Eye size={15} />
                            </button>
                            {item.anexoNome && (
                              <button
                                onClick={() => handleVerAnexoDespesa(item)}
                                className={iconBtnCls}
                                title="Ver documento"
                              >
                                <Paperclip size={15} />
                              </button>
                            )}
                            {item.status === "quitado" ? (
                              pode.canEdit && <button
                                onClick={() => handleEstornarDespesa(item)}
                                className={iconBtnCls}
                                title="Estornar"
                              >
                                <RotateCcw size={15} />
                              </button>
                            ) : (
                              pode.canEdit && <button
                                onClick={() => handleQuitarDespesa(item)}
                                className={`${iconBtnCls} !p-1`}
                                title="Quitar"
                              >
                                <Check size={13} />
                              </button>
                            )}
                            <button
                              onClick={() => openEdit(item)}
                              className={iconBtnCls}
                              title="Editar"
                            >
                              <Pencil size={15} />
                            </button>
                            {pode.canDelete && <button
                              onClick={() => handleDelete(item)}
                              className={iconBtnDangerCls}
                              title="Excluir"
                            >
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
            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Form modal — Corpo da Nota / Ítens de compra / Fatura-Duplicatas */}
      {modalOpen && (
        <Janela aoFechar={fecharModal} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-5xl shadow-xl">
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>
                {editing ? `Despesa #${editing.id}` : "Nova Despesa"}
                {editing && <span className="ml-2 align-middle">{statusBadge(editing.status)}</span>}
              </h2>
              <button aria-label="Fechar"
                onClick={fecharModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tabs */}
            <div className={tabBarCls}>
              <button className={activeTab === "nota" ? tabActiveCls : tabCls} onClick={() => setActiveTab("nota")}>
                Corpo da Nota
              </button>
              <button className={activeTab === "itens" ? tabActiveCls : tabCls} onClick={() => setActiveTab("itens")}>
                Ítens de compra
              </button>
              <button className={activeTab === "fatura" ? tabActiveCls : tabCls} onClick={() => setActiveTab("fatura")}>
                Fatura / Duplicatas
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto max-h-[65vh]">
              {formError && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">
                  {formError}
                </div>
              )}

              {/* ── Corpo da Nota ─────────────────────────────────────────── */}
              {activeTab === "nota" && (
                <div className="space-y-3">
                  <div className="flex items-end gap-3">
                    <div>
                      <label htmlFor="lancamento-despesas-data-da-compra" className={labelCls}>Data da Compra *</label>
                      <DateInput id="lancamento-despesas-data-da-compra"
                        value={form.dataCompra}
                        {...campos.props("dataCompra")} className={campos.cls("dataCompra", inputCls)}
                        onChange={(e) => set("dataCompra", e.target.value)}
                        placeholder="dd/mm/aaaa"
                      />
                      <MensagemCampo campos={campos} nome="dataCompra" />
                    </div>
                    <div>
                      <label htmlFor="lancamento-despesas-escritorio" className={labelCls}>Escritório</label>
                      <select id="lancamento-despesas-escritorio" className={selectCls + " !w-56"} value={form.escritorioId} onChange={(e) => set("escritorioId", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {escritorios.map((e) => (
                          <option key={e.id} value={e.id}>{e.nome}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className={labelCls}>Fornecedor</label>
                      <div ref={fornecedorRef} className="relative flex items-center gap-2">
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Pesquisar fornecedor..."
                          value={form.fornecedor}
                          autoComplete="off"
                          onChange={(e) => { set("fornecedor", e.target.value); set("fornecedorId", null); setFornecedorDropdown(true); }}
                          onFocus={() => fornecedorSugestoes.length > 0 && setFornecedorDropdown(true)}
                        />
                        {form.fornecedor && (
                          <button
                            type="button"
                            onClick={() => { skipFornecedorSearchRef.current = true; set("fornecedor", ""); set("fornecedorId", null); }}
                            className="text-gray-400 hover:text-red-600 transition"
                            title="Limpar fornecedor"
                          >
                            <X size={16} />
                          </button>
                        )}
                        {fornecedorDropdown && fornecedorSugestoes.length > 0 && (
                          <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                            {fornecedorSugestoes.map((f) => (
                              <li
                                key={f.id}
                                className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                                onMouseDown={() => {
                                  skipFornecedorSearchRef.current = true;
                                  set("fornecedor", f.nome);
                                  set("fornecedorId", f.id);
                                  setFornecedorDropdown(false);
                                }}
                              >
                                {f.nome}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 items-start">
                    <div className="w-36">
                      <label htmlFor="lancamento-despesas-n-documento-nf" className={labelCls}>Nº Documento / NF</label>
                      <input id="lancamento-despesas-n-documento-nf"
                        type="text"
                        value={form.numeroDocumento}
                        onChange={(e) => set("numeroDocumento", e.target.value)}
                        className={inputCls}
                        placeholder="Ex: NF-001"
                      />
                    </div>
                    <div className="w-36">
                      <label htmlFor="lancamento-despesas-doc-interno-alt" className={labelCls}>Doc Interno (Alt.)</label>
                      <input id="lancamento-despesas-doc-interno-alt"
                        type="text"
                        value={form.docInterno}
                        onChange={(e) => set("docInterno", e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="lancamento-despesas-centro-de-custos" className={labelCls}>Centro de custos</label>
                      <ComCadastroRapido tipo="centros-custos" nomeItem="centro de custos" aoCriar={(i) => { setCentrosCusto((l) => comOpcaoNova(l, i)); set("centroCustoId", i.id); }}>
                        <select id="lancamento-despesas-centro-de-custos" className={selectCls + " !w-56"} value={form.centroCustoId} onChange={(e) => set("centroCustoId", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {centrosCusto.map((c) => (
                            <option key={c.id} value={c.id}>{c.nome}</option>
                          ))}
                        </select>
                      </ComCadastroRapido>
                    </div>
                  </div>

                  <div className="flex gap-3 items-start">
                    <div className="w-[374px] shrink-0">
                      <label className={labelCls}>Anexar Documento</label>
                      {!editing ? (
                        <FileDropZone file={anexoPendente} onChange={setAnexoPendente} maxSizeMB={20} className="h-20" />
                      ) : editing.anexoNome ? (
                        <div className="h-20 flex items-center justify-between rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 px-4">
                          <div className="flex items-center gap-2 min-w-0">
                            <Paperclip size={16} className="text-gray-400 shrink-0" />
                            <span className="text-sm text-brand-600 dark:text-brand-400 font-medium truncate">{editing.anexoNome}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button type="button" className={iconBtnCls} title="Ver documento" onClick={handleVerAnexo}>
                              <Eye size={15} />
                            </button>
                            {pode.canEdit && <button type="button" className={iconBtnDangerCls} title="Remover documento" onClick={handleRemoverAnexo}>
                              <Trash2 size={15} />
                            </button>}
                          </div>
                        </div>
                      ) : enviandoAnexo ? (
                        <div className="h-20 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 text-sm text-gray-400">
                          <Loader2 size={16} className="animate-spin" />
                          Enviando...
                        </div>
                      ) : (
                        <FileDropZone file={null} onChange={handleAnexoChange} maxSizeMB={20} className="h-20" />
                      )}
                    </div>
                    <div className="w-[374px] shrink-0">
                      <label htmlFor="lancamento-despesas-observacoes" className={labelCls}>Observações</label>
                      <textarea id="lancamento-despesas-observacoes"
                        value={form.observacoes}
                        onChange={(e) => set("observacoes", e.target.value)}
                        className={inputCls + " resize-y h-20"}
                        placeholder="Observações adicionais..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ── Ítens de compra ───────────────────────────────────────── */}
              {activeTab === "itens" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-4 gap-3 items-end">
                      <div className="col-span-2">
                        <label htmlFor="lancamento-despesas-itens-da-compra" className={labelCls}>Ítens da compra</label>
                        <div className="relative flex items-center gap-2" ref={itemRef}>
                          <input id="lancamento-despesas-itens-da-compra"
                            type="text"
                            className={inputCls}
                            placeholder="Pesquisar serviço ou digitar item avulso..."
                            value={itemForm.item}
                            autoComplete="off"
                            onChange={(e) => {
                              const v = e.target.value;
                              setItemForm((p) => ({ ...p, item: v, descricao: v, codigo: "" }));
                              if (v.trim()) {
                                const q = normalizar(v);
                                setItemSugestoes(servicos.filter((s) => normalizar(s.descricao).includes(q)).slice(0, 10));
                                setItemDropdown(true);
                              } else {
                                setItemDropdown(false);
                              }
                            }}
                            onFocus={() => { if (itemForm.item.trim() && itemSugestoes.length > 0) setItemDropdown(true); }}
                          />
                          {itemDropdown && itemSugestoes.length > 0 && (
                            <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                              {itemSugestoes.map((s) => (
                                <li
                                  key={`${s.origem}-${s.id}`}
                                  className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300 flex items-center justify-between gap-2"
                                  onMouseDown={() => {
                                    const label = s.codigo ? `${s.codigo} - ${s.descricao}` : s.descricao;
                                    setItemForm((p) => ({
                                      ...p, item: label, codigo: s.codigo ?? "", descricao: s.descricao,
                                      valorUnitario: s.valor != null ? formatCurrencyBR(s.valor) : p.valorUnitario,
                                    }));
                                    setItemDropdown(false);
                                  }}
                                >
                                  <span>{s.codigo ? `${s.codigo} - ${s.descricao}` : s.descricao}</span>
                                  <span className="text-2xs text-gray-400 shrink-0">{s.origem}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                      <div className="col-span-2 flex justify-end gap-2">
                        {editandoItemId != null && (
                          <button onClick={cancelarEdicaoItem} className={btnSecondaryCls}>
                            Cancelar
                          </button>
                        )}
                        {pode.canEdit && <button onClick={handleGravarItem} className={btnPrimaryCls} disabled={gravandoItem}>
                          {gravandoItem && <Loader2 size={14} className="animate-spin" />}
                          <Plus size={14} />
                          {editandoItemId != null ? "Salvar item" : "Gravar item"}
                        </button>}
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-3">
                      <div className="col-span-2">
                        <label htmlFor="lancamento-despesas-complemento" className={labelCls}>Complemento</label>
                        <input id="lancamento-despesas-complemento"
                          type="text"
                          className={inputCls}
                          placeholder="Informação complementar"
                          value={itemForm.complemento}
                          onChange={(e) => setItemForm((p) => ({ ...p, complemento: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <div className="w-40">
                        <label htmlFor="lancamento-despesas-valor-unitario" className={labelCls}>Valor unitário</label>
                        <input id="lancamento-despesas-valor-unitario"
                          type="text" inputMode="decimal"
                          className={inputCls + " text-right"}
                          placeholder="R$ 0,00"
                          value={itemForm.valorUnitario}
                          onChange={(e) => setItemForm((p) => ({ ...p, valorUnitario: maskCurrency(e.target.value) }))}
                        />
                      </div>
                      <div className="w-16">
                        <label htmlFor="lancamento-despesas-qtd" className={labelCls}>Qtd</label>
                        <input id="lancamento-despesas-qtd"
                          type="text" inputMode="decimal"
                          className={inputCls + " text-right"}
                          value={itemForm.qtd}
                          onChange={(e) => setItemForm((p) => ({ ...p, qtd: e.target.value }))}
                        />
                      </div>
                      <div className="w-40">
                        <label htmlFor="lancamento-despesas-valor-total" className={labelCls}>Valor total</label>
                        <input id="lancamento-despesas-valor-total"
                          type="text" readOnly
                          className={inputCls + " text-right bg-gray-50 dark:bg-gray-700"}
                          value={fmtMoney(parseCurrencyBR(itemForm.valorUnitario) * (parseFloat(itemForm.qtd.replace(",", ".")) || 0))}
                        />
                      </div>
                    </div>

                    <div className={tableCardCls}>
                      {itensLoading ? (
                        <EsqueletoTabela linhas={3} colunas={6} />
                      ) : (
                        <>
                          <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                              <tr>
                                <ThOrdenavel ordem={ordemItens} campo="descricao" className={thCls}>Descrição</ThOrdenavel>
                                <ThOrdenavel ordem={ordemItens} campo="qtd" className={cn(thCls, "text-right")}>Qtd</ThOrdenavel>
                                <ThOrdenavel ordem={ordemItens} campo="valorUnitario" className={cn(thCls, "text-right")}>Valor Unitário</ThOrdenavel>
                                <ThOrdenavel ordem={ordemItens} campo="valorTotal" className={cn(thCls, "text-right")}>Valor Total</ThOrdenavel>
                                <th className={thIdCls}>Id</th>
                                <th className={thAcoesCls}>Ações</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                              {itensPaginados.length === 0 ? (
                                <ListaVazia comoLinha colunas={6} titulo="Nenhum item incluído" />
                              ) : (
                                itensPaginados.map((it) => (
                                  <tr key={it.id} className={trRowCls}>
                                    <td className={tdCls}>{it.descricao}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{Number(it.qtd)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(it.valorUnitario)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(it.valorTotal)}</td>
                                    <td className={tdIdCls}>{it.id > 0 ? <IdBadge id={it.id} /> : "—"}</td>
                                    <td className={tdAcoesCls}>
                                      <div className="flex items-center justify-center gap-1">
                                        <button className={iconBtnCls} title="Editar" onClick={() => abrirEditarItem(it)}>
                                          <Pencil size={14} />
                                        </button>
                                        {pode.canEdit && <button className={iconBtnDangerCls} title="Remover" onClick={() => handleRemoverItem(it)}>
                                          <Trash2 size={14} />
                                        </button>}
                                      </div>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                          <Pagination page={itemPage} totalPages={itemTotalPages} total={itemTotal} pageSize={itemPageSize} onPageChange={setItemPage} />
                        </>
                      )}
                    </div>
                  </div>
              )}

              {/* ── Fatura / Duplicatas ───────────────────────────────────── */}
              {activeTab === "fatura" && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-4 gap-3 items-end">
                      <div>
                        <label htmlFor="lancamento-despesas-forma-de-pagamento" className={labelCls}>Forma de pagamento</label>
                        <select id="lancamento-despesas-forma-de-pagamento" className={selectCls} value={faturaForm.formaPagamentoId} onChange={(e) => setFaturaForm((p) => ({ ...p, formaPagamentoId: e.target.value }))}>
                          <option value="">-- Selecione --</option>
                          {formasPagamento.map((f) => (
                            <option key={f.id} value={f.id}>{f.nome}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="lancamento-despesas-1-vencimento" className={labelCls}>1º Vencimento</label>
                        <DateInput id="lancamento-despesas-1-vencimento"
                          value={faturaForm.primeiroVencimento}
                          onChange={(e) => setFaturaForm((p) => ({ ...p, primeiroVencimento: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="lancamento-despesas-valor-total-2" className={labelCls}>Valor total</label>
                        <input id="lancamento-despesas-valor-total-2" type="text" readOnly className={inputCls + " text-right bg-gray-50 dark:bg-gray-700"} value={fmtMoney(editing ? editing.totalCompra : valorTotalCalculado)} />
                      </div>
                      <div className="flex justify-end">
                        {pode.canEdit && <button onClick={handleGravarParcelas} className={btnPrimaryCls} disabled={gravandoParcelas}>
                          {gravandoParcelas && <Loader2 size={14} className="animate-spin" />}
                          <Plus size={14} />
                          Gravar parcelas
                        </button>}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Quitação</p>
                      <div className="grid grid-cols-5 gap-3 items-end">
                        <div>
                          <label htmlFor="lancamento-despesas-opcao-de-pagamento" className={labelCls}>Opção de pagamento</label>
                          <ComCadastroRapido tipo="opcoes-pagamento" nomeItem="opção de pagamento" aoCriar={(i) => { setOpcoesPagamento((l) => comOpcaoNova(l, i)); setQuitacaoForm((p) => ({ ...p, opcaoPagamento: String(i.id) })); }}>
                            <select id="lancamento-despesas-opcao-de-pagamento" disabled={!quitacaoHabilitada} className={selectCls + " disabled:opacity-50 disabled:cursor-not-allowed"} value={quitacaoForm.opcaoPagamento} onChange={(e) => setQuitacaoForm((p) => ({ ...p, opcaoPagamento: e.target.value }))}>
                              <option value="">-- Selecione --</option>
                              {opcoesPagamento.map((o) => (
                                <option key={o.id} value={o.id}>{o.nome}</option>
                              ))}
                            </select>
                          </ComCadastroRapido>
                        </div>
                        <div>
                          <label htmlFor="lancamento-despesas-valor-pago" className={labelCls}>Valor pago</label>
                          <input id="lancamento-despesas-valor-pago"
                            disabled={!quitacaoHabilitada}
                            type="text" inputMode="decimal"
                            className={inputCls + " text-right disabled:opacity-50 disabled:cursor-not-allowed"}
                            value={quitacaoForm.valorPago}
                            onChange={(e) => setQuitacaoForm((p) => ({ ...p, valorPago: maskCurrency(e.target.value) }))}
                          />
                        </div>
                        <div>
                          <label htmlFor="lancamento-despesas-conta" className={labelCls}>Conta</label>
                          <select id="lancamento-despesas-conta" disabled={!quitacaoHabilitada} className={selectCls + " disabled:opacity-50 disabled:cursor-not-allowed"} value={quitacaoForm.contaId} onChange={(e) => setQuitacaoForm((p) => ({ ...p, contaId: e.target.value }))}>
                            <option value="">-- Selecione --</option>
                            {contasFinanceiras.map((c) => (
                              <option key={c.id} value={c.id}>{c.nome}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="lancamento-despesas-data-de-pagamento" className={labelCls}>Data de pagamento</label>
                          <DateInput id="lancamento-despesas-data-de-pagamento"
                            disabled={!quitacaoHabilitada}
                            value={quitacaoForm.dataPagamento}
                            onChange={(e) => setQuitacaoForm((p) => ({ ...p, dataPagamento: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label htmlFor="lancamento-despesas-documento" className={labelCls}>Documento</label>
                          <input id="lancamento-despesas-documento"
                            disabled={!quitacaoHabilitada}
                            type="text"
                            className={inputCls + " disabled:opacity-50 disabled:cursor-not-allowed"}
                            value={quitacaoForm.documento}
                            onChange={(e) => setQuitacaoForm((p) => ({ ...p, documento: e.target.value }))}
                          />
                        </div>
                      </div>
                      {quitacaoForm.parcelaId && (
                        <p className="text-theme-xs text-gray-400 mt-1">Quitando a parcela selecionada na grid abaixo.</p>
                      )}
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Editar parcela</p>
                      <div className="grid grid-cols-4 gap-3 items-end">
                        <div>
                          <label className={labelCls}>Parcela</label>
                          <p className="text-xs text-gray-800 dark:text-white px-0.5 py-1.5">{editarParcelaForm.numeroParcela || "—"}</p>
                        </div>
                        <div>
                          <label htmlFor="lancamento-despesas-vencimento" className={labelCls}>Vencimento</label>
                          <DateInput id="lancamento-despesas-vencimento"
                            disabled={!editarParcelaForm.parcelaId}
                            value={editarParcelaForm.vencimento}
                            onChange={(e) => setEditarParcelaForm((p) => ({ ...p, vencimento: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label htmlFor="lancamento-despesas-valor-da-parcela" className={labelCls}>Valor da parcela</label>
                          <input id="lancamento-despesas-valor-da-parcela" type="text" readOnly className={inputCls + " text-right bg-gray-50 dark:bg-gray-700"} value={editarParcelaForm.parcelaId ? fmtMoney(editing ? editing.totalCompra : valorTotalCalculado) : ""} />
                        </div>
                        <div className="flex gap-2">
                          {pode.canEdit && <button
                            className="p-1.5 text-white bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 rounded-lg transition"
                            title="Confirmar edição"
                            disabled={!editarParcelaForm.parcelaId || salvandoEdicaoParcela}
                            onClick={handleConfirmarEdicaoParcela}
                          >
                            {salvandoEdicaoParcela ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                          </button>}
                          <button
                            className="p-1.5 text-white bg-gray-400 hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition"
                            title="Cancelar edição"
                            disabled={!editarParcelaForm.parcelaId}
                            onClick={() => setEditarParcelaForm(emptyEditarParcelaForm())}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className={tableCardCls}>
                      {parcelasLoading ? (
                        <EsqueletoTabela linhas={3} colunas={8} />
                      ) : (
                        <>
                          <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                              <tr>
                                <ThOrdenavel ordem={ordemParcelas} campo="numeroParcela" className={cn(thCls, "text-right")}>Parcela</ThOrdenavel>
                                <ThOrdenavel ordem={ordemParcelas} campo="vencimento" className={cn(thCls, "text-right")}>Vencimento</ThOrdenavel>
                                <ThOrdenavel ordem={ordemParcelas} campo="valor" className={cn(thCls, "text-right")}>Valor</ThOrdenavel>
                                <ThOrdenavel ordem={ordemParcelas} campo="dataPagamento" className={cn(thCls, "text-right")}>Pagamento</ThOrdenavel>
                                <ThOrdenavel ordem={ordemParcelas} campo="valorPago" className={cn(thCls, "text-right")}>Valor Pago</ThOrdenavel>
                                <ThOrdenavel ordem={ordemParcelas} campo="documento" className={thCls}>Documento</ThOrdenavel>
                                <ThOrdenavel ordem={ordemParcelas} campo="status" className={thCls}>Status</ThOrdenavel>
                                <th className={thIdCls}>Id</th>
                                <th className={thAcoesCls}>Ações</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                              {parcelasPaginadas.length === 0 ? (
                                <ListaVazia comoLinha colunas={9} titulo="Nenhuma parcela gerada" />
                              ) : (
                                parcelasPaginadas.map((p) => (
                                  <tr key={p.id} className={trRowCls}>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{p.numeroParcela}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(p.vencimento)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(p.valor)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(p.dataPagamento)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(p.valorPago)}</td>
                                    <td className={tdCls}>{p.documento ?? "—"}</td>
                                    <td className={tdCls}>{statusBadge(p.status)}</td>
                                    <td className={tdIdCls}>{p.id > 0 ? <IdBadge id={p.id} /> : "—"}</td>
                                    <td className={tdAcoesCls}>
                                      {p.id <= 0 ? (
                                        <span className="text-theme-xs text-gray-400">—</span>
                                      ) : (
                                        <div className="flex items-center justify-center gap-1">
                                          {p.status === "aberto" ? (
                                            <>
                                              <button className={iconBtnCls} title="Editar parcela" onClick={() => abrirEditarParcela(p)}>
                                                <Pencil size={14} />
                                              </button>
                                              {pode.canEdit && <button className={iconBtnCls} title="Quitar parcela" onClick={() => abrirQuitar(p)}>
                                                <CheckCircle2 size={14} />
                                              </button>}
                                            </>
                                          ) : (
                                            pode.canEdit && <button className={iconBtnCls} title="Estornar quitação" onClick={() => handleEstornar(p)}>
                                              <RotateCcw size={14} />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                          <Pagination page={parcelaPage} totalPages={parcelaTotalPages} total={parcelaTotal} pageSize={parcelaPageSize} onPageChange={setParcelaPage} />
                        </>
                      )}
                    </div>
                  </div>
              )}
            </div>

            <div className={modalFooterCls}>
              <button onClick={fecharModal} className={btnSecondaryCls}>
                Fechar
              </button>
              {(editing ? pode.canEdit : pode.canCreate) && <button onClick={handleSalvarCabecalho} className={btnPrimaryCls} disabled={savingHeader}>
                {savingHeader && <Loader2 size={14} className="animate-spin" />}
                {editing ? "Gravar alterações" : "Gravar"}
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {/* Detail modal */}
      {detailOpen && detailItem && (
        <Janela aoFechar={() => setDetailOpen(false)} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-4xl shadow-xl">
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes da Despesa</h2>
              <button aria-label="Fechar"
                onClick={() => setDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3">
                <div>
                  <dt className={labelCls}>Data</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">{fmtDate(detailItem.dataCompra)}</dd>
                </div>
                <div>
                  <dt className={labelCls}>Nº Documento</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">{detailItem.numeroDocumento ?? "—"}</dd>
                </div>
                <div>
                  <dt className={labelCls}>Fornecedor</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">{detailItem.fornecedor ?? "—"}</dd>
                </div>
                <div>
                  <dt className={labelCls}>Escritório</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">{detailItem.escritorio ?? "—"}</dd>
                </div>
                <div>
                  <dt className={labelCls}>Total da Compra</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">{fmtMoney(detailItem.totalCompra)}</dd>
                </div>
                <div>
                  <dt className={labelCls}>Centro de Custo</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">{detailItem.centroCusto ?? "—"}</dd>
                </div>
                <div>
                  <dt className={labelCls}>Status</dt>
                  <dd className="text-sm">{statusBadge(detailItem.status)}</dd>
                </div>
                <div>
                  <dt className={labelCls}>Doc Interno</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">{detailItem.docInterno ?? "—"}</dd>
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <dt className={labelCls}>Observações</dt>
                  <dd className="text-sm text-gray-800 dark:text-white whitespace-pre-wrap">
                    {detailItem.observacoes ?? "—"}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 pb-2 mb-3 border-b border-gray-100 dark:border-gray-700">
                  Ítens de compra
                </h3>
                <div className={tableCardCls}>
                  {detailItensLoading ? (
                    <EsqueletoTabela linhas={3} colunas={4} />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                          <tr>
                            <th className={thCls}>Descrição</th>
                            <th className={thCls}>Qtd</th>
                            <th className={thCls}>Valor Unitário</th>
                            <th className={thCls}>Valor Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                          {detailItens.length === 0 ? (
                            <ListaVazia comoLinha compacto colunas={4} titulo="Nenhum item incluído" />
                          ) : (
                            detailItens.map((it) => (
                              <tr key={it.id} className={trRowCls}>
                                <td className={tdCls}>{it.descricao}</td>
                                <td className={tdCls}>{Number(it.qtd)}</td>
                                <td className={tdCls}>{fmtMoney(it.valorUnitario)}</td>
                                <td className={tdCls}>{fmtMoney(it.valorTotal)}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 pb-2 mb-3 border-b border-gray-100 dark:border-gray-700">
                  Fatura / Duplicatas
                </h3>
                <div className={tableCardCls}>
                  {detailParcelasLoading ? (
                    <EsqueletoTabela linhas={3} colunas={7} />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                          <tr>
                            <th className={thCls}>Parcela</th>
                            <th className={thCls}>Vencimento</th>
                            <th className={thCls}>Valor</th>
                            <th className={thCls}>Pagamento</th>
                            <th className={thCls}>Valor Pago</th>
                            <th className={thCls}>Documento</th>
                            <th className={thCls}>Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                          {detailParcelas.length === 0 ? (
                            <ListaVazia comoLinha compacto colunas={7} titulo="Nenhuma parcela gerada" />
                          ) : (
                            detailParcelas.map((p) => (
                              <tr key={p.id} className={trRowCls}>
                                <td className={tdCls}>{p.numeroParcela}</td>
                                <td className={tdCls}>{fmtDate(p.vencimento)}</td>
                                <td className={tdCls}>{fmtMoney(p.valor)}</td>
                                <td className={tdCls}>{fmtDate(p.dataPagamento)}</td>
                                <td className={tdCls}>{fmtMoney(p.valorPago)}</td>
                                <td className={tdCls}>{p.documento ?? "—"}</td>
                                <td className={tdCls}>{statusBadge(p.status)}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className={modalFooterCls}>
              <button onClick={() => setDetailOpen(false)} className={btnSecondaryCls}>
                Fechar
              </button>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
