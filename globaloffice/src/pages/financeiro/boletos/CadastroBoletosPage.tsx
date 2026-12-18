/*
 * CadastroBoletosPage — Cadastro e gestão de boletos bancários.
 * Rota: /financeiro/boletos/cadastro
 */

import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { Search, X, Plus, FileText, RefreshCw, ListChecks, Download, Copy, Eraser, Printer, Trash2, Loader2, Pencil, Ban, Check, Mail, MessageCircle, MessagesSquare, Receipt, FileCheck2 } from "lucide-react";
import { isAxiosError } from "axios";
import { api, getErrorMessage } from "../../../services/api";
import {
  inputCls,
  labelCls,
  btnPrimaryCls,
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
  textareaCls,
  searchInputCls,
  maskCurrency,
  fmtDate,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { formatarMoeda as fmtCurrency } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { Janela } from "../../../components/ui/Janela";
import { AutorizacaoGerenteModal, type AutorizacaoGerente } from "./AutorizacaoGerenteModal";
import { cor } from "../../../styles/cores";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";
import { usePermission } from "../../../hooks/usePermission";

interface Boleto {
  id: string;
  dataEmissao: string;
  cliente: string;
  clienteId: number | null;
  valor: number;
  vencimento: string;
  opcao: string;
  status: string;
  nota: string;
  rps: string;
  escritorioId: number | null;
  modeloId: number | null;
  itemVenda: string;
  repeticao: number;
  instrucoes: string;
  enviarEmail: boolean;
  permiteReplicagem: boolean;
  emailAlternativo: string;
  homologacao: boolean;
}

const statusBadge = (status: string) => <EtiquetaStatus status={status} />;

type Situacao = "Todos" | "Em aberto" | "Quitados" | "Cancelados";
type EmailFiltro = "Não aplica" | "Já enviados" | "Não enviados";
type RelatorioOpcao = "Por Cliente" | "Por Vencimento" | "Por Data de geração";

const FORM_VAZIO = {
  escritorio: "", modelo: "", padraoReceitas: "", homologacao: false,
  cliente: "", clienteId: null as number | null, itemVenda: "", valor: "", vencimento: "", repeticao: "0",
  instrucoes: "", enviarEmail: false, permiteReplicagem: false, emailAlternativo: "",
};

export default function CadastroBoletosPage() {
  const pode = usePermission("boletos-cadastro");
  const [boletos, setBoletos] = useState<Boleto[]>([]);
  const [loadingBoletos, setLoadingBoletos] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const toggleSelecionado = (id: string) => {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  /** Boleto à espera da autorização do gerente (o operador alterou o valor). */
  const [aguardandoGerente, setAguardandoGerente] = useState<Record<string, unknown> | null>(null);
  const [form, setForm] = useState(FORM_VAZIO);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const loadBoletos = useCallback(async () => {
    setLoadingBoletos(true);
    try {
      const res = await api.get("/v1/financeiro/boletos");
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setBoletos(lista.map((b: any) => ({
        id: String(b.id),
        dataEmissao: b.dataEmissao,
        cliente: b.clienteNome ?? "",
        clienteId: b.pessoaId ?? null,
        valor: Number(b.valor ?? 0),
        vencimento: b.vencimento,
        opcao: b.opcao ?? "",
        status: b.status ?? "Aberto",
        nota: b.nota ?? "",
        rps: b.rps ?? "",
        escritorioId: b.escritorioId ?? null,
        modeloId: b.modeloId ?? null,
        itemVenda: b.itemVenda ?? "",
        repeticao: Number(b.repeticao ?? 0),
        instrucoes: b.instrucoes ?? "",
        enviarEmail: !!b.enviarEmail,
        permiteReplicagem: !!b.permiteReplicagem,
        emailAlternativo: b.emailAlternativo ?? "",
        homologacao: !!b.homologacao,
      })));
    } catch {
      setBoletos([]);
    } finally {
      setLoadingBoletos(false);
    }
  }, []);

  useEffect(() => { loadBoletos(); }, [loadBoletos]);

  // Filtros
  const [filtCliente, setFiltCliente] = useState("");
  const [filtEscritorio, setFiltEscritorio] = useState("");
  const [filtModelo, setFiltModelo] = useState("");
  const [vencDe, setVencDe] = useEstadoNaUrl<string>("vencDe", "");
  const [vencAte, setVencAte] = useEstadoNaUrl<string>("vencAte", "");
  const [geradoDe, setGeradoDe] = useEstadoNaUrl<string>("geradoDe", "");
  const [geradoAte, setGeradoAte] = useEstadoNaUrl<string>("geradoAte", "");
  const [situacao, setSituacao] = useState<Situacao>("Todos");
  const [emailFiltro, setEmailFiltro] = useState<EmailFiltro>("Não aplica");
  const [relatorio, setRelatorio] = useState<RelatorioOpcao>("Por Cliente");

  // Escritórios
  const [escritorios, setEscritorios] = useState<{ id: number; nome: string }[]>([]);
  useEffect(() => {
    api.get("/v1/escritorios").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setEscritorios(lista.map((e: any) => ({ id: e.id, nome: e.escritorio ?? e.nome ?? "" })));
    }).catch(() => {});
  }, []);

  // Modelos de boleto (configurações cadastradas em Configurações/Integrações → Configurar Boletos)
  const [modelos, setModelos] = useState<{ id: number; descricao: string }[]>([]);
  useEffect(() => {
    api.get("/v1/financeiro/config/boletos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setModelos(lista.map((c: any) => ({
        id: c.id,
        descricao: c.modelo || [c.numeroBanco, c.banco].filter(Boolean).join(" - ") || `Configuração #${c.id}`,
      })));
    }).catch(() => {});
  }, []);

  // Autocomplete cliente no modal
  const [modalClienteSugestoes, setModalClienteSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [modalClienteDropdown, setModalClienteDropdown] = useState(false);
  const modalClienteRef = useRef<HTMLDivElement>(null);
  const skipClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipClienteSearchRef.current) { skipClienteSearchRef.current = false; return; }
    const q = form.cliente.trim();
    if (q.length < 2) { setModalClienteSugestoes([]); setModalClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: 'true' } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setModalClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setModalClienteDropdown(true);
      } catch { setModalClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [form.cliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modalClienteRef.current && !modalClienteRef.current.contains(e.target as Node)) {
        setModalClienteDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Autocomplete item da venda (serviços) no modal
  const [todosServicos, setTodosServicos] = useState<{ id: number; codigo: string | null; descricao: string }[]>([]);
  const [itemVendaSugestoes, setItemVendaSugestoes] = useState<{ id: number; codigo: string | null; descricao: string }[]>([]);
  const [itemVendaDropdown, setItemVendaDropdown] = useState(false);
  const itemVendaRef = useRef<HTMLDivElement>(null);
  const skipItemVendaSearchRef = useRef(false);

  useEffect(() => {
    api.get("/v1/cadastros/servicos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setTodosServicos(lista.map((s: any) => ({ id: s.id, codigo: s.codigo ?? null, descricao: s.descricao })));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (skipItemVendaSearchRef.current) { skipItemVendaSearchRef.current = false; return; }
    const q = form.itemVenda.trim().toLowerCase();
    if (q.length < 2) { setItemVendaSugestoes([]); setItemVendaDropdown(false); return; }
    const filtrados = todosServicos.filter((s) =>
      (s.codigo && s.codigo.toLowerCase().includes(q)) || s.descricao.toLowerCase().includes(q)
    ).slice(0, 10);
    setItemVendaSugestoes(filtrados);
    setItemVendaDropdown(filtrados.length > 0);
  }, [form.itemVenda, todosServicos]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (itemVendaRef.current && !itemVendaRef.current.contains(e.target as Node)) {
        setItemVendaDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Modal seletor de Instruções Padronizadas
  const [instrucaoPickerOpen, setInstrucaoPickerOpen] = useState(false);
  const [instrucoesPadronizadas, setInstrucoesPadronizadas] = useState<{ id: number; descricao: string }[]>([]);
  const [instrucaoBusca, setInstrucaoBusca] = useState("");

  const handleAbrirInstrucaoPicker = async () => {
    setInstrucaoBusca("");
    setInstrucaoPickerOpen(true);
    if (instrucoesPadronizadas.length === 0) {
      try {
        const res = await api.get("/v1/tabelas/instrucoes-padronizadas");
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setInstrucoesPadronizadas(lista.map((i: any) => ({ id: i.id, descricao: i.descricao })));
      } catch { /* mantém lista vazia */ }
    }
  };

  const instrucoesFiltradas = instrucoesPadronizadas.filter((i) =>
    i.descricao.toLowerCase().includes(instrucaoBusca.toLowerCase().trim())
  );

  // Autocomplete cliente
  const [clienteSugestoes, setClienteSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [clienteDropdownAberto, setClienteDropdownAberto] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipFiltClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipFiltClienteSearchRef.current) { skipFiltClienteSearchRef.current = false; return; }
    const q = filtCliente.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdownAberto(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: 'true' } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setClienteDropdownAberto(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [filtCliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) {
        setClienteDropdownAberto(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const boletoAcaoBtn = (icon: React.ReactNode, title: string, onClick?: () => void) => (
    <button
      key={title}
      className={`${iconBtnCls} !p-1`}
      title={title}
      onClick={onClick ?? (() => showToast("success", "Funcionalidade em desenvolvimento"))}
    >
      {icon}
    </button>
  );

  // Padrões de Receita (para Ações em Massa)
  const [padroesReceita, setPadroesReceita] = useState<{ id: number; titulo: string }[]>([]);
  useEffect(() => {
    api.get("/v1/financeiro/padrao-receitas").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setPadroesReceita(lista.map((p: any) => ({ id: p.id, titulo: p.titulo ?? p.descricao ?? p.nome ?? "" })));
    }).catch(() => {});
  }, []);

  // Modal Ações em Massa
  const [acoesMassaOpen, setAcoesMassaOpen] = useState(false);
  const [acaoSelecionada, setAcaoSelecionada] = useState("");
  const [acaoVencimento, setAcaoVencimento] = useState("");
  const [acaoReajuste, setAcaoReajuste] = useState("");
  const [acaoPadraoReceita, setAcaoPadraoReceita] = useState("");
  const [acaoVolume, setAcaoVolume] = useState<"todos" | "marcados">("todos");

  const ACOES_MASSA = [
    { key: "padrao-receita", label: "Alterar padrão de receita" },
    { key: "vencimento", label: "Alterar vencimento" },
    { key: "cancelar", label: "Cancelar boletos" },
    { key: "email", label: "Enviar por eMail" },
    { key: "whatsapp", label: "Enviar por Whatsapp" },
    { key: "excluir", label: "Excluir boletos" },
    { key: "remessa", label: "Gerar arquivo remessa" },
    { key: "fatura", label: "Gerar fatura" },
    { key: "fatura-sefaz", label: "Gerar fatura e enviar à SEFAZ" },
    { key: "mudar-fatura", label: "Mudar Fatura/Recibo" },
    { key: "quitar", label: "Quitar boletos" },
    { key: "reajustar", label: "Reajustar valores" },
  ];

  const handleAcoesMassaConfirmar = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setAcoesMassaOpen(false);
    setAcaoSelecionada(""); setAcaoVencimento(""); setAcaoReajuste(""); setAcaoPadraoReceita(""); setAcaoVolume("todos");
  };

  // Modal Download
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadForm, setDownloadForm] = useState({ geradoDe: "", geradoAte: "", vencDe: "", vencAte: "" });

  const handleDownloadConfirmar = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setDownloadOpen(false);
    setDownloadForm({ geradoDe: "", geradoAte: "", vencDe: "", vencAte: "" });
  };

  // Modal Replicar
  const [replicarOpen, setReplicarOpen] = useState(false);
  const [replicarForm, setReplicarForm] = useState({
    periodo: "",
    numRepeticoes: "1",
    valorOperador: "=",
    valorNovo: "",
    incluirCompetencia: false,
    volume: "todos" as "todos" | "marcados",
  });

  const handleReplicarConfirmar = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setReplicarOpen(false);
  };

  // Bloqueia rolagem do fundo quando qualquer modal está aberto
  useEffect(() => {
    const anyOpen = modalOpen || replicarOpen || downloadOpen || instrucaoPickerOpen || acoesMassaOpen;
    document.body.style.overflow = anyOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [modalOpen, replicarOpen, downloadOpen, instrucaoPickerOpen, acoesMassaOpen]);

  const handleApagarFiltro = () => {
    setFiltCliente(""); setFiltEscritorio(""); setFiltModelo(""); setClienteSugestoes([]); setClienteDropdownAberto(false);
    setVencDe(""); setVencAte(""); setGeradoDe(""); setGeradoAte("");
    setSituacao("Todos"); setEmailFiltro("Não aplica"); setRelatorio("Por Cliente");
    setBusca("");
  };

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    return boletos.filter((b) => {
      if (filtCliente && !b.cliente.toLowerCase().includes(filtCliente.toLowerCase())) return false;
      if (filtEscritorio && b.escritorioId !== Number(filtEscritorio)) return false;
      if (filtModelo && b.modeloId !== Number(filtModelo)) return false;
      if (vencDe && (!b.vencimento || b.vencimento < vencDe)) return false;
      if (vencAte && (!b.vencimento || b.vencimento > vencAte)) return false;
      if (geradoDe && (!b.dataEmissao || b.dataEmissao < geradoDe)) return false;
      if (geradoAte && (!b.dataEmissao || b.dataEmissao > geradoAte)) return false;
      if (emailFiltro !== "Não aplica") {
        const jaEnviado = !!b.enviarEmail;
        if (emailFiltro === "Já enviados" && !jaEnviado) return false;
        if (emailFiltro === "Não enviados" && jaEnviado) return false;
      }
      if (situacao !== "Todos") {
        const map: Record<Situacao, string> = { "Todos": "", "Em aberto": "Aberto", "Quitados": "Pago", "Cancelados": "Cancelado" };
        if (b.status !== map[situacao]) return false;
      }
      if (!q) return true;
      return [b.id, b.cliente, b.status, b.opcao, b.nota, b.rps, fmtDate(b.vencimento), fmtDate(b.dataEmissao)].join(" ").toLowerCase().includes(q);
    });
  }, [boletos, busca, filtCliente, filtEscritorio, filtModelo, vencDe, vencAte, geradoDe, geradoAte, emailFiltro, situacao]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const handleImprimir = () => {
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

    const ordenados = [...filtered].sort((a, b) => {
      if (relatorio === "Por Cliente") return a.cliente.localeCompare(b.cliente);
      if (relatorio === "Por Vencimento") return (a.vencimento || "").localeCompare(b.vencimento || "");
      return (a.dataEmissao || "").localeCompare(b.dataEmissao || "");
    });

    const filtrosAtivos: string[] = [];
    if (filtCliente) filtrosAtivos.push(`Cliente: ${filtCliente}`);
    if (filtEscritorio) filtrosAtivos.push(`Escritório: ${escritorios.find((e) => String(e.id) === filtEscritorio)?.nome ?? filtEscritorio}`);
    if (filtModelo) filtrosAtivos.push(`Modelo: ${modelos.find((m) => String(m.id) === filtModelo)?.descricao ?? filtModelo}`);
    if (vencDe || vencAte) filtrosAtivos.push(`Vencimento: ${vencDe ? fmtDate(vencDe) : "início"} até ${vencAte ? fmtDate(vencAte) : "hoje"}`);
    if (geradoDe || geradoAte) filtrosAtivos.push(`Gerados: ${geradoDe ? fmtDate(geradoDe) : "início"} até ${geradoAte ? fmtDate(geradoAte) : "hoje"}`);
    if (situacao !== "Todos") filtrosAtivos.push(`Situação: ${situacao}`);
    if (emailFiltro !== "Não aplica") filtrosAtivos.push(`Enviado por e-mail: ${emailFiltro}`);
    if (busca) filtrosAtivos.push(`Busca: "${busca}"`);
    const filtrosHtml = filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`
      : "";

    // Agrupa os boletos pelo mesmo critério da ordenação: um destaque
    // (cliente / vencimento / data de geração) e, abaixo, os boletos dele.
    const chaveGrupo = (b: Boleto) =>
      relatorio === "Por Cliente" ? (b.cliente || "Sem cliente")
      : relatorio === "Por Vencimento" ? fmtDate(b.vencimento)
      : fmtDate(b.dataEmissao);

    const grupos: { titulo: string; boletos: Boleto[] }[] = [];
    for (const b of ordenados) {
      const titulo = chaveGrupo(b);
      const ultimo = grupos[grupos.length - 1];
      if (ultimo && ultimo.titulo === titulo) ultimo.boletos.push(b);
      else grupos.push({ titulo, boletos: [b] });
    }

    type Coluna = { label: string; get: (b: Boleto) => string };
    const colStatus: Coluna = { label: "Status", get: (b) => `<span class="status status-${b.status.toLowerCase()}">${b.status}</span>` };
    const colValor: Coluna = { label: "Valor", get: (b) => fmtCurrency(b.valor) };
    const colNota: Coluna = { label: "Nota", get: (b) => b.nota || "—" };
    const colRps: Coluna = { label: "RPS", get: (b) => b.rps || "—" };
    const colDataEmissao: Coluna = { label: "Data Emissão", get: (b) => fmtDate(b.dataEmissao) };
    const colCliente: Coluna = { label: "Cliente", get: (b) => b.cliente || "—" };
    const colVencimento: Coluna = { label: "Vencimento", get: (b) => fmtDate(b.vencimento) };

    const colunas: Coluna[] =
      relatorio === "Por Cliente" ? [colDataEmissao, colValor, colVencimento, colStatus, colNota, colRps]
      : relatorio === "Por Vencimento" ? [colDataEmissao, colCliente, colValor, colStatus, colNota, colRps]
      : [colCliente, colValor, colVencimento, colStatus, colNota, colRps];

    const gruposHtml = grupos.map((g) => `
      <div class="grupo">
        <div class="grupo-titulo">${g.titulo}</div>
        <table><thead><tr>${colunas.map((c) => `<th>${c.label}</th>`).join("")}</tr></thead>
        <tbody>${g.boletos.map((b) => `<tr>${colunas.map((c) => `<td>${c.get(b)}</td>`).join("")}</tr>`).join("")}</tbody></table>
      </div>`).join("");

    const cssBase = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:6px}.report-count{font-size:13px;color:#555}
.filtros{background:${cor.brand25};border:1px solid ${cor.brand200};border-radius:4px;padding:6px 10px;margin-bottom:14px;font-size:10px;color:${cor.gray700}}
.grupo{margin-bottom:16px;break-inside:avoid}
.grupo-titulo{font-size:13px;font-weight:800;color:${cor.brand600};background:${cor.brand50};border:1px solid ${cor.brand200};padding:6px 10px;border-radius:4px;margin-bottom:6px}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.status{font-weight:bold}.status-aberto{color:${cor.warning700}}.status-pago{color:${cor.success700}}.status-cancelado{color:${cor.error700}}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}}`;

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
      <title>Boletos</title>
      <style>${cssBase}</style>
    </head><body>
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Boletos — ${relatorio}</div>
      <div class="report-count">Total: ${ordenados.length} registro(s) · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      ${gruposHtml}
      <div class="footer">GlobalOffice · Gerado em ${now}</div>
    </body></html>`;

    setPreviewModal({ open: true, html });
  };

  const handleImprimirDaPrevia = () => {
    previewIframeRef.current?.contentWindow?.print();
  };

  const openNew = () => {
    setEditingId(null);
    setForm(FORM_VAZIO);
    setModalOpen(true);
  };

  const openEdit = (b: Boleto) => {
    setEditingId(b.id);
    skipClienteSearchRef.current = true;
    skipItemVendaSearchRef.current = true;
    setModalClienteSugestoes([]);
    setModalClienteDropdown(false);
    setItemVendaSugestoes([]);
    setItemVendaDropdown(false);
    setForm({
      escritorio: b.escritorioId ? String(b.escritorioId) : "",
      modelo: b.modeloId ? String(b.modeloId) : "",
      padraoReceitas: "",
      homologacao: b.homologacao,
      cliente: b.cliente,
      clienteId: b.clienteId,
      itemVenda: b.itemVenda,
      valor: b.valor ? maskCurrency(String(Math.round(b.valor * 100))) : "",
      vencimento: b.vencimento ?? "",
      repeticao: String(b.repeticao ?? 0),
      instrucoes: b.instrucoes,
      enviarEmail: b.enviarEmail,
      permiteReplicagem: b.permiteReplicagem,
      emailAlternativo: b.emailAlternativo,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const valorNumerico = parseFloat(form.valor.replace(/[^\d,]/g, "").replace(",", ".")) || 0;
    const payload = {
      escritorioId: form.escritorio ? Number(form.escritorio) : null,
      modeloId: form.modelo ? Number(form.modelo) : null,
      pessoaId: form.clienteId,
      clienteNome: form.cliente.trim() || null,
      itemVenda: form.itemVenda.trim() || null,
      valor: valorNumerico,
      vencimento: form.vencimento || null,
      repeticao: Number(form.repeticao) || 0,
      instrucoes: form.instrucoes.trim() || null,
      enviarEmail: form.enviarEmail,
      permiteReplicagem: form.permiteReplicagem,
      emailAlternativo: form.emailAlternativo.trim() || null,
      homologacao: form.homologacao,
    };
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/v1/financeiro/boletos/${editingId}`, payload);
        gravado("Boleto atualizado com sucesso!");
      } else {
        await api.post("/v1/financeiro/boletos", payload);
        gravado("Boleto cadastrado com sucesso!");
      }
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 428) setAguardandoGerente(payload);
      else showToast("error", "Erro ao gravar boleto. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const gravado = (mensagem: string) => {
    showToast("success", mensagem);
    setForm(FORM_VAZIO);
    setEditingId(null);
    setModalOpen(false);
    loadBoletos();
  };

  /** Grava de novo com o login e a senha do gerente; devolve a mensagem de erro, se houver. */
  const gravarComAutorizacao = async (autorizacao: AutorizacaoGerente) => {
    try {
      await api.put(`/v1/financeiro/boletos/${editingId}`, { ...aguardandoGerente, autorizacao });
      setAguardandoGerente(null);
      gravado("Boleto atualizado com a autorização do gerente.");
      return null;
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      return status === 403 || status === 429 ? getErrorMessage(err) : "Erro ao gravar boleto. Tente novamente.";
    }
  };

  const handleCancel = () => {
    setForm(FORM_VAZIO);
    setEditingId(null);
    setModalOpen(false);
  };

  const handleDelete = (b: Boleto) => {
    askConfirm({
      message: `Excluir o boleto de "${b.cliente || "cliente sem nome"}" no valor de ${fmtCurrency(b.valor)}?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/financeiro/boletos/${b.id}`);
            showToast("success", "Boleto excluído com sucesso!");
            loadBoletos();
          } catch {
            showToast("error", "Erro ao excluir boleto. Tente novamente.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      {aguardandoGerente && (
        <AutorizacaoGerenteModal autorizar={gravarComAutorizacao} aoFechar={() => setAguardandoGerente(null)} />
      )}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="shrink-0">
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Boletos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <button className={btnSecondaryCls} onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}>
            <RefreshCw size={13} /> Atualizar Status API
          </button>
          <button className={btnSecondaryCls} onClick={() => setAcoesMassaOpen(true)}>
            <ListChecks size={13} /> Ações em Massa
          </button>
          <button className={btnSecondaryCls} onClick={() => setDownloadOpen(true)}>
            <Download size={13} /> Download
          </button>
          <button className={btnSecondaryCls} onClick={() => setReplicarOpen(true)}>
            <Copy size={13} /> Replicar
          </button>
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={13} /> Apagar Filtros
          </button>
          <button className={btnSecondaryCls} onClick={handleImprimir}>
            <Printer size={13} /> Imprimir
          </button>
          {pode.canCreate && <button className={btnPrimaryCls} onClick={openNew}>
            <Plus size={16} /> Novo
          </button>}
        </div>
      </div>

      {/* Filter panel */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-4">
        {/* Row 1: Cliente, Escritório, Modelo */}
        <div className="flex gap-4 items-end">
          <div ref={clienteRef} className="relative flex-1">
            <label htmlFor="cadastro-boletos-cliente" className={labelCls}>Cliente</label>
            <input id="cadastro-boletos-cliente"
              type="text"
              className={inputCls}
              placeholder="Pesquisar cliente..."
              value={filtCliente}
              onChange={(e) => { setFiltCliente(e.target.value); setClienteDropdownAberto(true); }}
              onFocus={() => clienteSugestoes.length > 0 && setClienteDropdownAberto(true)}
              autoComplete="off"
            />
            {clienteDropdownAberto && clienteSugestoes.length > 0 && (
              <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                {clienteSugestoes.map((c) => (
                  <li
                    key={c.id}
                    className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                    onMouseDown={() => { skipFiltClienteSearchRef.current = true; setFiltCliente(c.nome); setClienteSugestoes([]); setClienteDropdownAberto(false); }}
                  >
                    {c.nome}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex flex-col shrink-0">
            <label htmlFor="cadastro-boletos-escritorio" className={labelCls}>Escritório</label>
            <select id="cadastro-boletos-escritorio"
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 max-w-[294px] w-[294px]"
              value={filtEscritorio}
              onChange={(e) => setFiltEscritorio(e.target.value)}
            >
              <option value="">-- Selecione --</option>
              {escritorios.map((e) => (
                <option key={e.id} value={String(e.id)}>{e.nome}</option>
              ))}
            </select>
          </div>
          <div className="shrink-0">
            <label htmlFor="cadastro-boletos-modelo" className={labelCls}>Modelo</label>
            <select id="cadastro-boletos-modelo"
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 max-w-[294px] w-[294px]"
              value={filtModelo}
              onChange={(e) => setFiltModelo(e.target.value)}
            >
              <option value="">-- Selecione --</option>
              {modelos.map((m) => (
                <option key={m.id} value={String(m.id)}>{m.descricao}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Vencimento entre, Gerados entre */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={`${labelCls} block mb-2`}>Vencimento entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={vencDe} onChange={(e) => setVencDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={vencAte} onChange={(e) => setVencAte(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Gerados entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={geradoDe} onChange={(e) => setGeradoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={geradoAte} onChange={(e) => setGeradoAte(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Row 3: Situação, Enviado por email, Opções de relatório */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={`${labelCls} block mb-2`}>Situação</label>
            <div className="flex flex-wrap gap-3">
              {(["Todos", "Em aberto", "Quitados", "Cancelados"] as Situacao[]).map((s) => (
                <label key={s} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input type="radio" name="situacao" value={s} checked={situacao === s} onChange={() => setSituacao(s)} className="accent-blue-600" />
                  {s}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Enviado por email</label>
            <div className="flex flex-wrap gap-3">
              {(["Não aplica", "Já enviados", "Não enviados"] as EmailFiltro[]).map((e) => (
                <label key={e} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input type="radio" name="emailFiltro" value={e} checked={emailFiltro === e} onChange={() => setEmailFiltro(e)} className="accent-blue-600" />
                  {e}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Opções de relatório</label>
            <div className="flex flex-wrap gap-3">
              {(["Por Cliente", "Por Vencimento", "Por Data de geração"] as RelatorioOpcao[]).map((r) => (
                <label key={r} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input type="radio" name="relatorio" value={r} checked={relatorio === r} onChange={() => setRelatorio(r)} className="accent-blue-600" />
                  {r}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar boletos..."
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

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 dark:border-white/10">
              <tr>
                <ThOrdenavel ordem={ordem} campo="dataEmissao" className={cn(`${thCls} !px-2`, "text-right")}>Data Emissão</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={`${thCls} !px-2`}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valor" className={cn(`${thCls} !px-2`, "text-right")}>Valor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="vencimento" className={cn(`${thCls} !px-2`, "text-right")}>Vencimento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="status" className={`${thCls} !px-2`}>Status</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="nota" className={`${thCls} !px-2`}>Nota</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="rps" className={`${thCls} !px-2`}>RPS</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={`${thAcoesCls} !text-center`}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loadingBoletos ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <div className="flex items-center justify-center">
                      <Loader2 className="animate-spin text-gray-400" size={28} />
                    </div>
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <FileText size={32} strokeWidth={1.5} />
                      <span className="text-sm">Nenhum registro encontrado</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((b) => (
                  <tr key={b.id} className={trRowCls}>
                    <td className={cn(`${tdCls} !px-2`, "text-right tabular-nums")}>{fmtDate(b.dataEmissao)}</td>
                    <td className={`${tdCls} !px-2`}>{b.cliente}</td>
                    <td className={cn(`${tdCls} !px-2`, "text-right tabular-nums")}>{fmtCurrency(b.valor)}</td>
                    <td className={cn(`${tdCls} !px-2`, "text-right tabular-nums")}>{fmtDate(b.vencimento)}</td>
                    <td className={`${tdCls} !px-2`}>{statusBadge(b.status)}</td>
                    <td className={`${tdCls} !px-2`}>{b.nota || "—"}</td>
                    <td className={`${tdCls} !px-2`}>{b.rps || "—"}</td>
                    <td className={tdIdCls}><IdBadge id={b.id} /></td>
                    <td className={`${tdAcoesCls} !px-1`}>
                      <div className="flex flex-nowrap items-center justify-center gap-0.5 w-fit mx-auto">
                        {boletoAcaoBtn(<Pencil size={13} />, "Editar", () => openEdit(b))}
                        {boletoAcaoBtn(<Ban size={13} />, "Cancelar")}
                        {boletoAcaoBtn(<Check size={13} />, "Quitar")}
                        {boletoAcaoBtn(<Mail size={13} />, "Enviar Por Email")}
                        {boletoAcaoBtn(<MessageCircle size={13} />, "Enviar por Whatsapp")}
                        {boletoAcaoBtn(<MessagesSquare size={13} />, "Abrir Conversa Pelo Whatsapp")}
                        {boletoAcaoBtn(<Printer size={13} />, "Imprimir")}
                        {boletoAcaoBtn(<Receipt size={13} />, "Gerar Fatura")}
                        {boletoAcaoBtn(<FileCheck2 size={13} />, "Gerar Fatura e enviar a SEFAZ")}
                        {boletoAcaoBtn(<Trash2 size={13} />, "Excluir", () => handleDelete(b))}
                        <label className={`${iconBtnCls} !p-1 flex items-center justify-center cursor-pointer`} title="Selecionar">
                          <input
                            type="checkbox"
                            checked={selecionados.has(b.id)}
                            onChange={() => toggleSelecionado(b.id)}
                            className="w-3.5 h-3.5 accent-blue-600"
                          />
                        </label>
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

      {/* Form Modal */}
      {modalOpen && (
        <Janela aoFechar={handleCancel} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingId ? "Editar Boleto" : "Novo Boleto"}</h2>
              <button aria-label="Fechar"
                onClick={handleCancel}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">

              {/* Linha 1: Escritório, Modelo, Padrão de Receitas, Homologação */}
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="cadastro-boletos-escritorio-2" className={labelCls}>Escritório</label>
                  <select id="cadastro-boletos-escritorio-2" className={`${inputCls} !w-[185px]`} value={form.escritorio} onChange={(e) => setForm({ ...form, escritorio: e.target.value })}>
                    <option value="">-- Selecione --</option>
                    {escritorios.map((e) => <option key={e.id} value={String(e.id)}>{e.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="cadastro-boletos-modelo-2" className={labelCls}>Modelo</label>
                  <select id="cadastro-boletos-modelo-2" className={`${inputCls} !w-[185px]`} value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })}>
                    <option value="">-- Selecione --</option>
                    {modelos.map((m) => <option key={m.id} value={String(m.id)}>{m.descricao}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="cadastro-boletos-padrao-de-receitas" className={labelCls}>Padrão de Receitas</label>
                  <select id="cadastro-boletos-padrao-de-receitas" className={`${inputCls} !w-[185px]`} value={form.padraoReceitas} onChange={(e) => setForm({ ...form, padraoReceitas: e.target.value })}>
                    <option value="">-- Selecione --</option>
                    {padroesReceita.map((p) => (
                      <option key={p.id} value={String(p.id)}>{p.titulo}</option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 cursor-pointer pb-1.5">
                  <input type="checkbox" checked={form.homologacao} onChange={(e) => setForm({ ...form, homologacao: e.target.checked })} className="w-3.5 h-3.5 accent-blue-600" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">Homologação</span>
                </label>
              </div>

              {/* Cliente */}
              <div ref={modalClienteRef} className="relative">
                <label htmlFor="cadastro-boletos-cliente-2" className={labelCls}>Cliente</label>
                <input id="cadastro-boletos-cliente-2"
                  type="text"
                  className={inputCls}
                  placeholder="Digite o nome do cliente..."
                  value={form.cliente}
                  onChange={(e) => { setForm({ ...form, cliente: e.target.value, clienteId: null }); setModalClienteDropdown(true); }}
                  onFocus={() => modalClienteSugestoes.length > 0 && setModalClienteDropdown(true)}
                  autoComplete="off"
                />
                {modalClienteDropdown && modalClienteSugestoes.length > 0 && (
                  <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                    {modalClienteSugestoes.map((c) => (
                      <li
                        key={c.id}
                        className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                        onMouseDown={() => { skipClienteSearchRef.current = true; setForm((f) => ({ ...f, cliente: c.nome, clienteId: c.id })); setModalClienteSugestoes([]); setModalClienteDropdown(false); }}
                      >
                        {c.nome}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Item da Venda */}
              <div ref={itemVendaRef} className="relative">
                <label htmlFor="cadastro-boletos-item-da-venda" className={labelCls}>Item da Venda <span className="normal-case font-normal text-gray-400">(Gerar fatura)</span></label>
                <input id="cadastro-boletos-item-da-venda"
                  type="text"
                  className={inputCls}
                  placeholder="Informe parte do Código ou Descrição para pesquisar o item..."
                  value={form.itemVenda}
                  onChange={(e) => { setForm({ ...form, itemVenda: e.target.value }); setItemVendaDropdown(true); }}
                  onFocus={() => itemVendaSugestoes.length > 0 && setItemVendaDropdown(true)}
                  autoComplete="off"
                />
                {itemVendaDropdown && itemVendaSugestoes.length > 0 && (
                  <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                    {itemVendaSugestoes.map((s) => (
                      <li
                        key={s.id}
                        className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                        onMouseDown={() => { skipItemVendaSearchRef.current = true; setForm((f) => ({ ...f, itemVenda: s.codigo ? `${s.codigo} - ${s.descricao}` : s.descricao })); setItemVendaSugestoes([]); setItemVendaDropdown(false); }}
                      >
                        {s.codigo && <span className="font-medium text-gray-500 dark:text-gray-400 mr-1">[{s.codigo}]</span>}
                        {s.descricao}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Valor, Vencimento, Repetição */}
              <div className="flex gap-4 items-end">
                <div className="w-36">
                  <label htmlFor="cadastro-boletos-valor" className={labelCls}>Valor</label>
                  <input id="cadastro-boletos-valor"
                    type="text"
                    className={inputCls}
                    value={form.valor}
                    onChange={(e) => setForm({ ...form, valor: maskCurrency(e.target.value) })}
                    placeholder="R$ 0,00"
                  />
                </div>
                <div>
                  <label htmlFor="cadastro-boletos-vencimento" className={labelCls}>Vencimento</label>
                  <DateInput id="cadastro-boletos-vencimento" value={form.vencimento} onChange={(e) => setForm({ ...form, vencimento: e.target.value })} />
                </div>
                <div className="w-20">
                  <label htmlFor="cadastro-boletos-repeticao" className={labelCls}>Repetição</label>
                  <input id="cadastro-boletos-repeticao"
                    type="text"
                    className={inputCls}
                    value={form.repeticao}
                    onChange={(e) => setForm({ ...form, repeticao: e.target.value })}
                  />
                </div>
              </div>

              {/* Instruções individuais */}
              <div>
                <label className={labelCls}>Instruções individuais</label>
                <div className="flex gap-1">
                  <textarea
                    className={textareaCls}
                    placeholder="Instruções para o boleto..."
                    value={form.instrucoes}
                    onChange={(e) => setForm({ ...form, instrucoes: e.target.value })}
                  />
                  <button className={`${iconBtnCls} self-end`} title="Pesquisar instrução" onClick={handleAbrirInstrucaoPicker}><Search size={13} /></button>
                </div>
              </div>

              {/* Checkboxes */}
              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.enviarEmail} onChange={(e) => setForm({ ...form, enviarEmail: e.target.checked })} className="w-3.5 h-3.5 accent-blue-600" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">Enviar por e-mail</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.permiteReplicagem} onChange={(e) => setForm({ ...form, permiteReplicagem: e.target.checked })} className="w-3.5 h-3.5 accent-blue-600" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">Permite replicagem</span>
                </label>
              </div>

              {/* E-mail alternativo */}
              <div>
                <label htmlFor="cadastro-boletos-e-mail-alternativo" className={labelCls}>E-mail alternativo</label>
                <input id="cadastro-boletos-e-mail-alternativo"
                  type="email"
                  className={inputCls}
                  placeholder="email@exemplo.com.br"
                  value={form.emailAlternativo}
                  onChange={(e) => setForm({ ...form, emailAlternativo: e.target.value })}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={handleCancel}>
                Cancelar
              </button>
              {(editingId ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {/* Modal Ações em Massa */}
      {acoesMassaOpen && (
        <Janela aoFechar={() => setAcoesMassaOpen(false)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-lg`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Ações em Massa</h2>
              <button aria-label="Fechar" onClick={() => setAcoesMassaOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Selecione as ações desejadas e clique em confirmar para ativar as ações em massa.
              </p>

              <div className="space-y-2">
                {ACOES_MASSA.map((acao) => (
                  <label key={acao.key} className="flex items-center gap-3 cursor-pointer py-1">
                    <input
                      type="radio"
                      name="acaoMassa"
                      value={acao.key}
                      checked={acaoSelecionada === acao.key}
                      onChange={() => setAcaoSelecionada(acao.key)}
                      className="accent-blue-600 w-3.5 h-3.5 shrink-0"
                    />
                    <span className="text-xs text-gray-700 dark:text-gray-300">{acao.label}</span>
                    {acao.key === "padrao-receita" && (
                      <select className={`${inputCls} !w-48`} value={acaoPadraoReceita} onChange={(e) => setAcaoPadraoReceita(e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {padroesReceita.map((p) => (
                          <option key={p.id} value={String(p.id)}>{p.titulo}</option>
                        ))}
                      </select>
                    )}
                    {acao.key === "vencimento" && (
                      <DateInput value={acaoVencimento} onChange={(e) => setAcaoVencimento(e.target.value)} />
                    )}
                    {acao.key === "reajustar" && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          className={`${inputCls} !w-20`}
                          value={acaoReajuste}
                          onChange={(e) => setAcaoReajuste(e.target.value.replace(/[^\d.,]/g, ""))}
                          placeholder="0,00"
                        />
                        <span className="text-xs text-gray-500">%</span>
                      </div>
                    )}
                  </label>
                ))}
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                <label className={`${labelCls} block mb-2`}>Volume para ações</label>
                <div className="flex gap-8">
                  {(["todos", "marcados"] as const).map((v) => (
                    <label key={v} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                      <input
                        type="radio"
                        name="acaoVolumeMassa"
                        value={v}
                        checked={acaoVolume === v}
                        onChange={() => setAcaoVolume(v)}
                        className="accent-blue-600"
                      />
                      {v === "todos" ? "Todos os boletos" : "Só os marcados"}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setAcoesMassaOpen(false)}>Cancelar</button>
              {pode.canEdit && <button className={btnPrimaryCls} onClick={handleAcoesMassaConfirmar} disabled={!acaoSelecionada}>
                Confirmar Ações em Massa
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {/* Modal Download */}
      {downloadOpen && (
        <Janela aoFechar={() => setDownloadOpen(false)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-md`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Download de Boletos</h2>
              <button aria-label="Fechar" onClick={() => setDownloadOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label className={`${labelCls} block mb-2`}>Boletos gerados entre</label>
                <div className="flex items-center gap-3">
                  <DateInput value={downloadForm.geradoDe} onChange={(e) => setDownloadForm({ ...downloadForm, geradoDe: e.target.value })} />
                  <span className="text-sm text-gray-500 dark:text-gray-400">e</span>
                  <DateInput value={downloadForm.geradoAte} onChange={(e) => setDownloadForm({ ...downloadForm, geradoAte: e.target.value })} />
                </div>
              </div>

              <div>
                <label className={`${labelCls} block mb-2`}>Boletos com vencimento entre</label>
                <div className="flex items-center gap-3">
                  <DateInput value={downloadForm.vencDe} onChange={(e) => setDownloadForm({ ...downloadForm, vencDe: e.target.value })} />
                  <span className="text-sm text-gray-500 dark:text-gray-400">e</span>
                  <DateInput value={downloadForm.vencAte} onChange={(e) => setDownloadForm({ ...downloadForm, vencAte: e.target.value })} />
                </div>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setDownloadOpen(false)}>Cancelar</button>
              <button className={btnPrimaryCls} onClick={handleDownloadConfirmar}>Download</button>
            </div>
          </div>
        </Janela>
      )}

      {/* Modal Replicar */}
      {replicarOpen && (
        <Janela aoFechar={() => setReplicarOpen(false)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-md`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Replicar Boletos</h2>
              <button aria-label="Fechar" onClick={() => setReplicarOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Texto explicativo */}
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                Serão replicados todos os boletos marcados com a opção{" "}
                <span className="font-semibold text-brand-600 dark:text-brand-400 italic">Permite replicagem</span>{" "}
                para o período informado abaixo.
              </p>

              {/* Boletos com vencimento no período */}
              <div>
                <label htmlFor="cadastro-boletos-boletos-com-vencimento-no-peri" className={labelCls}>Boletos com vencimento no período</label>
                <DateInput id="cadastro-boletos-boletos-com-vencimento-no-peri"
                  value={replicarForm.periodo}
                  onChange={(e) => setReplicarForm({ ...replicarForm, periodo: e.target.value })}
                />
              </div>

              {/* Número de repetições */}
              <div>
                <label htmlFor="cadastro-boletos-numero-de-repeticoes" className={labelCls}>Número de repetições</label>
                <input id="cadastro-boletos-numero-de-repeticoes"
                  type="text"
                  className={`${inputCls} !w-24`}
                  value={replicarForm.numRepeticoes}
                  onChange={(e) => setReplicarForm({ ...replicarForm, numRepeticoes: e.target.value })}
                />
              </div>

              {/* Valor dos novos boletos */}
              <div>
                <label className={labelCls}>Valor dos novos boletos</label>
                <div className="flex items-center gap-2">
                  <select
                    className={`${inputCls} !w-20`}
                    value={replicarForm.valorOperador}
                    onChange={(e) => setReplicarForm({ ...replicarForm, valorOperador: e.target.value })}
                  >
                    <option value="=">=</option>
                    <option value="+">+</option>
                    <option value="-">-</option>
                    <option value="*">×</option>
                  </select>
                  <input
                    type="text"
                    className={`${inputCls} !w-32`}
                    placeholder="R$ 0,00"
                    value={replicarForm.valorNovo}
                    onChange={(e) => setReplicarForm({ ...replicarForm, valorNovo: maskCurrency(e.target.value) })}
                  />
                </div>
              </div>

              {/* Checkbox */}
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replicarForm.incluirCompetencia}
                  onChange={(e) => setReplicarForm({ ...replicarForm, incluirCompetencia: e.target.checked })}
                  className="w-3.5 h-3.5 accent-blue-600"
                />
                <span className="text-xs text-gray-700 dark:text-gray-300">Incluir competência das observações</span>
              </label>

              {/* Volume para ações */}
              <div>
                <label className={`${labelCls} block mb-2`}>Volume para ações</label>
                <div className="flex gap-6">
                  {(["todos", "marcados"] as const).map((v) => (
                    <label key={v} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                      <input
                        type="radio"
                        name="replicarVolume"
                        value={v}
                        checked={replicarForm.volume === v}
                        onChange={() => setReplicarForm({ ...replicarForm, volume: v })}
                        className="accent-blue-600"
                      />
                      {v === "todos" ? "Todos os boletos" : "Só os marcados"}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setReplicarOpen(false)}>Cancelar</button>
              <button className={btnPrimaryCls} onClick={handleReplicarConfirmar}>Replicar</button>
            </div>
          </div>
        </Janela>
      )}

      {/* Modal seletor de Instruções Padronizadas */}
      {instrucaoPickerOpen && (
        <Janela aoFechar={() => setInstrucaoPickerOpen(false)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-lg`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Instruções Padronizadas</h2>
              <button aria-label="Fechar" onClick={() => setInstrucaoPickerOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Pesquisar instrução..."
                  value={instrucaoBusca}
                  onChange={(e) => setInstrucaoBusca(e.target.value)}
                  className={`${searchInputCls}`}
                />
                {instrucaoBusca && (
                  <button aria-label="Limpar" onClick={() => setInstrucaoBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X size={13} />
                  </button>
                )}
              </div>
              <ul className="divide-y divide-gray-100 dark:divide-gray-700 max-h-72 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-600">
                {instrucoesFiltradas.length === 0 ? (
                  <li className="py-8 text-center text-sm text-gray-400">Nenhuma instrução encontrada</li>
                ) : (
                  instrucoesFiltradas.map((i) => (
                    <li
                      key={i.id}
                      className="px-3 py-2.5 text-xs text-gray-700 dark:text-gray-300 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 transition"
                      onClick={() => {
                        setForm((f) => ({ ...f, instrucoes: f.instrucoes ? `${f.instrucoes}\n${i.descricao}` : i.descricao }));
                        setInstrucaoPickerOpen(false);
                      }}
                    >
                      {i.descricao}
                    </li>
                  ))
                )}
              </ul>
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
                  <p className="text-xs text-gray-500">{relatorio} · {filtered.length} registro(s)</p>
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
