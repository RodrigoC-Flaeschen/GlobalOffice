/*
 * ConsultaRascunhosPage — Consulta de rascunhos financeiros (somente leitura).
 * Rota: /financeiro/rascunho/consulta
 * API: GET /v1/financeiro/rascunhos
 */
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  inputCls,
  labelCls,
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
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
  radioCls,
  checkboxCls,
  checkLabelCls,
  fmtDate,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Eye, Loader2, Search, X, Eraser, Printer, FileText, SlidersHorizontal } from "lucide-react";
import { htmlSeguro } from "../../../utils/htmlSeguro";

interface Rascunho {
  id: number;
  data: string | null;
  dataVencimento: string | null;
  dataFechamento: string | null;
  cliente: string | null;
  favorecido: string | null;
  processo: string | null;
  valorTotal: number | null;
  centroCustos: string | null;
  situacao: string;
  escritorio: string | null;
  formaPagamento: string | null;
  observacoes: string | null;
}

interface OpcaoSimples {
  id: number;
  nome: string;
}

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

function SituacaoBadge({ situacao }: { situacao: string }) {
  const s = (situacao ?? "").toLowerCase();
  const cls =
    s === "aberto"
      ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
      : s === "fechado"
      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
      : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${cls}`}>
      {situacao || "—"}
    </span>
  );
}

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <span className={labelCls}>{label}</span>
      <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{value || "—"}</p>
    </div>
  );
}

export default function ConsultaRascunhosPage() {
  const [items, setItems] = useState<Rascunho[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState("");
  const { toast, showToast } = useToast();

  // ─── Cliente (autocomplete) ─────────────────────────────────────────────
  const [clienteNomeBusca, setClienteNomeBusca] = useState("");
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [clienteSugestoes, setClienteSugestoes] = useState<OpcaoSimples[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipClienteSearchRef.current) { skipClienteSearchRef.current = false; return; }
    const q = clienteNomeBusca.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdown(false); return; }
    const timer = setTimeout(() => {
      api
        .get("/v1/pessoas", { params: { nome: q, limit: 10 } })
        .then((res) => {
          const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
          setClienteSugestoes(lista.map((p: { id: number; nome: string }) => ({ id: p.id, nome: p.nome })));
          setClienteDropdown(true);
        })
        .catch(() => setClienteSugestoes([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [clienteNomeBusca]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ─── Demais filtros ──────────────────────────────────────────────────────
  const [processo, setProcesso] = useState("");
  const [periodoDe, setPeriodoDe] = useState("");
  const [periodoAte, setPeriodoAte] = useState("");
  const [vencimentoDe, setVencimentoDe] = useState("");
  const [vencimentoAte, setVencimentoAte] = useState("");
  const [fechamentoDe, setFechamentoDe] = useState("");
  const [fechamentoAte, setFechamentoAte] = useState("");
  const [opcaoRelatorio, setOpcaoRelatorio] = useState<"cliente" | "vencimento_parcela">("cliente");
  const [incluirParcelamento, setIncluirParcelamento] = useState(false);

  const [detailItem, setDetailItem] = useState<Rascunho | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get("/v1/financeiro/rascunhos", {
        params: {
          clienteId: clienteId ?? undefined,
          processo: processo || undefined,
          periodoDe: periodoDe || undefined,
          periodoAte: periodoAte || undefined,
          vencimentoDe: vencimentoDe || undefined,
          vencimentoAte: vencimentoAte || undefined,
          fechamentoDe: fechamentoDe || undefined,
          fechamentoAte: fechamentoAte || undefined,
        },
      })
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => { showToast("error", "Erro ao carregar rascunhos"); setItems([]); })
      .finally(() => setLoading(false));
  }, [clienteId, processo, periodoDe, periodoAte, vencimentoDe, vencimentoAte, fechamentoDe, fechamentoAte, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const limparFiltros = () => {
    setClienteNomeBusca("");
    setClienteId(null);
    setProcesso("");
    setPeriodoDe("");
    setPeriodoAte("");
    setVencimentoDe("");
    setVencimentoAte("");
    setFechamentoDe("");
    setFechamentoAte("");
    setOpcaoRelatorio("cliente");
    setIncluirParcelamento(false);
    setBusca("");
  };

  const selecionarOpcaoRelatorio = (valor: "cliente" | "vencimento_parcela") => {
    setOpcaoRelatorio(valor);
    if (valor === "vencimento_parcela") {
      showToast("success", "Este relatório ainda não está disponível nesta versão do sistema. A lista abaixo continua respeitando os demais filtros.");
    }
  };

  const toggleIncluirParcelamento = (checked: boolean) => {
    setIncluirParcelamento(checked);
    if (checked) showToast("success", "O parcelamento de rascunhos ainda não está disponível nesta versão do sistema.");
  };

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((item) => [item.cliente ?? "", item.processo ?? ""].some((f) => f.toLowerCase().includes(q)));
  }, [items, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered);

  const openDetail = (item: Rascunho) => {
    setDetailItem(item);
    setDetailOpen(true);
  };

  const closeDetail = () => {
    setDetailOpen(false);
    setDetailItem(null);
  };

  // ─── Impressão ───────────────────────────────────────────────────────────
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const handleImprimir = () => {
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const linhas = filtered
      .map(
        (r) => `<tr>
        <td>${fmtDate(r.data)}</td><td>${r.cliente ?? "—"}</td><td>${fmtMoney(r.valorTotal)}</td>
        <td>${r.centroCustos ?? "—"}</td><td>${r.processo ?? "—"}</td>
      </tr>`,
      )
      .join("");
    const cssBase = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid #1a56db}
.system-name{font-size:22px;font-weight:800;color:#1a56db;letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:#f3f4f6;text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid #e5e7eb}tr:nth-child(even) td{background:#fafafa}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}}`;
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Rascunhos</title><style>${cssBase}</style></head><body>
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Rascunho de Vendas</div>
      <div class="report-count">Total: ${filtered.length} registro(s) · Gerado em ${now}</div><br/>
      <table><thead><tr><th>Data</th><th>Cliente</th><th>Valor</th><th>Centro de Custos</th><th>Processo</th></tr></thead><tbody>${linhas}</tbody></table>
      <div class="footer">GlobalOffice · Gerado em ${now}</div>
    </body></html>`;
    setPreviewModal({ open: true, html });
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Rascunho de Vendas</h1>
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
          <div ref={clienteRef} className="relative w-64">
            <label className={labelCls}>Cliente</label>
            <div className="relative">
              <input
                type="text"
                className={inputCls}
                placeholder="Nome do cliente"
                value={clienteNomeBusca}
                onChange={(e) => { setClienteNomeBusca(e.target.value); setClienteId(null); setClienteDropdown(true); }}
                onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
                autoComplete="off"
              />
              {clienteNomeBusca && (
                <button aria-label="Limpar"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => { setClienteNomeBusca(""); setClienteId(null); }}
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
                    onMouseDown={() => { skipClienteSearchRef.current = true; setClienteNomeBusca(c.nome); setClienteId(c.id); setClienteDropdown(false); }}
                  >
                    {c.nome}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="w-64">
            <label className={labelCls}>Processo</label>
            <input type="text" className={inputCls} placeholder="Número do processo" value={processo} onChange={(e) => setProcesso(e.target.value)} />
          </div>
        </div>

        <div className="flex flex-wrap gap-8">
          <div>
            <label className={labelCls}>Período entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={periodoDe} onChange={(e) => setPeriodoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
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
            <label className={labelCls}>Fechamento entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={fechamentoDe} onChange={(e) => setFechamentoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={fechamentoAte} onChange={(e) => setFechamentoAte(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Opções de relatórios */}
        <div className="mt-6 pt-6 border-t border-gray-100 dark:border-gray-700">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Opções de relatórios</p>
          <div className="flex flex-wrap items-center gap-6">
            <label className={checkLabelCls}>
              <input type="radio" name="opcaoRelatorio" className={radioCls} checked={opcaoRelatorio === "cliente"} onChange={() => selecionarOpcaoRelatorio("cliente")} />
              Rascunhos de venda por cliente
            </label>
            <label className={checkLabelCls}>
              <input type="checkbox" className={checkboxCls} checked={incluirParcelamento} onChange={(e) => toggleIncluirParcelamento(e.target.checked)} />
              Incluir o parcelamento
            </label>
            <label className={checkLabelCls}>
              <input type="radio" name="opcaoRelatorio" className={radioCls} checked={opcaoRelatorio === "vencimento_parcela"} onChange={() => selecionarOpcaoRelatorio("vencimento_parcela")} />
              Rascunhos por vencimento da parcela
            </label>
          </div>
        </div>
      </div>

      {/* Busca */}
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
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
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
                <th className={thCls}>Data</th>
                <th className={thCls}>Cliente</th>
                <th className={thCls + " text-right"}>Valor</th>
                <th className={thCls}>Centro de Custos</th>
                <th className={thCls}>Processo</th>
                <th className={thIdCls}>ID</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <Loader2 size={24} className="animate-spin mx-auto text-gray-400" />
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-gray-400">
                    Nenhum rascunho encontrado
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(item.data)}</td>
                    <td className={tdCls}>{item.cliente || "—"}</td>
                    <td className={tdCls + " text-right font-medium"}>{fmtMoney(item.valorTotal)}</td>
                    <td className={tdCls}>{item.centroCustos || "—"}</td>
                    <td className={tdCls}>{item.processo || "—"}</td>
                    <td className={tdIdCls}>
                      <IdBadge id={item.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button className={iconBtnCls} title="Visualizar" onClick={() => openDetail(item)}>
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
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {/* Detail modal (read-only) */}
      {detailOpen && detailItem && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes do Rascunho</h2>
              <button aria-label="Fechar" onClick={closeDetail} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <DetailField label="Data" value={fmtDate(detailItem.data)} />
              <DetailField label="Cliente" value={detailItem.cliente} />
              <DetailField label="Favorecido" value={detailItem.favorecido} />
              <DetailField label="Processo" value={detailItem.processo} />
              <DetailField label="Vencimento" value={fmtDate(detailItem.dataVencimento)} />
              <DetailField label="Fechamento" value={fmtDate(detailItem.dataFechamento)} />
              <DetailField label="Valor" value={fmtMoney(detailItem.valorTotal)} />
              <DetailField label="Centro de Custos" value={detailItem.centroCustos} />
              <div>
                <span className={labelCls}>Situação</span>
                <div className="mt-0.5"><SituacaoBadge situacao={detailItem.situacao} /></div>
              </div>
              <DetailField label="Escritório" value={detailItem.escritorio} />
              <DetailField label="Forma de Pagamento" value={detailItem.formaPagamento} />
              <div className="sm:col-span-2">
                <DetailField label="Observações" value={detailItem.observacoes} />
              </div>
            </div>
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={closeDetail}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {previewModal.open && (
        <div className="fixed inset-0 bg-black/50 z-[999998] flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col" style={{ height: "90vh" }}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-brand-600">
                  <FileText size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-800 dark:text-white">Prévia do Relatório</h2>
                  <p className="text-xs text-gray-500">{filtered.length} registro(s)</p>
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
                <button onClick={() => previewIframeRef.current?.contentWindow?.print()} className="flex items-center gap-2 px-4 py-2 text-sm bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-medium">
                  <Printer size={15} /> Imprimir / Salvar PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
