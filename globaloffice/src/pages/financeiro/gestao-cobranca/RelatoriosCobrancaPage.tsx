import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, X, Eraser, Printer, FileText, Eye, SlidersHorizontal } from "lucide-react";
import {
  inputCls,
  labelCls,
  btnSecondaryCls,
  iconBtnCls,
  thCls,
  tdCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  trRowCls,
  tableCardCls,
  searchInputCls,
  checkLabelCls,
  radioCls,
  fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { DetalheCobrancaModal } from "./DetalheCobrancaModal";
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { cor } from "../../../styles/cores";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";

interface Cliente {
  id: number;
  nome: string;
  cpfCnpj: string | null;
}

interface Cobranca {
  id: number;
  clienteId: number;
  unidadeCobrancaId: number;
  unidade: string | null;
  proprietario: string | null;
  telefone: string | null;
  celular: string | null;
  dataAbertura: string;
  dataVencimento: string;
  dias: number;
  valorTotal: number;
  inadimplencias: number;
  ultimoContato: string | null;
  ultimoContatoDetalhamento: string | null;
  negociacao: string | null;
  debitosComAcordo: number;
  situacao: string;
  tipoCobranca: string | null;
  numeroProcesso: string | null;
  objetoCobranca: string | null;
  percentualHonorarios: number | string;
  percentualMulta: number | string;
  percentualJuros: number | string;
  acrescimos: number | string;
  dataLancamento: string | null;
  valorTotalParcelamento: number | string | null;
  observacoes: string | null;
}

const STATUS_COBRANCA_OPCOES = [
  { value: "todas", label: "Todas" },
  { value: "extrajudicial", label: "Extrajudiciais" },
  { value: "judicial", label: "Judiciais" },
  { value: "controladoria", label: "Controladoria" },
];

const ACORDO_OPCOES = [
  { value: "todas", label: "Todas" },
  { value: "com_acordo", label: "Com" },
  { value: "sem_acordo", label: "Sem" },
];

const SITUACAO_OPCOES = [
  { value: "todas", label: "Todas" },
  { value: "em_aberto", label: "Em aberto" },
  { value: "encerradas", label: "Quitadas" },
];

const OPCOES_RELATORIO = [
  { value: "inad_30", label: "Inadimplência com +30 dias", prazo: "mais_30" },
  { value: "inad_45", label: "Inadimplência com +45 dias", prazo: "mais_45" },
  { value: "inad_60", label: "Inadimplência com +60 dias", prazo: "mais_60" },
  { value: "inad_90", label: "Inadimplência com +90 dias", prazo: "mais_90" },
  { value: "extrato_inadimplencia", label: "Extrato da Inadimplência", prazo: "todas" },
  { value: "extrato_parcelas", label: "Extrato de parcelas de cobrança", prazo: null },
  { value: "historico_contatos", label: "Histórico de contatos", prazo: null },
  { value: "parcelas_honorarios", label: "Parcelas de cobrança com honorários", prazo: null },
  { value: "prestacao_contas", label: "Prestação de contas", prazo: null },
];

const tipoCobrancaLabel = (v: string | null) => {
  const map: Record<string, string> = { extrajudicial: "ExtraJudicial", judicial: "Judicial", controladoria: "Controladoria" };
  return v ? map[v] ?? v : "—";
};

const negociacaoLabel = (v: string | null, qtd: number) =>
  v === "com_acordo" ? `Com Acordo (${qtd})` : "Sem Acordo";

const situacaoBadge = (situacao: string) => <EtiquetaStatus status={situacao} />;

const maskDecimal = (v: string): string => {
  const d = v.replace(/\D/g, "");
  if (!d) return "";
  const n = parseInt(d, 10) / 100;
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const parseDecimalBR = (v: string): number => {
  const d = v.replace(/\D/g, "");
  return d ? parseInt(d, 10) / 100 : 0;
};

export default function RelatoriosCobrancaPage() {
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  // ─── Cliente (autocomplete com múltipla seleção) ─────────────────────────
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [clienteNomeBusca, setClienteNomeBusca] = useState("");
  const [clienteIds, setClienteIds] = useState<number[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .get("/v1/gestao-cobranca/clientes")
      .then((res) => setClientes(res.data?.data ?? res.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const clientesMap = useMemo(() => new Map(clientes.map((c) => [c.id, c.nome])), [clientes]);

  const clienteSugestoes = useMemo(() => {
    const q = clienteNomeBusca.trim().toLowerCase();
    if (q.length < 2) return [];
    return clientes.filter((c) => !clienteIds.includes(c.id) && c.nome.toLowerCase().includes(q)).slice(0, 10);
  }, [clientes, clienteNomeBusca, clienteIds]);

  const adicionarCliente = (id: number) => {
    setClienteIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setClienteNomeBusca("");
    setClienteDropdown(false);
  };

  const removerCliente = (id: number) => setClienteIds((prev) => prev.filter((i) => i !== id));

  // ─── Demais filtros ──────────────────────────────────────────────────────
  const [unidadeBusca, setUnidadeBusca] = useState("");
  const [dataDividaDe, setDataDividaDe] = useEstadoNaUrl<string>("dataDividaDe", "");
  const [dataDividaAte, setDataDividaAte] = useEstadoNaUrl<string>("dataDividaAte", "");
  const [vencimentoDe, setVencimentoDe] = useEstadoNaUrl<string>("vencimentoDe", "");
  const [vencimentoAte, setVencimentoAte] = useEstadoNaUrl<string>("vencimentoAte", "");
  const [inadimplenciaDe, setInadimplenciaDe] = useEstadoNaUrl<string>("inadimplenciaDe", "");
  const [inadimplenciaAte, setInadimplenciaAte] = useEstadoNaUrl<string>("inadimplenciaAte", "");
  const [contatosDe, setContatosDe] = useEstadoNaUrl<string>("contatosDe", "");
  const [contatosAte, setContatosAte] = useEstadoNaUrl<string>("contatosAte", "");
  const [statusCobranca, setStatusCobranca] = useState("todas");
  const [acordo, setAcordo] = useState("todas");
  const [situacao, setSituacao] = useState("todas");
  const [opcaoRelatorio, setOpcaoRelatorio] = useState("extrato_inadimplencia");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const limparFiltros = () => {
    setClienteNomeBusca("");
    setClienteIds([]);
    setUnidadeBusca("");
    setDataDividaDe("");
    setDataDividaAte("");
    setVencimentoDe("");
    setVencimentoAte("");
    setInadimplenciaDe("");
    setInadimplenciaAte("");
    setContatosDe("");
    setContatosAte("");
    setStatusCobranca("todas");
    setAcordo("todas");
    setSituacao("todas");
    setOpcaoRelatorio("extrato_inadimplencia");
    setBusca("");
  };

  // ─── Listagem ────────────────────────────────────────────────────────────
  const [cobrancas, setCobrancas] = useState<Cobranca[]>([]);
  const [loading, setLoading] = useState(false);

  const carregar = useCallback(() => {
    const opcao = OPCOES_RELATORIO.find((o) => o.value === opcaoRelatorio);
    setLoading(true);
    api
      .get("/v1/gestao-cobranca/cobrancas", {
        params: {
          prazo: opcao?.prazo && opcao.prazo !== "todas" ? opcao.prazo : undefined,
          status: situacao !== "todas" ? situacao : undefined,
          negociacao: acordo !== "todas" ? acordo : undefined,
          tipoCobranca: statusCobranca !== "todas" ? statusCobranca : undefined,
        },
      })
      .then((res) => setCobrancas(res.data?.data ?? res.data ?? []))
      .catch((err) => showToast("error", getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [opcaoRelatorio, situacao, acordo, statusCobranca, showToast]);

  const selecionarOpcaoRelatorio = (value: string) => {
    setOpcaoRelatorio(value);
    const opcao = OPCOES_RELATORIO.find((o) => o.value === value);
    if (opcao && opcao.prazo === null) {
      showToast("success", "Este relatório ainda não está disponível nesta versão do sistema. A lista abaixo continua respeitando os demais filtros.");
    }
  };

  useEffect(() => {
    carregar();
  }, [carregar]);

  const cobrancasFiltradas = useMemo(() => {
    return cobrancas.filter((c) => {
      if (clienteIds.length > 0 && !clienteIds.includes(c.clienteId)) return false;
      if (unidadeBusca && !(c.unidade ?? "").toLowerCase().includes(unidadeBusca.toLowerCase())) return false;
      if (dataDividaDe && c.dataAbertura < dataDividaDe) return false;
      if (dataDividaAte && c.dataAbertura > dataDividaAte) return false;
      if (vencimentoDe && c.dataVencimento < vencimentoDe) return false;
      if (vencimentoAte && c.dataVencimento > vencimentoAte) return false;
      if (inadimplenciaDe && c.inadimplencias < parseDecimalBR(inadimplenciaDe)) return false;
      if (inadimplenciaAte && c.inadimplencias > parseDecimalBR(inadimplenciaAte)) return false;
      if (contatosDe && (!c.ultimoContato || c.ultimoContato < contatosDe)) return false;
      if (contatosAte && (!c.ultimoContato || c.ultimoContato > contatosAte)) return false;
      if (busca) {
        const q = busca.toLowerCase();
        if (![c.unidade ?? "", c.proprietario ?? ""].some((f) => f.toLowerCase().includes(q))) return false;
      }
      return true;
    });
  }, [cobrancas, clienteIds, unidadeBusca, dataDividaDe, dataDividaAte, vencimentoDe, vencimentoAte, inadimplenciaDe, inadimplenciaAte, contatosDe, contatosAte, busca]);

  const ordem = useOrdenacao(cobrancasFiltradas);
  const { page, setPage, totalPages, paginatedItems } = usePagination(ordem.itens, 10, { naUrl: true });

  // ─── Visualizar detalhe ─────────────────────────────────────────────────
  const [detalheCobranca, setDetalheCobranca] = useState<Cobranca | null>(null);

  // ─── Impressão ───────────────────────────────────────────────────────────
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const handleImprimir = () => {
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

    const filtrosAtivos: string[] = [];
    if (clienteIds.length > 0) filtrosAtivos.push(`Cliente: ${clienteIds.map((id) => clientesMap.get(id) ?? id).join(", ")}`);
    if (unidadeBusca) filtrosAtivos.push(`Unidade: ${unidadeBusca}`);
    if (dataDividaDe || dataDividaAte) filtrosAtivos.push(`Data da dívida: ${dataDividaDe ? fmtDate(dataDividaDe) : "início"} até ${dataDividaAte ? fmtDate(dataDividaAte) : "hoje"}`);
    if (vencimentoDe || vencimentoAte) filtrosAtivos.push(`Vencimento: ${vencimentoDe ? fmtDate(vencimentoDe) : "início"} até ${vencimentoAte ? fmtDate(vencimentoAte) : "hoje"}`);
    if (inadimplenciaDe || inadimplenciaAte) filtrosAtivos.push(`Inadimplência: ${inadimplenciaDe || "0,00"} até ${inadimplenciaAte || "—"}`);
    if (contatosDe || contatosAte) filtrosAtivos.push(`Contatos: ${contatosDe ? fmtDate(contatosDe) : "início"} até ${contatosAte ? fmtDate(contatosAte) : "hoje"}`);
    if (statusCobranca !== "todas") filtrosAtivos.push(`Status da Cobrança: ${STATUS_COBRANCA_OPCOES.find((o) => o.value === statusCobranca)?.label}`);
    if (acordo !== "todas") filtrosAtivos.push(`Acordo: ${ACORDO_OPCOES.find((o) => o.value === acordo)?.label}`);
    if (situacao !== "todas") filtrosAtivos.push(`Situação: ${SITUACAO_OPCOES.find((o) => o.value === situacao)?.label}`);
    const filtrosHtml = filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`
      : "";

    const linhas = cobrancasFiltradas.map((c) => `
      <tr>
        <td>${c.unidade ?? "—"}</td>
        <td>${c.proprietario ?? "—"}</td>
        <td>${fmtDate(c.dataVencimento)}</td>
        <td>${c.dias}</td>
        <td>${fmtMoney(c.valorTotal)}</td>
        <td>${c.inadimplencias}</td>
        <td>${c.ultimoContatoDetalhamento ?? "—"}</td>
        <td>${tipoCobrancaLabel(c.tipoCobranca)}</td>
        <td>${c.situacao === "aberta" ? "Aberta" : "Encerrada"}</td>
        <td>${negociacaoLabel(c.negociacao, c.debitosComAcordo)}</td>
      </tr>`).join("");

    const cssBase = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
.filtros{background:${cor.brand25};border:1px solid ${cor.brand200};border-radius:4px;padding:6px 10px;margin-bottom:14px;font-size:10px;color:${cor.gray700}}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}}`;

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
      <title>Relatórios da Cobrança</title>
      <style>${cssBase}</style>
    </head><body>
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Relatórios da Cobrança — ${OPCOES_RELATORIO.find((o) => o.value === opcaoRelatorio)?.label ?? ""}</div>
      <div class="report-count">Total: ${cobrancasFiltradas.length} registro(s) · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      <table><thead><tr>
        <th>Unidade</th><th>Proprietário</th><th>Data</th><th>Dias</th><th>Valor Total</th><th>Inadimplências</th><th>Último contato</th><th>Tipo de Cobrança</th><th>Situação</th><th>Negociação</th>
      </tr></thead><tbody>${linhas}</tbody></table>
      <div class="footer">GlobalOffice · Gerado em ${now}</div>
    </body></html>`;

    setPreviewModal({ open: true, html });
  };

  const handleImprimirDaPrevia = () => {
    previewIframeRef.current?.contentWindow?.print();
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Relatórios da Cobrança</h1>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-2">
            <SlidersHorizontal size={15} className="text-brand-600" /> Filtros
          </h2>
          <div className="flex flex-wrap gap-2">
            <button className={btnSecondaryCls} onClick={limparFiltros}>
              <Eraser size={15} /> Apagar Filtros
            </button>
            <button className={btnSecondaryCls} onClick={handleImprimir}>
              <Printer size={15} /> Imprimir
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 mb-4">
          <div ref={clienteRef} className="relative w-96">
            <label className={labelCls}>Cliente</label>
            <div className="relative">
              <input
                type="text"
                className={inputCls}
                placeholder="Nome do cliente"
                value={clienteNomeBusca}
                onChange={(e) => { setClienteNomeBusca(e.target.value); setClienteDropdown(true); }}
                onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
                autoComplete="off"
              />
              {clienteNomeBusca && (
                <button aria-label="Limpar"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => setClienteNomeBusca("")}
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
                    onMouseDown={() => adicionarCliente(c.id)}
                  >
                    {c.nome}
                  </li>
                ))}
              </ul>
            )}
            {clienteIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {clienteIds.map((id) => (
                  <span key={id} className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-medium bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                    {clientesMap.get(id) ?? id}
                    <button aria-label="Remover" type="button" onClick={() => removerCliente(id)} className="hover:text-brand-900 dark:hover:text-brand-100">
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="w-64">
            <label className={labelCls}>Unidade</label>
            <div className="relative">
              <input
                type="text"
                className={inputCls}
                placeholder="Nome ou identificação da unidade"
                value={unidadeBusca}
                onChange={(e) => setUnidadeBusca(e.target.value)}
              />
              {unidadeBusca && (
                <button aria-label="Limpar"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => setUnidadeBusca("")}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div>
            <label className={labelCls}>Data da dívida entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={dataDividaDe} onChange={(e) => setDataDividaDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={dataDividaAte} onChange={(e) => setDataDividaAte(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Vencimento entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={vencimentoDe} onChange={(e) => setVencimentoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={vencimentoAte} onChange={(e) => setVencimentoAte(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Inadimplência entre</label>
            <div className="flex items-center gap-2">
              <input type="text" inputMode="numeric" className={inputCls} placeholder="0,00" value={inadimplenciaDe} onChange={(e) => setInadimplenciaDe(maskDecimal(e.target.value))} />
              <span className="text-xs text-gray-400">até</span>
              <input type="text" inputMode="numeric" className={inputCls} placeholder="0,00" value={inadimplenciaAte} onChange={(e) => setInadimplenciaAte(maskDecimal(e.target.value))} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Contatos entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={contatosDe} onChange={(e) => setContatosDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={contatosAte} onChange={(e) => setContatosAte(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={`${labelCls} block mb-2`}>Status da Cobrança</label>
            <div className="flex flex-wrap gap-3">
              {STATUS_COBRANCA_OPCOES.map((o) => (
                <label key={o.value} className={checkLabelCls}>
                  <input type="radio" name="statusCobranca" className={radioCls} checked={statusCobranca === o.value} onChange={() => setStatusCobranca(o.value)} />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Acordo</label>
            <div className="flex flex-wrap gap-3">
              {ACORDO_OPCOES.map((o) => (
                <label key={o.value} className={checkLabelCls}>
                  <input type="radio" name="acordo" className={radioCls} checked={acordo === o.value} onChange={() => setAcordo(o.value)} />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Situação</label>
            <div className="flex flex-wrap gap-3">
              {SITUACAO_OPCOES.map((o) => (
                <label key={o.value} className={checkLabelCls}>
                  <input type="radio" name="situacao" className={radioCls} checked={situacao === o.value} onChange={() => setSituacao(o.value)} />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Opções de relatórios */}
        <div className="mt-6 pt-6 border-t border-gray-100 dark:border-gray-700">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Opções de relatórios</p>
          <div className="flex flex-wrap gap-4">
            {OPCOES_RELATORIO.map((o) => (
              <label key={o.value} className={checkLabelCls}>
                <input type="radio" name="opcaoRelatorio" className={radioCls} checked={opcaoRelatorio === o.value} onChange={() => selecionarOpcaoRelatorio(o.value)} />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Busca */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por unidade ou proprietário..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="unidade" className={thCls}>Unidade</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="proprietario" className={thCls}>Proprietário</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataVencimento" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dias" className={thCls}>Dias</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valorTotal" className={cn(thCls, "text-right")}>Valor Total</ThOrdenavel>
                <th className={thCls} style={{ width: 70 }}>Inadim<br />plências</th>
                <ThOrdenavel ordem={ordem} campo="ultimoContatoDetalhamento" className={thCls}>Último contato</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tipoCobranca" className={thCls} style={{ width: 102, whiteSpace: "normal" }}>Tipo de Cobrança</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="situacao" className={thCls}>Situação</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="negociacao" className={thCls}>Negociação</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={12} className="text-center py-8 text-gray-400">Carregando...</td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={12} titulo="Nenhuma cobrança encontrada" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                paginatedItems.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={tdCls}>{c.unidade ?? "—"}</td>
                    <td className={tdCls}>{c.proprietario ?? "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(c.dataVencimento)}</td>
                    <td className={tdCls}>{c.dias}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(c.valorTotal)}</td>
                    <td className={tdCls}>{c.inadimplencias}</td>
                    <td
                      className={tdCls}
                      style={{ overflow: "hidden", textOverflow: "ellipsis", maxWidth: 200 }}
                      title={c.ultimoContatoDetalhamento ?? ""}
                    >
                      {c.ultimoContatoDetalhamento ?? "—"}
                    </td>
                    <td className={tdCls}>{tipoCobrancaLabel(c.tipoCobranca)}</td>
                    <td className={tdCls}>{situacaoBadge(c.situacao)}</td>
                    <td className={tdCls}>{negociacaoLabel(c.negociacao, c.debitosComAcordo)}</td>
                    <td className={tdIdCls}><IdBadge id={c.id} /></td>
                    <td className={tdAcoesCls}>
                      <button className={iconBtnCls} title="Visualizar" onClick={() => setDetalheCobranca(c)}>
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={cobrancasFiltradas.length} pageSize={10} onPageChange={setPage} />
      </div>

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
                  <p className="text-xs text-gray-500">{cobrancasFiltradas.length} registro(s)</p>
                </div>
              </div>
              <button aria-label="Fechar" onClick={() => setPreviewModal({ open: false, html: "" })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-hidden bg-gray-100 dark:bg-gray-900">
              <iframe ref={previewIframeRef} srcDoc={htmlSeguro(previewModal.html)} className="w-full h-full border-0" title="Prévia do relatório" />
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

      {detalheCobranca && (
        <DetalheCobrancaModal
          cobranca={detalheCobranca}
          clienteNome={clientesMap.get(detalheCobranca.clienteId) ?? null}
          onClose={() => setDetalheCobranca(null)}
          onSaved={carregar}
          showToast={showToast}
          askConfirm={askConfirm}
          closeDialog={closeDialog}
        />
      )}
    </div>
  );
}
