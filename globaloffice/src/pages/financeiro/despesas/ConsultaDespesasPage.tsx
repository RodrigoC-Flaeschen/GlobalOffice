/*
 * ConsultaDespesasPage — Consulta de despesas (somente leitura).
 * Rota: /financeiro/despesas/consulta
 * Filtros: status radio, período de/até, busca por fornecedor
 * Colunas: Data | Documento | Fornecedor | Valor Total | Status | Id | Ações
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

interface Despesa {
  id: number;
  dataCompra: string | null;
  numeroDocumento: string | null;
  docInterno: string | null;
  fornecedorId: number | null;
  fornecedor: string | null;
  escritorioId: number | null;
  escritorio: string | null;
  totalCompra: number | null;
  centroCustoId: number | null;
  centroCusto: string | null;
  vencimento: string | null;
  observacoes: string | null;
  status: string;
  totalPago: number;
  totalAberto: number;
  totalVencido: number;
}

interface OpcaoSimples {
  id: number;
  nome: string;
}

interface TituloParcela {
  id: number;
  despesaId: number;
  numeroParcela: number;
  valor: number;
  vencimento: string;
  dataPagamento: string | null;
  valorPago: number | null;
  documento: string | null;
  status: string;
}

interface TituloItem {
  id: number;
  despesaId: number;
  descricao: string;
  um: string;
  qtd: number;
  valorUnitario: number;
  valorTotal: number;
}

type RelatorioOpcao = "titulos" | "centroCusto" | "fornecedor";

const statusBadge = (s: string) => <EtiquetaStatus status={s} />;

const STATUS_OPTIONS = ["Todos", "Em aberto", "Quitados"] as const;

const RELATORIO_CSS = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
.filtros{background:${cor.brand25};border:1px solid ${cor.brand200};border-radius:4px;padding:6px 10px;margin-bottom:14px;font-size:10px;color:${cor.gray700}}
.grupo{margin-bottom:16px;break-inside:avoid}
.grupo-titulo{font-size:13px;font-weight:800;color:${cor.brand600};background:${cor.brand50};border:1px solid ${cor.brand200};padding:6px 10px;border-radius:4px;margin-bottom:6px}
.grupo-fornecedor{margin-bottom:22px}
.grupo-fornecedor-titulo{font-size:15px;font-weight:800;color:#fff;background:${cor.brand600};padding:8px 12px;border-radius:4px;margin-bottom:10px}
.itens-titulo{font-size:10px;font-weight:700;color:#666;margin:6px 0 3px;text-transform:uppercase}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.status{font-weight:bold}.status-aberto{color:${cor.warning700}}.status-quitado{color:${cor.success700}}.status-cancelado{color:${cor.error700}}
.total-row td{font-weight:800;background:${cor.brand50}}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}}`;

export default function ConsultaDespesasPage() {
  const [items, setItems] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [statusFiltro, setStatusFiltro] = useEstadoNaUrl<(typeof STATUS_OPTIONS)[number]>("status", "Todos");
  const [periodoDE, setPeriodoDE] = useEstadoNaUrl<string>("periodoDE", "");
  const [periodoATE, setPeriodoATE] = useEstadoNaUrl<string>("periodoATE", "");
  const [vencimentoDE, setVencimentoDE] = useEstadoNaUrl<string>("vencimentoDE", "");
  const [vencimentoATE, setVencimentoATE] = useEstadoNaUrl<string>("vencimentoATE", "");
  const [filtroFornecedor, setFiltroFornecedor] = useEstadoNaUrl<string>("fornecedor", "");
  const [filtroFornecedorId, setFiltroFornecedorId] = useEstadoNaUrl<number | null>("fornecedorId", null);
  const [filtroEscritorioId, setFiltroEscritorioId] = useEstadoNaUrl<string>("escritorioId", "");
  const [filtroCentroCustoId, setFiltroCentroCustoId] = useEstadoNaUrl<string>("centroCustoId", "");
  const [filtroFormaPagamentoId, setFiltroFormaPagamentoId] = useEstadoNaUrl<string>("formaPagamentoId", "");
  const [detailItem, setDetailItem] = useState<Despesa | null>(null);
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
    if (filtroFornecedorId) params.fornecedor_id = String(filtroFornecedorId);
    if (filtroEscritorioId) params.escritorio_id = filtroEscritorioId;
    if (filtroCentroCustoId) params.centro_custo_id = filtroCentroCustoId;
    if (filtroFormaPagamentoId) params.forma_pagamento_id = filtroFormaPagamentoId;
    if (periodoDE) params.data_de = periodoDE;
    if (periodoATE) params.data_ate = periodoATE;
    if (vencimentoDE) params.vencimento_de = vencimentoDE;
    if (vencimentoATE) params.vencimento_ate = vencimentoATE;
    return params;
  }, [
    statusFiltro,
    filtroFornecedorId,
    filtroEscritorioId,
    filtroCentroCustoId,
    filtroFormaPagamentoId,
    periodoDE,
    periodoATE,
    vencimentoDE,
    vencimentoATE,
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/financeiro/despesas", { params: buildFiltroParams() });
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
  }, []);

  // ─── Fornecedor — autocomplete (Pessoas com tipoFornecedor=true) ───────────

  const [fornecedorSugestoes, setFornecedorSugestoes] = useState<OpcaoSimples[]>([]);
  const [fornecedorDropdown, setFornecedorDropdown] = useState(false);
  const fornecedorRef = useRef<HTMLDivElement>(null);
  const skipFornecedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipFornecedorSearchRef.current) { skipFornecedorSearchRef.current = false; return; }
    const q = filtroFornecedor.trim();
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
  }, [filtroFornecedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (fornecedorRef.current && !fornecedorRef.current.contains(e.target as Node)) setFornecedorDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    if (!q) return items;
    return items.filter((d) => d.fornecedor?.toLowerCase().includes(q));
  }, [items, busca]);

  // Quadros do topo: seguem os filtros e a busca da tela.
  const totais = useMemo(
    () => somarTotais(filtered.map((t) => ({ status: t.status, total: t.totalCompra, baixado: t.totalPago, aberto: t.totalAberto, vencido: t.totalVencido }))),
    [filtered],
  );

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } =
    usePagination(ordem.itens, undefined, { naUrl: true });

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

  // ─── Opções de relatório ────────────────────────────────────────────────

  const [relatorioOpcao, setRelatorioOpcao] = useState<RelatorioOpcao>("titulos");
  const [porFornecedor, setPorFornecedor] = useState(false);
  const [incluirItens, setIncluirItens] = useState(false);
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false);
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const filtrosAtivosHtml = () => {
    const filtrosAtivos: string[] = [];
    if (filtroFornecedor) filtrosAtivos.push(`Fornecedor: ${filtroFornecedor}`);
    if (filtroEscritorioId) filtrosAtivos.push(`Escritório: ${escritorios.find((e) => String(e.id) === filtroEscritorioId)?.nome ?? filtroEscritorioId}`);
    if (filtroCentroCustoId) filtrosAtivos.push(`Centro de Custo: ${centrosCusto.find((c) => String(c.id) === filtroCentroCustoId)?.nome ?? filtroCentroCustoId}`);
    if (filtroFormaPagamentoId) filtrosAtivos.push(`Forma de Pagamento: ${formasPagamento.find((f) => String(f.id) === filtroFormaPagamentoId)?.nome ?? filtroFormaPagamentoId}`);
    if (periodoDE || periodoATE) filtrosAtivos.push(`Período: ${periodoDE ? fmtDate(periodoDE) : "início"} até ${periodoATE ? fmtDate(periodoATE) : "hoje"}`);
    if (vencimentoDE || vencimentoATE) filtrosAtivos.push(`Vencimento: ${vencimentoDE ? fmtDate(vencimentoDE) : "início"} até ${vencimentoATE ? fmtDate(vencimentoATE) : "hoje"}`);
    if (statusFiltro !== "Todos") filtrosAtivos.push(`Status: ${statusFiltro}`);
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
        const res = await api.get("/v1/financeiro/despesas/relatorio/titulos", { params });
        const payload = res.data?.data ?? res.data ?? {};
        const despesas: Despesa[] = payload.despesas ?? [];
        const parcelas: TituloParcela[] = payload.parcelas ?? [];
        const itens: TituloItem[] = payload.itens ?? [];

        const parcelasPorDespesa = new Map<number, TituloParcela[]>();
        parcelas.forEach((p) => {
          const lista = parcelasPorDespesa.get(p.despesaId) ?? [];
          lista.push(p);
          parcelasPorDespesa.set(p.despesaId, lista);
        });
        const itensPorDespesa = new Map<number, TituloItem[]>();
        itens.forEach((it) => {
          const lista = itensPorDespesa.get(it.despesaId) ?? [];
          lista.push(it);
          itensPorDespesa.set(it.despesaId, lista);
        });
        totalRegistros = parcelas.length;

        const buildDespesaBloco = (d: Despesa, tituloLinha: string) => {
          const parcelasDespesa = parcelasPorDespesa.get(d.id) ?? [];
          const itensDespesa = itensPorDespesa.get(d.id) ?? [];
          const parcelasTable = `<table><thead><tr><th>Parcela</th><th>Vencimento</th><th>Valor</th><th>Centro de Custo</th><th>Status</th><th>Data Pagamento</th><th>Valor Pago</th></tr></thead>
            <tbody>${parcelasDespesa.map((p) => `<tr>
              <td>${p.numeroParcela}</td>
              <td>${fmtDate(p.vencimento)}</td>
              <td>${fmtMoney(p.valor)}</td>
              <td>${d.centroCusto ?? "—"}</td>
              <td><span class="status status-${p.status}">${p.status}</span></td>
              <td>${fmtDate(p.dataPagamento)}</td>
              <td>${fmtMoney(p.valorPago)}</td>
            </tr>`).join("")}</tbody></table>`;
          const itensTable = incluirItens
            ? `<div class="itens-titulo">Itens</div>
               <table><thead><tr><th>Descrição</th><th>UM</th><th>Qtd</th><th>Valor Unit.</th><th>Valor Total</th></tr></thead>
               <tbody>${itensDespesa.length === 0
                 ? `<tr><td colspan="5" style="text-align:center;color:#999">Sem itens cadastrados</td></tr>`
                 : itensDespesa.map((it) => `<tr>
                   <td>${it.descricao}</td>
                   <td>${it.um}</td>
                   <td>${Number(it.qtd)}</td>
                   <td>${fmtMoney(it.valorUnitario)}</td>
                   <td>${fmtMoney(it.valorTotal)}</td>
                 </tr>`).join("")}</tbody></table>`
            : "";
          return `<div class="grupo">
            <div class="grupo-titulo">${tituloLinha}</div>
            ${parcelasTable}
            ${itensTable}
          </div>`;
        };

        if (porFornecedor) {
          const despesasPorFornecedor = new Map<string, Despesa[]>();
          despesas.forEach((d) => {
            const chave = d.fornecedor || "Sem fornecedor";
            const lista = despesasPorFornecedor.get(chave) ?? [];
            lista.push(d);
            despesasPorFornecedor.set(chave, lista);
          });
          const fornecedoresOrdenados = Array.from(despesasPorFornecedor.keys()).sort((a, b) => a.localeCompare(b));
          bodyHtml = fornecedoresOrdenados.map((fornecedor) => {
            const blocos = (despesasPorFornecedor.get(fornecedor) ?? [])
              .map((d) => buildDespesaBloco(d, `${fmtDate(d.dataCompra)} · Doc: ${d.numeroDocumento ?? "—"}`))
              .join("");
            return `<div class="grupo-fornecedor">
              <div class="grupo-fornecedor-titulo">${fornecedor}</div>
              ${blocos}
            </div>`;
          }).join("");
        } else {
          bodyHtml = despesas
            .map((d) => buildDespesaBloco(d, `${fmtDate(d.dataCompra)} · ${d.fornecedor ?? "Sem fornecedor"} · Doc: ${d.numeroDocumento ?? "—"}`))
            .join("");
        }

        const totalValor = parcelas.reduce((acc, p) => acc + Number(p.valor ?? 0), 0);
        const totalPago = parcelas.reduce((acc, p) => acc + Number(p.valorPago ?? 0), 0);
        const totalAPagar = totalValor - totalPago;
        bodyHtml += `<table><thead><tr><th>Total de Valor</th><th>Total Pago</th><th>Total a Pagar</th></tr></thead>
          <tbody><tr class="total-row"><td>${fmtMoney(totalValor)}</td><td>${fmtMoney(totalPago)}</td><td>${fmtMoney(totalAPagar)}</td></tr></tbody></table>`;
      } else {
        const grupos = new Map<string, { qtd: number; total: number }>();
        filtered.forEach((d) => {
          const chave = relatorioOpcao === "centroCusto" ? (d.centroCusto || "Sem centro de custo") : (d.fornecedor || "Sem fornecedor");
          const atual = grupos.get(chave) ?? { qtd: 0, total: 0 };
          atual.qtd += 1;
          atual.total += Number(d.totalCompra ?? 0);
          grupos.set(chave, atual);
        });
        const linhas = Array.from(grupos.entries()).sort((a, b) => a[0].localeCompare(b[0]));
        totalRegistros = filtered.length;
        const totalGeral = linhas.reduce((acc, [, v]) => acc + v.total, 0);
        tituloRelatorio = relatorioOpcao === "centroCusto" ? "Relatório Sintético por Centro de Custo" : "Relatório Sintético por Fornecedor";
        bodyHtml = `<table><thead><tr><th>${relatorioOpcao === "centroCusto" ? "Centro de Custo" : "Fornecedor"}</th><th>Qtd. Despesas</th><th>Valor Total</th></tr></thead>
          <tbody>
            ${linhas.map(([nome, v]) => `<tr><td>${nome}</td><td>${v.qtd}</td><td>${fmtMoney(v.total)}</td></tr>`).join("")}
            <tr class="total-row"><td>Total Geral</td><td>${totalRegistros}</td><td>${fmtMoney(totalGeral)}</td></tr>
          </tbody></table>`;
      }

      const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
        <title>${tituloRelatorio}</title>
        <style>${RELATORIO_CSS}</style>
      </head><body>
        <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
        <div class="report-title">Despesas — ${tituloRelatorio}</div>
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
    setPeriodoDE("");
    setPeriodoATE("");
    setVencimentoDE("");
    setVencimentoATE("");
    setFiltroFornecedor("");
    setFiltroFornecedorId(null);
    setFiltroEscritorioId("");
    setFiltroCentroCustoId("");
    setFiltroFormaPagamentoId("");
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Consulta de Despesas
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
        <div className="flex flex-wrap items-end gap-4">
          {/* Fornecedor — autocomplete */}
          <div className="w-full sm:w-[320px]">
            <label className={labelCls}>Fornecedor</label>
            <div ref={fornecedorRef} className="relative flex items-center gap-2">
              <input
                type="text"
                className={inputCls}
                placeholder="Pesquisar fornecedor..."
                value={filtroFornecedor}
                autoComplete="off"
                onChange={(e) => { setFiltroFornecedor(e.target.value); setFiltroFornecedorId(null); setFornecedorDropdown(true); }}
                onFocus={() => fornecedorSugestoes.length > 0 && setFornecedorDropdown(true)}
              />
              {filtroFornecedor && (
                <button
                  type="button"
                  onClick={() => { skipFornecedorSearchRef.current = true; setFiltroFornecedor(""); setFiltroFornecedorId(null); }}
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
                      onMouseDown={() => { skipFornecedorSearchRef.current = true; setFiltroFornecedor(f.nome); setFiltroFornecedorId(f.id); setFornecedorDropdown(false); }}
                    >
                      {f.nome}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Escritório */}
          <div className="min-w-[180px]">
            <label htmlFor="consulta-despesas-escritorio" className={labelCls}>Escritório</label>
            <select id="consulta-despesas-escritorio" className={selectCls} value={filtroEscritorioId} onChange={(e) => setFiltroEscritorioId(e.target.value)}>
              <option value="">Todos</option>
              {escritorios.map((e) => (
                <option key={e.id} value={e.id}>{e.nome}</option>
              ))}
            </select>
          </div>

          {/* Centro de Custo */}
          <div className="min-w-[180px]">
            <label htmlFor="consulta-despesas-centro-de-custo" className={labelCls}>Centro de Custo</label>
            <select id="consulta-despesas-centro-de-custo" className={selectCls} value={filtroCentroCustoId} onChange={(e) => setFiltroCentroCustoId(e.target.value)}>
              <option value="">Todos</option>
              {centrosCusto.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </div>

          {/* Forma de Pagamento */}
          <div className="min-w-[180px]">
            <label htmlFor="consulta-despesas-forma-de-pagamento" className={labelCls}>Forma de Pagamento</label>
            <select id="consulta-despesas-forma-de-pagamento" className={selectCls} value={filtroFormaPagamentoId} onChange={(e) => setFiltroFormaPagamentoId(e.target.value)}>
              <option value="">Todas</option>
              {formasPagamento.map((f) => (
                <option key={f.id} value={f.id}>{f.nome}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-4">
          {/* Período Entre */}
          <div>
            <label className={`${labelCls} block mb-2`}>Período Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={periodoDE} onChange={(e) => setPeriodoDE(e.target.value)} placeholder="dd/mm/aaaa" />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={periodoATE} onChange={(e) => setPeriodoATE(e.target.value)} placeholder="dd/mm/aaaa" />
            </div>
          </div>

          {/* Vencimento Entre */}
          <div>
            <label className={`${labelCls} block mb-2`}>Vencimento Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={vencimentoDE} onChange={(e) => setVencimentoDE(e.target.value)} placeholder="dd/mm/aaaa" />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={vencimentoATE} onChange={(e) => setVencimentoATE(e.target.value)} placeholder="dd/mm/aaaa" />
            </div>
          </div>

          {/* Status radios */}
          <div>
            <p className={labelCls}>Status</p>
            <div className="flex flex-wrap gap-3 mt-1">
              {STATUS_OPTIONS.map((opt) => (
                <label
                  key={opt}
                  className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="radio"
                    name="statusFiltro"
                    value={opt}
                    checked={statusFiltro === opt}
                    onChange={() => setStatusFiltro(opt)}
                    className="w-3 h-3 text-brand-600"
                  />
                  {opt}
                </label>
              ))}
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
                  checked={porFornecedor}
                  disabled={relatorioOpcao !== "titulos"}
                  onChange={(e) => setPorFornecedor(e.target.checked)}
                  className="w-3 h-3 text-brand-600"
                />
                Por Fornecedor
              </label>
              <label className={`flex items-center gap-1.5 text-xs ${relatorioOpcao === "titulos" ? "text-gray-700 dark:text-gray-300 cursor-pointer" : "text-gray-400 cursor-not-allowed"}`}>
                <input
                  type="checkbox"
                  checked={incluirItens}
                  disabled={relatorioOpcao !== "titulos"}
                  onChange={(e) => setIncluirItens(e.target.checked)}
                  className="w-3 h-3 text-brand-600"
                />
                Incluir Itens
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  checked={relatorioOpcao === "centroCusto"}
                  onChange={() => setRelatorioOpcao("centroCusto")}
                  className="w-3 h-3 text-brand-600"
                />
                Relatório sintético por centro de custos
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  checked={relatorioOpcao === "fornecedor"}
                  onChange={() => setRelatorioOpcao("fornecedor")}
                  className="w-3 h-3 text-brand-600"
                />
                Relatório sintético por fornecedor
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
          placeholder="Buscar por fornecedor..."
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
              { rotulo: "Pago", valor: totais.baixado, tom: "sucesso", icone: CircleCheck },
              { rotulo: "A pagar", valor: totais.aberto, detalhe: qtdTitulos(totais.qtdAberto), tom: "aviso", icone: Clock },
              { rotulo: "Vencido", valor: totais.vencido, detalhe: qtdTitulos(totais.qtdVencido), tom: "erro", icone: CircleAlert },
            ]}
        />
      )}

      {/* Table */}
      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={7} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <ThOrdenavel ordem={ordem} campo="dataCompra" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Documento</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="fornecedor" className={thCls}>Fornecedor</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="totalCompra" className={cn(thCls, "text-right")}>Valor Total</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                    <th className={thIdCls}>Id</th>
                    <th className={thAcoesCls}>Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                  {paginatedItems.length === 0 ? (
                    <ListaVazia comoLinha colunas={7} titulo="Nenhuma despesa encontrada" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
                  ) : (
                    paginatedItems.map((item) => (
                      <tr key={item.id} className={trRowCls}>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.dataCompra)}</td>
                        <td className={tdCls}>{item.numeroDocumento ?? "—"}</td>
                        <td className={tdCls}>{item.fornecedor ?? "—"}</td>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(item.totalCompra)}</td>
                        <td className={tdCls}>{statusBadge(item.status)}</td>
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
                    {relatorioOpcao === "titulos" ? "Relação de Títulos" : relatorioOpcao === "centroCusto" ? "Relatório Sintético por Centro de Custo" : "Relatório Sintético por Fornecedor"}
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
