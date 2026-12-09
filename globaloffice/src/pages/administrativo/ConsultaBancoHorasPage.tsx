/*
 * ConsultaBancoHorasPage — Consulta de Banco de Horas
 * Filtros: período, cliente (autocomplete), processo, área, executor, tarefa, grupo de clientes, cobrar.
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import {
  inputCls,
  selectCls,
  labelCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  radioCls,
  checkLabelCls,
  fmtDate,
} from "../../styles/form";
import { Eraser, FileText, Printer, Search, X } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { useAuthContext } from "../../context/AuthContext";

interface BancoHoras {
  id: number;
  data: string;
  inicio?: string;
  processo: string;
  clienteNome: string;
  advogado?: string;
  tarefa: string;
  tempoTotal: string;
  area: string;
  executor: string;
  setor: string;
  cobrar: boolean;
  tipoCobranca: string;
  valorDiferenciado?: number;
  detalhamento?: string;
}

type CobrarOpcao = "todos" | "sim" | "nao";

const TIPOS_RELATORIO = [
  "Relatório por cliente",
  "Relatório por processo",
  "Relatório por grupo de clientes",
] as const;
type TipoRelatorio = typeof TIPOS_RELATORIO[number];

const parseTempo = (t: string | null | undefined) => {
  const [h, m, s] = (t ?? "0:0:0").split(":").map(Number);
  return (h || 0) * 3600 + (m || 0) * 60 + (s || 0);
};
const fmtTempo = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const defaultFilters = () => {
  return {
    periodoDE: "",
    periodoATE: "",
    cliente: "",
    processo: "",
    area: "",
    executor: "",
    tarefa: "",
    grupoClientes: "",
    cobrar: "todos" as CobrarOpcao,
  };
};

export default function ConsultaBancoHorasPage() {
  const [data, setData] = useState<BancoHoras[]>([]);
  const [loading, setLoading] = useState(false);
  const [busca, setBusca] = useState("");
  const showFilters = true;
  const [filters, setFilters] = useState(defaultFilters);

  // Opções dos selects
  const [areasOpts, setAreasOpts] = useState<string[]>([]);
  const [tarefasOpts, setTarefasOpts] = useState<string[]>([]);
  const [gruposOpts, setGruposOpts] = useState<{ id: number; descricao: string }[]>([]);
  const [executoresOpts, setExecutoresOpts] = useState<string[]>([]);
  // Clientes pertencentes ao grupo selecionado (null = sem filtro de grupo)
  const [clientesDoGrupo, setClientesDoGrupo] = useState<string[] | null>(null);

  // Autocomplete de Cliente
  const [clienteInput, setClienteInput] = useState("");
  const [clienteSugestoes, setClienteSugestoes] = useState<string[]>([]);
  const [clienteSugestoesOpen, setClienteSugestoesOpen] = useState(false);
  const clienteDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { user } = useAuthContext();
  const hasJuridico = user?.isMasterTenant || (user?.modules ?? []).includes("juridico");

  const { toast, showToast } = useToast();

  // Carrega dados do banco de horas
  useEffect(() => {
    setLoading(true);
    api
      .get("/v1/administrativo/banco-horas")
      .then((res) => setData(Array.isArray(res.data) ? res.data : (res.data.data ?? [])))
      .catch(() => showToast("error", "Erro ao carregar banco de horas"))
      .finally(() => setLoading(false));
  }, []);

  // Carrega opções dos selects
  useEffect(() => {
    Promise.all([
      api.get("/v1/tabelas/areas"),
      api.get("/v1/tabelas/tipos-tarefa"),
      api.get("/v1/tabelas/grupos-clientes"),
      api.get("/v1/users?limit=100"),
    ])
      .then(([areasRes, tarefasRes, gruposRes, usersRes]) => {
        setAreasOpts((areasRes.data.data ?? []).map((x: { descricao: string }) => x.descricao));
        setTarefasOpts((tarefasRes.data.data ?? []).map((x: { descricao: string }) => x.descricao));
        setGruposOpts(gruposRes.data.data ?? []);
        const users = usersRes.data?.data?.data ?? usersRes.data?.data ?? [];
        setExecutoresOpts((users as { nome: string }[]).map((u) => u.nome));
      })
      .catch(() => {});
  }, []);

  // Quando o grupo muda, busca clientes daquele grupo
  useEffect(() => {
    if (!filters.grupoClientes) {
      setClientesDoGrupo(null);
      return;
    }
    const grupo = gruposOpts.find(g => g.descricao === filters.grupoClientes);
    if (!grupo) { setClientesDoGrupo(null); return; }
    api.get(`/v1/pessoas?grupoId=${grupo.id}&limit=500`)
      .then(res => {
        const list = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
        setClientesDoGrupo((list as { nome: string }[]).map(p => p.nome));
      })
      .catch(() => setClientesDoGrupo(null));
  }, [filters.grupoClientes, gruposOpts]);

  // Busca autocomplete de cliente
  const buscarClientes = useCallback((q: string) => {
    if (clienteDebounceRef.current) clearTimeout(clienteDebounceRef.current);
    if (!q.trim()) {
      setClienteSugestoes([]);
      setClienteSugestoesOpen(false);
      return;
    }
    clienteDebounceRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(q)}&limit=10`);
        const list = res.data?.data?.data ?? res.data?.data ?? [];
        setClienteSugestoes((list as { nome: string }[]).map((p) => p.nome));
        setClienteSugestoesOpen(true);
      } catch {
        setClienteSugestoes([]);
      }
    }, 300);
  }, []);

  const setFilter = <K extends keyof ReturnType<typeof defaultFilters>>(
    key: K,
    value: ReturnType<typeof defaultFilters>[K],
  ) => setFilters((prev) => ({ ...prev, [key]: value }));

  const clearFilters = () => {
    setFilters(defaultFilters());
    setClienteInput("");
    setClienteSugestoes([]);
    setClienteSugestoesOpen(false);
    setClientesDoGrupo(null);
  };

  const filtered = useMemo(() => {
    return data.filter((b) => {
      if (filters.periodoDE && b.data < filters.periodoDE) return false;
      if (filters.periodoATE && b.data > filters.periodoATE) return false;
      if (filters.cliente && !b.clienteNome?.toLowerCase().includes(filters.cliente.toLowerCase())) return false;
      if (filters.processo && !b.processo?.toLowerCase().includes(filters.processo.toLowerCase())) return false;
      if (filters.area && b.area !== filters.area) return false;
      if (filters.executor && b.executor !== filters.executor) return false;
      if (filters.tarefa && b.tarefa !== filters.tarefa) return false;
      if (clientesDoGrupo !== null) {
        const nome = b.clienteNome?.trim().toLowerCase() ?? '';
        if (!clientesDoGrupo.some(n => n.trim().toLowerCase() === nome)) return false;
      }
      if (filters.cobrar === "sim" && !b.cobrar) return false;
      if (filters.cobrar === "nao" && b.cobrar) return false;
      if (busca.trim()) {
        const q = busca.toLowerCase();
        if (![b.processo, b.executor, b.clienteNome, b.tarefa, b.area, b.setor, b.tempoTotal]
          .some((f) => f?.toLowerCase().includes(q))) return false;
      }
      return true;
    });
  }, [data, filters, busca, clientesDoGrupo]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered);

  const [tipoRelatorio, setTipoRelatorio] = useState<TipoRelatorio>(TIPOS_RELATORIO[0]);
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const handleImprimir = async () => {
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

    const filtrosAtivos: string[] = [];
    if (filters.periodoDE || filters.periodoATE) filtrosAtivos.push(`Período: ${filters.periodoDE ? fmtDate(filters.periodoDE) : "início"} até ${filters.periodoATE ? fmtDate(filters.periodoATE) : "hoje"}`);
    if (filters.cliente) filtrosAtivos.push(`Cliente: ${filters.cliente}`);
    if (filters.processo) filtrosAtivos.push(`Processo: ${filters.processo}`);
    if (filters.area) filtrosAtivos.push(`Área: ${filters.area}`);
    if (filters.executor) filtrosAtivos.push(`Executor: ${filters.executor}`);
    if (filters.tarefa) filtrosAtivos.push(`Tarefa: ${filters.tarefa}`);
    if (filters.grupoClientes) filtrosAtivos.push(`Grupo: ${filters.grupoClientes}`);
    if (filters.cobrar !== "todos") filtrosAtivos.push(`Cobrar: ${filters.cobrar === "sim" ? "Sim" : "Não"}`);
    if (busca) filtrosAtivos.push(`Busca: "${busca}"`);
    const filtrosHtml = filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`
      : "";

    const css = `*{box-sizing:border-box;margin:0;padding:0}html{background:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid #1a56db}
.system-name{font-size:22px;font-weight:800;color:#1a56db;letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
.filtros{background:#f0f4ff;border:1px solid #c7d2fe;border-radius:4px;padding:6px 10px;margin-bottom:14px;font-size:10px;color:#374151}
.group{margin-bottom:22px;break-inside:avoid}.group-header{display:flex;align-items:center;gap:10px;margin-bottom:8px;padding-bottom:6px;border-bottom:2px solid #1a56db}
.group-title{font-size:14px;font-weight:700;color:#111}.group-meta{font-size:10px;color:#888;background:#f3f4f6;border-radius:9999px;padding:1px 8px}
.total-row td{font-weight:700;background:#eef2ff!important;border-top:2px solid #6366f1}
table{width:100%;border-collapse:collapse;font-size:11px}
th{background:#f3f4f6;text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
th.num{text-align:right}
td{padding:5px 8px;border:1px solid #e5e7eb;vertical-align:top}tr:nth-child(even) td{background:#fafafa}
td.num{text-align:right}
/* Extrato do cliente */
.cliente-section{margin-bottom:28px;break-inside:avoid}
.cliente-header{font-size:13px;font-weight:800;color:#111;margin-bottom:2px}
.cliente-setor{font-size:11px;color:#555;margin-bottom:8px;padding-left:8px}
.adv-table{margin-top:8px;width:auto;min-width:320px}
.adv-table th{background:#e8ecf4}
.adv-total td{border-top:2px solid #1a56db;background:#eef2ff!important}
.bold{font-weight:700}
/* Relatório por grupo de clientes */
.gc-grupo-section{margin-bottom:32px;break-inside:avoid}
.gc-grupo-header{background:#1e3a8a;color:#fff;font-size:13px;font-weight:800;padding:6px 10px;margin-bottom:12px}
.gc-cliente{margin-bottom:20px;break-inside:avoid}
.gc-cliente-header{font-size:12px;font-weight:700;color:#1e3a8a;border-bottom:1px solid #1e3a8a;padding-bottom:3px;margin-bottom:6px}
.gc-table{font-size:11px}.gc-table th{font-size:9px;background:#f3f4f6}.gc-table td{padding:4px 8px;border:none;border-bottom:1px solid #f0f0f0;vertical-align:top}
.date-col{width:80px;white-space:nowrap}.det-col{font-size:10px;line-height:1.6}.det-blue{color:#1d4ed8;font-size:10px}
.det-sub{color:#1d4ed8;font-size:10px;padding-top:1px!important;padding-bottom:4px!important;border-top:none!important;background:#fff!important}
.gc-total td{font-weight:700;border-top:1px solid #1e3a8a;background:#f0f4ff!important}
.gc-total-grupo{display:flex;justify-content:flex-end;gap:40px;margin-top:16px;padding:8px 0;border-top:2px solid #1e3a8a;font-weight:700;font-size:12px}
.processo-row{background:#f0f4ff;border:1px solid #c7d2fe;padding:4px 8px;font-size:11px;font-weight:600;color:#1e3a8a;margin-top:10px;margin-bottom:0}
.proc-total td{background:#f9fafb!important}
.resumo-header{margin-top:14px;margin-bottom:6px;font-size:12px;font-weight:700;color:#374151}
.total-geral{display:flex;justify-content:flex-end;gap:40px;margin-top:20px;padding-top:10px;border-top:2px solid #1a56db;font-weight:700;font-size:12px}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}.group,.cliente-section{page-break-inside:avoid}}`;

    const thBase = `<th>Data</th><th>Executor</th><th>Tarefa</th><th>Tempo</th><th>Cobrar</th>`;
    const tdRow = (b: BancoHoras) => `<tr>
      <td>${(b.inicio ?? b.data) ? fmtDate(b.inicio ?? b.data) : "—"}</td>
      <td>${b.executor || "—"}</td><td>${b.tarefa || "—"}</td>
      <td>${b.tempoTotal || "—"}</td><td style="text-align:center">${b.cobrar ? "Sim" : "Não"}</td>
    </tr>`;
    const totalRow = (itens: BancoHoras[]) => {
      const total = fmtTempo(itens.reduce((acc, b) => acc + parseTempo(b.tempoTotal), 0));
      return `<tr class="total-row"><td colspan="3" style="text-align:right">Total</td><td>${total}</td><td></td></tr>`;
    };

    // ── Extrato do cliente: agrupado por cliente, com sub-resumo por advogado ─
    const fmtValor = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const calcValor = (b: BancoHoras) => {
      const rph = Number(b.valorDiferenciado ?? 0);
      if (!rph) return 0;
      const secs = parseTempo(b.tempoTotal);
      return rph * (secs / 3600);
    };

    const bodyExtrato = () => {
      // Agrupar por cliente
      const porCliente = new Map<string, BancoHoras[]>();
      [...filtered]
        .sort((a, b) => (a.clienteNome || "").localeCompare(b.clienteNome || "", "pt-BR"))
        .forEach(b => {
          const k = b.clienteNome || "Sem cliente";
          if (!porCliente.has(k)) porCliente.set(k, []);
          porCliente.get(k)!.push(b);
        });

      let totalGeralSecs = 0;
      let totalGeralValor = 0;

      const clientesSections = Array.from(porCliente.entries()).map(([nome, itens]) => {
        const sorted = [...itens].sort((a, b) => ((a.inicio ?? a.data) || "").localeCompare((b.inicio ?? b.data) || ""));
        const setor = sorted[0]?.setor || sorted[0]?.area || "—";

        // Linhas da tabela principal
        const linhas = sorted.map(b => {
          const rph = Number(b.valorDiferenciado ?? 0);
          const valor = calcValor(b);
          const detColspan = hasJuridico ? 6 : 5;
          const detSub = b.detalhamento
            ? `<tr><td></td><td colspan="${detColspan}" class="det-sub">${b.detalhamento}</td></tr>`
            : "";
          return `<tr>
            <td>${(b.inicio ?? b.data) ? fmtDate(b.inicio ?? b.data) : "—"}</td>
            <td>${b.advogado || b.executor || "—"}</td>
            ${hasJuridico ? `<td>${b.processo || "—"}</td>` : ""}
            <td>${b.tarefa || "—"}</td>
            <td style="text-align:right">${rph ? fmtValor(rph) : "0,00"}</td>
            <td style="text-align:right">${b.tempoTotal || "00:00:00"}</td>
            <td style="text-align:right">${fmtValor(valor)}</td>
          </tr>${detSub}`;
        }).join("");

        // Sub-resumo por advogado/executor
        const porAdv = new Map<string, { nome: string; secs: number; valor: number }>();
        sorted.forEach(b => {
          const k = b.advogado || b.executor || "—";
          if (!porAdv.has(k)) porAdv.set(k, { nome: b.executor || k, secs: 0, valor: 0 });
          porAdv.get(k)!.secs += parseTempo(b.tempoTotal);
          porAdv.get(k)!.valor += calcValor(b);
        });
        const clienteSecs = sorted.reduce((a, b) => a + parseTempo(b.tempoTotal), 0);
        const clienteValor = sorted.reduce((a, b) => a + calcValor(b), 0);
        totalGeralSecs += clienteSecs;
        totalGeralValor += clienteValor;

        const advLinhas = Array.from(porAdv.entries()).map(([abrev, d]) =>
          `<tr><td>${abrev}</td><td>${d.nome}</td><td style="text-align:right">${fmtTempo(d.secs)}</td><td style="text-align:right">${fmtValor(d.valor)}</td></tr>`
        ).join("");

        return `
          <div class="cliente-section">
            <div class="cliente-header">Cliente: ${nome}</div>
            <div class="cliente-setor">Setor: ${setor}</div>
            <table>
              <thead><tr>
                <th>Data</th><th>Executor</th>${hasJuridico ? "<th>Processo</th>" : ""}<th>Tarefa</th>
                <th class="num">R$/H</th><th class="num">Tempo</th><th class="num">Valor</th>
              </tr></thead>
              <tbody>${linhas}</tbody>
            </table>
            <table class="adv-table">
              <thead><tr><th>Executor</th><th>Nome</th><th class="num">Tempo</th><th class="num">Valor R$</th></tr></thead>
              <tbody>
                ${advLinhas}
                <tr class="adv-total"><td colspan="2"></td><td class="num">${fmtTempo(clienteSecs)}</td><td class="num bold">${fmtValor(clienteValor)}</td></tr>
              </tbody>
            </table>
          </div>`;
      }).join("");

      return `${clientesSections}
        <div class="total-geral">
          <span>Total Geral</span>
          <span>${fmtTempo(totalGeralSecs)}</span>
          <span>${fmtValor(totalGeralValor)}</span>
        </div>`;
    };

    // ── Extrato por processo: cliente → processo → registros → resumo cliente ──
    const bodyPorProcesso = () => {
      // Agrupar por cliente
      const porCliente = new Map<string, BancoHoras[]>();
      [...filtered]
        .sort((a, b) => (a.clienteNome || "").localeCompare(b.clienteNome || "", "pt-BR"))
        .forEach(b => {
          const k = b.clienteNome || "Sem cliente";
          if (!porCliente.has(k)) porCliente.set(k, []);
          porCliente.get(k)!.push(b);
        });

      let totalGeralSecs = 0;
      let totalGeralValor = 0;

      const clientesSections = Array.from(porCliente.entries()).map(([nome, itens]) => {
        // Agrupar registros do cliente por processo
        const porProcesso = new Map<string, BancoHoras[]>();
        itens.forEach(b => {
          const k = b.processo || "Sem processo";
          if (!porProcesso.has(k)) porProcesso.set(k, []);
          porProcesso.get(k)!.push(b);
        });

        // Seções de cada processo
        const processoSections = Array.from(porProcesso.entries()).map(([proc, registros]) => {
          const sorted = [...registros].sort((a, b) => ((a.inicio ?? a.data) || "").localeCompare((b.inicio ?? b.data) || ""));
          const procSecs = sorted.reduce((acc, b) => acc + parseTempo(b.tempoTotal), 0);
          const procValor = sorted.reduce((acc, b) => acc + calcValor(b), 0);
          const linhas = sorted.map(b => {
            const rph = Number(b.valorDiferenciado ?? 0);
            const valor = calcValor(b);
            const detSub = b.detalhamento
              ? `<tr><td></td><td colspan="5" class="det-sub">${b.detalhamento}</td></tr>`
              : "";
            return `<tr>
              <td>${b.advogado || b.executor || "—"}</td>
              <td>${(b.inicio ?? b.data) ? fmtDate(b.inicio ?? b.data) : "—"}</td>
              <td>${b.tarefa || "—"}</td>
              <td style="text-align:right">${rph ? fmtValor(rph) : "0,00"}</td>
              <td style="text-align:right">${b.tempoTotal || "00:00:00"}</td>
              <td style="text-align:right">${fmtValor(valor)}</td>
            </tr>${detSub}`;
          }).join("");
          return `
            <div class="processo-row">Processo ${proc}</div>
            <table>
              <thead><tr>
                <th>Executor</th><th>Data</th><th>Tarefa</th>
                <th class="num">R$/H</th><th class="num">Tempo</th><th class="num">Valor</th>
              </tr></thead>
              <tbody>
                ${linhas}
                <tr class="proc-total">
                  <td colspan="4" style="text-align:right;font-weight:700">Total do Processo</td>
                  <td style="text-align:right;font-weight:700">${fmtTempo(procSecs)}</td>
                  <td style="text-align:right;font-weight:700">${fmtValor(procValor)}</td>
                </tr>
              </tbody>
            </table>`;
        }).join("");

        // Resumo do cliente por executor
        const porExec = new Map<string, { nome: string; secs: number; valor: number }>();
        itens.forEach(b => {
          const k = b.advogado || b.executor || "—";
          if (!porExec.has(k)) porExec.set(k, { nome: b.executor || k, secs: 0, valor: 0 });
          porExec.get(k)!.secs += parseTempo(b.tempoTotal);
          porExec.get(k)!.valor += calcValor(b);
        });
        const clienteSecs = itens.reduce((a, b) => a + parseTempo(b.tempoTotal), 0);
        const clienteValor = itens.reduce((a, b) => a + calcValor(b), 0);
        totalGeralSecs += clienteSecs;
        totalGeralValor += clienteValor;

        const execLinhas = Array.from(porExec.entries()).map(([abrev, d]) =>
          `<tr><td>${abrev}</td><td>${d.nome}</td><td style="text-align:right">${fmtValor(d.valor)}</td></tr>`
        ).join("");

        return `
          <div class="cliente-section">
            <div class="cliente-header">Cliente : ${nome}</div>
            ${processoSections}
            <div class="resumo-header">Resumo do Cliente: ${nome}</div>
            <table class="adv-table">
              <thead><tr><th>Executor</th><th>Nome</th><th class="num">Valor R$</th></tr></thead>
              <tbody>
                ${execLinhas}
                <tr class="adv-total">
                  <td colspan="2"></td>
                  <td class="num bold">${fmtValor(clienteValor)}</td>
                </tr>
              </tbody>
            </table>
          </div>`;
      }).join("");

      return `${clientesSections}
        <div class="total-geral">
          <span>Total Geral</span>
          <span>${fmtTempo(totalGeralSecs)}</span>
          <span>${fmtValor(totalGeralValor)}</span>
        </div>`;
    };

    // ── Relatório por clientes: agrupado por clienteNome ──────────────────────
    const bodyPorCliente = () => {
      const map = new Map<string, BancoHoras[]>();
      [...filtered].sort((a, b) => (a.clienteNome || "").localeCompare(b.clienteNome || "", "pt-BR"))
        .forEach(b => {
          const k = b.clienteNome || "Sem cliente";
          if (!map.has(k)) map.set(k, []);
          map.get(k)!.push(b);
        });
      return Array.from(map.entries()).map(([nome, itens]) => {
        const sorted = [...itens].sort((a, b) => ((a.inicio ?? a.data) || "").localeCompare((b.inicio ?? b.data) || ""));
        return `<div class="group">
          <div class="group-header">
            <span class="group-title">${nome}</span>
            <span class="group-meta">${sorted.length} registro${sorted.length !== 1 ? "s" : ""}</span>
          </div>
          <table><thead><tr>${thBase}</tr></thead><tbody>
            ${sorted.map(tdRow).join("")}${totalRow(sorted)}
          </tbody></table>
        </div>`;
      }).join("");
    };

    // ── Relatório por grupo de clientes: busca grupo de cada cliente na API ────
    const bodyPorGrupo = async () => {
      // Monta mapa: clienteNome.lower → nome do grupo
      const grupoMap = new Map<string, string>();
      await Promise.all(gruposOpts.map(async (grupo) => {
        try {
          const res = await api.get(`/v1/pessoas?grupoId=${grupo.id}&limit=500`);
          const list = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
          (list as { nome: string }[]).forEach(p => {
            grupoMap.set(p.nome.trim().toLowerCase(), grupo.descricao);
          });
        } catch { /* ignora erro de um grupo */ }
      }));

      // Agrupa registros filtrados por grupo (lookup via grupoMap)
      const porGrupo = new Map<string, BancoHoras[]>();
      [...filtered]
        .sort((a, b) => (a.clienteNome || "").localeCompare(b.clienteNome || "", "pt-BR"))
        .forEach(b => {
          const g = grupoMap.get(b.clienteNome?.trim().toLowerCase() ?? "") || "Sem grupo";
          if (!porGrupo.has(g)) porGrupo.set(g, []);
          porGrupo.get(g)!.push(b);
        });

      if (porGrupo.size === 0) {
        return `<p style="color:#888;margin:20px 0">Nenhum registro encontrado com grupo vinculado.</p>`;
      }

      const renderClientesDoGrupo = (itensGrupo: BancoHoras[]) => {
        const porCliente = new Map<string, BancoHoras[]>();
        itensGrupo.forEach(b => {
          const k = b.clienteNome || "Sem cliente";
          if (!porCliente.has(k)) porCliente.set(k, []);
          porCliente.get(k)!.push(b);
        });

        return Array.from(porCliente.entries()).map(([nome, itens]) => {
          const sorted = [...itens].sort((a, b) => ((a.inicio ?? a.data) || "").localeCompare((b.inicio ?? b.data) || ""));
          const clienteSecs = sorted.reduce((acc, b) => acc + parseTempo(b.tempoTotal), 0);
          const clienteValor = sorted.reduce((acc, b) => acc + calcValor(b), 0);

          const linhas = sorted.map(b => {
            const valor = calcValor(b);
            const detalhes = [
              `Tarefa: ${b.tarefa || "—"}`,
              b.area ? `Área: ${b.area}` : null,
              b.setor ? `Setor: ${b.setor}` : null,
              `Executor: ${b.executor || "—"}`,
              b.processo ? `Processo: ${b.processo}` : null,
            ].filter(Boolean).join("<br/>");
            const detalhe = b.detalhamento ? `<br/><span class="det-blue">Detalhamento: ${b.detalhamento}</span>` : "";
            return `<tr>
              <td class="date-col">${(b.inicio ?? b.data) ? fmtDate(b.inicio ?? b.data) : "—"}</td>
              <td class="det-col">${detalhes}${detalhe}</td>
              <td class="num">${b.tempoTotal || "00:00:00"}</td>
              <td class="num">${fmtValor(valor)}</td>
            </tr>`;
          }).join("");

          return `
            <div class="gc-cliente">
              <div class="gc-cliente-header">Cliente: ${nome}</div>
              <table class="gc-table">
                <thead><tr><th>Data</th><th></th><th class="num">Tempo</th><th class="num">Valor</th></tr></thead>
                <tbody>
                  ${linhas}
                  <tr class="gc-total">
                    <td colspan="2" style="text-align:right;font-size:10px">Totais do cliente</td>
                    <td class="num">${fmtTempo(clienteSecs)}</td>
                    <td class="num">${fmtValor(clienteValor)}</td>
                  </tr>
                </tbody>
              </table>
            </div>`;
        }).join("");
      };

      let totalGeralSecs = 0;
      let totalGeralValor = 0;

      const gruposSections = Array.from(porGrupo.entries()).map(([nomeGrupo, itensGrupo]) => {
        const grupoSecs = itensGrupo.reduce((acc, b) => acc + parseTempo(b.tempoTotal), 0);
        const grupoValor = itensGrupo.reduce((acc, b) => acc + calcValor(b), 0);
        totalGeralSecs += grupoSecs;
        totalGeralValor += grupoValor;
        return `
          <div class="gc-grupo-section">
            <div class="gc-grupo-header">Grupo : ${nomeGrupo}</div>
            ${renderClientesDoGrupo(itensGrupo)}
            <div class="gc-total-grupo">
              <span>Total do Grupo</span>
              <span>${fmtTempo(grupoSecs)}</span>
              <span>${fmtValor(grupoValor)}</span>
            </div>
          </div>`;
      }).join("");

      return `${gruposSections}
        <div class="total-geral">
          <span>Total Geral</span>
          <span>${fmtTempo(totalGeralSecs)}</span>
          <span>${fmtValor(totalGeralValor)}</span>
        </div>`;
    };

    const titulosRelatorio: Record<TipoRelatorio, string> = {
      "Relatório por cliente": "Relatório por Cliente",
      "Relatório por processo": "Relatório por Processo",
      "Relatório por grupo de clientes": "Relatório por Grupo de Clientes",
    };

    const corpoGrupo = tipoRelatorio === "Relatório por grupo de clientes" ? await bodyPorGrupo() : "";

    const corpoMap: Record<TipoRelatorio, string> = {
      "Relatório por cliente": bodyExtrato(),
      "Relatório por processo": bodyPorProcesso(),
      "Relatório por grupo de clientes": corpoGrupo,
    };

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
      <title>${titulosRelatorio[tipoRelatorio]}</title>
      <style>${css}</style>
    </head><body>
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">${titulosRelatorio[tipoRelatorio]}</div>
      <div class="report-count">${filtered.length} registro${filtered.length !== 1 ? "s" : ""} · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      ${corpoMap[tipoRelatorio]}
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

      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Banco de Horas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <button className={btnSecondaryCls} onClick={clearFilters}>
            <Eraser size={15} /> Apagar filtro
          </button>
          <button className={btnSecondaryCls} onClick={handleImprimir}>
            <Printer size={15} /> Imprimir
          </button>
        </div>
      </div>

      {/* Painel de filtros */}
      {showFilters && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-4">

          {/* Linha 1: Período + Cliente + Processo */}
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className={labelCls}>Período de</label>
              <div className="relative">
                <DateInput
                  value={filters.periodoDE}
                  onChange={(e) => setFilter("periodoDE", e.target.value)}
                  placeholder="dd/mm/aaaa"
                  className={inputCls}
                />
                {filters.periodoDE && (
                  <button
                    type="button"
                    onClick={() => setFilter("periodoDE", "")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className={labelCls}>Até</label>
              <div className="relative">
                <DateInput
                  value={filters.periodoATE}
                  onChange={(e) => setFilter("periodoATE", e.target.value)}
                  placeholder="dd/mm/aaaa"
                  className={inputCls}
                />
                {filters.periodoATE && (
                  <button
                    type="button"
                    onClick={() => setFilter("periodoATE", "")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Cliente — autocomplete */}
            <div className="relative flex-1 min-w-[180px]">
              <label className={labelCls}>Cliente</label>
              <input
                className={inputCls}
                placeholder="Digite para buscar..."
                value={clienteInput}
                onChange={(e) => {
                  setClienteInput(e.target.value);
                  setFilter("cliente", e.target.value);
                  buscarClientes(e.target.value);
                }}
                onBlur={() => setTimeout(() => setClienteSugestoesOpen(false), 150)}
                onFocus={() => clienteSugestoes.length > 0 && setClienteSugestoesOpen(true)}
              />
              {clienteSugestoesOpen && clienteSugestoes.length > 0 && (
                <ul className="absolute z-50 left-0 right-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg mt-1 max-h-40 overflow-y-auto text-xs">
                  {clienteSugestoes.map((s) => (
                    <li
                      key={s}
                      className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-800 dark:text-gray-200"
                      onMouseDown={() => {
                        setClienteInput(s);
                        setFilter("cliente", s);
                        setClienteSugestoesOpen(false);
                      }}
                    >
                      {s}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Processo — apenas para clientes com módulo Jurídico */}
            {hasJuridico && (
              <div className="flex-1 min-w-[180px]">
                <label className={labelCls}>Processo</label>
                <input
                  className={inputCls}
                  placeholder="Digite para buscar..."
                  value={filters.processo}
                  onChange={(e) => setFilter("processo", e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Linha 2: Área, Executor, Tarefa, Grupo de Clientes */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">

            {/* Área */}
            <div>
              <label className={labelCls}>Área</label>
              <select
                className={selectCls}
                value={filters.area}
                onChange={(e) => setFilter("area", e.target.value)}
              >
                <option value="">— Selecione —</option>
                {areasOpts.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>

            {/* Executor */}
            <div>
              <label className={labelCls}>Executor</label>
              <select
                className={selectCls}
                value={filters.executor}
                onChange={(e) => setFilter("executor", e.target.value)}
              >
                <option value="">— Selecione —</option>
                {executoresOpts.map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>

            {/* Tarefa */}
            <div>
              <label className={labelCls}>Tarefa</label>
              <select
                className={selectCls}
                value={filters.tarefa}
                onChange={(e) => setFilter("tarefa", e.target.value)}
              >
                <option value="">— Selecione —</option>
                {tarefasOpts.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            {/* Grupo de Clientes */}
            <div>
              <label className={labelCls}>Grupo de Clientes</label>
              <select
                className={selectCls}
                value={filters.grupoClientes}
                onChange={(e) => setFilter("grupoClientes", e.target.value)}
              >
                <option value="">— Selecione —</option>
                {gruposOpts.map((g) => <option key={g.id} value={g.descricao}>{g.descricao}</option>)}
              </select>
            </div>
          </div>

          {/* Cobrar */}
          <div>
            <label className={labelCls}>Cobrar</label>
            <div className="flex gap-4 mt-1">
              {(["todos", "sim", "nao"] as CobrarOpcao[]).map((op) => (
                <label key={op} className={checkLabelCls}>
                  <input
                    type="radio"
                    className={radioCls}
                    name="cobrar"
                    value={op}
                    checked={filters.cobrar === op}
                    onChange={() => setFilter("cobrar", op)}
                  />
                  {op === "todos" ? "Todos" : op === "sim" ? "Sim" : "Não"}
                </label>
              ))}
            </div>
          </div>

          {/* Opções de Relatório */}
          <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Opções de Relatório</p>
            <div className="flex flex-wrap gap-4">
              {TIPOS_RELATORIO.filter(opt => opt !== "Relatório por processo" || hasJuridico).map(opt => (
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
            </div>
          </div>
        </div>
      )}

      {/* Busca rápida */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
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
                <th className={thCls}>Data</th>
                {hasJuridico && <th className={thCls}>Processo</th>}
                <th className={thCls}>Executor</th>
                <th className={thCls}>Cliente</th>
                <th className={thCls}>Tarefa</th>
                <th className={thCls}>Tempo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={hasJuridico ? 6 : 5} className="text-center py-10 text-sm text-gray-400">Carregando...</td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={hasJuridico ? 6 : 5} className="text-center py-10 text-sm text-gray-400">Nenhum registro encontrado</td>
                </tr>
              ) : (
                paginatedItems.map((b) => (
                  <tr key={b.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(b.data)}</td>
                    {hasJuridico && <td className={tdCls}>{b.processo}</td>}
                    <td className={tdCls}>{b.executor}</td>
                    <td className={tdCls}>{b.clienteNome}</td>
                    <td className={tdCls}>{b.tarefa}</td>
                    <td className={tdCls}>{b.tempoTotal}</td>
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
        <div className="fixed inset-0 bg-black/50 z-[999998] flex items-center justify-center px-4">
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
              <button onClick={() => setPreviewModal({ open: false, html: "" })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-hidden bg-gray-100 dark:bg-gray-900">
              <iframe
                ref={previewIframeRef}
                srcDoc={previewModal.html}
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
        </div>
      )}
    </div>
  );
}
