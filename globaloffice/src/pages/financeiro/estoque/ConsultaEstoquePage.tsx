import { useCallback, useEffect, useRef, useState } from "react";
import { Search, X, Printer, Loader2, FileText, Eraser } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  searchInputCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";
import { api } from "../../../services/api";
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { formatarData as fmtDate } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { cor } from "../../../styles/cores";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type MovTipo = "entrada" | "saida" | "transferencia";

interface Movimentacao {
  id: number;
  data: string;
  numeroDocumento: string | null;
  tipo: MovTipo;
  historico: string | null;
  fornecedorCliente: string | null;
  deposito: string | null;
  produtoDescricao: string | null;
  quantidade: number;
}

interface OpcaoBusca {
  id: number;
  nome: string;
}

const tipoBadge: Record<MovTipo, string> = {
  entrada: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  saida: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  transferencia: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
};

const tipoLabel: Record<MovTipo, string> = {
  entrada: "Entrada",
  saida: "Saída",
  transferencia: "Transferência",
};

const RELATORIO_CSS = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
.filtros{background:${cor.brand25};border:1px solid ${cor.brand200};border-radius:4px;padding:6px 10px;margin-bottom:14px;font-size:10px;color:${cor.gray700}}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.total-row td{font-weight:800;background:${cor.brand50}}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}}`;

export default function ConsultaEstoquePage() {
  const [items, setItems] = useState<Movimentacao[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const { toast } = useToast();

  const [relatorioOpcao, setRelatorioOpcao] = useState<"extrato" | "inventario">("extrato");
  const [filtroDeposito, setFiltroDeposito] = useState("");
  const [periodoDe, setPeriodoDe] = useState("");
  const [periodoAte, setPeriodoAte] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"todos" | MovTipo>("todos");
  const [busca, setBusca] = useState("");

  const [produtos, setProdutos] = useState<OpcaoBusca[]>([]);
  useEffect(() => {
    api
      .get("/v1/cadastros/produtos")
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setProdutos(lista.map((p: any) => ({ id: p.id, nome: p.descricao })));
      })
      .catch(() => setProdutos([]));
  }, []);

  const [itemEstoque, setItemEstoque] = useState("");
  const [itemSugestoes, setItemSugestoes] = useState<OpcaoBusca[]>([]);
  const [itemDropdown, setItemDropdown] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (itemRef.current && !itemRef.current.contains(e.target as Node)) setItemDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const [fornecedor, setFornecedor] = useState("");
  const [fornecedorSugestoes, setFornecedorSugestoes] = useState<OpcaoBusca[]>([]);
  const [fornecedorDropdown, setFornecedorDropdown] = useState(false);
  const fornecedorRef = useRef<HTMLDivElement>(null);
  const skipFornecedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipFornecedorSearchRef.current) { skipFornecedorSearchRef.current = false; return; }
    const q = fornecedor.trim();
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
  }, [fornecedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (fornecedorRef.current && !fornecedorRef.current.contains(e.target as Node)) setFornecedorDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/estoque/movimentacoes")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = items.filter((m) => {
    const term = busca.toLowerCase();
    const matchesBusca =
      !term ||
      (m.produtoDescricao ?? "").toLowerCase().includes(term) ||
      (m.numeroDocumento ?? "").toLowerCase().includes(term);
    const matchesDeposito = !filtroDeposito || m.deposito === filtroDeposito;
    const matchesPeriodo = (!periodoDe || m.data.slice(0, 10) >= periodoDe) && (!periodoAte || m.data.slice(0, 10) <= periodoAte);
    const matchesTipo = filtroTipo === "todos" || m.tipo === filtroTipo;
    const matchesItem = !itemEstoque.trim() || normalizar(m.produtoDescricao ?? "").includes(normalizar(itemEstoque));
    const matchesFornecedor = !fornecedor.trim() || normalizar(m.fornecedorCliente ?? "").includes(normalizar(fornecedor));
    return matchesBusca && matchesDeposito && matchesPeriodo && matchesTipo && matchesItem && matchesFornecedor;
  });
  const ordem = useOrdenacao(filtered);

  const handleApagarFiltro = () => {
    setFiltroDeposito("");
    setPeriodoDe("");
    setPeriodoAte("");
    setFiltroTipo("todos");
    setItemEstoque("");
    setFornecedor("");
    setBusca("");
    setRelatorioOpcao("extrato");
  };

  const [gerando, setGerando] = useState(false);
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const handleImprimir = () => {
    setGerando(true);
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

    const filtrosAtivos: string[] = [];
    if (periodoDe || periodoAte) filtrosAtivos.push(`Período: ${periodoDe ? fmtDate(periodoDe) : "—"} até ${periodoAte ? fmtDate(periodoAte) : "—"}`);
    if (filtroTipo !== "todos") filtrosAtivos.push(`Tipo de Movimentação: ${tipoLabel[filtroTipo]}`);
    if (itemEstoque) filtrosAtivos.push(`Item de Estoque: ${itemEstoque}`);
    if (fornecedor) filtrosAtivos.push(`Fornecedor: ${fornecedor}`);
    const filtrosHtml = filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" · ")}</div>`
      : "";

    const depositoHtml = `<div style="background:${cor.brand600};color:#fff;font-weight:800;font-size:13px;padding:8px 12px;border-radius:4px;margin-bottom:14px">Depósito: ${filtroDeposito || "Todos"}</div>`;

    let tituloRelatorio: string;
    let bodyHtml: string;
    let totalRegistros: number;

    if (relatorioOpcao === "extrato") {
      tituloRelatorio = "Extrato de Movimentação";
      totalRegistros = filtered.length;

      bodyHtml = `<table><thead><tr>
          <th>Data</th><th>Documento</th><th>Tipo</th><th>Histórico</th><th>Fornecedor/Cliente</th><th>Quantidade</th>
        </tr></thead>
        <tbody>${filtered.map((m) => `<tr>
          <td>${fmtDate(m.data)}</td>
          <td>${m.numeroDocumento ?? "—"}</td>
          <td>${tipoLabel[m.tipo]}</td>
          <td>${m.historico ?? "—"}</td>
          <td>${m.fornecedorCliente ?? "—"}</td>
          <td>${Number(m.quantidade)}</td>
        </tr>`).join("")}</tbody>
      </table>`;
    } else {
      tituloRelatorio = "Relação para Inventário";
      const grupos = new Map<string, number>();
      filtered.forEach((m) => {
        const chave = m.produtoDescricao ?? "Sem item vinculado";
        const atual = grupos.get(chave) ?? 0;
        if (m.tipo === "entrada") grupos.set(chave, atual + Number(m.quantidade));
        else if (m.tipo === "saida") grupos.set(chave, atual - Number(m.quantidade));
        else if (!grupos.has(chave)) grupos.set(chave, atual);
      });
      const linhas = Array.from(grupos.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      totalRegistros = linhas.length;

      bodyHtml = `<table><thead><tr>
          <th>Item de Estoque</th><th>Saldo do Sistema</th>
        </tr></thead>
        <tbody>${linhas.map(([nome, saldo]) => `<tr>
          <td>${nome}</td>
          <td>${saldo}</td>
        </tr>`).join("")}</tbody>
      </table>`;
    }

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
      <title>${tituloRelatorio}</title>
      <style>${RELATORIO_CSS}</style>
    </head><body>
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Estoque — ${tituloRelatorio}</div>
      <div class="report-count">Total: ${totalRegistros} registro(s) · Gerado em ${now}</div>
      <br/>${depositoHtml}${filtrosHtml}
      ${bodyHtml}
      <div class="footer">GlobalOffice · Gerado em ${now}</div>
    </body></html>`;

    setPreviewModal({ open: true, html });
    setGerando(false);
  };

  const handleImprimirDaPrevia = () => {
    previewIframeRef.current?.contentWindow?.print();
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Consulta de Estoque
        </h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          <button className={btnSecondaryCls} onClick={handleImprimir} disabled={gerando}>
            {gerando ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
            Imprimir
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-start">
          <div>
            <label htmlFor="consulta-estoque-deposito" className={labelCls}>Depósito</label>
            <select id="consulta-estoque-deposito"
              className={selectCls}
              value={filtroDeposito}
              onChange={(e) => setFiltroDeposito(e.target.value)}
            >
              <option value="">-- Selecione --</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Período Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={periodoDe} onChange={(e) => setPeriodoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
            </div>
          </div>
          <div className="ml-6">
            <label className={`${labelCls} block mb-2`}>Tipo de Movimentação</label>
            <div className="flex flex-wrap gap-3">
              {([
                { value: "todos", label: "Todos" },
                { value: "entrada", label: "Entrada" },
                { value: "saida", label: "Saída" },
              ] as const).map((opt) => (
                <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="filtroTipo"
                    value={opt.value}
                    checked={filtroTipo === opt.value}
                    onChange={() => setFiltroTipo(opt.value)}
                    className="accent-blue-600"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-end">
          <div>
            <label htmlFor="consulta-estoque-item-do-estoque" className={labelCls}>Item do Estoque</label>
            <div className="relative" ref={itemRef}>
              <input id="consulta-estoque-item-do-estoque"
                type="text"
                className={inputCls}
                placeholder="Pesquisar item de estoque..."
                value={itemEstoque}
                autoComplete="off"
                onChange={(e) => {
                  const v = e.target.value;
                  setItemEstoque(v);
                  if (v.trim()) {
                    const q = normalizar(v);
                    setItemSugestoes(produtos.filter((p) => normalizar(p.nome).includes(q)).slice(0, 10));
                    setItemDropdown(true);
                  } else {
                    setItemDropdown(false);
                  }
                }}
                onFocus={() => { if (itemEstoque.trim() && itemSugestoes.length > 0) setItemDropdown(true); }}
              />
              {itemDropdown && itemSugestoes.length > 0 && (
                <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                  {itemSugestoes.map((p) => (
                    <li
                      key={p.id}
                      className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                      onMouseDown={() => {
                        setItemEstoque(p.nome);
                        setItemDropdown(false);
                      }}
                    >
                      {p.nome}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div>
            <label className={labelCls}>Fornecedor</label>
            <div ref={fornecedorRef} className="relative flex items-center gap-2">
              <input
                type="text"
                className={inputCls}
                placeholder="Pesquisar fornecedor..."
                value={fornecedor}
                autoComplete="off"
                onChange={(e) => { setFornecedor(e.target.value); setFornecedorDropdown(true); }}
                onFocus={() => fornecedorSugestoes.length > 0 && setFornecedorDropdown(true)}
              />
              {fornecedor && (
                <button
                  type="button"
                  onClick={() => { skipFornecedorSearchRef.current = true; setFornecedor(""); }}
                  className="text-gray-400 hover:text-red-600 transition"
                  title="Limpar"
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
                        setFornecedor(f.nome);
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

        <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Opções de Relatório</p>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
              <input
                type="radio"
                name="relatorioOpcao"
                checked={relatorioOpcao === "extrato"}
                onChange={() => setRelatorioOpcao("extrato")}
                className="w-3 h-3 text-brand-600"
              />
              Extrato de movimentação
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
              <input
                type="radio"
                name="relatorioOpcao"
                checked={relatorioOpcao === "inventario"}
                onChange={() => setRelatorioOpcao("inventario")}
                className="w-3 h-3 text-brand-600"
              />
              Relação para inventário
            </label>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className={searchInputCls}
          placeholder="Buscar por produto ou documento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {busca && (
          <button aria-label="Limpar"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            onClick={() => setBusca("")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={7} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : (
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <ThOrdenavel ordem={ordem} campo="data" className={thCls}>Data</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Documento</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="tipo" className={thCls}>Tipo</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="historico" className={thCls}>Histórico</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="fornecedorCliente" className={thCls}>Fornecedor/Cliente</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="deposito" className={thCls}>Depósito</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="quantidade" className={thCls + " text-right"}>Quantidade</ThOrdenavel>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className={tdCls + " text-center py-8"}>
                  Nenhuma movimentação encontrada.
                </td>
              </tr>
            )}
            {ordem.itens.map((m) => (
              <tr key={m.id} className={trRowCls}>
                <td className={tdCls}>{fmtDate(m.data)}</td>
                <td className={tdCls}>{m.numeroDocumento ?? "—"}</td>
                <td className={tdCls}>
                  <span
                    className={
                      "inline-block px-2 py-0.5 rounded-full text-xs font-semibold " +
                      tipoBadge[m.tipo]
                    }
                  >
                    {tipoLabel[m.tipo]}
                  </span>
                </td>
                <td className={tdCls}>{m.historico ?? "—"}</td>
                <td className={tdCls}>{m.fornecedorCliente ?? "—"}</td>
                <td className={tdCls}>{m.deposito ?? "—"}</td>
                <td className={tdCls + " text-right"}>{Number(m.quantidade)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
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
                  <p className="text-xs text-gray-500">{relatorioOpcao === "extrato" ? "Extrato de Movimentação" : "Relação para Inventário"}</p>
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
