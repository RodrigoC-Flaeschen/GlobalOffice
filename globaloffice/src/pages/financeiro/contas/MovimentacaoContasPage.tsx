import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Search, X, Printer, FileText, Eye, Eraser, Plus, Loader2 } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  textareaCls,
  btnPrimaryCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  iconBtnCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  searchInputCls,
  fmtDate,
  maskCurrency,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { cor } from "../../../styles/cores";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";

interface ContaFinanceira {
  id: number;
  descricao: string;
}

interface MovimentacaoLinha {
  id: string;
  data: string;
  valor: number;
  historico: string;
  detalhamento: string | null;
}

type TipoLancamento = "todos" | "credito" | "debito" | "transferencia";
type RelatorioOpcao = "extrato" | "fluxo";
type FluxoModo = "diario" | "mensal";

const TIPO_LABELS: Record<TipoLancamento, string> = {
  todos: "Todos",
  credito: "Crédito",
  debito: "Débito",
  transferencia: "Transferência",
};

type NovoTipo = "credito" | "debito" | "transferencia";

const TIPO_NOVO_LABELS: Record<NovoTipo, string> = {
  credito: "Crédito",
  debito: "Débito",
  transferencia: "Transferência",
};

interface NovoForm {
  tipo: NovoTipo;
  contaId: string;
  contaOrigemId: string;
  data: string;
  valor: string;
  detalhamento: string;
}

const NOVO_FORM_VAZIO: NovoForm = { tipo: "credito", contaId: "", contaOrigemId: "", data: "", valor: "", detalhamento: "" };

export default function MovimentacaoContasPage() {
  const pode = usePermission("contas-movimentacao");
  const [contas, setContas] = useState<ContaFinanceira[]>([]);
  const [contaId, setContaId] = useState("");
  const [periodoDe, setPeriodoDe] = useState("");
  const [periodoAte, setPeriodoAte] = useState("");
  const [tipoLancamento, setTipoLancamento] = useState<TipoLancamento>("todos");
  const [relatorioOpcao, setRelatorioOpcao] = useState<RelatorioOpcao>("extrato");
  const [fluxoModo, setFluxoModo] = useState<FluxoModo>("diario");

  const [items, setItems] = useState<MovimentacaoLinha[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState("");

  const { toast, showToast } = useToast();

  const [novoModalOpen, setNovoModalOpen] = useState(false);
  const [novoForm, setNovoForm] = useState<NovoForm>(NOVO_FORM_VAZIO);
  const [salvandoNovo, setSalvandoNovo] = useState(false);

  const abrirNovoModal = () => {
    setNovoForm({ ...NOVO_FORM_VAZIO, contaId });
    setNovoModalOpen(true);
  };

  const handleSalvarNovo = async () => {
    if (!novoForm.contaId) { showToast("error", "Selecione a conta movimento"); return; }
    if (novoForm.tipo === "transferencia" && !novoForm.contaOrigemId) { showToast("error", "Selecione a conta origem"); return; }
    if (novoForm.tipo === "transferencia" && novoForm.contaOrigemId === novoForm.contaId) { showToast("error", "A conta origem deve ser diferente da conta movimento"); return; }
    if (!novoForm.data) { showToast("error", "Informe a data"); return; }
    const valorNumerico = parseFloat(novoForm.valor.replace(/[^\d,]/g, "").replace(",", ".")) || 0;
    if (!valorNumerico) { showToast("error", "Informe um valor válido"); return; }

    setSalvandoNovo(true);
    try {
      await api.post("/v1/financeiro/contas/movimentacao", {
        tipo: novoForm.tipo,
        contaId: novoForm.contaId,
        contaOrigemId: novoForm.tipo === "transferencia" ? novoForm.contaOrigemId : undefined,
        data: novoForm.data,
        valor: valorNumerico,
        detalhamento: novoForm.detalhamento || undefined,
      });
      showToast("success", "Movimentação registrada com sucesso.");
      setNovoModalOpen(false);
      if (novoForm.contaId === contaId) load();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSalvandoNovo(false);
    }
  };

  useEffect(() => {
    api.get("/v1/cadastros/contas-financeiras").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setContas(lista.map((c: any) => ({ id: c.id, descricao: c.descricao })));
    }).catch(() => setContas([]));
  }, []);

  const load = useCallback(async () => {
    if (!contaId) { setItems([]); return; }
    setLoading(true);
    try {
      const params: Record<string, string> = { contaId, tipo: tipoLancamento };
      if (periodoDe) params.periodoDe = periodoDe;
      if (periodoAte) params.periodoAte = periodoAte;
      const res = await api.get("/v1/financeiro/contas/movimentacao", { params });
      setItems(Array.isArray(res.data) ? res.data : (res.data?.data ?? []));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [contaId, periodoDe, periodoAte, tipoLancamento]);

  useEffect(() => { load(); }, [load]);

  const handleApagarFiltro = () => {
    setContaId("");
    setPeriodoDe("");
    setPeriodoAte("");
    setTipoLancamento("todos");
    setRelatorioOpcao("extrato");
    setFluxoModo("diario");
    setBusca("");
  };

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (i) =>
        (i.historico ?? "").toLowerCase().includes(q) ||
        (i.detalhamento ?? "").toLowerCase().includes(q) ||
        String(i.id).toLowerCase().includes(q),
    );
  }, [items, busca]);
  const ordem = useOrdenacao(filtered);

  // Modal de prévia do relatório
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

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

  const handleImprimir = () => {
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const contaDescricao = contas.find((c) => String(c.id) === contaId)?.descricao;

    const filtrosAtivos: string[] = [];
    if (contaDescricao) filtrosAtivos.push(`Conta Movimento: ${contaDescricao}`);
    if (periodoDe || periodoAte) filtrosAtivos.push(`Período: ${periodoDe ? fmtDate(periodoDe) : "início"} até ${periodoAte ? fmtDate(periodoAte) : "hoje"}`);
    filtrosAtivos.push(`Tipo de Lançamento: ${TIPO_LABELS[tipoLancamento]}`);
    if (busca) filtrosAtivos.push(`Busca: "${busca}"`);
    const filtrosHtml = `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`;

    let title = "";
    let tableHtml = "";

    if (relatorioOpcao === "extrato") {
      title = "Extrato da Conta";
      const linhas = filtered.map((i) => `
        <tr>
          <td>${fmtDate(i.data)}</td>
          <td>${fmtMoney(i.valor)}</td>
          <td>${i.historico || "—"}</td>
          <td>${i.detalhamento || "—"}</td>
          <td>${i.id}</td>
        </tr>`).join("");
      tableHtml = `<table><thead><tr>
          <th>Data</th><th>Valor</th><th>Histórico</th><th>Detalhamento</th><th>Id</th>
        </tr></thead><tbody>${linhas}</tbody></table>`;
    } else {
      title = `Fluxo de Movimentação (${fluxoModo === "diario" ? "Diário" : "Mensal"})`;
      const grupos = new Map<string, { entradas: number; saidas: number }>();
      for (const i of filtered) {
        const chave = fluxoModo === "diario" ? i.data : i.data.slice(0, 7);
        const atual = grupos.get(chave) ?? { entradas: 0, saidas: 0 };
        if (i.valor >= 0) atual.entradas += i.valor;
        else atual.saidas += Math.abs(i.valor);
        grupos.set(chave, atual);
      }
      const chaves = Array.from(grupos.keys()).sort((a, b) => (a < b ? 1 : -1));
      const linhas = chaves.map((chave) => {
        const { entradas, saidas } = grupos.get(chave)!;
        const periodoLabel = fluxoModo === "diario"
          ? fmtDate(chave)
          : (() => { const [y, m] = chave.split("-"); return `${m}/${y}`; })();
        return `
        <tr>
          <td>${periodoLabel}</td>
          <td>${fmtMoney(entradas)}</td>
          <td>${fmtMoney(saidas)}</td>
          <td>${fmtMoney(entradas - saidas)}</td>
        </tr>`;
      }).join("");
      tableHtml = `<table><thead><tr>
          <th>${fluxoModo === "diario" ? "Data" : "Mês"}</th><th>Entradas</th><th>Saídas</th><th>Saldo</th>
        </tr></thead><tbody>${linhas}</tbody></table>`;
    }

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
      <title>${title}</title>
      <style>${cssBase}</style>
    </head><body>
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">${title}</div>
      <div class="report-count">Total: ${filtered.length} registro(s) · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      ${tableHtml}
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

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Movimentação de Contas</h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          <button className={btnSecondaryCls} onClick={handleImprimir}>
            <Printer size={15} /> Imprimir
          </button>
          {pode.canCreate && <button className={btnPrimaryCls} onClick={abrirNovoModal}>
            <Plus size={16} /> Novo
          </button>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="movimentacao-contas-conta-movimento" className={labelCls}>Conta Movimento</label>
            <select id="movimentacao-contas-conta-movimento" className={selectCls} value={contaId} onChange={(e) => setContaId(e.target.value)}>
              <option value="">--Selecione--</option>
              {contas.map((c) => (
                <option key={c.id} value={String(c.id)}>{c.descricao}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Período entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={periodoDe} onChange={(e) => setPeriodoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-gray-100 dark:border-gray-700">
          <div>
            <label className={labelCls}>Tipo de Lançamento</label>
            <div className="flex flex-wrap gap-3">
              {(Object.keys(TIPO_LABELS) as TipoLancamento[]).map((t) => (
                <label key={t} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="tipoLancamento"
                    value={t}
                    checked={tipoLancamento === t}
                    onChange={() => setTipoLancamento(t)}
                    className="accent-blue-600"
                  />
                  {TIPO_LABELS[t]}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>Opções de Relatório</label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  value="extrato"
                  checked={relatorioOpcao === "extrato"}
                  onChange={() => setRelatorioOpcao("extrato")}
                  className="accent-blue-600"
                />
                Extrato da conta
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="relatorioOpcao"
                  value="fluxo"
                  checked={relatorioOpcao === "fluxo"}
                  onChange={() => setRelatorioOpcao("fluxo")}
                  className="accent-blue-600"
                />
                Fluxo de Movimentação
              </label>
              {relatorioOpcao === "fluxo" && (
                <span className="flex items-center gap-3 pl-2 ml-1 border-l border-gray-200 dark:border-gray-600">
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                    <input
                      type="radio"
                      name="fluxoModo"
                      value="diario"
                      checked={fluxoModo === "diario"}
                      onChange={() => setFluxoModo("diario")}
                      className="accent-blue-600"
                    />
                    Diário
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                    <input
                      type="radio"
                      name="fluxoModo"
                      value="mensal"
                      checked={fluxoModo === "mensal"}
                      onChange={() => setFluxoModo("mensal")}
                      className="accent-blue-600"
                    />
                    Mensal
                  </label>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Buscar por histórico, detalhamento..."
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

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 dark:border-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="data" className={thCls}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valor" className={thCls}>Valor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="historico" className={thCls}>Histórico</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="detalhamento" className={thCls}>Detalhamento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
              {!contaId ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400 text-sm">
                    Selecione uma conta movimento
                  </td>
                </tr>
              ) : loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400 text-sm">
                    Carregando...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <ListaVazia comoLinha colunas={6} titulo="Nenhum lançamento encontrado" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                ordem.itens.map((i) => (
                  <tr key={i.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(i.data)}</td>
                    <td className={tdCls + " " + (i.valor < 0 ? "text-red-500" : "text-green-600")}>{fmtMoney(i.valor)}</td>
                    <td className={tdCls}>{i.historico || "—"}</td>
                    <td className={tdCls}>{i.detalhamento || "—"}</td>
                    <td className={tdIdCls}><IdBadge id={i.id} /></td>
                    <td className={tdAcoesCls}>
                      <button
                        className={iconBtnCls}
                        title="Visualizar"
                        onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {novoModalOpen && (
        <Janela aoFechar={() => setNovoModalOpen(false)} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <h2 className="text-base font-semibold text-gray-800 dark:text-white">Nova Movimentação</h2>
              <button aria-label="Fechar" onClick={() => setNovoModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              <div>
                <label className={labelCls}>Tipo de Lançamento</label>
                <div className="flex flex-wrap gap-3">
                  {(Object.keys(TIPO_NOVO_LABELS) as NovoTipo[]).map((t) => (
                    <label key={t} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                      <input
                        type="radio"
                        name="novoTipo"
                        value={t}
                        checked={novoForm.tipo === t}
                        onChange={() => setNovoForm({ ...novoForm, tipo: t })}
                        className="accent-blue-600"
                      />
                      {TIPO_NOVO_LABELS[t]}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="movimentacao-contas-conta-movimento-2" className={labelCls}>Conta Movimento</label>
                  <select id="movimentacao-contas-conta-movimento-2" className={selectCls} value={novoForm.contaId} onChange={(e) => setNovoForm({ ...novoForm, contaId: e.target.value })}>
                    <option value="">--Selecione--</option>
                    {contas.map((c) => (
                      <option key={c.id} value={String(c.id)}>{c.descricao}</option>
                    ))}
                  </select>
                </div>
                {novoForm.tipo === "transferencia" && (
                  <div>
                    <label htmlFor="movimentacao-contas-conta-origem" className={labelCls}>Conta Origem</label>
                    <select id="movimentacao-contas-conta-origem" className={selectCls} value={novoForm.contaOrigemId} onChange={(e) => setNovoForm({ ...novoForm, contaOrigemId: e.target.value })}>
                      <option value="">--Selecione--</option>
                      {contas.map((c) => (
                        <option key={c.id} value={String(c.id)}>{c.descricao}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="movimentacao-contas-data" className={labelCls}>Data</label>
                  <DateInput id="movimentacao-contas-data" value={novoForm.data} onChange={(e) => setNovoForm({ ...novoForm, data: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="movimentacao-contas-valor" className={labelCls}>Valor</label>
                  <input id="movimentacao-contas-valor"
                    type="text"
                    className={inputCls}
                    placeholder="R$ 0,00"
                    value={novoForm.valor}
                    onChange={(e) => setNovoForm({ ...novoForm, valor: maskCurrency(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="movimentacao-contas-observacao" className={labelCls}>Observação</label>
                <textarea id="movimentacao-contas-observacao"
                  className={textareaCls}
                  placeholder="Observações sobre o lançamento"
                  value={novoForm.detalhamento}
                  onChange={(e) => setNovoForm({ ...novoForm, detalhamento: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <button onClick={() => setNovoModalOpen(false)} className={btnSecondaryCls}>
                Cancelar
              </button>
              {pode.canCreate && <button className={btnPrimaryCls} onClick={handleSalvarNovo} disabled={salvandoNovo}>
                {salvandoNovo ? <Loader2 size={15} className="animate-spin" /> : null}
                Salvar
              </button>}
            </div>
          </div>
        </Janela>
      )}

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
                  <p className="text-xs text-gray-500">{filtered.length} registro(s)</p>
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
