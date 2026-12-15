import { useState, useMemo, useEffect, useRef } from "react";
import { Eye, Search, X, Printer, FileText } from "lucide-react";
import {
  inputCls,
  labelCls,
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
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { formatarMoeda as fmtCurrency } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { cor } from "../../../styles/cores";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";

interface Comissao {
  id: number;
  vendedor: string;
  dataVenda: string;
  numeroDocumento: string;
  cliente: string;
  valorVenda: number;
  valorComissao: number;
  dataRegistro: string;
  dataQuitacao: string | null;
  status: "pendente" | "pago";
}

const MOCK_COMISSOES: Comissao[] = [];

type Situacao = "Todos" | "Em Aberto" | "Quitados";

export default function ConsultaComissoesPage() {
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [vendedor, setVendedor] = useState("");
  const [, setVendedorId] = useState<number | null>(null);
  const [situacao, setSituacao] = useState<Situacao>("Todos");
  const [busca, setBusca] = useState("");

  const { toast, showToast } = useToast();

  // Autocomplete Vendedor — busca em Pessoas/Clientes os registros marcados como vendedor
  const [vendedorSugestoes, setVendedorSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [vendedorDropdown, setVendedorDropdown] = useState(false);
  const vendedorRef = useRef<HTMLDivElement>(null);
  const skipVendedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipVendedorSearchRef.current) { skipVendedorSearchRef.current = false; return; }
    const q = vendedor.trim();
    if (q.length < 2) { setVendedorSugestoes([]); setVendedorDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoVendedor: 'true' } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setVendedorSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setVendedorDropdown(true);
      } catch { setVendedorSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [vendedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (vendedorRef.current && !vendedorRef.current.contains(e.target as Node)) {
        setVendedorDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = useMemo(() => {
    let data = MOCK_COMISSOES;
    if (situacao !== "Todos") {
      const map: Record<Situacao, string> = { "Todos": "", "Em Aberto": "pendente", "Quitados": "pago" };
      data = data.filter((c) => c.status === map[situacao]);
    }
    if (vendedor.trim()) {
      const q = vendedor.toLowerCase();
      data = data.filter((c) => c.vendedor.toLowerCase().includes(q));
    }
    if (de) data = data.filter((c) => c.dataVenda >= de);
    if (ate) data = data.filter((c) => c.dataVenda <= ate);
    if (busca.trim()) {
      const q = busca.toLowerCase();
      data = data.filter(
        (c) =>
          c.vendedor.toLowerCase().includes(q) ||
          c.cliente.toLowerCase().includes(q) ||
          c.numeroDocumento.toLowerCase().includes(q) ||
          String(c.id).includes(q),
      );
    }
    return data;
  }, [situacao, vendedor, de, ate, busca]);
  const ordem = useOrdenacao(filtered);

  // Modal de prévia do relatório
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const handleImprimir = () => {
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

    const filtrosAtivos: string[] = [];
    if (vendedor) filtrosAtivos.push(`Vendedor: ${vendedor}`);
    if (de || ate) filtrosAtivos.push(`Período: ${de ? fmtDate(de) : "início"} até ${ate ? fmtDate(ate) : "hoje"}`);
    if (situacao !== "Todos") filtrosAtivos.push(`Situação: ${situacao}`);
    if (busca) filtrosAtivos.push(`Busca: "${busca}"`);
    const filtrosHtml = filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`
      : "";

    const linhas = filtered.map((c) => `
      <tr>
        <td>${c.vendedor}</td>
        <td>${fmtDate(c.dataVenda)}</td>
        <td>${c.numeroDocumento || "—"}</td>
        <td>${c.cliente}</td>
        <td>${fmtCurrency(c.valorVenda)}</td>
        <td>${fmtCurrency(c.valorComissao)}</td>
        <td>${fmtDate(c.dataRegistro)}</td>
        <td>${c.dataQuitacao ? fmtDate(c.dataQuitacao) : "—"}</td>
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
      <title>Consulta de Comissões</title>
      <style>${cssBase}</style>
    </head><body>
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Consulta de Comissões</div>
      <div class="report-count">Total: ${filtered.length} registro(s) · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      <table><thead><tr>
        <th>Vendedor</th><th>Data Venda</th><th>Nº Documento</th><th>Cliente</th><th>Valor da Venda</th><th>Valor Comissão</th><th>Data Registro</th><th>Data Quitação</th>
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

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Consulta de Comissões</h1>
        <button className={btnSecondaryCls} onClick={handleImprimir}>
          <Printer size={15} /> Imprimir
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div ref={vendedorRef} className="relative">
            <label htmlFor="consulta-comissoes-vendedor" className={labelCls}>Vendedor</label>
            <input id="consulta-comissoes-vendedor"
              type="text"
              className={inputCls}
              placeholder="Nome do vendedor"
              value={vendedor}
              onChange={(e) => { setVendedor(e.target.value); setVendedorId(null); setVendedorDropdown(true); }}
              onFocus={() => vendedorSugestoes.length > 0 && setVendedorDropdown(true)}
              autoComplete="off"
            />
            {vendedorDropdown && vendedorSugestoes.length > 0 && (
              <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                {vendedorSugestoes.map((v) => (
                  <li
                    key={v.id}
                    className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                    onMouseDown={() => { skipVendedorSearchRef.current = true; setVendedor(v.nome); setVendedorId(v.id); setVendedorSugestoes([]); setVendedorDropdown(false); }}
                  >
                    {v.nome}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <label className={labelCls}>Período entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={de} onChange={(e) => setDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={ate} onChange={(e) => setAte(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Situação</label>
            <div className="flex flex-wrap gap-3">
              {(["Todos", "Em Aberto", "Quitados"] as Situacao[]).map((s) => (
                <label key={s} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input type="radio" name="situacao" value={s} checked={situacao === s} onChange={() => setSituacao(s)} className="accent-blue-600" />
                  {s}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Buscar por vendedor, cliente, nº documento..."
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
                <ThOrdenavel ordem={ordem} campo="vendedor" className={thCls}>Vendedor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataVenda" className={thCls}>Data Venda</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Nº Documento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valorVenda" className={thCls}>Valor da Venda</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valorComissao" className={thCls}>Valor Comissão</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataRegistro" className={thCls}>Data Registro</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataQuitacao" className={thCls}>Data Quitação</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
              {filtered.length === 0 ? (
                <ListaVazia comoLinha colunas={10} titulo="Nenhuma comissão encontrada" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                ordem.itens.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={tdCls}>{c.vendedor}</td>
                    <td className={tdCls}>{fmtDate(c.dataVenda)}</td>
                    <td className={tdCls}>{c.numeroDocumento || "—"}</td>
                    <td className={tdCls}>{c.cliente}</td>
                    <td className={tdCls}>{fmtCurrency(c.valorVenda)}</td>
                    <td className={tdCls}>{fmtCurrency(c.valorComissao)}</td>
                    <td className={tdCls}>{fmtDate(c.dataRegistro)}</td>
                    <td className={tdCls}>{c.dataQuitacao ? fmtDate(c.dataQuitacao) : "—"}</td>
                    <td className={tdIdCls}><IdBadge id={c.id} /></td>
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
