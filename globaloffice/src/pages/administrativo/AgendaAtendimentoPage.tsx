/*
 * AgendaAtendimentoPage.tsx
 * CRUD de agendamentos de atendimentos.
 * Suporta filtros por executor, período, situação e cliente.
 * Permite confirmar atendimento individualmente ou em massa.
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Plus, Pencil, Trash2, Loader2, Search, X, Check, Mail, MessageCircle, MessageSquareMore, Eraser, Printer, CalendarPlus, FileText,
} from "lucide-react";
import { LinkReuniaoCampo } from "../../components/administrativo/LinkReuniaoCampo";
import { api } from "../../services/api";
import { useAuthContext } from "../../context/AuthContext";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import { DateInput } from "../../components/ui/DateInput";
import {
  inputCls, selectCls, labelCls, textareaCls, btnPrimaryCls, btnSecondaryCls,
  iconBtnCls, modalOverlayCls, modalBoxCls, modalHeaderCls,
  modalTitleCls, modalFooterCls, thCls, tdCls, trRowCls, tableCardCls,
  checkboxCls, radioCls, checkLabelCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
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
import { ComCadastroRapido } from "../../components/common/CadastroRapidoTabela";
import { comTextoNovo } from "../../components/common/cadastroRapido";

interface AgendaAtendimento {
  id: number;
  data: string;
  horaInicio: string;
  horaFim: string;
  clienteNome: string;
  assunto: string;
  executor: string;
  confirmado: boolean;
  confirmadoEm: string | null;
  confirmadoPor: string | null;
  tipoAtendimento: string;
  opcao: string;
  escritorio: string;
  notificacao: boolean;
  antecedencia: number | null;
  detalhamento: string;
  linkReuniao?: string | null;
}

interface AgendaGeralItem {
  id: number;
  data: string | null;
  horaInicio: string | null;
  horaFim: string | null;
  clienteNome: string | null;
  executor: string | null;
  compromisso: string | null;
}

const emptyForm: Omit<AgendaAtendimento, "id"> = {
  data: "",
  horaInicio: "",
  horaFim: "",
  clienteNome: "",
  assunto: "",
  executor: "",
  confirmado: false,
  confirmadoEm: null,
  confirmadoPor: null,
  tipoAtendimento: "",
  opcao: "Virtual",
  escritorio: "",
  notificacao: false,
  antecedencia: null,
  detalhamento: "",
  linkReuniao: "",
};

const AgendaAtendimentoPage: React.FC = () => {
  const pode = usePermission("agenda-atendimento");
  const [items, setItems] = useState<AgendaAtendimento[]>([]);
  const [compromissosGeral, setCompromissosGeral] = useState<AgendaGeralItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AgendaAtendimento | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [confirmadoEmHora, setConfirmadoEmHora] = useState("");
  const [saving, setSaving] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const { user } = useAuthContext();
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const [filterExecutor, setFilterExecutor] = useEstadoNaUrl<string>("executor", "");
  const [filterSetor, setFilterSetor] = useEstadoNaUrl<string>("setor", "");
  const [filterDataInicio, setFilterDataInicio] = useEstadoNaUrl<string>("dataInicio", "");
  const [filterDataFim, setFilterDataFim] = useEstadoNaUrl<string>("dataFim", "");
  const [filterSituacao, setFilterSituacao] = useEstadoNaUrl<string>("situacao", "Não atendidos");
  const [filterCliente, setFilterCliente] = useEstadoNaUrl<string>("cliente", "");
  const [filterOpcaoImpressao, setFilterOpcaoImpressao] = useEstadoNaUrl<string>("opcaoImpressao", "Relatório completo");
  const [enviandoEmailId, setEnviandoEmailId] = useState<number | null>(null);
  const [loadingWaMsgId, setLoadingWaMsgId] = useState<number | null>(null);
  const [loadingWaAbrirId, setLoadingWaAbrirId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [confirmandoMassa, setConfirmandoMassa] = useState(false);
  const [clienteSugestoes, setClienteSugestoes] = useState<string[]>([]);
  const [clienteSugestoesOpen, setClienteSugestoesOpen] = useState(false);

  // estados do formulário modal
  const [escritoriosList, setEscritoriosList] = useState<string[]>([]);
  const [tiposAtendimento, setTiposAtendimento] = useState<string[]>([]);
  const [assuntosAtendimento, setAssuntosAtendimento] = useState<string[]>([]);
  const [datasAdicionais, setDatasAdicionais] = useState<string[]>([]);
  const [modalDatasOpen, setModalDatasOpen] = useState(false);
  const [novaDataAdicional, setNovaDataAdicional] = useState("");
  const [formClienteSugestoes, setFormClienteSugestoes] = useState<string[]>([]);
  const [formClienteSugestoesOpen, setFormClienteSugestoesOpen] = useState(false);
  const [previewModal, setPreviewModal] = useState<{open: boolean; html: string}>({open: false, html: ""});
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/administrativo/agendas-atendimento");
      setItems(Array.isArray(res.data) ? res.data : res.data.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    api.get("/v1/administrativo/agenda-geral").then(res => {
      setCompromissosGeral(Array.isArray(res.data) ? res.data : res.data.data ?? []);
    }).catch(() => {});
  }, []);

  const [executores, setExecutores] = useState<string[]>([]);
  const [setores, setSetores] = useState<string[]>([]);

  useEffect(() => {
    api.get("/v1/users").then(res => {
      const inner = res.data?.data ?? res.data;
      const data: { nome: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
      setExecutores(data.map(d => d.nome).filter(Boolean).sort());
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.get("/v1/estrutura-organizacional").then(res => {
      const inner = res.data?.data ?? res.data;
      const data: { setor: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
      setSetores(data.map(d => d.setor).filter(Boolean).sort());
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.get("/v1/escritorios").then(res => {
      const inner = res.data?.data ?? res.data;
      const data: { escritorio: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
      setEscritoriosList(data.map(d => d.escritorio).filter(Boolean).sort());
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.get("/v1/tabelas/tipos-atendimento").then(res => {
      const inner = res.data?.data ?? res.data;
      const data: { descricao: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
      setTiposAtendimento(data.map(d => d.descricao).filter(Boolean).sort());
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.get("/v1/tabelas/assuntos-atendimento").then(res => {
      const inner = res.data?.data ?? res.data;
      const data: { descricao: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
      setAssuntosAtendimento(data.map(d => d.descricao).filter(Boolean).sort());
    }).catch(() => {});
  }, []);

  const horaInicioRef = useRef<HTMLInputElement>(null);
  const horaFimRef = useRef<HTMLInputElement>(null);
  const [horaInicioFocused, setHoraInicioFocused] = useState(false);
  const [horaFimFocused, setHoraFimFocused] = useState(false);

  const formClienteSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buscarClientesForm = useCallback((texto: string) => {
    if (formClienteSearchRef.current) clearTimeout(formClienteSearchRef.current);
    if (!texto.trim() || texto.length < 2) { setFormClienteSugestoes([]); setFormClienteSugestoesOpen(false); return; }
    formClienteSearchRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&limit=10&tipoCliente=true`);
        const inner = res.data?.data ?? res.data;
        const data: { nome: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
        setFormClienteSugestoes(data.map(d => d.nome).filter(Boolean));
        setFormClienteSugestoesOpen(true);
      } catch { setFormClienteSugestoes([]); }
    }, 300);
  }, []);

  const clienteSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buscarClientes = useCallback((texto: string) => {
    if (clienteSearchRef.current) clearTimeout(clienteSearchRef.current);
    if (!texto.trim() || texto.length < 2) { setClienteSugestoes([]); setClienteSugestoesOpen(false); return; }
    clienteSearchRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&limit=10&tipoCliente=true`);
        const inner = res.data?.data ?? res.data;
        const data: { nome: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
        setClienteSugestoes(data.map(d => d.nome).filter(Boolean));
        setClienteSugestoesOpen(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
  }, []);

  const filtered = useMemo(() => {
    return items
      .filter(item => {
        if (filterExecutor && item.executor !== filterExecutor) return false;
        if (filterSetor && item.escritorio !== filterSetor) return false;
        if (filterDataInicio && !filterDataFim && item.data !== filterDataInicio) return false;
        if (filterDataInicio && filterDataFim && item.data < filterDataInicio) return false;
        if (filterDataFim && item.data > filterDataFim) return false;
        if (filterSituacao === "Não atendidos" && item.confirmado) return false;
        if (filterSituacao === "Atendidos" && !item.confirmado) return false;
        if (filterCliente && !item.clienteNome.toLowerCase().includes(filterCliente.toLowerCase())) return false;
        if (busca) {
          const q = busca.toLowerCase();
          const campos = [
            item.clienteNome, item.assunto, item.executor, item.data,
            fmtDate(item.data), item.horaInicio, item.horaFim,
            item.tipoAtendimento, item.opcao, item.escritorio,
            item.confirmadoPor, item.confirmadoEm ? fmtDate(item.confirmadoEm) : "",
          ].join(" ").toLowerCase();
          if (!campos.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dateCompare = a.data.localeCompare(b.data);
        if (dateCompare !== 0) return dateCompare;
        return a.horaInicio.localeCompare(b.horaInicio);
      });
  }, [items, filterExecutor, filterSetor, filterDataInicio, filterDataFim, filterSituacao, filterCliente, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const handleImprimir = () => {
    const isCompleto = filterOpcaoImpressao === "Relatório completo";
    const now = new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

    const filtrosAtivos: string[] = [];
    if (filterExecutor) filtrosAtivos.push(`Executor: ${filterExecutor}`);
    if (filterSetor) filtrosAtivos.push(`Setor: ${filterSetor}`);
    if (filterDataInicio || filterDataFim) filtrosAtivos.push(`Período: ${filterDataInicio ? fmtDate(filterDataInicio) : "início"} até ${filterDataFim ? fmtDate(filterDataFim) : "hoje"}`);
    if (filterCliente) filtrosAtivos.push(`Cliente: ${filterCliente}`);
    if (filterSituacao !== "Todos") filtrosAtivos.push(`Situação: ${filterSituacao}`);
    if (busca) filtrosAtivos.push(`Busca: "${busca}"`);
    const filtrosHtml = filtrosAtivos.length > 0
      ? `<div class="filtros"><strong>Filtros:</strong> ${filtrosAtivos.join(" &nbsp;·&nbsp; ")}</div>`
      : "";

    // ── Relatório Completo: card por atendimento (estilo Pessoas) ──────────────
    const cardsCompleto = filtered.map((item, idx) => `
      <div class="card" style="${idx > 0 ? "page-break-before:auto" : ""}">
        <div class="card-header">
          <span class="card-title">${item.clienteNome || "—"}</span>
          <span class="badge ${item.confirmado ? "badge-ok" : "badge-pend"}">${item.confirmado ? "Confirmado" : "Pendente"}</span>
        </div>
        <h2>Agendamento</h2>
        <div class="grid">
          <div class="field"><label>Data</label><span>${fmtDate(item.data)}</span></div>
          <div class="field"><label>Hora Início</label><span>${item.horaInicio || "—"}</span></div>
          <div class="field"><label>Hora Fim</label><span>${item.horaFim || "—"}</span></div>
          <div class="field"><label>Executor</label><span>${item.executor || "—"}</span></div>
          <div class="field"><label>Tipo de Atendimento</label><span>${item.tipoAtendimento || "—"}</span></div>
          <div class="field"><label>Assunto</label><span>${item.assunto || "—"}</span></div>
          <div class="field"><label>Opção</label><span>${item.opcao || "—"}</span></div>
          <div class="field"><label>Escritório</label><span>${item.escritorio || "—"}</span></div>
        </div>
        ${item.detalhamento ? `<h2>Detalhamento</h2><p class="detalhe">${item.detalhamento}</p>` : ""}
        ${item.confirmado ? `<h2>Confirmação</h2><div class="grid">
          <div class="field"><label>Confirmado em</label><span>${item.confirmadoEm ? fmtDate(item.confirmadoEm) : "—"}</span></div>
          <div class="field"><label>Confirmado por</label><span>${item.confirmadoPor || "—"}</span></div>
        </div>` : ""}
      </div>`).join("");

    // ── Relatório Resumido: tabela simples ─────────────────────────────────────
    const linhasResumido = filtered.map(item => `
      <tr>
        <td>${fmtDate(item.data)}</td>
        <td>${item.horaInicio} – ${item.horaFim}</td>
        <td>${item.clienteNome}</td>
        <td>${item.executor}</td>
        <td>${item.tipoAtendimento || "—"}</td>
        <td class="${item.confirmado ? "sim" : "nao"}">${item.confirmado ? "Confirmado" : "Pendente"}</td>
      </tr>`).join("");

    const cssBase = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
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
.badge-ok{background:${cor.success100};color:${cor.success800}}.badge-pend{background:${cor.error100};color:${cor.error800}}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.sim{color:${cor.success700};font-weight:bold}.nao{color:${cor.error700}}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@media print{body{padding:0}}`;

    const bodyCompleto = `
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Agenda de Atendimentos — Relatório Completo</div>
      <div class="report-count">Total: ${filtered.length} registro(s) · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      ${cardsCompleto}
      <div class="footer">GlobalOffice · Gerado em ${now}</div>`;

    const bodyResumido = `
      <div class="header-bar"><div class="system-name">GlobalOffice</div></div>
      <div class="report-title">Agenda de Atendimentos — Extrato Resumido</div>
      <div class="report-count">Total: ${filtered.length} registro(s) · Gerado em ${now}</div>
      <br/>${filtrosHtml}
      <table><thead><tr>
        <th>Data</th><th>Horário</th><th>Cliente</th><th>Executor</th><th>Tipo</th><th>Situação</th>
      </tr></thead><tbody>${linhasResumido}</tbody></table>
      <div class="footer">GlobalOffice · Gerado em ${now}</div>`;

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/>
      <title>Agenda de Atendimentos</title>
      <style>${cssBase}</style>
    </head><body>${isCompleto ? bodyCompleto : bodyResumido}</body></html>`;

    setPreviewModal({ open: true, html });
  };

  const handleImprimirDaPrevia = () => {
    previewIframeRef.current?.contentWindow?.print();
  };

  const openNew = () => { setEditing(null); setForm(emptyForm); setConfirmadoEmHora(""); setDatasAdicionais([]); setModalOpen(true); };
  const openEdit = (item: AgendaAtendimento) => {
    setEditing(item);
    const emIso = item.confirmadoEm ?? "";
    const datePart = emIso.includes("T") ? emIso.split("T")[0] : emIso;
    const timePart = emIso.includes("T") ? (emIso.split("T")[1] ?? "").slice(0, 5) : "";
    setForm({ ...item, confirmadoEm: datePart || null, linkReuniao: item.linkReuniao ?? "" });
    setConfirmadoEmHora(timePart);
    setDatasAdicionais([]);
    setModalOpen(true);
  };

  const doSave = async () => {
    setSaving(true);
    try {
      const confirmadoEmFinal = form.confirmadoEm
        ? confirmadoEmHora
          ? `${form.confirmadoEm}T${confirmadoEmHora}:00`
          : form.confirmadoEm
        : null;
      const payload = {
        ...form,
        confirmadoEm: confirmadoEmFinal,
        confirmado: form.confirmado || !!confirmadoEmFinal,
      };
      if (editing) {
        await api.put(`/v1/administrativo/agendas-atendimento/${editing.id}`, payload);
        showToast("success", "Atualizado com sucesso");
      } else {
        const todasAsDatas = [payload.data, ...datasAdicionais.filter(d => d !== payload.data)];
        await Promise.all(
          todasAsDatas.map(data => api.post("/v1/administrativo/agendas-atendimento", { ...payload, data }))
        );
        const total = todasAsDatas.length;
        showToast("success", total > 1 ? `${total} atendimentos criados` : "Criado com sucesso");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    const todasAsDatas = editing
      ? [form.data]
      : [form.data, ...datasAdicionais.filter(d => d !== form.data)];

    if (form.executor && form.horaInicio && form.horaFim) {
      const conflitos = items.filter(it => {
        if (editing && it.id === editing.id) return false;
        if (it.executor !== form.executor) return false;
        if (!todasAsDatas.includes(it.data)) return false;
        return it.horaInicio < form.horaFim && it.horaFim > form.horaInicio;
      });

      if (conflitos.length > 0) {
        const c = conflitos[0];
        askConfirm({
          title: "Conflito de horário detectado",
          message: `Já existe um atendimento para ${form.executor} neste horário:\n\n📅 ${fmtDate(c.data)} — ${c.horaInicio} às ${c.horaFim}\n👤 Cliente: ${c.clienteNome}\n\nDeseja ${editing ? "alterar" : "incluir"} o registro mesmo assim?`,
          confirmLabel: editing ? "Alterar mesmo assim" : "Incluir mesmo assim",
          variant: "warning",
          onConfirm: async () => { closeDialog(); await doSave(); },
        });
        return;
      }
    }

    await doSave();
  };

  const handleDelete = (id: number) => {
    askConfirm({
      message: "Confirmar exclusão?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/agendas-atendimento/${id}`);
            showToast("success", "Excluído com sucesso");
            load();
          } catch {
            showToast("error", "Erro ao excluir");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleEnviarEmail = async (item: AgendaAtendimento) => {
    setEnviandoEmailId(item.id);
    try {
      const res = await api.post<{ message: string }>(`/v1/administrativo/agendas-atendimento/${item.id}/email`, {});
      showToast("success", res.data.message);
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao enviar e-mail";
      showToast("error", msg);
    } finally {
      setEnviandoEmailId(null);
    }
  };

  const buscarTelefoneWA = async (clienteNome: string): Promise<string | null> => {
    const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(clienteNome)}&limit=1&tipoCliente=true`);
    const inner: any[] = Array.isArray(res.data) ? res.data : (res.data as any)?.data ?? [];
    const pessoa = inner[0];
    const raw = pessoa?.celular || pessoa?.telefone || "";
    const digits = raw.replace(/\D/g, "");
    if (!digits) return null;
    return digits.startsWith("55") ? digits : `55${digits}`;
  };

  const handleWhatsAppMensagem = async (item: AgendaAtendimento) => {
    // Verificação 1: módulo WhatsApp contratado
    if (!user?.modules?.includes("whatsapp")) {
      showToast("error", "Módulo WhatsApp não contratado. Entre em contato com a Qualidata para contratar.");
      return;
    }

    setLoadingWaMsgId(item.id);
    try {
      // Verificação 2: configuração do WhatsApp preenchida
      const cfgRes = await api.get<{ token: string }>("/v1/whatsapp/config");
      if (!cfgRes.data?.token) {
        showToast("error", "WhatsApp não configurado. Acesse 'Configurar WhatsApp' no menu para configurar o token.");
        return;
      }

      // Verificação 3: cliente tem celular cadastrado
      if (!item.clienteNome?.trim()) {
        showToast("error", "Nenhum cliente informado neste atendimento.");
        return;
      }
      const numero = await buscarTelefoneWA(item.clienteNome);
      if (!numero) {
        showToast("error", `Nenhum celular encontrado para "${item.clienteNome}". Verifique o cadastro do cliente.`);
        return;
      }
    } catch {
      showToast("error", "Erro ao verificar configurações do WhatsApp.");
      return;
    } finally {
      setLoadingWaMsgId(null);
    }

    // Todas as verificações passaram — confirmar antes de enviar
    askConfirm({
      title: "Enviar via WhatsApp",
      message: `Deseja notificar o cliente "${item.clienteNome}" sobre este atendimento via WhatsApp?`,
      confirmLabel: "Sim, notificar",
      variant: "primary",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          setLoadingWaMsgId(item.id);
          try {
            const res = await api.post<{ message: string }>(`/v1/administrativo/agendas-atendimento/${item.id}/whatsapp`, {});
            showToast("success", res.data.message ?? "Mensagem WhatsApp enviada com sucesso!");
          } catch (err: any) {
            showToast("error", err?.response?.data?.message ?? "Erro ao enviar mensagem WhatsApp");
          } finally {
            setLoadingWaMsgId(null);
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleWhatsAppAbrir = async (item: AgendaAtendimento) => {
    if (!item.clienteNome?.trim()) { showToast("error", "Nenhum cliente informado neste atendimento"); return; }
    setLoadingWaAbrirId(item.id);
    try {
      const numero = await buscarTelefoneWA(item.clienteNome);
      if (!numero) { showToast("error", `Nenhum celular encontrado para "${item.clienteNome}". Verifique o cadastro do cliente.`); return; }
      window.open(`https://wa.me/${numero}`, "_blank", "noopener,noreferrer");
    } catch {
      showToast("error", "Erro ao buscar o número do cliente");
    } finally {
      setLoadingWaAbrirId(null);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };


  const handleConfirmarMassa = () => {
    // Verificação 1: ao menos um selecionado
    if (selectedIds.size === 0) {
      showToast("error", "Selecione ao menos um atendimento para confirmar em massa.");
      return;
    }

    // Filtra apenas os não confirmados entre os selecionados
    const idsParaConfirmar = [...selectedIds].filter(id => {
      const item = items.find(i => i.id === id);
      return item && !item.confirmado;
    });

    if (idsParaConfirmar.length === 0) {
      showToast("error", "Todos os atendimentos selecionados já estão confirmados.");
      return;
    }

    const jaConfirmados = selectedIds.size - idsParaConfirmar.length;
    const extra = jaConfirmados > 0 ? ` (${jaConfirmados} já confirmado${jaConfirmados !== 1 ? "s" : ""} serão ignorados)` : "";

    // Verificação 2: confirmação antes de agir
    askConfirm({
      title: "Confirmar em massa",
      message: `Deseja dar baixa em ${idsParaConfirmar.length} atendimento${idsParaConfirmar.length !== 1 ? "s" : ""} selecionado${idsParaConfirmar.length !== 1 ? "s" : ""}?${extra}`,
      confirmLabel: `Confirmar ${idsParaConfirmar.length} atendimento${idsParaConfirmar.length !== 1 ? "s" : ""}`,
      variant: "primary",
      onCancel: () => setSelectedIds(new Set()),
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          setConfirmandoMassa(true);
          try {
            await Promise.all(
              idsParaConfirmar.map(id =>
                api.put(`/v1/administrativo/agendas-atendimento/${id}`, {
                  confirmado: true,
                  confirmadoEm: new Date().toISOString(),
                  confirmadoPor: user?.name ?? "",
                })
              )
            );
            showToast("success", `${idsParaConfirmar.length} atendimento${idsParaConfirmar.length !== 1 ? "s" : ""} confirmado${idsParaConfirmar.length !== 1 ? "s" : ""} com sucesso!`);
            setSelectedIds(new Set());
            load();
          } catch {
            showToast("error", "Erro ao confirmar os atendimentos. Tente novamente.");
          } finally {
            setConfirmandoMassa(false);
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleConfirmar = (id: number) => {
    askConfirm({
      title: "Confirmar atendimento",
      message: "Deseja confirmar que este atendimento foi realizado?",
      confirmLabel: "Confirmar atendimento",
      variant: "primary",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.put(`/v1/administrativo/agendas-atendimento/${id}`, {
              confirmado: true,
              confirmadoEm: new Date().toISOString(),
              confirmadoPor: user?.name ?? "",
            });
            showToast("success", "Atendimento confirmado");
            load();
          } catch {
            showToast("error", "Erro ao confirmar");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const setField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(p => ({ ...p, [key]: value }));
  };

  const limparFiltros = () => {
    setFilterExecutor("");
    setFilterSetor("");
    setFilterDataInicio("");
    setFilterDataFim("");
    setFilterSituacao("Não atendidos");
    setFilterCliente("");
    setBusca("");
    setSelectedIds(new Set());
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Agenda de Atendimentos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
            {selectedIds.size > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 text-xs font-medium px-2 py-0.5 rounded-full">
                {selectedIds.size} selecionado{selectedIds.size !== 1 ? "s" : ""}
                <button onClick={() => setSelectedIds(new Set())} className="ml-0.5 hover:text-brand-900 dark:hover:text-brand-100" title="Limpar seleção">
                  <X size={11} />
                </button>
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={limparFiltros} className={btnSecondaryCls}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          <button onClick={handleImprimir} className={btnSecondaryCls}>
            <Printer size={16} /> Imprimir
          </button>
          {pode.canEdit && <button onClick={handleConfirmarMassa} disabled={confirmandoMassa} className={btnSecondaryCls}>
            {confirmandoMassa ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            Confirmar em massa{selectedIds.size > 0 ? ` (${selectedIds.size})` : ""}
          </button>}
          {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}>
            <Plus size={16} /> Novo
          </button>}
        </div>
      </div>

      {/* Filtros fixos — visíveis acima da busca */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 space-y-3">
        {/* Linha 1: Executor | Setor | Período | Situação */}
        <div className="flex flex-wrap gap-3 items-end">
          <div className="min-w-[160px] flex-1">
            <label htmlFor="agenda-atendimento-executor-designado" className={labelCls}>Executor designado</label>
            <select id="agenda-atendimento-executor-designado" value={filterExecutor} onChange={e => setFilterExecutor(e.target.value)} className={inputCls}>
              <option value="">-- Selecione --</option>
              {executores.map(ex => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </div>
          <div className="min-w-[160px] flex-1">
            <label htmlFor="agenda-atendimento-setor-lotacao" className={labelCls}>Setor (Lotação)</label>
            <select id="agenda-atendimento-setor-lotacao" value={filterSetor} onChange={e => setFilterSetor(e.target.value)} className={inputCls}>
              <option value="">-- Selecione --</option>
              {setores.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Período</label>
            <div className="flex items-center gap-2">
              <DateInput value={filterDataInicio} onChange={e => setFilterDataInicio(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={filterDataFim} onChange={e => setFilterDataFim(e.target.value)} />
            </div>
          </div>
          <div className="ml-auto">
            <label className={labelCls}>Situação</label>
            <div className="flex gap-4 mt-1">
              {["Não atendidos", "Atendidos", "Todos"].map(op => (
                <label key={op} className={checkLabelCls}>
                  <input type="radio" name="situacao" value={op} checked={filterSituacao === op} onChange={() => setFilterSituacao(op)} className={radioCls} />
                  {op}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Linha 2: Cliente | Opções de impressão */}
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className={labelCls}>Cliente</label>
            <div className="relative">
              <input
                value={filterCliente}
                onChange={e => { setFilterCliente(e.target.value); buscarClientes(e.target.value); }}
                onFocus={() => { if (clienteSugestoes.length > 0) setClienteSugestoesOpen(true); }}
                onBlur={() => setTimeout(() => setClienteSugestoesOpen(false), 150)}
                className={inputCls}
                placeholder="Digite o nome do cliente..."
                autoComplete="off"
              />
              {filterCliente && (
                <button aria-label="Fechar" onClick={() => { setFilterCliente(""); setClienteSugestoes([]); setClienteSugestoesOpen(false); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <X size={14} />
                </button>
              )}
              {clienteSugestoesOpen && clienteSugestoes.length > 0 && (
                <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                  {clienteSugestoes.map((nome, i) => (
                    <li
                      key={i}
                      onMouseDown={() => { setFilterCliente(nome); setClienteSugestoesOpen(false); }}
                      className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-800 dark:text-gray-200"
                    >
                      {nome}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="ml-auto">
            <label className={labelCls}>Opções de impressão</label>
            <div className="flex gap-4 mt-1">
              {["Relatório completo", "Extrato resumido"].map(op => (
                <label key={op} className={checkLabelCls}>
                  <input type="radio" name="opcaoImpressao" value={op} checked={filterOpcaoImpressao === op} onChange={() => setFilterOpcaoImpressao(op)} className={radioCls} />
                  {op}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={busca}
          onChange={e => setBusca(e.target.value)}
          placeholder="Buscar por cliente, assunto, executor..."
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      <div className={tableCardCls}>
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-700">
            <tr>
              <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="horaInicio" className={cn(thCls, "text-right")}>Início</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="horaFim" className={cn(thCls, "text-right")}>Fim</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Nome do Cliente</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="assunto" className={thCls}>Assunto</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="executor" className={thCls}>Executor</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="confirmadoEm" className={thCls}>Atendido em</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="confirmadoPor" className={thCls}>Atendido por</ThOrdenavel>
              <th className={thIdCls}>Id</th>
              <th className={thAcoesCls + " !text-center"}>Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <EsqueletoTabela comoLinhas colunas={10} />
            ) : erroCarga ? (
              <ErroCarregamento comoLinha colunas={10} aoTentarDeNovo={() => load()} />
            ) : paginatedItems.length === 0 ? (
              <ListaVazia comoLinha colunas={10} titulo="Nenhum atendimento agendado" acao={{ rotulo: "Agendar atendimento", aoClicar: openNew }} filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
            ) : paginatedItems.map(item => (
              <tr key={item.id} className={trRowCls + (selectedIds.has(item.id) ? " !bg-brand-50 dark:!bg-brand-900/20" : "")}>
                <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.data)}</td>
                <td className={cn(tdCls, "text-right tabular-nums")}>{item.horaInicio}</td>
                <td className={cn(tdCls, "text-right tabular-nums")}>{item.horaFim}</td>
                <td className={tdCls}>{item.clienteNome}</td>
                <td className={tdCls}>{item.assunto}</td>
                <td className={tdCls}>{item.executor}</td>
                <td className={tdCls}>{item.confirmadoEm ? fmtDate(item.confirmadoEm) : "—"}</td>
                <td className={tdCls}>{item.confirmadoPor ?? "—"}</td>
                <td className={tdIdCls}><IdBadge id={item.id} /></td>
                <td className={tdAcoesCls}>
                  <div className="flex gap-1 items-center">
                    <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={14} /></button>
                    {pode.canDelete && <button onClick={() => handleDelete(item.id)} className={iconBtnCls} title="Excluir"><Trash2 size={14} /></button>}
                    {!item.confirmado && (
                      pode.canEdit && <button onClick={() => handleConfirmar(item.id)} className={iconBtnCls} title="Confirmar"><Check size={14} /></button>
                    )}
                    {pode.canEdit && <button
                      onClick={() => askConfirm({
                        title: "Confirmar envio de e-mail",
                        message: `Deseja notificar o cliente "${item.clienteNome}" sobre este atendimento por e-mail?`,
                        confirmLabel: "Sim, enviar e-mail",
                        variant: "primary",
                        onConfirm: async () => { closeDialog(); await handleEnviarEmail(item); },
                      })}
                      disabled={enviandoEmailId === item.id}
                      className={iconBtnCls}
                      title="Enviar e-mail ao cliente"
                    >
                      {enviandoEmailId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                    </button>}
                    {pode.canEdit && <button
                      onClick={() => handleWhatsAppMensagem(item)}
                      disabled={loadingWaMsgId === item.id}
                      className={iconBtnCls}
                      title="Enviar atendimento via WhatsApp"
                    >
                      {loadingWaMsgId === item.id ? <Loader2 size={14} className="animate-spin" /> : <MessageCircle size={14} />}
                    </button>}
                    <button
                      onClick={() => handleWhatsAppAbrir(item)}
                      disabled={loadingWaAbrirId === item.id}
                      className={iconBtnCls}
                      title="Abrir conversa no WhatsApp"
                    >
                      {loadingWaAbrirId === item.id ? <Loader2 size={14} className="animate-spin" /> : <MessageSquareMore size={14} />}
                    </button>
                    <input
                      type="checkbox"
                      className={checkboxCls}
                      checked={selectedIds.has(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      title="Selecionar"
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />

      {modalOpen && (
        <Janela aoFechar={() => setModalOpen(false)} className={modalOverlayCls} onClick={e => e.target === e.currentTarget && setModalOpen(false)}>
          <div className={modalBoxCls + " !max-w-4xl"}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Inclusão de Atendimentos</h2>
              <button aria-label="Fechar" onClick={() => setModalOpen(false)} className={iconBtnCls}><X size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-4">

              {/* Cliente + Notificação + Antecedência em uma linha */}
              <div className="flex gap-3 items-end">
                <div className="flex-1 relative">
                  <label htmlFor="agenda-atendimento-cliente" className={labelCls}>Cliente</label>
                  <input id="agenda-atendimento-cliente"
                    value={form.clienteNome}
                    onChange={e => { setField("clienteNome", e.target.value); buscarClientesForm(e.target.value); }}
                    onFocus={() => { if (formClienteSugestoes.length > 0) setFormClienteSugestoesOpen(true); }}
                    onBlur={() => setTimeout(() => setFormClienteSugestoesOpen(false), 150)}
                    className={inputCls}
                    placeholder="Digite o nome do cliente..."
                    autoComplete="off"
                  />
                  {formClienteSugestoesOpen && formClienteSugestoes.length > 0 && (
                    <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                      {formClienteSugestoes.map((nome, i) => (
                        <li key={i} onMouseDown={() => { setField("clienteNome", nome); setFormClienteSugestoesOpen(false); }}
                          className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-800 dark:text-gray-200">
                          {nome}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="pb-1.5 shrink-0">
                  <label className={checkLabelCls}>
                    <input type="checkbox" checked={form.notificacao} onChange={e => setField("notificacao", e.target.checked)} className={checkboxCls} />
                    Notificação automática
                  </label>
                </div>
                <div className="shrink-0" style={{ width: "110px" }}>
                  <label htmlFor="agenda-atendimento-antecedencia-dias" className={labelCls + " whitespace-nowrap"}>Antecedência (dias)</label>
                  <input id="agenda-atendimento-antecedencia-dias"
                    type="number"
                    min={0}
                    value={form.antecedencia ?? ""}
                    onChange={e => setField("antecedencia", e.target.value ? Number(e.target.value) : null)}
                    className={inputCls}
                    placeholder="ex: 1"
                  />
                </div>
              </div>

              {/* Data + Horários + Opção + Escritório — linha 1 */}
              <div className="flex flex-wrap gap-3 items-end">
                <div>
                  <label className={labelCls}>Data</label>
                  <div className="relative" style={{ width: "130px" }}>
                    <DateInput value={form.data} onChange={e => setField("data", e.target.value)} className={inputCls} style={{ width: "130px" }} />
                    {form.data && (
                      <button aria-label="Fechar" type="button" onClick={() => setField("data", "")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="pt-5 relative mr-2">
                  <button
                    type="button"
                    onClick={() => setModalDatasOpen(true)}
                    className="relative p-2 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition"
                    title="Datas adicionais — repetir em outras datas"
                  >
                    <CalendarPlus size={16} />
                    {datasAdicionais.length > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 bg-brand-600 text-white text-2xs font-bold rounded-full w-4 h-4 flex items-center justify-center">
                        {datasAdicionais.length}
                      </span>
                    )}
                  </button>
                </div>
                <div>
                  <label className={labelCls}>Hora Início</label>
                  <div className="relative" style={{ width: "95px" }}>
                    <input ref={horaInicioRef} type="time" value={form.horaInicio} onChange={e => setField("horaInicio", e.target.value)} onFocus={() => setHoraInicioFocused(true)} onBlur={() => setHoraInicioFocused(false)} className={inputCls} style={{ width: "95px" }} />
                    {(form.horaInicio || horaInicioFocused) && (
                      <button aria-label="Fechar" type="button" onMouseDown={e => { e.preventDefault(); if (horaInicioRef.current) horaInicioRef.current.value = ""; setField("horaInicio", ""); setHoraInicioFocused(false); }} className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Hora Fim</label>
                  <div className="relative" style={{ width: "95px" }}>
                    <input ref={horaFimRef} type="time" value={form.horaFim} onChange={e => setField("horaFim", e.target.value)} onFocus={() => setHoraFimFocused(true)} onBlur={() => setHoraFimFocused(false)} className={inputCls} style={{ width: "95px" }} />
                    {(form.horaFim || horaFimFocused) && (
                      <button aria-label="Fechar" type="button" onMouseDown={e => { e.preventDefault(); if (horaFimRef.current) horaFimRef.current.value = ""; setField("horaFim", ""); setHoraFimFocused(false); }} className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Opção</label>
                  <div className="flex gap-3 mt-1">
                    {["Virtual", "Presencial"].map(op => (
                      <label key={op} className={checkLabelCls}>
                        <input type="radio" name="opcao" value={op} checked={form.opcao === op} onChange={() => setField("opcao", op)} className={radioCls} />
                        {op}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex-1 min-w-[130px]">
                  <label htmlFor="agenda-atendimento-escritorio" className={labelCls}>Escritório</label>
                  <select id="agenda-atendimento-escritorio" value={form.escritorio} onChange={e => setField("escritorio", e.target.value)} className={inputCls}>
                    <option value="">— Selecione —</option>
                    {escritoriosList.map(e => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>
              </div>

              {form.opcao === "Virtual" && (
                <LinkReuniaoCampo
                  id="agenda-atendimento-link-reuniao"
                  valor={form.linkReuniao ?? ""}
                  aoMudar={(link) => setField("linkReuniao", link)}
                  reuniao={{ topico: ["Atendimento", form.clienteNome, form.assunto].filter(Boolean).join(" — "), data: form.data, horaInicio: form.horaInicio, horaFim: form.horaFim }}
                />
              )}

              {/* Executor + Tipo + Assunto — linha 2 */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="agenda-atendimento-executor" className={labelCls}>Executor</label>
                  <select id="agenda-atendimento-executor" value={form.executor} onChange={e => setField("executor", e.target.value)} className={inputCls}>
                    <option value="">— Selecione —</option>
                    {executores.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="agenda-atendimento-tipo-atendimento" className={labelCls}>Tipo Atendimento</label>
                  <ComCadastroRapido tipo="tipos-atendimento" nomeItem="tipo de atendimento" aoCriar={(i) => { setTiposAtendimento((l) => comTextoNovo(l, i.descricao)); setField("tipoAtendimento", i.descricao); }}>
                    <select id="agenda-atendimento-tipo-atendimento" value={form.tipoAtendimento} onChange={e => setField("tipoAtendimento", e.target.value)} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {tiposAtendimento.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div>
                  <label htmlFor="agenda-atendimento-assunto" className={labelCls}>Assunto</label>
                  <ComCadastroRapido tipo="assuntos-atendimento" nomeItem="assunto do atendimento" aoCriar={(i) => { setAssuntosAtendimento((l) => comTextoNovo(l, i.descricao)); setField("assunto", i.descricao); }}>
                    <select id="agenda-atendimento-assunto" value={form.assunto} onChange={e => setField("assunto", e.target.value)} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {assuntosAtendimento.map(a => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
              </div>

              <div>
                <label htmlFor="agenda-atendimento-detalhamento" className={labelCls}>Detalhamento</label>
                <textarea id="agenda-atendimento-detalhamento" value={form.detalhamento} onChange={e => setField("detalhamento", e.target.value)} className={textareaCls} />
              </div>

              {/* Agenda do Executor:
                  - Novo: aparece quando executor está preenchido
                  - Editar: aparece apenas se o executor ou a data foram alterados */}
              {((!editing && form.executor) || (editing && form.executor && (form.executor !== editing.executor || form.data !== editing.data))) && (() => {
                type AgendaRow = { key: string; data: string; horaInicio: string; horaFim: string; clienteNome: string; tipo: string; fonte: string; };
                const atRow: AgendaRow[] = items
                  .filter(it => {
                    if (it.executor !== form.executor) return false;
                    if (editing && it.id === editing.id) return false;
                    if (form.data) return it.data === form.data;
                    return !it.confirmado;
                  })
                  .map(it => ({ key: `at-${it.id}`, data: it.data, horaInicio: it.horaInicio, horaFim: it.horaFim, clienteNome: it.clienteNome, tipo: it.tipoAtendimento || "—", fonte: "Atendimento" }));
                const compRow: AgendaRow[] = compromissosGeral
                  .filter(it => {
                    if (it.executor !== form.executor) return false;
                    if (!it.data) return false;
                    if (form.data) return it.data === form.data;
                    return true;
                  })
                  .map(it => ({ key: `comp-${it.id}`, data: it.data || "", horaInicio: it.horaInicio || "", horaFim: it.horaFim || "", clienteNome: it.clienteNome || "", tipo: it.compromisso || "—", fonte: "Compromisso" }));
                const agendaEx = [...atRow, ...compRow].sort((a, b) => a.data.localeCompare(b.data) || a.horaInicio.localeCompare(b.horaInicio));
                return (
                  <div className="border border-gray-200 dark:border-gray-600 rounded-xl overflow-hidden">
                    <div className="bg-gray-50 dark:bg-gray-700 px-3 py-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">
                        Agenda do Executor — {form.executor}
                      </span>
                      <span className="text-2xs text-gray-400">{agendaEx.length} registro(s)</span>
                    </div>
                    <div className="max-h-40 overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-gray-100 dark:bg-gray-700 sticky top-0">
                          <tr>
                            <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase">Data</th>
                            <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase">Início</th>
                            <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase">Fim</th>
                            <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase">Nome do Cliente</th>
                            <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase">Tipo</th>
                            <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase">Origem</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                          {agendaEx.length === 0 ? (
                            <ListaVazia comoLinha compacto colunas={6} titulo="Nenhum registro agendado para este executor" />
                          ) : agendaEx.map(it => (
                            <tr key={it.key} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{fmtDate(it.data)}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.horaInicio}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.horaFim}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.clienteNome}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.tipo}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.fonte}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {editing && (
                <div className="border-t border-gray-100 dark:border-gray-700 pt-4">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Confirmação de Atendimento</p>
                  <div className="flex flex-wrap gap-4 items-start">
                    <div>
                      <label className={labelCls}>Confirmado em</label>
                      <div className="relative">
                        <DateInput value={form.confirmadoEm ?? ""} onChange={e => setField("confirmadoEm", e.target.value || null)} className={inputCls + " !w-36"} />
                        {form.confirmadoEm && (
                          <button aria-label="Fechar" type="button" onClick={() => setField("confirmadoEm", null)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="agenda-atendimento-horario" className={labelCls}>Horário</label>
                      <input id="agenda-atendimento-horario" type="time" value={confirmadoEmHora} onChange={e => setConfirmadoEmHora(e.target.value)} className={inputCls + " !w-28"} />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="agenda-atendimento-atendido-por" className={labelCls}>Atendido por</label>
                      <select id="agenda-atendimento-atendido-por" value={form.confirmadoPor ?? ""} onChange={e => setField("confirmadoPor", e.target.value || null)} className={selectCls}>
                        <option value="">-- Selecione --</option>
                        {executores.map(e => <option key={e} value={e}>{e}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className={modalFooterCls}>
              <button onClick={() => setModalOpen(false)} className={btnSecondaryCls}>Cancelar</button>
              {(editing ? pode.canEdit : pode.canCreate) && <button onClick={handleSave} disabled={saving} className={btnPrimaryCls}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}

      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={() => { closeDialog(); dialog.onCancel?.(); }}
      />

      {/* Mini-modal: Datas Adicionais */}
      {modalDatasOpen && (
        <Janela aoFechar={() => setModalDatasOpen(false)} className={modalOverlayCls} onClick={e => e.target === e.currentTarget && setModalDatasOpen(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Datas adicionais</h2>
              <button aria-label="Fechar" onClick={() => setModalDatasOpen(false)} className={iconBtnCls}><X size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-3">
              <p className="text-sm text-gray-500 dark:text-gray-400">O registro será repetido nas datas selecionadas abaixo.</p>
              <div className="flex gap-2">
                <DateInput
                  value={novaDataAdicional}
                  onChange={e => setNovaDataAdicional(e.target.value)}
                  className={`${inputCls} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (novaDataAdicional && !datasAdicionais.includes(novaDataAdicional)) {
                      setDatasAdicionais(prev => [...prev, novaDataAdicional].sort());
                      setNovaDataAdicional("");
                    }
                  }}
                  className={btnPrimaryCls}
                >
                  <Plus size={14} /> Adicionar
                </button>
              </div>
              {datasAdicionais.length > 0 ? (
                <ul className="space-y-1 max-h-48 overflow-y-auto">
                  {datasAdicionais.map(d => (
                    <li key={d} className="flex items-center justify-between px-3 py-1.5 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm">
                      <span className="text-gray-800 dark:text-white">{d.split('-').reverse().join('/')}</span>
                      <button aria-label="Fechar" onClick={() => setDatasAdicionais(prev => prev.filter(x => x !== d))} className="text-gray-400 hover:text-brand-600">
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-gray-400 text-center py-4">Nenhuma data adicional selecionada</p>
              )}
            </div>
            <div className={modalFooterCls}>
              <button onClick={() => setModalDatasOpen(false)} className={btnSecondaryCls}>Fechar</button>
            </div>
          </div>
        </Janela>
      )}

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
                  <p className="text-xs text-gray-500">{filterOpcaoImpressao} · {filtered.length} registro(s)</p>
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
};

export default AgendaAtendimentoPage;
