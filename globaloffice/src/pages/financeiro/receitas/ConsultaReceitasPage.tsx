/*
 * ConsultaReceitasPage — Consulta de receitas (somente leitura).
 * Rota: /financeiro/receitas/consulta
 * Filtros: status radio, período de/até, busca por cliente
 * Colunas: Data | Documento | Cliente | Valor Total | Status | Id | Ações
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  labelCls,
  inputCls,
  selectCls,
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
  searchInputCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Loader2, Search, X, Eye, FileText, Printer, Eraser, Sigma, CircleCheck, Clock, CircleAlert } from "lucide-react";
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { StatusNotaFiscal } from "../../../components/ui/StatusNotaFiscal";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { cor } from "../../../styles/cores";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { CartoesTotais } from "../../../components/ui/CartoesTotais";
import { qtdTitulos, somarTotais } from "../../../utils/totaisFinanceiros";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";

interface Receita {
  id: number;
  data: string | null;
  numeroDocumento: string | null;
  docInterno: string | null;
  clienteId: number | null;
  cliente: string | null;
  escritorioId: number | null;
  escritorio: string | null;
  totalLiquido: number | null;
  centroCustoId: number | null;
  centroCusto: string | null;
  vencimento: string | null;
  observacoes: string | null;
  status: string;
  nota: string | null;
  rps: string | null;
  modelo: string | null;
  homologacao: boolean;
  situacao: string;
  transmitida: boolean;
  tipoDocumento: string;
  totalRecebido: number;
  totalAberto: number;
  totalVencido: number;
}

interface OpcaoSimples {
  id: number;
  nome: string;
}

interface TituloParcela {
  id: number;
  receitaId: number;
  numeroParcela: number;
  valor: number;
  vencimento: string;
  dataRecebimento: string | null;
  valorRecebido: number | null;
  documento: string | null;
  status: string;
}

interface TituloItem {
  id: number;
  receitaId: number;
  codigo: string | null;
  descricao: string;
  um: string;
  qtd: number;
  valorUnitario: number;
  valorTotal: number;
  desconto: number;
  valorLiquido: number;
}

type RelatorioOpcao = "titulos" | "centroCusto" | "cliente" | "totalizacaoMensal" | "provisionamento";

const statusBadge = (s: string) => <EtiquetaStatus status={s} />;


const STATUS_OPTIONS = ["Todos", "Em aberto", "Quitados"] as const;

const RELATORIO_CSS = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
.filtros{background:${cor.brand25};border:1px solid ${cor.brand200};border-radius:4px;padding:6px 10px;margin-bottom:14px;font-size:10px;color:${cor.gray700}}
.grupo{margin-bottom:16px;break-inside:avoid}
.grupo-titulo{font-size:13px;font-weight:800;color:${cor.brand600};background:${cor.brand50};border:1px solid ${cor.brand200};padding:6px 10px;border-radius:4px;margin-bottom:6px}
.grupo-cliente{margin-bottom:22px}
.grupo-cliente-titulo{font-size:15px;font-weight:800;color:#fff;background:${cor.brand600};padding:8px 12px;border-radius:4px;margin-bottom:10px}
.itens-titulo{font-size:10px;font-weight:700;color:#666;margin:6px 0 3px;text-transform:uppercase}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.status{font-weight:bold}.status-aberto{color:${cor.warning700}}.status-quitado{color:${cor.success700}}.status-cancelado{color:${cor.error700}}
.total-row td{font-weight:800;background:${cor.brand50}}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}}`;

export default function ConsultaReceitasPage() {
  const [items, setItems] = useState<Receita[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [statusFiltro, setStatusFiltro] = useEstadoNaUrl<(typeof STATUS_OPTIONS)[number]>("status", "Todos");
  const [periodoDE, setPeriodoDE] = useEstadoNaUrl<string>("periodoDE", "");
  const [periodoATE, setPeriodoATE] = useEstadoNaUrl<string>("periodoATE", "");
  const [vencimentoDE, setVencimentoDE] = useEstadoNaUrl<string>("vencimentoDE", "");
  const [vencimentoATE, setVencimentoATE] = useEstadoNaUrl<string>("vencimentoATE", "");
  const [filtroCliente, setFiltroCliente] = useEstadoNaUrl<string>("cliente", "");
  const [filtroClienteId, setFiltroClienteId] = useEstadoNaUrl<number | null>("clienteId", null);
  const [filtroVendedor, setFiltroVendedor] = useEstadoNaUrl<string>("vendedor", "");
  const [filtroVendedorId, setFiltroVendedorId] = useEstadoNaUrl<number | null>("vendedorId", null);
  const [filtroEscritorioId, setFiltroEscritorioId] = useEstadoNaUrl<string>("escritorioId", "");
  const [filtroCentroCustoId, setFiltroCentroCustoId] = useEstadoNaUrl<string>("centroCustoId", "");
  const [filtroFormaPagamentoId, setFiltroFormaPagamentoId] = useEstadoNaUrl<string>("formaPagamentoId", "");
  const [filtroTipoOperacaoId, setFiltroTipoOperacaoId] = useEstadoNaUrl<string>("tipoOperacaoId", "");
  const [filtroSerieId, setFiltroSerieId] = useEstadoNaUrl<string>("serieId", "");
  const [filtroSituacao, setFiltroSituacao] = useEstadoNaUrl<"todas" | "transmitidas" | "pendentes">("situacao", "todas");
  const [recebimentoDE, setRecebimentoDE] = useEstadoNaUrl<string>("recebimentoDE", "");
  const [recebimentoATE, setRecebimentoATE] = useEstadoNaUrl<string>("recebimentoATE", "");
  const [detailItem, setDetailItem] = useState<Receita | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItens, setDetailItens] = useState<TituloItem[]>([]);
  const [detailItensLoading, setDetailItensLoading] = useState(false);
  const [detailParcelas, setDetailParcelas] = useState<TituloParcela[]>([]);
  const [detailParcelasLoading, setDetailParcelasLoading] = useState(false);

  const { toast, showToast } = useToast();

  const buildFiltroParams = useCallback((): Record<string, string> => {
    const params: Record<string, string> = {};
    if (statusFiltro !== "Todos") {
      const map: Record<string, string> = {
        "Em aberto": "aberto",
        Quitados: "quitado",
      };
      params.status = map[statusFiltro];
    }
    if (filtroSituacao === "transmitidas") params.transmitida = "true";
    if (filtroSituacao === "pendentes") params.transmitida = "false";
    if (filtroClienteId) params.cliente_id = String(filtroClienteId);
    if (filtroVendedorId) params.vendedor_id = String(filtroVendedorId);
    if (filtroEscritorioId) params.escritorio_id = filtroEscritorioId;
    if (filtroCentroCustoId) params.centro_custo_id = filtroCentroCustoId;
    if (filtroFormaPagamentoId) params.forma_pagamento_id = filtroFormaPagamentoId;
    if (filtroTipoOperacaoId) params.tipo_operacao_id = filtroTipoOperacaoId;
    if (filtroSerieId) params.serie_id = filtroSerieId;
    if (periodoDE) params.data_de = periodoDE;
    if (periodoATE) params.data_ate = periodoATE;
    if (vencimentoDE) params.vencimento_de = vencimentoDE;
    if (vencimentoATE) params.vencimento_ate = vencimentoATE;
    if (recebimentoDE) params.recebimento_de = recebimentoDE;
    if (recebimentoATE) params.recebimento_ate = recebimentoATE;
    return params;
  }, [
    statusFiltro,
    filtroSituacao,
    filtroClienteId,
    filtroVendedorId,
    filtroEscritorioId,
    filtroCentroCustoId,
    filtroFormaPagamentoId,
    filtroTipoOperacaoId,
    filtroSerieId,
    periodoDE,
    periodoATE,
    vencimentoDE,
    vencimentoATE,
    recebimentoDE,
    recebimentoATE,
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/financeiro/receitas", { params: buildFiltroParams() });
      setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, [buildFiltroParams]);

  useEffect(() => {
    load();
  }, [load]);

  // ─── Escritórios / Centros de Custo / Formas de Pagamento (selects) ────────

  const [escritorios, setEscritorios] = useState<OpcaoSimples[]>([]);
  const [centrosCusto, setCentrosCusto] = useState<OpcaoSimples[]>([]);
  const [formasPagamento, setFormasPagamento] = useState<OpcaoSimples[]>([]);
  const [tiposOperacao, setTiposOperacao] = useState<OpcaoSimples[]>([]);
  const [series, setSeries] = useState<OpcaoSimples[]>([]);

  useEffect(() => {
    api.get("/v1/escritorios").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setEscritorios(lista.map((e: any) => ({ id: e.id, nome: e.escritorio })));
    }).catch(() => {});
    api.get("/v1/tabelas/centros-custos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setCentrosCusto(lista.map((c: any) => ({ id: c.id, nome: c.descricao })));
    }).catch(() => {});
    api.get("/v1/cadastros/formas-pagamento").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setFormasPagamento(lista.map((f: any) => ({ id: f.id, nome: f.descricao })));
    }).catch(() => {});
    api.get("/v1/tabelas/tipo-operacao").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setTiposOperacao(lista.map((t: any) => ({ id: t.id, nome: t.descricao })));
    }).catch(() => {});
    api.get("/v1/tabelas/series-nfe").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setSeries(lista.map((s: any) => ({ id: s.id, nome: s.descricao })));
    }).catch(() => {});
  }, []);

  // ─── Cliente — autocomplete (Pessoas com tipoCliente=true) ─────────────────

  const [clienteSugestoes, setClienteSugestoes] = useState<OpcaoSimples[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipClienteSearchRef.current) { skipClienteSearchRef.current = false; return; }
    const q = filtroCliente.trim();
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
  }, [filtroCliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ─── Vendedor — autocomplete (Pessoas com tipoVendedor=true) ───────────────

  const [vendedorSugestoes, setVendedorSugestoes] = useState<OpcaoSimples[]>([]);
  const [vendedorDropdown, setVendedorDropdown] = useState(false);
  const vendedorRef = useRef<HTMLDivElement>(null);
  const skipVendedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipVendedorSearchRef.current) { skipVendedorSearchRef.current = false; return; }
    const q = filtroVendedor.trim();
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
  }, [filtroVendedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (vendedorRef.current && !vendedorRef.current.contains(e.target as Node)) setVendedorDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    if (!q) return items;
    return items.filter((r) => r.cliente?.toLowerCase().includes(q));
  }, [items, busca]);

  // Quadros do topo: seguem os filtros e a busca da tela.
  const totais = useMemo(
    () => somarTotais(filtered.map((t) => ({ status: t.status, total: t.totalLiquido, baixado: t.totalRecebido, aberto: t.totalAberto, vencido: t.totalVencido }))),
    [filtered],
  );

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } =
    usePagination(ordem.itens, undefined, { naUrl: true });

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

  // ─── Opções de relatório ────────────────────────────────────────────────

  const [relatorioOpcao, setRelatorioOpcao] = useState<RelatorioOpcao>("titulos");
  const [incluirItens, setIncluirItens] = useState(false);
  const [comDetalhamento, setComDetalhamento] = useState(false);
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false);
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const filtrosAtivosHtml = () => {
    const filtrosAtivos: string[] = [];
    if (filtroCliente) filtrosAtivos.push(`Cliente: ${filtroCliente}`);
    if (filtroVendedor) filtrosAtivos.push(`Vendedor: ${filtroVendedor}`);
    if (filtroEscritorioId) filtrosAtivos.push(`Escritório: ${escritorios.find((e) => String(e.id) === filtroEscritorioId)?.nome ?? filtroEscritorioId}`);
    if (filtroCentroCustoId) filtrosAtivos.push(`Centro de Custo: ${centrosCusto.find((c) => String(c.id) === filtroCentroCustoId)?.nome ?? filtroCentroCustoId}`);
    if (filtroFormaPagamentoId) filtrosAtivos.push(`Forma de Pagamento: ${formasPagamento.find((f) => String(f.id) === filtroFormaPagamentoId)?.nome ?? filtroFormaPagamentoId}`);
    if (filtroTipoOperacaoId) filtrosAtivos.push(`Tipo de Operação: ${tiposOperacao.find((t) => String(t.id) === filtroTipoOperacaoId)?.nome ?? filtroTipoOperacaoId}`);
    if (filtroSerieId) filtrosAtivos.push(`Série da NFe: ${series.find((s) => String(s.id) === filtroSerieId)?.nome ?? filtroSerieId}`);
    if (periodoDE || periodoATE) filtrosAtivos.push(`Período: ${periodoDE ? fmtDate(periodoDE) : "início"} até ${periodoATE ? fmtDate(periodoATE) : "hoje"}`);
    if (vencimentoDE || vencimentoATE) filtrosAtivos.push(`Vencimento: ${vencimentoDE ? fmtDate(vencimentoDE) : "início"} até ${vencimentoATE ? fmtDate(vencimentoATE) : "hoje"}`);
    if (recebimentoDE || recebimentoATE) filtrosAtivos.push(`Recebimento: ${recebimentoDE ? fmtDate(recebimentoDE) : "início"} até ${recebimentoATE ? fmtDate(recebimentoATE) : "hoje"}`);
    if (statusFiltro !== "Todos") filtrosAtivos.push(`Status: ${statusFiltro}`);
    if (filtroSituacao !== "todas") filtrosAtivos.push(`Situação: ${filtroSituacao === "transmitidas" ? "Transmitidas" : "Pendentes"}`);
    if (busca) filtrosAtivos.push(`Busca: "${busca}"`);
    return filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`
      : "";
  };

  const handleGerarRelatorio = async () => {
    setGerandoRelatorio(true);
    try {
      const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
      let bodyHtml = "";
      let tituloRelatorio = "";
      let totalRegistros = 0;

      if (relatorioOpcao === "titulos") {
        tituloRelatorio = "Relação de Títulos";
        const params = { ...buildFiltroParams(), incluir_itens: incluirItens ? "true" : "false" };
        const res = await api.get("/v1/financeiro/receitas/relatorio/titulos", { params });
        const payload = res.data?.data ?? res.data ?? {};
        const receitas: Receita[] = payload.receitas ?? [];
        const parcelas: TituloParcela[] = payload.parcelas ?? [];
        const itens: TituloItem[] = payload.itens ?? [];

        const parcelasPorReceita = new Map<number, TituloParcela[]>();
        parcelas.forEach((p) => {
          const lista = parcelasPorReceita.get(p.receitaId) ?? [];
          lista.push(p);
          parcelasPorReceita.set(p.receitaId, lista);
        });
        const itensPorReceita = new Map<number, TituloItem[]>();
        itens.forEach((it) => {
          const lista = itensPorReceita.get(it.receitaId) ?? [];
          lista.push(it);
          itensPorReceita.set(it.receitaId, lista);
        });
        totalRegistros = parcelas.length;

        const buildFaturaBloco = (r: Receita, p: TituloParcela) => {
          const itensReceita = itensPorReceita.get(r.id) ?? [];
          const recebido = Number(p.valorRecebido ?? 0);
          const aReceber = Number(p.valor ?? 0) - recebido;
          const tarjaData = `<div class="grupo-cliente-titulo">${fmtDate(r.data)}</div>`;
          const faturaTable = `<table><thead><tr>
              <th>Fatura</th><th>Tipo</th><th>Valor Total</th><th>Recebido</th><th>A Receber</th><th>Cliente</th><th>Situação NFe</th>
            </tr></thead>
            <tbody><tr>
              <td>${p.id}</td>
              <td>${r.tipoDocumento === "nfse" ? "NFSe" : "NFe"}</td>
              <td>${fmtMoney(p.valor)}</td>
              <td>${fmtMoney(recebido)}</td>
              <td>${fmtMoney(aReceber)}</td>
              <td>${r.cliente ?? "—"}</td>
              <td><span class="status status-${r.transmitida ? "quitado" : "aberto"}">${r.transmitida ? "Transmitida" : "Pendente"}</span></td>
            </tr></tbody></table>`;
          const itensTable = incluirItens
            ? `<div class="itens-titulo">Itens</div>
               <table><thead><tr><th>Código</th><th>Descrição</th><th>UM</th><th>Quantidade</th><th>Valor</th></tr></thead>
               <tbody>${itensReceita.length === 0
                 ? `<tr><td colspan="5" style="text-align:center;color:#999">Sem itens cadastrados</td></tr>`
                 : itensReceita.map((it) => `<tr>
                   <td>${it.codigo ?? "—"}</td>
                   <td>${it.descricao}</td>
                   <td>${it.um}</td>
                   <td>${Number(it.qtd)}</td>
                   <td>${fmtMoney(it.valorTotal)}</td>
                 </tr>`).join("")}</tbody></table>`
            : "";
          return `<div class="grupo">${tarjaData}${faturaTable}${itensTable}</div>`;
        };

        bodyHtml = receitas
          .flatMap((r) => (parcelasPorReceita.get(r.id) ?? []).map((p) => buildFaturaBloco(r, p)))
          .join("");

        const totalValor = parcelas.reduce((acc, p) => acc + Number(p.valor ?? 0), 0);
        const totalRecebido = parcelas.reduce((acc, p) => acc + Number(p.valorRecebido ?? 0), 0);
        const totalAReceber = totalValor - totalRecebido;
        bodyHtml += `<table><thead><tr><th>Total de Valor</th><th>Total Recebido</th><th>Total a Receber</th></tr></thead>
          <tbody><tr class="total-row"><td>${fmtMoney(totalValor)}</td><td>${fmtMoney(totalRecebido)}</td><td>${fmtMoney(totalAReceber)}</td></tr></tbody></table>`;
      } else if (relatorioOpcao === "centroCusto" || relatorioOpcao === "cliente") {
        const grupos = new Map<string, { qtd: number; total: number; recebido: number }>();
        filtered.forEach((r) => {
          const chave = relatorioOpcao === "centroCusto" ? (r.centroCusto || "Sem centro de custo") : (r.cliente || "Sem cliente");
          const atual = grupos.get(chave) ?? { qtd: 0, total: 0, recebido: 0 };
          atual.qtd += 1;
          atual.total += Number(r.totalLiquido ?? 0);
          atual.recebido += Number(r.totalRecebido ?? 0);
          grupos.set(chave, atual);
        });
        const linhas = Array.from(grupos.entries()).sort((a, b) => a[0].localeCompare(b[0]));
        totalRegistros = filtered.length;
        const totalGeral = linhas.reduce((acc, [, v]) => acc + v.total, 0);
        const totalRecebidoGeral = linhas.reduce((acc, [, v]) => acc + v.recebido, 0);
        tituloRelatorio = relatorioOpcao === "centroCusto" ? "Relatório Sintético por Centro de Custo" : "Relatório Sintético por Cliente";
        bodyHtml = `<table><thead><tr><th>${relatorioOpcao === "centroCusto" ? "Centro de Custo" : "Cliente"}</th><th>Qtd. Receitas</th><th>Total Previsto</th><th>Total Recebido</th></tr></thead>
          <tbody>
            ${linhas.map(([nome, v]) => `<tr><td>${nome}</td><td>${v.qtd}</td><td>${fmtMoney(v.total)}</td><td>${fmtMoney(v.recebido)}</td></tr>`).join("")}
            <tr class="total-row"><td>Total Geral</td><td>${totalRegistros}</td><td>${fmtMoney(totalGeral)}</td><td>${fmtMoney(totalRecebidoGeral)}</td></tr>
          </tbody></table>`;
      } else if (relatorioOpcao === "totalizacaoMensal") {
        tituloRelatorio = "Totalização Mensal";
        const grupos = new Map<string, Receita[]>();
        filtered.forEach((r) => {
          const mes = r.data ? r.data.slice(0, 7) : "Sem data";
          const lista = grupos.get(mes) ?? [];
          lista.push(r);
          grupos.set(mes, lista);
        });
        const mesesOrdenados = Array.from(grupos.keys()).sort();
        const fmtPeriodo = (m: string) => {
          if (m === "Sem data") return m;
          const [ano, mes] = m.split("-");
          return `${mes}/${ano}`;
        };
        totalRegistros = filtered.length;
        let totalGeral = 0;
        bodyHtml = mesesOrdenados.map((mes) => {
          const receitasMes = grupos.get(mes) ?? [];
          const totalMes = receitasMes.reduce((acc, r) => acc + Number(r.totalLiquido ?? 0), 0);
          totalGeral += totalMes;
          const detalheTable = comDetalhamento
            ? `<table><thead><tr><th>Cliente</th><th>Fatura</th><th>Data</th><th>Valor Total</th></tr></thead>
               <tbody>${receitasMes.map((r) => `<tr>
                 <td>${r.cliente ?? "Sem cliente"}</td>
                 <td>${r.numeroDocumento ?? "—"}</td>
                 <td>${fmtDate(r.data)}</td>
                 <td>${fmtMoney(r.totalLiquido)}</td>
               </tr>`).join("")}</tbody></table>`
            : "";
          return `<div class="grupo">
            <div class="grupo-titulo" style="display:flex;justify-content:space-between;align-items:center">
              <span>Período: ${fmtPeriodo(mes)}</span>
              <span>${fmtMoney(totalMes)}</span>
            </div>
            ${detalheTable}
          </div>`;
        }).join("");
        bodyHtml += `<table><thead><tr><th style="text-align:right">Total Geral</th></tr></thead>
          <tbody><tr class="total-row"><td style="text-align:right">${fmtMoney(totalGeral)}</td></tr></tbody></table>`;
      } else {
        tituloRelatorio = "Provisionamento Tributário";
        totalRegistros = 0;
        bodyHtml = `<div class="grupo">
          <div class="grupo-titulo">Provisionamento Tributário</div>
          <p style="padding:16px;color:#666;font-size:12px;line-height:1.6">
            Este relatório ainda não pode ser calculado: o sistema não tem, hoje, nenhuma alíquota de
            imposto vinculada às receitas para estimar o valor a provisionar.
            <br/><br/>
            Para funcionar de verdade, é preciso primeiro cadastrar quais impostos incidem sobre cada
            tipo de receita e suas respectivas alíquotas.
          </p>
        </div>`;
      }

      const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
        <title>${tituloRelatorio}</title>
        <style>${RELATORIO_CSS}</style>
      </head><body>
        <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
        <div class="report-title">Receitas — ${tituloRelatorio}</div>
        <div class="report-count">Total: ${totalRegistros} registro(s) · Gerado em ${now}</div>
        <br/>${filtrosAtivosHtml()}
        ${bodyHtml}
        <div class="footer">GlobalOffice · Gerado em ${now}</div>
      </body></html>`;

      setPreviewModal({ open: true, html });
    } catch {
      showToast("error", "Erro ao gerar relatório.");
    } finally {
      setGerandoRelatorio(false);
    }
  };

  const handleImprimirDaPrevia = () => {
    previewIframeRef.current?.contentWindow?.print();
  };

  const handleApagarFiltro = () => {
    setBusca("");
    setStatusFiltro("Todos");
    setFiltroSituacao("todas");
    setPeriodoDE("");
    setPeriodoATE("");
    setVencimentoDE("");
    setVencimentoATE("");
    setRecebimentoDE("");
    setRecebimentoATE("");
    setFiltroCliente("");
    setFiltroClienteId(null);
    setFiltroVendedor("");
    setFiltroVendedorId(null);
    setFiltroEscritorioId("");
    setFiltroCentroCustoId("");
    setFiltroFormaPagamentoId("");
    setFiltroTipoOperacaoId("");
    setFiltroSerieId("");
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Consulta de Receitas
        </h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          <button className={btnSecondaryCls} onClick={handleGerarRelatorio} disabled={gerandoRelatorio}>
            {gerandoRelatorio ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
            Imprimir
          </button>
        </div>
      </div>

      {/* Filters card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        {/* Situação / Tipo de operação */}
        <div className="flex flex-wrap items-end gap-12">
          <div>
            <p className={labelCls}>Situação</p>
            <div className="flex flex-wrap gap-3 mt-1">
              {([
                { value: "todas", label: "Todas" },
                { value: "transmitidas", label: "Transmitidas" },
                { value: "pendentes", label: "Pendentes" },
              ] as const).map((opt) => (
                <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="filtroSituacao"
                    value={opt.value}
                    checked={filtroSituacao === opt.value}
                    onChange={() => setFiltroSituacao(opt.value)}
                    className="w-3 h-3 text-brand-600"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
          <div>
            <p className={labelCls}>Tipo de Operação</p>
            <div className="flex flex-wrap gap-3 mt-1">
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="filtroTipoOperacaoId"
                  checked={filtroTipoOperacaoId === ""}
                  onChange={() => setFiltroTipoOperacaoId("")}
                  className="w-3 h-3 text-brand-600"
                />
                Todos
              </label>
              {tiposOperacao.map((t) => (
                <label key={t.id} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="filtroTipoOperacaoId"
                    checked={filtroTipoOperacaoId === String(t.id)}
                    onChange={() => setFiltroTipoOperacaoId(String(t.id))}
                    className="w-3 h-3 text-brand-600"
                  />
                  {t.nome}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Período / Vencimento / Recebimento */}
        <div className="flex flex-wrap items-end gap-12">
          <div>
            <label className={`${labelCls} block mb-2`}>Período Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={periodoDE} onChange={(e) => setPeriodoDE(e.target.value)} placeholder="dd/mm/aaaa" />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={periodoATE} onChange={(e) => setPeriodoATE(e.target.value)} placeholder="dd/mm/aaaa" />
            </div>
          </div>

          <div>
            <label className={`${labelCls} block mb-2`}>Vencimento Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={vencimentoDE} onChange={(e) => setVencimentoDE(e.target.value)} placeholder="dd/mm/aaaa" />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={vencimentoATE} onChange={(e) => setVencimentoATE(e.target.value)} placeholder="dd/mm/aaaa" />
            </div>
          </div>

          <div>
            <label className={`${labelCls} block mb-2`}>Recebimento Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={recebimentoDE} onChange={(e) => setRecebimentoDE(e.target.value)} placeholder="dd/mm/aaaa" />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={recebimentoATE} onChange={(e) => setRecebimentoATE(e.target.value)} placeholder="dd/mm/aaaa" />
            </div>
          </div>
        </div>

        {/* Escritório / Centro de Custo / Forma de Pagamento / Série da NFe */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[180px]">
            <label htmlFor="consulta-receitas-escritorio" className={labelCls}>Escritório</label>
            <select id="consulta-receitas-escritorio" className={selectCls} value={filtroEscritorioId} onChange={(e) => setFiltroEscritorioId(e.target.value)}>
              <option value="">Todos</option>
              {escritorios.map((e) => (
                <option key={e.id} value={e.id}>{e.nome}</option>
              ))}
            </select>
          </div>

          <div className="min-w-[180px]">
            <label htmlFor="consulta-receitas-centro-de-custo" className={labelCls}>Centro de Custo</label>
            <select id="consulta-receitas-centro-de-custo" className={selectCls} value={filtroCentroCustoId} onChange={(e) => setFiltroCentroCustoId(e.target.value)}>
              <option value="">Todos</option>
              {centrosCusto.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </div>

          <div className="min-w-[180px]">
            <label htmlFor="consulta-receitas-forma-de-pagamento" className={labelCls}>Forma de Pagamento</label>
            <select id="consulta-receitas-forma-de-pagamento" className={selectCls} value={filtroFormaPagamentoId} onChange={(e) => setFiltroFormaPagamentoId(e.target.value)}>
              <option value="">Todas</option>
              {formasPagamento.map((f) => (
                <option key={f.id} value={f.id}>{f.nome}</option>
              ))}
            </select>
          </div>

          <div className="min-w-[180px]">
            <label htmlFor="consulta-receitas-serie-da-nfe" className={labelCls}>Série da NFe</label>
            <select id="consulta-receitas-serie-da-nfe" className={selectCls} value={filtroSerieId} onChange={(e) => setFiltroSerieId(e.target.value)}>
              <option value="">Todas</option>
              {series.map((s) => (
                <option key={s.id} value={s.id}>{s.nome}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Cliente / Vendedor */}
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-[320px]">
            <label className={labelCls}>Cliente</label>
            <div ref={clienteRef} className="relative flex items-center gap-2">
              <input
                type="text"
                className={inputCls}
                placeholder="Pesquisar cliente..."
                value={filtroCliente}
                autoComplete="off"
                onChange={(e) => { setFiltroCliente(e.target.value); setFiltroClienteId(null); setClienteDropdown(true); }}
                onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
              />
              {filtroCliente && (
                <button
                  type="button"
                  onClick={() => { skipClienteSearchRef.current = true; setFiltroCliente(""); setFiltroClienteId(null); }}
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
                      onMouseDown={() => { skipClienteSearchRef.current = true; setFiltroCliente(f.nome); setFiltroClienteId(f.id); setClienteDropdown(false); }}
                    >
                      {f.nome}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="w-full sm:w-[320px]">
            <label className={labelCls}>Vendedor</label>
            <div ref={vendedorRef} className="relative flex items-center gap-2">
              <input
                type="text"
                className={inputCls}
                placeholder="Pesquisar vendedor..."
                value={filtroVendedor}
                autoComplete="off"
                onChange={(e) => { setFiltroVendedor(e.target.value); setFiltroVendedorId(null); setVendedorDropdown(true); }}
                onFocus={() => vendedorSugestoes.length > 0 && setVendedorDropdown(true)}
              />
              {filtroVendedor && (
                <button
                  type="button"
                  onClick={() => { skipVendedorSearchRef.current = true; setFiltroVendedor(""); setFiltroVendedorId(null); }}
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
                      onMouseDown={() => { skipVendedorSearchRef.current = true; setFiltroVendedor(f.nome); setFiltroVendedorId(f.id); setVendedorDropdown(false); }}
                    >
                      {f.nome}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
          {/* Opções de relatório */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Opções de Relatório</p>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  checked={relatorioOpcao === "titulos"}
                  onChange={() => setRelatorioOpcao("titulos")}
                  className="w-3 h-3 text-brand-600"
                />
                Relação de títulos
              </label>
              <label className={`flex items-center gap-1.5 text-xs ${relatorioOpcao === "titulos" ? "text-gray-700 dark:text-gray-300 cursor-pointer" : "text-gray-400 cursor-not-allowed"}`}>
                <input
                  type="checkbox"
                  checked={incluirItens}
                  disabled={relatorioOpcao !== "titulos"}
                  onChange={(e) => setIncluirItens(e.target.checked)}
                  className="w-3 h-3 text-brand-600"
                />
                Com itens
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  checked={relatorioOpcao === "centroCusto"}
                  onChange={() => setRelatorioOpcao("centroCusto")}
                  className="w-3 h-3 text-brand-600"
                />
                Sintético por centro de custos
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  checked={relatorioOpcao === "cliente"}
                  onChange={() => setRelatorioOpcao("cliente")}
                  className="w-3 h-3 text-brand-600"
                />
                Sintético por cliente
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  checked={relatorioOpcao === "totalizacaoMensal"}
                  onChange={() => setRelatorioOpcao("totalizacaoMensal")}
                  className="w-3 h-3 text-brand-600"
                />
                Totalização mensal
              </label>
              <label className={`flex items-center gap-1.5 text-xs ${relatorioOpcao === "totalizacaoMensal" ? "text-gray-700 dark:text-gray-300 cursor-pointer" : "text-gray-400 cursor-not-allowed"}`}>
                <input
                  type="checkbox"
                  checked={comDetalhamento}
                  disabled={relatorioOpcao !== "totalizacaoMensal"}
                  onChange={(e) => setComDetalhamento(e.target.checked)}
                  className="w-3 h-3 text-brand-600"
                />
                Com detalhamento
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  checked={relatorioOpcao === "provisionamento"}
                  onChange={() => setRelatorioOpcao("provisionamento")}
                  className="w-3 h-3 text-brand-600"
                />
                Provisionamento tributário
              </label>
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
          placeholder="Buscar por cliente..."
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

      {/* Totais */}
      {!erroCarga && (
        <CartoesTotais
          carregando={loading}
          totais={[
              { rotulo: "Total", valor: totais.total, detalhe: qtdTitulos(totais.qtd), icone: Sigma },
              { rotulo: "Recebido", valor: totais.baixado, tom: "sucesso", icone: CircleCheck },
              { rotulo: "A receber", valor: totais.aberto, detalhe: qtdTitulos(totais.qtdAberto), tom: "aviso", icone: Clock },
              { rotulo: "Vencido", valor: totais.vencido, detalhe: qtdTitulos(totais.qtdVencido), tom: "erro", icone: CircleAlert },
            ]}
        />
      )}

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
                    <ThOrdenavel ordem={ordem} campo="totalLiquido" className={cn(thCls, "text-right")}>Total Liq.</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="situacao" className={thCls}>Situação</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="escritorio" className={thCls}>Escritório</ThOrdenavel>
                    <th className={thIdCls}>Id</th>
                    <th className={thAcoesCls}>Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                  {paginatedItems.length === 0 ? (
                    <ListaVazia comoLinha colunas={10} titulo="Nenhuma receita encontrada" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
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

      {/* Modal Prévia do Relatório */}
      {previewModal.open && (
        <Janela aoFechar={() => setPreviewModal({ open: false, html: "" })} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col" style={{ height: "90vh" }}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-brand-600">
                  <FileText size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-800 dark:text-white">Prévia do Relatório</h2>
                  <p className="text-xs text-gray-500">
                    {relatorioOpcao === "titulos" ? "Relação de Títulos"
                      : relatorioOpcao === "centroCusto" ? "Relatório Sintético por Centro de Custo"
                      : relatorioOpcao === "cliente" ? "Relatório Sintético por Cliente"
                      : relatorioOpcao === "totalizacaoMensal" ? "Totalização Mensal"
                      : "Provisionamento Tributário"}
                  </p>
                </div>
              </div>
              <button aria-label="Fechar" onClick={() => setPreviewModal({ open: false, html: "" })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-hidden bg-gray-100 dark:bg-gray-900">
              <iframe
                ref={previewIframeRef}
                srcDoc={htmlSeguro(previewModal.html)}
                className="w-full h-full border-0"
                title="Prévia do relatório"
              />
            </div>

            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <p className="text-xs text-gray-400">Clique em "Imprimir" para imprimir ou salvar como PDF</p>
              <div className="flex gap-2">
                <button onClick={() => setPreviewModal({ open: false, html: "" })} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 border border-gray-200 dark:border-gray-600 rounded-xl">
                  Fechar
                </button>
                <button onClick={handleImprimirDaPrevia} className="flex items-center gap-2 px-4 py-2 text-sm bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-medium">
                  <Printer size={15} /> Imprimir / Salvar PDF
                </button>
              </div>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
