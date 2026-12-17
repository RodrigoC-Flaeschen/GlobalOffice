/*
 * LancamentoReceitasPage — Lançamento e gestão de receitas.
 * Rota: /financeiro/receitas/lancamento
 * API: GET/POST/PUT/DELETE /v1/financeiro/receitas
 *      GET/POST/DELETE /v1/financeiro/receitas/:id/itens
 *      GET /v1/financeiro/receitas/:id/parcelas, POST /v1/financeiro/receitas/:id/parcelas/gerar
 *      PUT /v1/financeiro/parcelas-receita/:id, /quitar, /estornar
 *      POST/GET/DELETE /v1/financeiro/receitas/:id/anexo
 *
 * Para uma receita nova, as 3 abas (Corpo da Nota / Ítens de venda / Fatura-
 * Duplicatas) ficam liberadas desde o início; itens e forma de pagamento vão
 * sendo guardados localmente e só são enviados ao servidor no clique final em
 * "Gravar" (ver handleSalvarCabecalho). Ao editar uma receita já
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
import {
  Plus, Pencil, Trash2, Loader2, Search, X, Eye,
  CheckCircle2, RotateCcw, Paperclip, Check,
  Send, FileCode2, FileText, Mail, FileEdit, Ban, Printer, Eraser,
} from "lucide-react";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { StatusNotaFiscal } from "../../../components/ui/StatusNotaFiscal";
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

interface Receita {
  id: number;
  data: string | null;
  numeroDocumento: string | null;
  docInterno: string | null;
  clienteId: number | null;
  cliente: string | null;
  escritorioId: number | null;
  escritorio: string | null;
  centroCustoId: number | null;
  centroCusto: string | null;
  totalLiquido: number | null;
  status: string;
  observacoes: string | null;
  anexoNome: string | null;
  vencimento: string | null;
  nota: string | null;
  rps: string | null;
  modeloId: number | null;
  modelo: string | null;
  homologacao: boolean;
  situacao: string;
  tipoOperacaoId: number | null;
  tipoOperacao: string | null;
  serieId: number | null;
  serie: string | null;
  naturezaOperacaoId: number | null;
  naturezaOperacao: string | null;
  vendedorId: number | null;
  vendedor: string | null;
  tipoDocumento: string;
}

interface ReceitaItem {
  id: number;
  codigo: string | null;
  descricao: string;
  complemento: string | null;
  um: string;
  qtd: number;
  valorUnitario: number;
  valorTotal: number;
  desconto: number;
  valorLiquido: number;
  numeroPedido: string | null;
  itemPedido: string | null;
}

interface ReceitaParcela {
  id: number;
  numeroParcela: number;
  valor: number;
  vencimento: string;
  dataRecebimento: string | null;
  valorRecebido: number | null;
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

const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const parseCurrencyBR = (v: string): number => {
  const d = v.replace(/\D/g, "");
  return d ? parseInt(d, 10) / 100 : 0;
};

const formatCurrencyBR = (n: number): string => maskCurrency(String(Math.round(n * 100)));

const statusBadge = (s: string) => <EtiquetaStatus status={s} />;


const emptyHeaderForm = () => ({
  data: hojeISO(),
  numeroDocumento: "",
  docInterno: "",
  clienteId: null as number | null,
  cliente: "",
  vendedorId: null as number | null,
  vendedor: "",
  escritorioId: "" as string | number,
  centroCustoId: "" as string | number,
  tipoOperacaoId: "" as string | number,
  serieId: "" as string | number,
  naturezaOperacaoId: "" as string | number,
  observacoes: "",
  nota: "",
  rps: "",
  modeloId: "" as string | number,
  homologacao: false,
  situacao: "Pendente",
  tipoDocumento: "nfe" as "nfe" | "nfse",
});

const emptyItemForm = () => ({
  item: "",
  codigo: "",
  descricao: "",
  complemento: "",
  um: "UN",
  qtd: "1",
  valorUnitario: "",
  desconto: "",
  numeroPedido: "",
  itemPedido: "",
});

const emptyFaturaForm = () => ({ formaPagamentoId: "", primeiroVencimento: "" });

const emptyQuitacaoForm = () => ({
  parcelaId: null as number | null,
  opcaoPagamento: "",
  valorRecebido: "",
  contaId: "",
  dataRecebimento: "",
  documento: "",
});

const emptyEditarParcelaForm = () => ({
  parcelaId: null as number | null,
  numeroParcela: 0,
  vencimento: "",
});

export default function LancamentoReceitasPage() {
  const pode = usePermission("receitas-lancamento");
  const [items, setItems] = useState<Receita[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"nota" | "itens" | "fatura" | "adicionais">("nota");
  const [editing, setEditing] = useState<Receita | null>(null);
  const [form, setForm] = useState(emptyHeaderForm());
  const [savingHeader, setSavingHeader] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [filtroCliente, setFiltroCliente] = useEstadoNaUrl<string>("cliente", "");
  const [filtroVencimentoDe, setFiltroVencimentoDe] = useEstadoNaUrl<string>("vencimentoDe", "");
  const [filtroVencimentoAte, setFiltroVencimentoAte] = useEstadoNaUrl<string>("vencimentoAte", "");
  const [filtroStatus, setFiltroStatus] = useEstadoNaUrl<"todos" | "aberto" | "quitado">("status", "todos");
  const [filtroSituacaoTransmissao, setFiltroSituacaoTransmissao] = useEstadoNaUrl<"todas" | "transmitidas" | "pendentes">("situacaoTransmissao", "todas");
  const [filtroEscritorioId, setFiltroEscritorioId] = useEstadoNaUrl<string>("escritorioId", "");
  const [filtroModeloId, setFiltroModeloId] = useEstadoNaUrl<string>("modeloId", "");
  const [detailItem, setDetailItem] = useState<Receita | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItens, setDetailItens] = useState<ReceitaItem[]>([]);
  const [detailItensLoading, setDetailItensLoading] = useState(false);
  const [detailParcelas, setDetailParcelas] = useState<ReceitaParcela[]>([]);
  const [detailParcelasLoading, setDetailParcelasLoading] = useState(false);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const params: Record<string, string> = {};
      if (filtroStatus !== "todos") params.status = filtroStatus;
      if (filtroSituacaoTransmissao === "transmitidas") params.transmitida = "true";
      if (filtroSituacaoTransmissao === "pendentes") params.transmitida = "false";
      if (filtroVencimentoDe) params.vencimento_de = filtroVencimentoDe;
      if (filtroVencimentoAte) params.vencimento_ate = filtroVencimentoAte;
      if (filtroEscritorioId) params.escritorio_id = filtroEscritorioId;
      if (filtroModeloId) params.modelo_id = filtroModeloId;
      const res = await api.get("/v1/financeiro/receitas", { params });
      setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, [filtroStatus, filtroSituacaoTransmissao, filtroVencimentoDe, filtroVencimentoAte, filtroEscritorioId, filtroModeloId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApagarFiltro = () => {
    setBusca("");
    setFiltroCliente("");
    setFiltroVencimentoDe("");
    setFiltroVencimentoAte("");
    setFiltroStatus("todos");
    setFiltroSituacaoTransmissao("todas");
    setFiltroEscritorioId("");
    setFiltroModeloId("");
  };

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    const qCliente = filtroCliente.toLowerCase().trim();
    return items.filter((r) => {
      if (q && !(r.cliente?.toLowerCase().includes(q) || r.numeroDocumento?.toLowerCase().includes(q))) return false;
      if (qCliente && !r.cliente?.toLowerCase().includes(qCliente)) return false;
      return true;
    });
  }, [items, busca, filtroCliente]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } =
    usePagination(ordem.itens, undefined, { naUrl: true });

  // ─── Escritórios / Centros de Custo / Modelos (selects da aba Corpo da Nota) ─

  const [escritorios, setEscritorios] = useState<OpcaoSimples[]>([]);
  const [centrosCusto, setCentrosCusto] = useState<OpcaoSimples[]>([]);
  const [modelos, setModelos] = useState<OpcaoSimples[]>([]);
  const [tiposOperacao, setTiposOperacao] = useState<OpcaoSimples[]>([]);
  const [series, setSeries] = useState<OpcaoSimples[]>([]);
  const [naturezasOperacao, setNaturezasOperacao] = useState<OpcaoSimples[]>([]);
  const [obsPadronizadas, setObsPadronizadas] = useState<OpcaoSimples[]>([]);

  useEffect(() => {
    api.get("/v1/escritorios").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setEscritorios(lista.map((e: any) => ({ id: e.id, nome: e.escritorio })));
    }).catch(() => {});
    api.get("/v1/tabelas/centros-custos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setCentrosCusto(lista.map((c: any) => ({ id: c.id, nome: c.descricao })));
    }).catch(() => {});
    api.get("/v1/financeiro/config/modelos-notas").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setModelos(lista.map((m: any) => ({ id: m.id, nome: m.nome })));
    }).catch(() => {});
    api.get("/v1/tabelas/tipo-operacao").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setTiposOperacao(lista.map((t: any) => ({ id: t.id, nome: t.descricao })));
    }).catch(() => {});
    api.get("/v1/tabelas/series-nfe").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setSeries(lista.map((s: any) => ({ id: s.id, nome: s.descricao })));
    }).catch(() => {});
    api.get("/v1/tabelas/natureza-operacao").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setNaturezasOperacao(lista.map((n: any) => ({ id: n.id, nome: n.descricao })));
    }).catch(() => {});
    api.get("/v1/tabelas/obs-padronizada").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setObsPadronizadas(lista.map((o: any) => ({ id: o.id, nome: o.descricao })));
    }).catch(() => {});
  }, []);

  // ─── Cliente — autocomplete (Pessoas com tipoCliente=true) ─────────────────

  const [clienteSugestoes, setClienteSugestoes] = useState<OpcaoSimples[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipClienteSearchRef.current) { skipClienteSearchRef.current = false; return; }
    const q = form.cliente.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: "true" } });
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setClienteDropdown(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.cliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Vendedor — autocomplete (Pessoas com tipoVendedor=true) ───────────────

  const [vendedorSugestoes, setVendedorSugestoes] = useState<OpcaoSimples[]>([]);
  const [vendedorDropdown, setVendedorDropdown] = useState(false);
  const vendedorRef = useRef<HTMLDivElement>(null);
  const skipVendedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipVendedorSearchRef.current) { skipVendedorSearchRef.current = false; return; }
    const q = form.vendedor.trim();
    if (q.length < 2) { setVendedorSugestoes([]); setVendedorDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoVendedor: "true" } });
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setVendedorSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setVendedorDropdown(true);
      } catch { setVendedorSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.vendedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (vendedorRef.current && !vendedorRef.current.contains(e.target as Node)) setVendedorDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Informações Adicionais Complementares — busca em Observação Padronizada ─

  const [obsBusca, setObsBusca] = useState("");
  const [obsDropdown, setObsDropdown] = useState(false);
  const obsRef = useRef<HTMLDivElement>(null);

  const obsSugestoes = useMemo(() => {
    const q = normalizar(obsBusca.trim());
    if (q.length < 2) return [];
    return obsPadronizadas.filter((o) => normalizar(o.nome).includes(q)).slice(0, 10);
  }, [obsBusca, obsPadronizadas]);

  const handleSelecionarObsPadronizada = (texto: string) => {
    setForm((prev) => ({
      ...prev,
      observacoes: prev.observacoes ? `${prev.observacoes}\n${texto}` : texto,
    }));
    setObsBusca("");
    setObsDropdown(false);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (obsRef.current && !obsRef.current.contains(e.target as Node)) setObsDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ─── Filtro Cliente — autocomplete (mesmo padrão da aba Corpo da Nota) ─────

  const [filtroClienteSugestoes, setFiltroClienteSugestoes] = useState<OpcaoSimples[]>([]);
  const [filtroClienteDropdown, setFiltroClienteDropdown] = useState(false);
  const filtroClienteRef = useRef<HTMLDivElement>(null);
  const skipFiltroClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipFiltroClienteSearchRef.current) { skipFiltroClienteSearchRef.current = false; return; }
    const q = filtroCliente.trim();
    if (q.length < 2) { setFiltroClienteSugestoes([]); setFiltroClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: "true" } });
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setFiltroClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setFiltroClienteDropdown(true);
      } catch { setFiltroClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroCliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (filtroClienteRef.current && !filtroClienteRef.current.contains(e.target as Node)) setFiltroClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const set = (k: keyof ReturnType<typeof emptyHeaderForm>, v: string | number | boolean | null) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  // ─── Modal: abrir novo / editar ─────────────────────────────────────────────

  const resetTudo = () => {
    setForm(emptyHeaderForm());
    setFormError("");
    setActiveTab("nota");
    setItensReceita([]);
    setItemForm(emptyItemForm());
    setEditandoItemId(null);
    setParcelas([]);
    setFaturaForm(emptyFaturaForm());
    setQuitacaoForm(emptyQuitacaoForm());
    setEditarParcelaForm(emptyEditarParcelaForm());
  };

  const openNew = (tipoDocumento: "nfe" | "nfse" = "nfe") => {
    setEditing(null);
    resetTudo();
    setForm((prev) => ({ ...prev, tipoDocumento }));
    setModalOpen(true);
  };

  const openEdit = (item: Receita) => {
    setEditing(item);
    skipClienteSearchRef.current = true;
    skipVendedorSearchRef.current = true;
    setForm({
      data: item.data ? item.data.slice(0, 10) : "",
      numeroDocumento: item.numeroDocumento ?? "",
      docInterno: item.docInterno ?? "",
      clienteId: item.clienteId,
      cliente: item.cliente ?? "",
      vendedorId: item.vendedorId,
      vendedor: item.vendedor ?? "",
      escritorioId: item.escritorioId ?? "",
      centroCustoId: item.centroCustoId ?? "",
      tipoOperacaoId: item.tipoOperacaoId ?? "",
      serieId: item.serieId ?? "",
      naturezaOperacaoId: item.naturezaOperacaoId ?? "",
      observacoes: item.observacoes ?? "",
      nota: item.nota ?? "",
      rps: item.rps ?? "",
      modeloId: item.modeloId ?? "",
      homologacao: item.homologacao ?? false,
      situacao: item.situacao ?? "Pendente",
      tipoDocumento: item.tipoDocumento === "nfse" ? "nfse" : "nfe",
    });
    setFormError("");
    setActiveTab("nota");
    setModalOpen(true);
  };

  const openDetail = (item: Receita) => {
    setDetailItem(item);
    setDetailOpen(true);

    setDetailItensLoading(true);
    api.get(`/v1/financeiro/receitas/${item.id}/itens`)
      .then((res) => setDetailItens(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setDetailItens([]))
      .finally(() => setDetailItensLoading(false));

    setDetailParcelasLoading(true);
    api.get(`/v1/financeiro/receitas/${item.id}/parcelas`)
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

  // Para uma receita nova, este botão grava tudo de uma vez só: o cabeçalho
  // (Corpo da Nota), os itens que foram incluídos na aba "Ítens de venda" e,
  // se preenchida, a forma de pagamento/1º vencimento da aba "Fatura / Duplicatas".
  // Para uma receita existente, ele apenas atualiza o cabeçalho (itens e parcelas
  // já são gravados imediatamente por suas próprias ações nesse caso).
  const handleSalvarCabecalho = async () => {
    if (!form.data) {
      campos.marcar("data", "Informe a data da venda.");
      return;
    }
    setFormError("");
    setSavingHeader(true);

    const payload = {
      data: form.data,
      numeroDocumento: form.numeroDocumento || null,
      docInterno: form.docInterno || null,
      clienteId: form.clienteId,
      vendedorId: form.vendedorId,
      escritorioId: form.escritorioId ? Number(form.escritorioId) : null,
      centroCustoId: form.centroCustoId ? Number(form.centroCustoId) : null,
      tipoOperacaoId: form.tipoOperacaoId ? Number(form.tipoOperacaoId) : null,
      serieId: form.serieId ? Number(form.serieId) : null,
      naturezaOperacaoId: form.naturezaOperacaoId ? Number(form.naturezaOperacaoId) : null,
      observacoes: form.observacoes || null,
      nota: form.nota || null,
      rps: form.rps || null,
      modeloId: form.modeloId ? Number(form.modeloId) : null,
      homologacao: form.homologacao,
      situacao: form.situacao,
      tipoDocumento: form.tipoDocumento,
    };

    try {
      if (editing) {
        const res = await api.put(`/v1/financeiro/receitas/${editing.id}`, payload);
        const salvo: Receita = res.data?.data ?? res.data;
        setEditing(salvo);

        showToast("success", "Receita alterada com sucesso.");
        fecharModal();
        return;
      }

      const res = await api.post("/v1/financeiro/receitas", payload);
      const salvo: Receita = res.data?.data ?? res.data;

      for (const it of itensReceita) {
        await api.post(`/v1/financeiro/receitas/${salvo.id}/itens`, {
          codigo: it.codigo,
          descricao: it.descricao,
          complemento: it.complemento,
          um: it.um,
          qtd: it.qtd,
          valorUnitario: it.valorUnitario,
          desconto: it.desconto,
          numeroPedido: it.numeroPedido,
          itemPedido: it.itemPedido,
        });
      }

      if (faturaForm.formaPagamentoId && faturaForm.primeiroVencimento) {
        await api.post(`/v1/financeiro/receitas/${salvo.id}/parcelas/gerar`, {
          formaPagamentoId: Number(faturaForm.formaPagamentoId),
          primeiroVencimento: faturaForm.primeiroVencimento,
        });
      }

      showToast("success", "Receita incluída com sucesso.");
      fecharModal();
    } catch {
      showToast("error", "Erro ao gravar receita.");
    } finally {
      setSavingHeader(false);
    }
  };

  // Ações fiscais (Transmitir, Gerar XML, DANFE, e-mail, Carta de Correção,
  // Cancelar, Imprimir boleto) dependem de integração com um emissor fiscal
  // (SEFAZ/prefeitura) que ainda não existe no sistema — por ora, avisam que
  // a funcionalidade está em desenvolvimento, no mesmo padrão já usado em
  // outras telas.
  const handleAcaoFiscalPendente = () => {
    showToast("error", "Funcionalidade em desenvolvimento.");
  };

  const handleDelete = (item: Receita) => {
    askConfirm({
      title: "Excluir receita",
      message: `Excluir a receita de "${item.cliente ?? "cliente"}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/financeiro/receitas/${item.id}`);
            showToast("success", "Receita excluída.");
            load();
          } catch {
            showToast("error", "Erro ao excluir receita.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleQuitarReceita = (item: Receita) => {
    askConfirm({
      title: "Quitar receita",
      message: `Quitar a receita de "${item.cliente ?? "cliente"}"? Todas as parcelas em aberto serão marcadas como recebidas hoje.`,
      confirmLabel: "Quitar",
      variant: "primary",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.put(`/v1/financeiro/receitas/${item.id}/quitar`);
            showToast("success", "Receita quitada.");
            load();
          } catch {
            showToast("error", "Erro ao quitar receita.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleEstornarReceita = (item: Receita) => {
    askConfirm({
      title: "Estornar receita",
      message: `Estornar a quitação da receita de "${item.cliente ?? "cliente"}"? As parcelas voltarão para o status aberto.`,
      confirmLabel: "Estornar",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.put(`/v1/financeiro/receitas/${item.id}/estornar`);
            showToast("success", "Quitação estornada.");
            load();
          } catch {
            showToast("error", "Erro ao estornar receita.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // ─── Anexo de documento ──────────────────────────────────────────────────────

  const handleVerAnexoReceita = async (item: Receita) => {
    try {
      const res = await api.get(`/v1/financeiro/receitas/${item.id}/anexo`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      window.open(url, "_blank");
    } catch {
      showToast("error", "Não foi possível abrir o documento.");
    }
  };

  // ─── Aba: Ítens de venda ─────────────────────────────────────────────────────

  // Enquanto a receita ainda não foi gravada (sem id), os itens ficam guardados
  // aqui com um id temporário negativo e só são enviados ao servidor junto com
  // o clique final em "Gravar" (ver handleSalvarCabecalho).
  const tempItemIdRef = useRef(0);
  const nextTempId = () => --tempItemIdRef.current;

  const [itensReceita, setItensReceita] = useState<ReceitaItem[]>([]);
  const [itensLoading, setItensLoading] = useState(false);
  const [itemForm, setItemForm] = useState(emptyItemForm());
  const [gravandoItem, setGravandoItem] = useState(false);
  const [editandoItemId, setEditandoItemId] = useState<number | null>(null);

  // Regra fiscal: nota de serviço (NFSe) só pode ter 1 item.
  const limiteItemUnicoAtingido =
    form.tipoDocumento === "nfse" && editandoItemId == null && itensReceita.length >= 1;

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

  const loadItens = useCallback(async (receitaId: number) => {
    setItensLoading(true);
    try {
      const res = await api.get(`/v1/financeiro/receitas/${receitaId}/itens`);
      setItensReceita(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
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

  const ordemItens = useOrdenacao(itensReceita, { naUrl: false });
  const {
    page: itemPage, setPage: setItemPage, totalPages: itemTotalPages,
    paginatedItems: itensPaginados, total: itemTotal, pageSize: itemPageSize,
  } = usePagination(ordemItens.itens, undefined);

  const abrirEditarItem = (item: ReceitaItem) => {
    setEditandoItemId(item.id);
    setItemForm({
      item: item.codigo ? `${item.codigo} - ${item.descricao}` : item.descricao,
      codigo: item.codigo || "",
      descricao: item.descricao,
      complemento: item.complemento || "",
      um: item.um || "UN",
      qtd: String(item.qtd),
      valorUnitario: formatCurrencyBR(item.valorUnitario),
      desconto: item.desconto ? formatCurrencyBR(item.desconto) : "",
      numeroPedido: item.numeroPedido || "",
      itemPedido: item.itemPedido || "",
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
    const desconto = parseCurrencyBR(itemForm.desconto);
    const valorTotal = qtd * valorUnitario;
    const valorLiquido = valorTotal - desconto;

    // Editando um item que já está na lista (gravado no servidor ou ainda pendente).
    if (editandoItemId != null) {
      if (editandoItemId <= 0) {
        setItensReceita((prev) => prev.map((it) => it.id === editandoItemId
          ? { ...it, codigo: itemForm.codigo || null, descricao, complemento: itemForm.complemento || null, um: itemForm.um || "UN", qtd, valorUnitario, valorTotal, desconto, valorLiquido, numeroPedido: itemForm.numeroPedido || null, itemPedido: itemForm.itemPedido || null }
          : it));
        cancelarEdicaoItem();
        return;
      }
      if (!editing) return;
      setGravandoItem(true);
      try {
        await api.put(`/v1/financeiro/receitas/itens/${editandoItemId}`, {
          codigo: itemForm.codigo || null,
          descricao,
          complemento: itemForm.complemento || null,
          um: itemForm.um || "UN",
          qtd,
          valorUnitario,
          desconto,
          numeroPedido: itemForm.numeroPedido || null,
          itemPedido: itemForm.itemPedido || null,
        });
        cancelarEdicaoItem();
        await loadItens(editing.id);
        const res = await api.get(`/v1/financeiro/receitas/${editing.id}`);
        const atualizado: Receita = res.data?.data ?? res.data;
        setEditing(atualizado);
        showToast("success", "Item atualizado.");
      } catch {
        showToast("error", "Erro ao atualizar item.");
      } finally {
        setGravandoItem(false);
      }
      return;
    }

    // Receita ainda não gravada: guarda o item localmente até o "Gravar".
    if (!editing) {
      setItensReceita((prev) => [
        ...prev,
        {
          id: nextTempId(),
          codigo: itemForm.codigo || null,
          descricao,
          complemento: itemForm.complemento || null,
          um: itemForm.um || "UN",
          qtd,
          valorUnitario,
          valorTotal,
          desconto,
          valorLiquido,
          numeroPedido: itemForm.numeroPedido || null,
          itemPedido: itemForm.itemPedido || null,
        },
      ]);
      setItemForm(emptyItemForm());
      return;
    }

    setGravandoItem(true);
    try {
      await api.post(`/v1/financeiro/receitas/${editing.id}/itens`, {
        codigo: itemForm.codigo || null,
        descricao,
        complemento: itemForm.complemento || null,
        um: itemForm.um || "UN",
        qtd,
        valorUnitario,
        desconto,
        numeroPedido: itemForm.numeroPedido || null,
        itemPedido: itemForm.itemPedido || null,
      });
      setItemForm(emptyItemForm());
      await loadItens(editing.id);
      const res = await api.get(`/v1/financeiro/receitas/${editing.id}`);
      const atualizado: Receita = res.data?.data ?? res.data;
      setEditing(atualizado);
      showToast("success", "Item gravado.");
    } catch {
      showToast("error", "Erro ao gravar item.");
    } finally {
      setGravandoItem(false);
    }
  };

  const handleRemoverItem = (item: ReceitaItem) => {
    // Item ainda não gravado no servidor: remove só da lista local.
    if (!editing) {
      askConfirm({
        title: "Remover item",
        message: `Remover o item "${item.descricao}"?`,
        confirmLabel: "Remover",
        variant: "danger",
        onConfirm: () => {
          closeDialog();
          setItensReceita((prev) => prev.filter((it) => it.id !== item.id));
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
            await api.delete(`/v1/financeiro/receitas/itens/${item.id}`);
            await loadItens(editing.id);
            const res = await api.get(`/v1/financeiro/receitas/${editing.id}`);
            const atualizado: Receita = res.data?.data ?? res.data;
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

  const [parcelas, setParcelas] = useState<ReceitaParcela[]>([]);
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

  const loadParcelas = useCallback(async (receitaId: number) => {
    setParcelasLoading(true);
    try {
      const res = await api.get(`/v1/financeiro/receitas/${receitaId}/parcelas`);
      const lista: ReceitaParcela[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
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

  // Enquanto a receita ainda não foi gravada, "Gravar parcelas" apenas
  // simula na tela o mesmo cálculo que o servidor faz (mesma regra de
  // parcelamento da forma de pagamento escolhida), com id temporário
  // negativo. A gravação de fato acontece no clique final em "Gravar".
  const tempParcelaIdRef = useRef(0);
  const nextTempParcelaId = () => --tempParcelaIdRef.current;

  const gerarParcelasPreview = (formaPagamentoId: number, primeiroVencimento: string, valorTotal: number): ReceitaParcela[] => {
    const forma = formasPagamento.find((f) => f.id === formaPagamentoId);
    const numParcelas = Number(forma?.numParcelas) || 1;
    const intervaloDias = Number(forma?.intervaloParcelas) > 0 ? Number(forma!.intervaloParcelas) : 30;
    const valorBase = Math.floor((valorTotal / numParcelas) * 100) / 100;

    const geradas: ReceitaParcela[] = [];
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
        dataRecebimento: null,
        valorRecebido: null,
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

    // Receita ainda não gravada: mostra na grid como as parcelas vão ficar;
    // a gravação de fato acontece no clique final em "Gravar".
    if (!editing) {
      setParcelas(gerarParcelasPreview(Number(faturaForm.formaPagamentoId), faturaForm.primeiroVencimento, valorTotalCalculado));
      showToast("success", "Parcelas registradas. Serão gravadas de fato ao gravar a receita.");
      return;
    }

    setGravandoParcelas(true);
    try {
      await api.post(`/v1/financeiro/receitas/${editing.id}/parcelas/gerar`, {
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

  const abrirQuitar = (p: ReceitaParcela) => {
    setQuitacaoForm({
      parcelaId: p.id,
      opcaoPagamento: "",
      valorRecebido: formatCurrencyBR(p.valor),
      contaId: p.contaId ? String(p.contaId) : "",
      dataRecebimento: "",
      documento: "",
    });
  };

  const handleEstornar = (p: ReceitaParcela) => {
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
            await api.put(`/v1/financeiro/parcelas-receita/${p.id}/estornar`);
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

  const abrirEditarParcela = (p: ReceitaParcela) => {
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
      await api.put(`/v1/financeiro/parcelas-receita/${editarParcelaForm.parcelaId}`, {
        vencimento: editarParcelaForm.vencimento,
        valor: editing.totalLiquido,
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
  const valorTotalCalculado = itensReceita.reduce((soma, it) => soma + Number(it.valorLiquido || 0), 0);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog {...dialog} onCancel={closeDialog} />

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Lançamento de Receitas
        </h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          {pode.canCreate && <button onClick={() => openNew("nfe")} className={btnPrimaryCls}>
            <Plus size={16} />
            Nova NFe
          </button>}
          {pode.canCreate && <button
            onClick={() => openNew("nfse")}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-xl text-sm font-medium transition"
          >
            <Plus size={16} />
            Nova NFSe
          </button>}
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-[420px]">
            <label className={labelCls}>Cliente</label>
            <div ref={filtroClienteRef} className="relative flex items-center gap-2">
              <input
                type="text"
                className={inputCls}
                placeholder="Pesquisar cliente..."
                value={filtroCliente}
                autoComplete="off"
                onChange={(e) => { setFiltroCliente(e.target.value); setFiltroClienteDropdown(true); }}
                onFocus={() => filtroClienteSugestoes.length > 0 && setFiltroClienteDropdown(true)}
              />
              {filtroCliente && (
                <button
                  type="button"
                  onClick={() => { skipFiltroClienteSearchRef.current = true; setFiltroCliente(""); }}
                  className="text-gray-400 hover:text-red-600 transition"
                  title="Limpar cliente"
                >
                  <X size={16} />
                </button>
              )}
              {filtroClienteDropdown && filtroClienteSugestoes.length > 0 && (
                <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                  {filtroClienteSugestoes.map((f) => (
                    <li
                      key={f.id}
                      className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                      onMouseDown={() => { skipFiltroClienteSearchRef.current = true; setFiltroCliente(f.nome); setFiltroClienteDropdown(false); }}
                    >
                      {f.nome}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="lancamento-receitas-escritorio" className={labelCls}>Escritório</label>
            <select id="lancamento-receitas-escritorio" className={selectCls} value={filtroEscritorioId} onChange={(e) => setFiltroEscritorioId(e.target.value)}>
              <option value="">-- Selecione --</option>
              {escritorios.map((e) => (
                <option key={e.id} value={e.id}>{e.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lancamento-receitas-modelo" className={labelCls}>Modelo</label>
            <select id="lancamento-receitas-modelo" className={selectCls} value={filtroModeloId} onChange={(e) => setFiltroModeloId(e.target.value)}>
              <option value="">-- Selecione --</option>
              {modelos.map((m) => (
                <option key={m.id} value={m.id}>{m.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Vencimento Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={filtroVencimentoDe} onChange={(e) => setFiltroVencimentoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={filtroVencimentoAte} onChange={(e) => setFiltroVencimentoAte(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-12 mt-4">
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
          <div>
            <label className={`${labelCls} block mb-2`}>Situação</label>
            <div className="flex flex-wrap gap-3">
              {([
                { value: "todas", label: "Todas" },
                { value: "transmitidas", label: "Transmitidas" },
                { value: "pendentes", label: "Pendentes" },
              ] as const).map((opt) => (
                <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="filtroSituacaoTransmissao"
                    value={opt.value}
                    checked={filtroSituacaoTransmissao === opt.value}
                    onChange={() => setFiltroSituacaoTransmissao(opt.value)}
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
          placeholder="Buscar por cliente ou documento..."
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
                    <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="nota" className={thCls}>Nota</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="rps" className={thCls}>RPS</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="totalLiquido" className={cn(thCls, "text-right")}>V.Líquido</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                    <th className={thCls}>Situação</th>
                    <ThOrdenavel ordem={ordem} campo="escritorio" className={thCls}>Escritório</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="modelo" className={thCls}>Modelo</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="homologacao" className={thCls}>Ambiente</ThOrdenavel>
                    <th className={thIdCls}>Id</th>
                    <th className={thAcoesCls + " !w-auto"}>Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                  {paginatedItems.length === 0 ? (
                    <ListaVazia comoLinha colunas={12} titulo="Nenhuma receita lançada" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
                  ) : (
                    paginatedItems.map((item) => (
                      <tr key={item.id} className={trRowCls}>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.data)}</td>
                        <td className={tdCls}>{item.nota ?? "—"}</td>
                        <td className={tdCls}>{item.rps ?? "—"}</td>
                        <td className={tdCls}>{item.cliente ?? "—"}</td>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(item.totalLiquido)}</td>
                        <td className={tdCls}>{statusBadge(item.status)}</td>
                        <td className={tdCls}><StatusNotaFiscal {...item} /></td>
                        <td className={tdCls}>{item.escritorio ?? "—"}</td>
                        <td className={tdCls}>{item.modelo ?? "—"}</td>
                        <td className={tdCls}>{item.homologacao ? "Homologação" : "Produção"}</td>
                        <td className={tdIdCls}>
                          <IdBadge id={item.id} />
                        </td>
                        <td className={tdAcoesCls + " !py-1.5"}>
                          <div className="grid grid-cols-6 gap-0.5 place-items-center w-fit mx-auto">
                            <button
                              onClick={() => openDetail(item)}
                              className={iconBtnCls}
                              title="Visualizar"
                            >
                              <Eye size={15} />
                            </button>
                            {item.status === "quitado" ? (
                              pode.canEdit && <button
                                onClick={() => handleEstornarReceita(item)}
                                className={iconBtnCls}
                                title="Estornar"
                              >
                                <RotateCcw size={15} />
                              </button>
                            ) : (
                              pode.canEdit && <button
                                onClick={() => handleQuitarReceita(item)}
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
                            {pode.canEdit && <button onClick={handleAcaoFiscalPendente} className={iconBtnCls} title="Transmitir">
                              <Send size={15} />
                            </button>}
                            {pode.canEdit && <button onClick={handleAcaoFiscalPendente} className={iconBtnCls} title="Gerar só XML">
                              <FileCode2 size={15} />
                            </button>}
                            <button onClick={handleAcaoFiscalPendente} className={iconBtnCls} title="Visualizar DANFE/Recibo">
                              <FileText size={15} />
                            </button>
                            {pode.canEdit && <button onClick={handleAcaoFiscalPendente} className={iconBtnCls} title="Enviar Nota por email">
                              <Mail size={15} />
                            </button>}
                            <button onClick={handleAcaoFiscalPendente} className={iconBtnCls} title="Carta Correção">
                              <FileEdit size={15} />
                            </button>
                            <button onClick={handleAcaoFiscalPendente} className={iconBtnCls} title="Cancelar Nota/Recibo">
                              <Ban size={15} />
                            </button>
                            <button onClick={handleAcaoFiscalPendente} className={iconBtnCls} title="Imprimir boleto">
                              <Printer size={15} />
                            </button>
                            {item.anexoNome && (
                              <button
                                onClick={() => handleVerAnexoReceita(item)}
                                className={iconBtnCls}
                                title="Ver documento"
                              >
                                <Paperclip size={15} />
                              </button>
                            )}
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

      {/* Form modal — Corpo da Nota / Ítens de venda / Fatura-Duplicatas */}
      {modalOpen && (
        <Janela aoFechar={fecharModal} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-5xl shadow-xl">
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>
                {editing ? `Receita #${editing.id}` : "Nova Receita"}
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
                Ítens de venda
              </button>
              <button className={activeTab === "fatura" ? tabActiveCls : tabCls} onClick={() => setActiveTab("fatura")}>
                Fatura / Duplicatas
              </button>
              <button className={activeTab === "adicionais" ? tabActiveCls : tabCls} onClick={() => setActiveTab("adicionais")}>
                Adicionais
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
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Cliente</label>
                      <div ref={clienteRef} className="relative flex items-center gap-2">
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Pesquisar cliente..."
                          value={form.cliente}
                          autoComplete="off"
                          onChange={(e) => { set("cliente", e.target.value); set("clienteId", null); setClienteDropdown(true); }}
                          onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
                        />
                        {form.cliente && (
                          <button
                            type="button"
                            onClick={() => { skipClienteSearchRef.current = true; set("cliente", ""); set("clienteId", null); }}
                            className="text-gray-400 hover:text-red-600 transition"
                            title="Limpar cliente"
                          >
                            <X size={16} />
                          </button>
                        )}
                        {clienteDropdown && clienteSugestoes.length > 0 && (
                          <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                            {clienteSugestoes.map((f) => (
                              <li
                                key={f.id}
                                className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                                onMouseDown={() => {
                                  skipClienteSearchRef.current = true;
                                  set("cliente", f.nome);
                                  set("clienteId", f.id);
                                  setClienteDropdown(false);
                                }}
                              >
                                {f.nome}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Vendedor</label>
                      <div ref={vendedorRef} className="relative flex items-center gap-2">
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Pesquisar vendedor..."
                          value={form.vendedor}
                          autoComplete="off"
                          onChange={(e) => { set("vendedor", e.target.value); set("vendedorId", null); setVendedorDropdown(true); }}
                          onFocus={() => vendedorSugestoes.length > 0 && setVendedorDropdown(true)}
                        />
                        {form.vendedor && (
                          <button
                            type="button"
                            onClick={() => { skipVendedorSearchRef.current = true; set("vendedor", ""); set("vendedorId", null); }}
                            className="text-gray-400 hover:text-red-600 transition"
                            title="Limpar vendedor"
                          >
                            <X size={16} />
                          </button>
                        )}
                        {vendedorDropdown && vendedorSugestoes.length > 0 && (
                          <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                            {vendedorSugestoes.map((f) => (
                              <li
                                key={f.id}
                                className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                                onMouseDown={() => {
                                  skipVendedorSearchRef.current = true;
                                  set("vendedor", f.nome);
                                  set("vendedorId", f.id);
                                  setVendedorDropdown(false);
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

                  <div className="flex items-end gap-3">
                    <div>
                      <label htmlFor="lancamento-receitas-tipo-de-operacao" className={labelCls}>Tipo de operação</label>
                      <ComCadastroRapido tipo="tipo-operacao" nomeItem="tipo de operação" aoCriar={(i) => { setTiposOperacao((l) => comOpcaoNova(l, i)); set("tipoOperacaoId", i.id); }}>
                        <select id="lancamento-receitas-tipo-de-operacao" className={selectCls + " !w-56"} value={form.tipoOperacaoId} onChange={(e) => set("tipoOperacaoId", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {tiposOperacao.map((t) => (
                            <option key={t.id} value={t.id}>{t.nome}</option>
                          ))}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    <div>
                      <label htmlFor="lancamento-receitas-serie" className={labelCls}>Série</label>
                      <ComCadastroRapido tipo="series-nfe" nomeItem="série de NF-e" aoCriar={(i) => { setSeries((l) => comOpcaoNova(l, i)); set("serieId", i.id); }}>
                        <select id="lancamento-receitas-serie" className={selectCls + " !w-40"} value={form.serieId} onChange={(e) => set("serieId", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {series.map((s) => (
                            <option key={s.id} value={s.id}>{s.nome}</option>
                          ))}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    <div>
                      <label htmlFor="lancamento-receitas-natureza-da-operacao" className={labelCls}>Natureza da operação</label>
                      <ComCadastroRapido tipo="natureza-operacao" nomeItem="natureza da operação" aoCriar={(i) => { setNaturezasOperacao((l) => comOpcaoNova(l, i)); set("naturezaOperacaoId", i.id); }}>
                        <select id="lancamento-receitas-natureza-da-operacao" className={selectCls + " !w-56"} value={form.naturezaOperacaoId} onChange={(e) => set("naturezaOperacaoId", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {naturezasOperacao.map((n) => (
                            <option key={n.id} value={n.id}>{n.nome}</option>
                          ))}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    <div>
                      <label htmlFor="lancamento-receitas-centro-de-custos" className={labelCls}>Centro de custos</label>
                      <ComCadastroRapido tipo="centros-custos" nomeItem="centro de custos" aoCriar={(i) => { setCentrosCusto((l) => comOpcaoNova(l, i)); set("centroCustoId", i.id); }}>
                        <select id="lancamento-receitas-centro-de-custos" className={selectCls + " !w-56"} value={form.centroCustoId} onChange={(e) => set("centroCustoId", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {centrosCusto.map((c) => (
                            <option key={c.id} value={c.id}>{c.nome}</option>
                          ))}
                        </select>
                      </ComCadastroRapido>
                    </div>
                  </div>

                  <div className="flex items-end gap-3">
                    <div>
                      <label htmlFor="lancamento-receitas-data-da-venda" className={labelCls}>Data da Venda *</label>
                      <DateInput id="lancamento-receitas-data-da-venda"
                        value={form.data}
                        {...campos.props("data")} className={campos.cls("data", inputCls)}
                        onChange={(e) => set("data", e.target.value)}
                        placeholder="dd/mm/aaaa"
                      />
                      <MensagemCampo campos={campos} nome="data" />
                    </div>
                    <div>
                      <label htmlFor="lancamento-receitas-escritorio-2" className={labelCls}>Escritório</label>
                      <select id="lancamento-receitas-escritorio-2" className={selectCls + " !w-56"} value={form.escritorioId} onChange={(e) => set("escritorioId", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {escritorios.map((e) => (
                          <option key={e.id} value={e.id}>{e.nome}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Ítens de venda ────────────────────────────────────────── */}
              {activeTab === "itens" && (
                  <div className="space-y-4">
                    {form.tipoDocumento === "nfse" && (
                      <div className="text-xs text-amber-700 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                        Nota de serviço (NFSe): por regra fiscal, só é permitido incluir 1 item.
                      </div>
                    )}
                    {!limiteItemUnicoAtingido && (
                    <>
                    <div className="grid grid-cols-4 gap-3 items-end">
                      <div className="col-span-2">
                        <label htmlFor="lancamento-receitas-itens-da-venda" className={labelCls}>Ítens da venda</label>
                        <div className="relative flex items-center gap-2" ref={itemRef}>
                          <input id="lancamento-receitas-itens-da-venda"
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
                        <label htmlFor="lancamento-receitas-complemento" className={labelCls}>Complemento</label>
                        <input id="lancamento-receitas-complemento"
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
                        <label htmlFor="lancamento-receitas-valor-unitario" className={labelCls}>Valor unitário</label>
                        <input id="lancamento-receitas-valor-unitario"
                          type="text" inputMode="decimal"
                          className={inputCls + " text-right"}
                          placeholder="R$ 0,00"
                          value={itemForm.valorUnitario}
                          onChange={(e) => setItemForm((p) => ({ ...p, valorUnitario: maskCurrency(e.target.value) }))}
                        />
                      </div>
                      <div className="w-16">
                        <label htmlFor="lancamento-receitas-qtd" className={labelCls}>Qtd</label>
                        <input id="lancamento-receitas-qtd"
                          type="text" inputMode="decimal"
                          className={inputCls + " text-right"}
                          value={itemForm.qtd}
                          onChange={(e) => setItemForm((p) => ({ ...p, qtd: e.target.value }))}
                        />
                      </div>
                      <div className="w-40">
                        <label htmlFor="lancamento-receitas-valor-total" className={labelCls}>Valor total</label>
                        <input id="lancamento-receitas-valor-total"
                          type="text" readOnly
                          className={inputCls + " text-right bg-gray-50 dark:bg-gray-700"}
                          value={fmtMoney(parseCurrencyBR(itemForm.valorUnitario) * (parseFloat(itemForm.qtd.replace(",", ".")) || 0))}
                        />
                      </div>
                      <div className="w-40">
                        <label htmlFor="lancamento-receitas-desconto" className={labelCls}>Desconto</label>
                        <input id="lancamento-receitas-desconto"
                          type="text" inputMode="decimal"
                          className={inputCls + " text-right"}
                          placeholder="R$ 0,00"
                          value={itemForm.desconto}
                          onChange={(e) => setItemForm((p) => ({ ...p, desconto: maskCurrency(e.target.value) }))}
                        />
                      </div>
                      <div className="w-40">
                        <label htmlFor="lancamento-receitas-valor-liquido" className={labelCls}>Valor líquido</label>
                        <input id="lancamento-receitas-valor-liquido"
                          type="text" readOnly
                          className={inputCls + " text-right bg-gray-50 dark:bg-gray-700"}
                          value={fmtMoney(
                            parseCurrencyBR(itemForm.valorUnitario) * (parseFloat(itemForm.qtd.replace(",", ".")) || 0)
                            - parseCurrencyBR(itemForm.desconto),
                          )}
                        />
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <div className="w-40">
                        <label htmlFor="lancamento-receitas-numero-do-pedido" className={labelCls}>Número do pedido</label>
                        <input id="lancamento-receitas-numero-do-pedido"
                          type="text"
                          className={inputCls}
                          value={itemForm.numeroPedido}
                          onChange={(e) => setItemForm((p) => ({ ...p, numeroPedido: e.target.value }))}
                        />
                      </div>
                      <div className="w-40">
                        <label htmlFor="lancamento-receitas-item-do-pedido" className={labelCls}>Item do pedido</label>
                        <input id="lancamento-receitas-item-do-pedido"
                          type="text"
                          className={inputCls}
                          value={itemForm.itemPedido}
                          onChange={(e) => setItemForm((p) => ({ ...p, itemPedido: e.target.value }))}
                        />
                      </div>
                    </div>
                    </>
                    )}

                    <div className={tableCardCls}>
                      {itensLoading ? (
                        <EsqueletoTabela linhas={3} colunas={8} />
                      ) : (
                        <>
                          <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                              <tr>
                                <ThOrdenavel ordem={ordemItens} campo="descricao" className={thCls}>Descrição</ThOrdenavel>
                                <ThOrdenavel ordem={ordemItens} campo="qtd" className={cn(thCls, "text-right")}>Qtd</ThOrdenavel>
                                <ThOrdenavel ordem={ordemItens} campo="valorUnitario" className={cn(thCls, "text-right")}>Valor Unitário</ThOrdenavel>
                                <ThOrdenavel ordem={ordemItens} campo="valorTotal" className={cn(thCls, "text-right")}>Valor Total</ThOrdenavel>
                                <ThOrdenavel ordem={ordemItens} campo="desconto" className={cn(thCls, "text-right")}>Desconto</ThOrdenavel>
                                <ThOrdenavel ordem={ordemItens} campo="valorLiquido" className={cn(thCls, "text-right")}>Valor Líquido</ThOrdenavel>
                                <th className={thIdCls}>Id</th>
                                <th className={thAcoesCls}>Ações</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                              {itensPaginados.length === 0 ? (
                                <ListaVazia comoLinha colunas={8} titulo="Nenhum item incluído" />
                              ) : (
                                itensPaginados.map((it) => (
                                  <tr key={it.id} className={trRowCls}>
                                    <td className={tdCls}>{it.descricao}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{Number(it.qtd)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(it.valorUnitario)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(it.valorTotal)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(it.desconto)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(it.valorLiquido)}</td>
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
                        <label htmlFor="lancamento-receitas-forma-de-pagamento" className={labelCls}>Forma de pagamento</label>
                        <select id="lancamento-receitas-forma-de-pagamento" className={selectCls} value={faturaForm.formaPagamentoId} onChange={(e) => setFaturaForm((p) => ({ ...p, formaPagamentoId: e.target.value }))}>
                          <option value="">-- Selecione --</option>
                          {formasPagamento.map((f) => (
                            <option key={f.id} value={f.id}>{f.nome}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="lancamento-receitas-1-vencimento" className={labelCls}>1º Vencimento</label>
                        <DateInput id="lancamento-receitas-1-vencimento"
                          value={faturaForm.primeiroVencimento}
                          onChange={(e) => setFaturaForm((p) => ({ ...p, primeiroVencimento: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="lancamento-receitas-valor-total-2" className={labelCls}>Valor total</label>
                        <input id="lancamento-receitas-valor-total-2" type="text" readOnly className={inputCls + " text-right bg-gray-50 dark:bg-gray-700"} value={fmtMoney(editing ? editing.totalLiquido : valorTotalCalculado)} />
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
                          <label htmlFor="lancamento-receitas-opcao-de-recebimento" className={labelCls}>Opção de recebimento</label>
                          <ComCadastroRapido tipo="opcoes-pagamento" nomeItem="opção de recebimento" aoCriar={(i) => { setOpcoesPagamento((l) => comOpcaoNova(l, i)); setQuitacaoForm((p) => ({ ...p, opcaoPagamento: String(i.id) })); }}>
                            <select id="lancamento-receitas-opcao-de-recebimento" disabled={!quitacaoHabilitada} className={selectCls + " disabled:opacity-50 disabled:cursor-not-allowed"} value={quitacaoForm.opcaoPagamento} onChange={(e) => setQuitacaoForm((p) => ({ ...p, opcaoPagamento: e.target.value }))}>
                              <option value="">-- Selecione --</option>
                              {opcoesPagamento.map((o) => (
                                <option key={o.id} value={o.id}>{o.nome}</option>
                              ))}
                            </select>
                          </ComCadastroRapido>
                        </div>
                        <div>
                          <label htmlFor="lancamento-receitas-valor-recebido" className={labelCls}>Valor recebido</label>
                          <input id="lancamento-receitas-valor-recebido"
                            disabled={!quitacaoHabilitada}
                            type="text" inputMode="decimal"
                            className={inputCls + " text-right disabled:opacity-50 disabled:cursor-not-allowed"}
                            value={quitacaoForm.valorRecebido}
                            onChange={(e) => setQuitacaoForm((p) => ({ ...p, valorRecebido: maskCurrency(e.target.value) }))}
                          />
                        </div>
                        <div>
                          <label htmlFor="lancamento-receitas-conta" className={labelCls}>Conta</label>
                          <select id="lancamento-receitas-conta" disabled={!quitacaoHabilitada} className={selectCls + " disabled:opacity-50 disabled:cursor-not-allowed"} value={quitacaoForm.contaId} onChange={(e) => setQuitacaoForm((p) => ({ ...p, contaId: e.target.value }))}>
                            <option value="">-- Selecione --</option>
                            {contasFinanceiras.map((c) => (
                              <option key={c.id} value={c.id}>{c.nome}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="lancamento-receitas-data-de-recebimento" className={labelCls}>Data de recebimento</label>
                          <DateInput id="lancamento-receitas-data-de-recebimento"
                            disabled={!quitacaoHabilitada}
                            value={quitacaoForm.dataRecebimento}
                            onChange={(e) => setQuitacaoForm((p) => ({ ...p, dataRecebimento: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label htmlFor="lancamento-receitas-documento" className={labelCls}>Documento</label>
                          <input id="lancamento-receitas-documento"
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
                          <label htmlFor="lancamento-receitas-vencimento" className={labelCls}>Vencimento</label>
                          <DateInput id="lancamento-receitas-vencimento"
                            disabled={!editarParcelaForm.parcelaId}
                            value={editarParcelaForm.vencimento}
                            onChange={(e) => setEditarParcelaForm((p) => ({ ...p, vencimento: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label htmlFor="lancamento-receitas-valor-da-parcela" className={labelCls}>Valor da parcela</label>
                          <input id="lancamento-receitas-valor-da-parcela" type="text" readOnly className={inputCls + " text-right bg-gray-50 dark:bg-gray-700"} value={editarParcelaForm.parcelaId ? fmtMoney(editing ? editing.totalLiquido : valorTotalCalculado) : ""} />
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
                                <ThOrdenavel ordem={ordemParcelas} campo="dataRecebimento" className={thCls}>Recebimento</ThOrdenavel>
                                <ThOrdenavel ordem={ordemParcelas} campo="valorRecebido" className={cn(thCls, "text-right")}>Valor Recebido</ThOrdenavel>
                                <ThOrdenavel ordem={ordemParcelas} campo="status" className={thCls}>Status</ThOrdenavel>
                                <th className={thIdCls}>Id</th>
                                <th className={thAcoesCls}>Ações</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                              {parcelasPaginadas.length === 0 ? (
                                <ListaVazia comoLinha colunas={8} titulo="Nenhuma parcela gerada" />
                              ) : (
                                parcelasPaginadas.map((p) => (
                                  <tr key={p.id} className={trRowCls}>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{p.numeroParcela}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(p.vencimento)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(p.valor)}</td>
                                    <td className={tdCls}>{fmtDate(p.dataRecebimento)}</td>
                                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(p.valorRecebido)}</td>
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

              {/* ── Adicionais ────────────────────────────────────────────── */}
              {activeTab === "adicionais" && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="lancamento-receitas-informacoes-adicionais-complem" className={labelCls}>Informações Adicionais Complementares</label>
                    <div ref={obsRef} className="relative mb-2">
                      <input id="lancamento-receitas-informacoes-adicionais-complem"
                        type="text"
                        className={inputCls}
                        placeholder="Buscar observação padronizada..."
                        value={obsBusca}
                        autoComplete="off"
                        onChange={(e) => { setObsBusca(e.target.value); setObsDropdown(true); }}
                        onFocus={() => obsBusca.trim().length >= 2 && setObsDropdown(true)}
                      />
                      {obsDropdown && obsSugestoes.length > 0 && (
                        <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                          {obsSugestoes.map((o) => (
                            <li
                              key={o.id}
                              className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                              onMouseDown={() => handleSelecionarObsPadronizada(o.nome)}
                            >
                              {o.nome}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <textarea
                      value={form.observacoes}
                      onChange={(e) => set("observacoes", e.target.value)}
                      className={inputCls + " resize-y h-32 w-full"}
                      placeholder="Digite livremente ou busque uma observação padronizada acima..."
                    />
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
              <h2 className={modalTitleCls}>Detalhes da Receita</h2>
              <button aria-label="Fechar"
                onClick={() => setDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
              <dl className="space-y-5">
                <div className="grid grid-cols-[130px_100px_100px_200px_160px] gap-y-3">
                  <div>
                    <dt className={labelCls}>Data</dt>
                    <dd className="text-sm text-gray-800 dark:text-white">{fmtDate(detailItem.data)}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>Nota</dt>
                    <dd className="text-sm text-gray-800 dark:text-white">{detailItem.nota ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>RPS</dt>
                    <dd className="text-sm text-gray-800 dark:text-white">{detailItem.rps ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>Cliente</dt>
                    <dd className="text-sm text-gray-800 dark:text-white truncate pr-4">{detailItem.cliente ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>Escritório</dt>
                    <dd className="text-sm text-gray-800 dark:text-white truncate pr-4">{detailItem.escritorio ?? "—"}</dd>
                  </div>
                </div>
                <div className="grid grid-cols-[130px_100px_100px_200px_160px] gap-y-3">
                  <div>
                    <dt className={labelCls}>Centro de Custo</dt>
                    <dd className="text-sm text-gray-800 dark:text-white truncate pr-4">{detailItem.centroCusto ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>Status</dt>
                    <dd className="text-sm">{statusBadge(detailItem.status)}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>Modelo</dt>
                    <dd className="text-sm text-gray-800 dark:text-white truncate pr-4">{detailItem.modelo ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>Ambiente</dt>
                    <dd className="text-sm text-gray-800 dark:text-white">{detailItem.homologacao ? "Homologação" : "Produção"}</dd>
                  </div>
                </div>
                <div className="grid grid-cols-[130px_100px_100px_200px_160px] gap-y-3">
                  <div>
                    <dt className={labelCls}>Total Líquido</dt>
                    <dd className="text-sm text-gray-800 dark:text-white">{fmtMoney(detailItem.totalLiquido)}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>Situação</dt>
                    <dd className="text-sm"><StatusNotaFiscal {...detailItem} /></dd>
                  </div>
                </div>
                <div>
                  <dt className={labelCls}>Observações</dt>
                  <dd className="text-sm text-gray-800 dark:text-white whitespace-pre-wrap">
                    {detailItem.observacoes ?? "—"}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 pb-2 mb-3 border-b border-gray-100 dark:border-gray-700">
                  Ítens de venda
                </h3>
                <div className={tableCardCls}>
                  {detailItensLoading ? (
                    <EsqueletoTabela linhas={3} colunas={6} />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                          <tr>
                            <th className={thCls}>Descrição</th>
                            <th className={thCls}>Qtd</th>
                            <th className={thCls}>Valor Unitário</th>
                            <th className={thCls}>Valor Total</th>
                            <th className={thCls}>Desconto</th>
                            <th className={thCls}>Valor Líquido</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                          {detailItens.length === 0 ? (
                            <ListaVazia comoLinha compacto colunas={6} titulo="Nenhum item incluído" />
                          ) : (
                            detailItens.map((it) => (
                              <tr key={it.id} className={trRowCls}>
                                <td className={tdCls}>{it.descricao}</td>
                                <td className={tdCls}>{Number(it.qtd)}</td>
                                <td className={tdCls}>{fmtMoney(it.valorUnitario)}</td>
                                <td className={tdCls}>{fmtMoney(it.valorTotal)}</td>
                                <td className={tdCls}>{fmtMoney(it.desconto)}</td>
                                <td className={tdCls}>{fmtMoney(it.valorLiquido)}</td>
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
                    <EsqueletoTabela linhas={3} colunas={6} />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                          <tr>
                            <th className={thCls}>Parcela</th>
                            <th className={thCls}>Vencimento</th>
                            <th className={thCls}>Valor</th>
                            <th className={thCls}>Recebimento</th>
                            <th className={thCls}>Valor Recebido</th>
                            <th className={thCls}>Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                          {detailParcelas.length === 0 ? (
                            <ListaVazia comoLinha compacto colunas={6} titulo="Nenhuma parcela gerada" />
                          ) : (
                            detailParcelas.map((p) => (
                              <tr key={p.id} className={trRowCls}>
                                <td className={tdCls}>{p.numeroParcela}</td>
                                <td className={tdCls}>{fmtDate(p.vencimento)}</td>
                                <td className={tdCls}>{fmtMoney(p.valor)}</td>
                                <td className={tdCls}>{fmtDate(p.dataRecebimento)}</td>
                                <td className={tdCls}>{fmtMoney(p.valorRecebido)}</td>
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
