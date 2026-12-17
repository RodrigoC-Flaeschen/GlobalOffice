/*
 * ConsultaTarefasPage — Consulta de Tarefas
 * Exibe lista de tarefas com filtros avançados e painel de tipo de relatório.
 * Sem modal — apenas edição e exclusão inline.
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import {
  inputCls, labelCls, selectCls, btnSecondaryCls,
  iconBtnCls, thCls, tdCls, tableCardCls, trRowCls,
  radioCls, checkLabelCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
import { Pencil, Trash2, Search, X, Printer, FileText, Eraser } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { TarefaModal } from "../../components/administrativo/TarefaModal";
import { htmlSeguro } from "../../utils/htmlSeguro";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { cor } from "../../styles/cores";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { cn } from "../../utils";
import { usePermission } from "../../hooks/usePermission";

interface Tarefa {
  id: number;
  dataSolicitacao: string;
  prazo: string;
  prazoDesejavel: string;
  clienteNome: string;
  numeroRegistro: string;
  classificacao: string;
  tipoTarefa: string;
  objetoDemanda: string;
  executor: string;
  setorResponsavel: string;
  gestor: string;
  materia: string;
  assunto: string;
  situacao: "em-andamento" | "concluida" | "atrasada";
  statusKanban: string;
  atividade: string;
  conclusao: string;
  observacoesConclusao: string;
}

const getRowCls = (situacao: string) => {
  if (situacao === "atrasada")
    return "bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 transition";
  if (situacao === "concluida")
    return "bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 transition";
  return trRowCls;
};

const SITUACAO_OPTIONS = [
  { label: "Todas", value: "" },
  { label: "Em andamento", value: "em-andamento" },
  { label: "Concluída", value: "concluida" },
];

const RELATORIO_OPTIONS = [
  "Solicitações recebidas",
  "Tarefas por executor",
  "Tarefas por matéria",
  "Produtividade por executor",
];

const emptyFilters = {
  dataDe: "", dataAte: "", cliente: "", numero: "", classificacao: "",
  tipoTarefa: "", executor: "", gestor: "",
  materia: "", assunto: "", situacao: "",
};

export default function ConsultaTarefasPage() {
  const pode = usePermission("tarefas-consulta");
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTarefa, setEditingTarefa] = useState<Tarefa | null>(null);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [filters, setFilters] = useState(emptyFilters);
  const [tipoRelatorio, setTipoRelatorio] = useState(RELATORIO_OPTIONS[0]);
  const [optsTipoTarefa, setOptsTipoTarefa]       = useState<string[]>([]);
  const [optsMateria, setOptsMateria]             = useState<string[]>([]);
  const [optsUsuarios, setOptsUsuarios]           = useState<string[]>([]);
  const [optsClassificacao, setOptsClassificacao] = useState<string[]>([]);
  const [optsAssunto, setOptsAssunto]             = useState<string[]>([]);
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const pick = (res: { data: unknown }, field: string): string[] => {
    const outer = (res.data as { data?: unknown })?.data ?? res.data;
    const d = Array.isArray(outer) ? outer : ((outer as { data?: unknown })?.data ?? outer);
    return (Array.isArray(d) ? d : []).map((x: Record<string, string>) => x[field]).filter(Boolean).sort() as string[];
  };

  const carregarTarefas = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/administrativo/tarefas")
      .then((r) => setTarefas(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    carregarTarefas();
    api.get("/v1/tabelas/tipos-tarefa").then((r) => setOptsTipoTarefa(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/materias").then((r) => setOptsMateria(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/users?page=1&limit=100").then((r) => setOptsUsuarios(pick(r, "nome"))).catch(() => {});
    api.get("/v1/tabelas/class-tarefas").then((r) => setOptsClassificacao(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/assuntos-tarefas").then((r) => setOptsAssunto(pick(r, "descricao"))).catch(() => {});
  }, [carregarTarefas]);

  const filtered = useMemo(() => {
    const f = filters;
    return tarefas.filter((t) => {
      if (f.dataDe && t.dataSolicitacao < f.dataDe) return false;
      if (f.dataAte && t.dataSolicitacao > f.dataAte) return false;
      if (f.cliente && !t.clienteNome.toLowerCase().includes(f.cliente.toLowerCase())) return false;
      if (f.numero && !t.numeroRegistro.includes(f.numero)) return false;
      if (f.classificacao && t.classificacao !== f.classificacao) return false;
      if (f.tipoTarefa && t.tipoTarefa !== f.tipoTarefa) return false;
      if (f.executor && t.executor !== f.executor) return false;
      if (f.gestor && t.gestor !== f.gestor) return false;
      if (f.materia && t.materia !== f.materia) return false;
      if (f.assunto && t.assunto !== f.assunto) return false;
      if (f.situacao && t.situacao !== f.situacao) return false;
      if (busca.trim()) {
        const q = busca.toLowerCase();
        if (![t.clienteNome, t.numeroRegistro, t.classificacao, t.tipoTarefa, t.executor, t.gestor, t.materia, t.assunto]
          .some(v => v?.toLowerCase().includes(q))) return false;
      }
      return true;
    });
  }, [tarefas, filters, busca]);


  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const handleDelete = useCallback((id: number) => {
    askConfirm({
      message: "Deseja excluir esta tarefa?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/tarefas/${id}`);
            setTarefas((prev) => prev.filter((t) => t.id !== id));
            showToast("success", "Tarefa excluída");
          } catch {
            showToast("error", "Erro ao excluir");
          }
        } finally {
          closeDialog();
        }
      },
    });
  }, [showToast, askConfirm, closeDialog]);

  const clearFilters = () => setFilters(emptyFilters);

  const setF = (k: keyof typeof filters, v: string) => setFilters((p) => ({ ...p, [k]: v }));

  const handleImprimir = () => {
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const f = filters;

    const filtrosAtivos: string[] = [];
    if (f.dataDe || f.dataAte) filtrosAtivos.push(`Data: ${f.dataDe ? fmtDate(f.dataDe) : "início"} até ${f.dataAte ? fmtDate(f.dataAte) : "hoje"}`);
    if (f.cliente) filtrosAtivos.push(`Cliente: ${f.cliente}`);
    if (f.numero) filtrosAtivos.push(`Nº: ${f.numero}`);
    if (f.classificacao) filtrosAtivos.push(`Classificação: ${f.classificacao}`);
    if (f.tipoTarefa) filtrosAtivos.push(`Tipo: ${f.tipoTarefa}`);
    if (f.executor) filtrosAtivos.push(`Executor: ${f.executor}`);
    if (f.gestor) filtrosAtivos.push(`Gestor: ${f.gestor}`);
    if (f.materia) filtrosAtivos.push(`Matéria: ${f.materia}`);
    if (f.assunto) filtrosAtivos.push(`Assunto: ${f.assunto}`);
    if (f.situacao) filtrosAtivos.push(`Situação: ${f.situacao}`);
    const filtrosHtml = filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`
      : "";

    const css = `*{box-sizing:border-box;margin:0;padding:0}html{background:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
.filtros{background:${cor.brand25};border:1px solid ${cor.brand200};border-radius:4px;padding:6px 10px;margin-bottom:14px;font-size:10px;color:${cor.gray700}}
h2{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#555;border-bottom:1px solid #ddd;padding-bottom:4px;margin:14px 0 8px}
.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px 16px;margin-bottom:4px}
.field label{font-size:9px;font-weight:700;text-transform:uppercase;color:#999;display:block;margin-bottom:2px}.field span{font-size:12px;color:#222}
.detalhe{font-size:11px;color:#333;white-space:pre-wrap;margin-bottom:4px}
.card{border:1px solid ${cor.gray200};border-radius:6px;padding:14px 16px;margin-bottom:14px;break-inside:avoid}
.card-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
.card-title{font-size:15px;font-weight:700;color:#111}
.badge{display:inline-block;border-radius:9999px;padding:2px 10px;font-size:10px;font-weight:700}
.badge-andamento{background:${cor.brand100};color:${cor.brand600}}.badge-concluida{background:${cor.success100};color:${cor.success800}}.badge-atrasada{background:${cor.error100};color:${cor.error800}}
.group{margin-bottom:22px;break-inside:avoid}.group-header{display:flex;align-items:center;gap:10px;margin-bottom:8px;padding-bottom:6px;border-bottom:2px solid ${cor.brand600}}
.group-title{font-size:13px;font-weight:700;color:#111}.group-meta{font-size:10px;color:#888;background:${cor.gray100};border-radius:9999px;padding:1px 8px}
.total-row td{font-weight:700;background:${cor.brand50}!important;border-top:2px solid ${cor.brand500}}
table{width:100%;border-collapse:collapse;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200};vertical-align:top}tr:nth-child(even) td{background:${cor.gray50}}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}.card{page-break-inside:avoid}.group{page-break-inside:avoid}}`;

    const situacaoBadge = (s: string) => {
      const cls = s === "concluida" ? "badge-concluida" : s === "atrasada" ? "badge-atrasada" : "badge-andamento";
      const label = s === "concluida" ? "Concluída" : s === "atrasada" ? "Atrasada" : "Em andamento";
      return `<span class="badge ${cls}">${label}</span>`;
    };

    // Relatório: Solicitações recebidas — cartão completo por tarefa
    const bodySimples = () => {
      const cards = [...filtered]
        .sort((a, b) => (a.dataSolicitacao || "").localeCompare(b.dataSolicitacao || ""))
        .map((t, idx) => `
          <div class="card" style="${idx > 0 ? "page-break-before:auto" : ""}">
            <div class="card-header">
              <span class="card-title">${t.clienteNome || "—"}</span>
              ${situacaoBadge(t.situacao)}
            </div>
            <h2>Identificação</h2>
            <div class="grid">
              <div class="field"><label>Data Solicitação</label><span>${fmtDate(t.dataSolicitacao)}</span></div>
              <div class="field"><label>Nº Registro</label><span>${t.numeroRegistro || "—"}</span></div>
              <div class="field"><label>Classificação</label><span>${t.classificacao || "—"}</span></div>
              <div class="field"><label>Tipo de Tarefa</label><span>${t.tipoTarefa || "—"}</span></div>
              <div class="field"><label>Matéria</label><span>${t.materia || "—"}</span></div>
              <div class="field"><label>Assunto</label><span>${t.assunto || "—"}</span></div>
            </div>
            <h2>Responsáveis</h2>
            <div class="grid">
              <div class="field"><label>Executor</label><span>${t.executor || "—"}</span></div>
              <div class="field"><label>Setor Responsável</label><span>${t.setorResponsavel || "—"}</span></div>
              <div class="field"><label>Gestor Interno</label><span>${t.gestor || "—"}</span></div>
            </div>
            <h2>Prazos</h2>
            <div class="grid">
              <div class="field"><label>Prazo Desejável</label><span>${t.prazoDesejavel ? fmtDate(t.prazoDesejavel) : "—"}</span></div>
              <div class="field"><label>Prazo Final</label><span>${t.prazo ? fmtDate(t.prazo) : "—"}</span></div>
              <div class="field"><label>Conclusão</label><span>${t.conclusao ? fmtDate(t.conclusao) : "—"}</span></div>
            </div>
            ${t.objetoDemanda ? `<h2>Objeto da Demanda</h2><p class="detalhe">${t.objetoDemanda}</p>` : ""}
            ${t.observacoesConclusao ? `<h2>Observações na Conclusão</h2><p class="detalhe">${t.observacoesConclusao}</p>` : ""}
          </div>`).join("");
      return cards || `<p style="color:#999;text-align:center;padding:24px">Nenhum registro encontrado</p>`;
    };

    // Relatório: agrupado por chave — cartões completos com cabeçalho de grupo
    const tarefaCard = (t: Tarefa) => `
      <div class="card">
        <div class="card-header">
          <span class="card-title">${t.clienteNome || "—"}</span>
          ${situacaoBadge(t.situacao)}
        </div>
        <h2>Identificação</h2>
        <div class="grid">
          <div class="field"><label>Data Solicitação</label><span>${fmtDate(t.dataSolicitacao)}</span></div>
          <div class="field"><label>Nº Registro</label><span>${t.numeroRegistro || "—"}</span></div>
          <div class="field"><label>Classificação</label><span>${t.classificacao || "—"}</span></div>
          <div class="field"><label>Tipo de Tarefa</label><span>${t.tipoTarefa || "—"}</span></div>
          <div class="field"><label>Matéria</label><span>${t.materia || "—"}</span></div>
          <div class="field"><label>Assunto</label><span>${t.assunto || "—"}</span></div>
        </div>
        <h2>Responsáveis</h2>
        <div class="grid">
          <div class="field"><label>Executor</label><span>${t.executor || "—"}</span></div>
          <div class="field"><label>Setor Responsável</label><span>${t.setorResponsavel || "—"}</span></div>
          <div class="field"><label>Gestor Interno</label><span>${t.gestor || "—"}</span></div>
        </div>
        <h2>Prazos</h2>
        <div class="grid">
          <div class="field"><label>Prazo Desejável</label><span>${t.prazoDesejavel ? fmtDate(t.prazoDesejavel) : "—"}</span></div>
          <div class="field"><label>Prazo Final</label><span>${t.prazo ? fmtDate(t.prazo) : "—"}</span></div>
          <div class="field"><label>Conclusão</label><span>${t.conclusao ? fmtDate(t.conclusao) : "—"}</span></div>
        </div>
        ${t.objetoDemanda ? `<h2>Objeto da Demanda</h2><p class="detalhe">${t.objetoDemanda}</p>` : ""}
        ${t.observacoesConclusao ? `<h2>Observações na Conclusão</h2><p class="detalhe">${t.observacoesConclusao}</p>` : ""}
      </div>`;

    const bodyGrupado = (chave: keyof Tarefa, label: string) => {
      const grupos = new Map<string, Tarefa[]>();
      [...filtered]
        .sort((a, b) => ((a[chave] as string) || "").localeCompare((b[chave] as string) || "", "pt-BR"))
        .forEach(t => {
          const k = (t[chave] as string) || `Sem ${label}`;
          if (!grupos.has(k)) grupos.set(k, []);
          grupos.get(k)!.push(t);
        });
      return Array.from(grupos.entries()).map(([nome, itens]) => `
        <div style="margin-bottom:28px">
          <div class="group-header">
            <span class="group-title">${nome}</span>
            <span class="group-meta">${itens.length} tarefa${itens.length !== 1 ? "s" : ""}</span>
          </div>
          ${itens.map(t => tarefaCard(t)).join("")}
        </div>`).join("") || `<p style="color:#999;text-align:center;padding:24px">Nenhum registro encontrado</p>`;
    };

    // Relatório: Produtividade por executor
    const bodyProdutividade = () => {
      const grupos = new Map<string, Tarefa[]>();
      filtered.forEach(t => {
        const k = t.executor || "Sem executor";
        if (!grupos.has(k)) grupos.set(k, []);
        grupos.get(k)!.push(t);
      });
      const sorted = Array.from(grupos.entries()).sort(([a], [b]) => a.localeCompare(b, "pt-BR"));
      const rows = sorted.map(([nome, itens]) => {
        const concluidas = itens.filter(t => t.situacao === "concluida").length;
        const andamento = itens.filter(t => t.situacao === "em-andamento").length;
        const atrasadas = itens.filter(t => t.situacao === "atrasada").length;
        return `<tr>
          <td>${nome}</td>
          <td style="text-align:center">${itens.length}</td>
          <td style="text-align:center">${concluidas}</td>
          <td style="text-align:center">${andamento}</td>
          <td style="text-align:center">${atrasadas}</td>
        </tr>`;
      }).join("");
      const totais = sorted.reduce((acc, [, itens]) => ({
        total: acc.total + itens.length,
        concluidas: acc.concluidas + itens.filter(t => t.situacao === "concluida").length,
        andamento: acc.andamento + itens.filter(t => t.situacao === "em-andamento").length,
        atrasadas: acc.atrasadas + itens.filter(t => t.situacao === "atrasada").length,
      }), { total: 0, concluidas: 0, andamento: 0, atrasadas: 0 });
      return `<table><thead><tr>
        <th>Executor</th><th style="text-align:center">Total</th><th style="text-align:center">Concluídas</th><th style="text-align:center">Em andamento</th><th style="text-align:center">Atrasadas</th>
      </tr></thead><tbody>${rows}
        <tr class="total-row">
          <td><strong>Total geral</strong></td>
          <td style="text-align:center"><strong>${totais.total}</strong></td>
          <td style="text-align:center"><strong>${totais.concluidas}</strong></td>
          <td style="text-align:center"><strong>${totais.andamento}</strong></td>
          <td style="text-align:center"><strong>${totais.atrasadas}</strong></td>
        </tr>
      </tbody></table>`;
    };

    const corpoMap: Record<string, string> = {
      "Solicitações recebidas": bodySimples(),
      "Tarefas por executor": bodyGrupado("executor", "executor"),
      "Tarefas por matéria": bodyGrupado("materia", "matéria"),
      "Produtividade por executor": bodyProdutividade(),
    };

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
      <title>Consulta de Tarefas — ${tipoRelatorio}</title>
      <style>${css}</style>
    </head><body>
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Consulta de Tarefas — ${tipoRelatorio}</div>
      <div class="report-count">Total: ${filtered.length} registro${filtered.length !== 1 ? "s" : ""} · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      ${corpoMap[tipoRelatorio] ?? bodySimples()}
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

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Tarefas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={clearFilters} className={btnSecondaryCls}>
            <Eraser size={15} /> Apagar filtro
          </button>
          <button onClick={handleImprimir} className={btnSecondaryCls}>
            <Printer size={15} /> Imprimir
          </button>
        </div>
      </div>

      {/* Filter panel */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-4">
          {/* Linha 1: datas + cliente + número */}
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className={`${labelCls} block mb-2`}>Data Solicitação</label>
              <div className="flex items-center gap-2">
                <DateInput value={filters.dataDe} onChange={(e) => setF("dataDe", e.target.value)} />
                <span className="text-xs text-gray-400">até</span>
                <DateInput value={filters.dataAte} onChange={(e) => setF("dataAte", e.target.value)} />
              </div>
            </div>
            <div className="w-[400px]">
              <label htmlFor="consulta-tarefas-cliente" className={labelCls}>Cliente</label>
              <input id="consulta-tarefas-cliente" className={inputCls} placeholder="Nome do cliente" value={filters.cliente} onChange={(e) => setF("cliente", e.target.value)} />
            </div>
            <div className="w-24">
              <label htmlFor="consulta-tarefas-numero" className={labelCls}>Número</label>
              <input id="consulta-tarefas-numero" className={inputCls} placeholder="Nº registro" value={filters.numero} onChange={(e) => setF("numero", e.target.value)} />
            </div>
          </div>

          {/* Linha 2: Classificação | Tipo tarefa | Assunto */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="consulta-tarefas-classificacao" className={labelCls}>Classificação</label>
              <select id="consulta-tarefas-classificacao" className={selectCls} value={filters.classificacao} onChange={(e) => setF("classificacao", e.target.value)}>
                <option value="">-- Selecione --</option>
                {optsClassificacao.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="consulta-tarefas-tipo-tarefa" className={labelCls}>Tipo tarefa</label>
              <select id="consulta-tarefas-tipo-tarefa" className={selectCls} value={filters.tipoTarefa} onChange={(e) => setF("tipoTarefa", e.target.value)}>
                <option value="">-- Selecione --</option>
                {optsTipoTarefa.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="consulta-tarefas-assunto" className={labelCls}>Assunto</label>
              <select id="consulta-tarefas-assunto" className={selectCls} value={filters.assunto} onChange={(e) => setF("assunto", e.target.value)}>
                <option value="">-- Selecione --</option>
                {optsAssunto.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* Linha 3: Executor | Gestor | Matéria */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="consulta-tarefas-executor" className={labelCls}>Executor</label>
              <select id="consulta-tarefas-executor" className={selectCls} value={filters.executor} onChange={(e) => setF("executor", e.target.value)}>
                <option value="">-- Selecione --</option>
                {optsUsuarios.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="consulta-tarefas-gestor" className={labelCls}>Gestor</label>
              <select id="consulta-tarefas-gestor" className={selectCls} value={filters.gestor} onChange={(e) => setF("gestor", e.target.value)}>
                <option value="">-- Selecione --</option>
                {optsUsuarios.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="consulta-tarefas-materia" className={labelCls}>Matéria</label>
              <select id="consulta-tarefas-materia" className={selectCls} value={filters.materia} onChange={(e) => setF("materia", e.target.value)}>
                <option value="">-- Selecione --</option>
                {optsMateria.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* Linha 4: Situação */}
          <div>
            <label className={labelCls}>Situação</label>
            <div className="flex flex-wrap gap-4 mt-1">
              {SITUACAO_OPTIONS.map((o) => (
                <label key={o.value} className={checkLabelCls}>
                  <input type="radio" className={radioCls} name="situacao" value={o.value}
                    checked={filters.situacao === o.value} onChange={() => setF("situacao", o.value)} />
                  {o.label}
                </label>
              ))}
            </div>
          </div>

          {/* Opções de Relatório */}
          <div className="border-t border-gray-100 dark:border-gray-700 pt-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Opções de Relatório</p>
            <div className="flex flex-wrap gap-3">
              {RELATORIO_OPTIONS.map((r) => (
                <label key={r} className={checkLabelCls}>
                  <input type="radio" className={radioCls} name="relatorio" value={r}
                    checked={tipoRelatorio === r} onChange={() => setTipoRelatorio(r)} />
                  {r}
                </label>
              ))}
            </div>
          </div>

      </div>

      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      {/* Busca rápida */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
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
                <ThOrdenavel ordem={ordem} campo="dataSolicitacao" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Nome do Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numeroRegistro" className={thCls}>Nº Registro</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="classificacao" className={thCls}>Classificação</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tipoTarefa" className={thCls}>Tipo</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="executor" className={thCls}>Executor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="gestor" className={thCls}>Gestor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="situacao" className={thCls}>Conclusão</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={10} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={10} oQue="as tarefas" aoTentarDeNovo={carregarTarefas} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={10} titulo="Nenhuma tarefa cadastrada" filtro={busca.trim() || Object.values(filters).some(Boolean) ? { termo: busca, aoLimpar: () => { setBusca(""); clearFilters(); } } : undefined} />
              ) : (
                paginatedItems.map((t) => (
                  <tr key={t.id} className={getRowCls(t.situacao)}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(t.dataSolicitacao)}</td>
                    <td className={tdCls}>{t.clienteNome}</td>
                    <td className={tdCls}>{t.numeroRegistro}</td>
                    <td className={tdCls}>{t.classificacao}</td>
                    <td className={tdCls}>{t.tipoTarefa}</td>
                    <td className={tdCls}>{t.executor}</td>
                    <td className={tdCls}>{t.gestor}</td>
                    <td className={tdCls}>{t.situacao}</td>
                    <td className={tdIdCls}><IdBadge id={t.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        <button className={iconBtnCls} title="Editar" onClick={() => { setEditingTarefa(t); setModalOpen(true); }}><Pencil size={14} /></button>
                        {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => handleDelete(t.id)}><Trash2 size={14} /></button>}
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

      {/* Modal de prévia de impressão */}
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
                  <p className="text-xs text-gray-500">{tipoRelatorio} · {filtered.length} registro(s)</p>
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

      <TarefaModal
        open={modalOpen}
        tarefa={editingTarefa}
        onClose={() => setModalOpen(false)}
        onSaved={() => { setModalOpen(false); }}
      />
    </div>
  );
}
