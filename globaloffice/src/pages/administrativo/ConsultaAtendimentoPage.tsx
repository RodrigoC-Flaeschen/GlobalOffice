import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import {
  inputCls,
  labelCls,
  selectCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  radioCls,
  checkboxCls,
  checkLabelCls,
  fmtDate,
} from "../../styles/form";
import { Printer, Eraser, Search, X, FileText } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { htmlSeguro } from "../../utils/htmlSeguro";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { cor } from "../../styles/cores";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { cn } from "../../utils";

interface Atendimento {
  id: number;
  clienteNome: string;
  data: string;
  executor: string;
  tipoAtendimento: string;
  assunto: string;
  detalhamento: string;
  opcao: string;
  modulo: string;
}

interface PessoaSugestao {
  id: number;
  nome: string;
  cpfCnpj: string;
}

const emptyFilters = {
  clienteNome: "",
  modulo: "geral",
  executor: "",
  periodoDE: "",
  periodoATE: "",
  tipoAtendimento: "",
  assunto: "",
  opcao: "todos",
};

const TIPO_RELATORIO = ["Atendimentos por cliente", "Atendimentos por período"];

export default function ConsultaAtendimentoPage() {
  const { user } = useAuth();
  const isMaster = !!user?.isMasterTenant;
  const isGerente = user?.userType === 'gerente';
  const hasFinanceiro = isMaster || isGerente
    ? (isMaster || (user?.modules ?? []).includes("financeiro"))
    : (user?.modules ?? []).includes("financeiro") && !!user?.editarAtendimentoFinanceiro;

  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [filters, setFilters] = useState(emptyFilters);
  const [tipoRelatorio, setTipoRelatorio] = useState(TIPO_RELATORIO[0]);
  const [comDetalhamento, setComDetalhamento] = useState(false);
  const [registrosListados, setRegistrosListados] = useState(false);
  const { toast } = useToast();

  const [executores, setExecutores] = useState<string[]>([]);
  const [tiposAtendimento, setTiposAtendimento] = useState<{ id: number; descricao: string }[]>([]);
  const [assuntos, setAssuntos] = useState<{ id: number; descricao: string }[]>([]);

  const [previewModal, setPreviewModal] = useState<{open: boolean; html: string}>({open: false, html: ""});
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const [clienteSugestoes, setClienteSugestoes] = useState<PessoaSugestao[]>([]);
  const [clienteSugestoesOpen, setClienteSugestoesOpen] = useState(false);
  const clienteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api.get("/v1/tabelas/tipos-atendimento")
      .then(r => setTiposAtendimento(Array.isArray(r.data) ? r.data : r.data.data ?? []))
      .catch(() => {});
    api.get("/v1/tabelas/assuntos-atendimento")
      .then(r => setAssuntos(Array.isArray(r.data) ? r.data : r.data.data ?? []))
      .catch(() => {});
    api.get("/v1/users")
      .then(r => {
        const d = r.data?.data ?? r.data;
        const lista = Array.isArray(d) ? d : d?.data ?? [];
        setExecutores(lista.map((u: { nome: string }) => u.nome).filter(Boolean).sort());
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hasFinanceiro && (filters.modulo === "financeiro" || filters.modulo === "todos")) {
      setFilter("modulo", "geral");
    }
  }, [hasFinanceiro]);

  useEffect(() => {
    setLoading(true);
    setErroCarga(false);
    const params = new URLSearchParams();
    if (filters.modulo !== "todos") params.set("modulo", filters.modulo);
    const qs = params.toString();
    api
      .get(`/v1/administrativo/atendimentos${qs ? "?" + qs : ""}`)
      .then(res => setAtendimentos(Array.isArray(res.data) ? res.data : res.data.data ?? []))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, [filters.modulo, tentativa]);

  const buscarClientes = useCallback((texto: string) => {
    if (clienteTimerRef.current) clearTimeout(clienteTimerRef.current);
    if (!texto || texto.length < 2) {
      setClienteSugestoes([]);
      setClienteSugestoesOpen(false);
      return;
    }
    clienteTimerRef.current = setTimeout(async () => {
      try {
        const r = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}`);
        const lista = Array.isArray(r.data) ? r.data : r.data.data ?? [];
        setClienteSugestoes(lista);
        setClienteSugestoesOpen(lista.length > 0);
      } catch { setClienteSugestoes([]); }
    }, 300);
  }, []);

  const setFilter = (key: keyof typeof emptyFilters, value: string) =>
    setFilters(prev => ({ ...prev, [key]: value }));

  const filtered = useMemo(() => {
    return atendimentos.filter(a => {
      if (filters.clienteNome && !a.clienteNome?.toLowerCase().includes(filters.clienteNome.toLowerCase())) return false;
      if (filters.executor && a.executor !== filters.executor) return false;
      if (filters.periodoDE && a.data < filters.periodoDE) return false;
      if (filters.periodoATE && a.data > filters.periodoATE) return false;
      if (filters.tipoAtendimento && a.tipoAtendimento !== filters.tipoAtendimento) return false;
      if (filters.assunto && a.assunto !== filters.assunto) return false;
      if (filters.opcao !== "todos" && a.opcao?.toLowerCase() !== filters.opcao) return false;
      if (busca.trim()) {
        const q = busca.toLowerCase();
        return [a.clienteNome, a.assunto, a.executor, a.tipoAtendimento, a.opcao, a.detalhamento]
          .some(f => f?.toLowerCase().includes(q));
      }
      return true;
    }).sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  }, [atendimentos, filters, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const clearFilters = () => { setFilters(emptyFilters); setBusca(""); setClienteSugestoes([]); };

  const handleImprimir = () => {
    const isCompleto = tipoRelatorio === "Atendimentos por cliente";
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

    const filtrosAtivos: string[] = [];
    if (filters.modulo !== "todos") filtrosAtivos.push(`Atendimento: ${filters.modulo.charAt(0).toUpperCase() + filters.modulo.slice(1)}`);
    if (filters.clienteNome) filtrosAtivos.push(`Cliente: ${filters.clienteNome}`);
    if (filters.executor) filtrosAtivos.push(`Executor: ${filters.executor}`);
    if (filters.periodoDE || filters.periodoATE) filtrosAtivos.push(`Período: ${filters.periodoDE ? fmtDate(filters.periodoDE) : "início"} até ${filters.periodoATE ? fmtDate(filters.periodoATE) : "hoje"}`);
    if (filters.tipoAtendimento) filtrosAtivos.push(`Tipo: ${filters.tipoAtendimento}`);
    if (filters.assunto) filtrosAtivos.push(`Assunto: ${filters.assunto}`);
    if (filters.opcao !== "todos") filtrosAtivos.push(`Forma: ${filters.opcao.charAt(0).toUpperCase() + filters.opcao.slice(1)}`);
    if (busca) filtrosAtivos.push(`Busca: "${busca}"`);
    const filtrosHtml = filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`
      : "";

    const cssBase = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
.filtros{background:${cor.brand25};border:1px solid ${cor.brand200};border-radius:4px;padding:6px 10px;margin-bottom:14px;font-size:10px;color:${cor.gray700}}
.group{margin-bottom:22px;break-inside:avoid}
.group-header{display:flex;align-items:center;gap:10px;margin-bottom:8px;padding-bottom:6px;border-bottom:2px solid ${cor.brand600}}
.group-title{font-size:14px;font-weight:700;color:#111}
.group-count{font-size:10px;color:#888;background:${cor.gray100};border-radius:9999px;padding:1px 8px}
table{width:100%;border-collapse:collapse;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200};vertical-align:top}tr:nth-child(even) td{background:${cor.gray50}}
.detalhe{font-size:10px;color:#555;white-space:pre-wrap;margin-top:2px}
.card{border:1px solid ${cor.gray200};border-radius:5px;padding:10px 12px;margin-bottom:8px;break-inside:avoid}
.card-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px 14px}
.field label{font-size:9px;font-weight:700;text-transform:uppercase;color:#999;display:block;margin-bottom:1px}.field span{font-size:11px;color:#222}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
.badge-fin{display:inline-block;background:${cor.brand700};color:#fff;font-size:10px;font-weight:700;border-radius:3px;padding:2px 7px;vertical-align:middle;letter-spacing:.04em}
.th-fin{background:${cor.brand700};color:#fff;text-align:center;padding:5px 8px;font-size:9px;text-transform:uppercase;border:1px solid ${cor.brand800};width:42px}
.td-fin{text-align:center;vertical-align:middle;padding:5px 8px;border:1px solid ${cor.gray200}}
@media print{body{padding:0}.group{page-break-inside:avoid}}`;

    const showFinBadge = filters.modulo === "todos" || filters.modulo === "financeiro";
    const finBadge = (item: typeof filtered[0]) =>
      showFinBadge && item.modulo === "financeiro" ? ' <span class="badge-fin">F</span>' : "";

    // helper: gera linhas de tabela ou cards por atendimento
    const linhasTabela = (itens: typeof filtered, primeiraColunaFn: (item: typeof filtered[0]) => string, primeiraColunaHeader: string) =>
      `<table><thead><tr>
        <th>${primeiraColunaHeader}</th><th>Tipo de Atendimento</th><th>Assunto</th><th>Executor</th><th>Forma</th>${showFinBadge ? '<th class="th-fin">Fin.</th>' : ""}${comDetalhamento ? "<th>Detalhamento</th>" : ""}
      </tr></thead><tbody>
        ${itens.map(item => `<tr>
          <td>${primeiraColunaFn(item)}</td>
          <td>${item.tipoAtendimento || "—"}</td>
          <td>${item.assunto || "—"}</td>
          <td>${item.executor || "—"}</td>
          <td>${item.opcao || "—"}</td>
          ${showFinBadge ? `<td class="td-fin">${item.modulo === "financeiro" ? '<span class="badge-fin">FIN</span>' : "—"}</td>` : ""}
          ${comDetalhamento ? `<td><span class="detalhe">${item.detalhamento || "—"}</span></td>` : ""}
        </tr>`).join("")}
      </tbody></table>`;

    const cardsAtendimentos = (itens: typeof filtered, primeiraColunaFn: (item: typeof filtered[0]) => string, primeiraColLabel: string) =>
      itens.map(item => `
        <div class="card">
          <div class="card-grid">
            <div class="field"><label>${primeiraColLabel}</label><span>${primeiraColunaFn(item)}</span></div>
            <div class="field"><label>Tipo de Atendimento</label><span>${item.tipoAtendimento || "—"}</span>${finBadge(item) ? `&nbsp;<span class="badge-fin">FIN</span>` : ""}</div>
            <div class="field"><label>Assunto</label><span>${item.assunto || "—"}</span></div>
            <div class="field"><label>Executor</label><span>${item.executor || "—"}</span></div>
            <div class="field"><label>Forma</label><span>${item.opcao || "—"}</span></div>
            ${comDetalhamento ? `<div class="field" style="grid-column:1/-1"><label>Detalhamento</label><span class="detalhe">${item.detalhamento || "—"}</span></div>` : ""}
          </div>
        </div>`).join("");

    // ── Relatório por Cliente: agrupado por clienteNome, atendimentos por data desc ─
    const porCliente = new Map<string, typeof filtered>();
    [...filtered].sort((a, b) => (a.clienteNome || "").localeCompare(b.clienteNome || "", "pt-BR")).forEach(item => {
      const key = item.clienteNome || "Sem nome";
      if (!porCliente.has(key)) porCliente.set(key, []);
      porCliente.get(key)!.push(item);
    });
    const gruposCliente = Array.from(porCliente.entries()).map(([nome, itens]) => {
      const ordenados = [...itens].sort((a, b) => (b.data || "").localeCompare(a.data || ""));
      return `
      <div class="group">
        <div class="group-header">
          <span class="group-title">${nome}</span>
          <span class="group-count">${ordenados.length} atendimento${ordenados.length !== 1 ? "s" : ""}</span>
        </div>
        ${registrosListados
          ? linhasTabela(ordenados, item => item.data ? fmtDate(item.data) : "—", "Data")
          : cardsAtendimentos(ordenados, item => item.data ? fmtDate(item.data) : "—", "Data")}
      </div>`;
    }).join("");

    // ── Relatório por Período: agrupado por data desc ──────────────────────────
    const porData = new Map<string, typeof filtered>();
    [...filtered].sort((a, b) => (b.data || "").localeCompare(a.data || "")).forEach(item => {
      const key = item.data || "";
      if (!porData.has(key)) porData.set(key, []);
      porData.get(key)!.push(item);
    });
    const gruposData = Array.from(porData.entries()).map(([data, itens]) => `
      <div class="group">
        <div class="group-header">
          <span class="group-title">${data ? fmtDate(data) : "Sem data"}</span>
          <span class="group-count">${itens.length} atendimento${itens.length !== 1 ? "s" : ""}</span>
        </div>
        ${registrosListados
          ? linhasTabela(itens, item => item.clienteNome || "—", "Cliente")
          : cardsAtendimentos(itens, item => item.clienteNome || "—", "Cliente")}
      </div>`).join("");

    const bodyCompleto = `
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Consulta de Atendimentos — Por Cliente</div>
      <div class="report-count">${porCliente.size} cliente(s) · ${filtered.length} atendimento(s) · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      ${gruposCliente}
      <div class="footer">GlobalOffice · Gerado em ${now}</div>`;

    const bodyResumido = `
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Consulta de Atendimentos — Por Período</div>
      <div class="report-count">${porData.size} data(s) · ${filtered.length} atendimento(s) · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      ${gruposData}
      <div class="footer">GlobalOffice · Gerado em ${now}</div>`;

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
      <title>Consulta de Atendimentos</title>
      <style>${cssBase}</style>
    </head><body>${isCompleto ? bodyCompleto : bodyResumido}</body></html>`;

    setPreviewModal({ open: true, html });
  };

  const handleImprimirDaPrevia = () => {
    previewIframeRef.current?.contentWindow?.print();
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Atendimentos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <button className={btnSecondaryCls} onClick={clearFilters}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          <button className={btnSecondaryCls} onClick={handleImprimir}>
            <Printer size={15} /> Imprimir
          </button>
        </div>
      </div>

      {/* Painel de filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Filtros de Atendimento</p>

        {/* Atendimento — acima do cliente */}
        <div>
          <label className={labelCls}>Atendimento</label>
          <div className="flex flex-wrap gap-4 mt-1.5">
            {(["geral", "financeiro", "todos"] as const).map(op => {
              const restricted = (op === "financeiro" || op === "todos") && !hasFinanceiro;
              return (
                <label key={op} className={checkLabelCls + (restricted ? " opacity-40 cursor-not-allowed" : "")} title={restricted ? "Sem permissão para visualizar atendimentos financeiros" : undefined}>
                  <input
                    type="radio"
                    className={radioCls}
                    name="modulo"
                    value={op}
                    checked={filters.modulo === op}
                    onChange={() => setFilter("modulo", op)}
                    disabled={restricted}
                  />
                  {op === "todos" ? "Todos" : op.charAt(0).toUpperCase() + op.slice(1)}
                </label>
              );
            })}
          </div>
        </div>

        {/* Linha 2: Cliente + Período de + Período até */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative w-96">
            <label className={labelCls}>Cliente</label>
            <div className="relative">
              <input
                className={inputCls}
                placeholder="Digite o nome..."
                value={filters.clienteNome}
                onChange={e => { setFilter("clienteNome", e.target.value); buscarClientes(e.target.value); }}
                onFocus={() => { if (clienteSugestoes.length > 0) setClienteSugestoesOpen(true); }}
                onBlur={() => setTimeout(() => setClienteSugestoesOpen(false), 150)}
                autoComplete="off"
              />
              {filters.clienteNome && (
                <button aria-label="Limpar"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => { setFilter("clienteNome", ""); setClienteSugestoes([]); }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
            {clienteSugestoesOpen && clienteSugestoes.length > 0 && (
              <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                {clienteSugestoes.map(p => (
                  <button
                    key={p.id}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-700 dark:text-gray-300 flex items-center gap-2"
                    onMouseDown={() => {
                      setFilter("clienteNome", p.nome);
                      setClienteSugestoes([]);
                      setClienteSugestoesOpen(false);
                    }}
                  >
                    <span className="font-medium">{p.nome}</span>
                    {p.cpfCnpj && <span className="text-xs text-gray-400">{p.cpfCnpj}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Período</label>
            <div className="flex items-center gap-2">
              <DateInput value={filters.periodoDE} onChange={e => setFilter("periodoDE", e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={filters.periodoATE} onChange={e => setFilter("periodoATE", e.target.value)} />
            </div>
          </div>
        </div>

        {/* Linha 3: Executor + Tipo + Assunto */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56">
            <label htmlFor="consulta-atendimento-executor" className={labelCls}>Executor</label>
            <select id="consulta-atendimento-executor"
              className={selectCls}
              value={filters.executor}
              onChange={e => setFilter("executor", e.target.value)}
            >
              <option value="">-- Selecione --</option>
              {executores.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
          <div className="w-64">
            <label htmlFor="consulta-atendimento-tipo-de-atendimento" className={labelCls}>Tipo de Atendimento</label>
            <select id="consulta-atendimento-tipo-de-atendimento"
              className={selectCls}
              value={filters.tipoAtendimento}
              onChange={e => setFilter("tipoAtendimento", e.target.value)}
            >
              <option value="">-- Selecione --</option>
              {tiposAtendimento.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
            </select>
          </div>
          <div className="w-64">
            <label htmlFor="consulta-atendimento-assunto-do-atendimento" className={labelCls}>Assunto do Atendimento</label>
            <select id="consulta-atendimento-assunto-do-atendimento"
              className={selectCls}
              value={filters.assunto}
              onChange={e => setFilter("assunto", e.target.value)}
            >
              <option value="">-- Selecione --</option>
              {assuntos.map(a => <option key={a.id} value={a.descricao}>{a.descricao}</option>)}
            </select>
          </div>
        </div>

        {/* Linha 4: Forma de Atendimento */}
        <div>
          <label className={labelCls}>Forma de Atendimento</label>
          <div className="flex flex-wrap gap-4 mt-1.5">
            {(["todos", "telefone", "presencial", "email", "site", "whatsapp"] as const).map(op => (
              <label key={op} className={checkLabelCls}>
                <input
                  type="radio"
                  className={radioCls}
                  name="opcao"
                  value={op}
                  checked={filters.opcao === op}
                  onChange={() => setFilter("opcao", op)}
                />
                {op === "todos" ? "Todos" : op.charAt(0).toUpperCase() + op.slice(1)}
              </label>
            ))}
          </div>
        </div>

        {/* Opções de Relatório */}
        <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Opções de Relatório</p>
          <div className="flex flex-wrap gap-4">
            {TIPO_RELATORIO.map(opt => (
              <label key={opt} className={checkLabelCls}>
                <input
                  type="radio"
                  className={radioCls}
                  name="tipoRelatorio"
                  value={opt}
                  checked={tipoRelatorio === opt}
                  onChange={() => setTipoRelatorio(opt)}
                />
                {opt}
              </label>
            ))}
            <label className={checkLabelCls}>
              <input
                type="checkbox"
                className={checkboxCls}
                checked={comDetalhamento}
                onChange={e => setComDetalhamento(e.target.checked)}
              />
              Com detalhamento
            </label>
            <label className={checkLabelCls}>
              <input
                type="checkbox"
                className={checkboxCls}
                checked={registrosListados}
                onChange={e => setRegistrosListados(e.target.checked)}
              />
              Registros Listados
            </label>
          </div>
        </div>
      </div>

      {/* Busca rápida */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      {/* Tabela */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tipoAtendimento" className={thCls}>Tipo de Atendimento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="assunto" className={thCls}>Assunto</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="executor" className={thCls}>Executor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="opcao" className={thCls}>Forma</ThOrdenavel>
                {comDetalhamento && <th className={thCls}>Detalhamento</th>}
                <th className={thCls + " w-12"}>ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={comDetalhamento ? 8 : 7} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={comDetalhamento ? 8 : 7} oQue="os atendimentos" aoTentarDeNovo={() => setTentativa((t) => t + 1)} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={comDetalhamento ? 8 : 7} titulo="Nenhum atendimento registrado" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                paginatedItems.map(a => (
                  <tr key={a.id} className={trRowCls}>
                    <td className={tdCls}>{a.clienteNome || "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{a.data ? fmtDate(a.data) : "—"}</td>
                    <td className={tdCls}>{a.tipoAtendimento || "—"}</td>
                    <td className={tdCls}>{a.assunto || "—"}</td>
                    <td className={tdCls}>{a.executor || "—"}</td>
                    <td className={tdCls}>{a.opcao || "—"}</td>
                    {comDetalhamento && (
                      <td className={tdCls + " max-w-[240px] truncate"} title={a.detalhamento}>
                        {a.detalhamento || "—"}
                      </td>
                    )}
                    <td className={tdCls + " w-12"}>{a.id}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {/* Modal Prévia do Relatório */}
      {previewModal.open && (
        <Janela aoFechar={() => setPreviewModal({open: false, html: ""})} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col" style={{height: "90vh"}}>
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-brand-600">
                  <FileText size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-800 dark:text-white">Prévia do Relatório</h2>
                  <p className="text-xs text-gray-500">{tipoRelatorio} · {filtered.length} registro(s)</p>
                </div>
              </div>
              <button aria-label="Fechar" onClick={() => setPreviewModal({open: false, html: ""})} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>

            {/* Iframe com prévia */}
            <div className="flex-1 overflow-hidden bg-gray-100 dark:bg-gray-900">
              <iframe
                ref={previewIframeRef}
                srcDoc={htmlSeguro(previewModal.html)}
                className="w-full h-full border-0"
                title="Prévia do relatório"
              />
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <p className="text-xs text-gray-400">Clique em "Imprimir" para imprimir ou salvar como PDF</p>
              <div className="flex gap-2">
                <button onClick={() => setPreviewModal({open: false, html: ""})} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 border border-gray-200 dark:border-gray-600 rounded-xl">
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
