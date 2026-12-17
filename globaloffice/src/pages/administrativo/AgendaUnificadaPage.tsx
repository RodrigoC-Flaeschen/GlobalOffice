import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import ptBr from "@fullcalendar/core/locales/pt-br";
import { Calendar, CalendarPlus, Columns3, Loader2, Plus, X, Eraser, Scale, AlarmClock, ClipboardList, ExternalLink, Search, Pencil, Trash2, Check } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { IdBadge } from "../../components/common/IdBadge";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { api } from "../../services/api";
import { abrirDocumentoTarefa } from "../../utils/arquivoProtegido";
import { useAuthContext } from "../../context/AuthContext";
import { useToast } from "../../hooks/useToast";
import { useAcaoUnica } from "../../hooks/useAcaoUnica";
import { Toast } from "../../components/common/Toast";
import { DateInput } from "../../components/ui/DateInput";
import { FileDropZone } from "../../components/ui/FileDropZone";
import {
  inputCls, selectCls, labelCls, textareaCls,
  btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  checkboxCls, radioCls, checkLabelCls, fmtDate,
  tableCardCls, thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
} from "../../styles/form";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { cor } from "../../styles/cores";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { usePermission } from "../../hooks/usePermission";
import { ComCadastroRapido } from "../../components/common/CadastroRapidoTabela";
import { comItemNovo, comTextoNovo } from "../../components/common/cadastroRapido";

// ─── Types ───────────────────────────────────────────────────────────────────

type TipoAtividade = "atendimento" | "compromisso" | "tarefa" | "audiencia" | "prazo";
type ViewMode = "calendario" | "colunas";

interface AtividadeUnificada {
  id: string;
  tipo: TipoAtividade;
  titulo: string;
  clienteNome?: string;
  executor?: string;
  setor?: string;
  data: string;
  dataFim?: string;
  horaInicio?: string;
  horaFim?: string;
  situacao?: string;
  statusKanban?: string;
  concluida: boolean;
  rawId: number;
  detalhamento?: string;
  /** Tela que abre o registro (ex.: prazos do processo). */
  link?: string;
}

// ─── Colors per type ─────────────────────────────────────────────────────────

const TIPO_CONFIG: Record<TipoAtividade, {
  label: string; singular: string; color: string; bg: string; textColor: string;
}> = {
  atendimento: { label: "Atendimentos", singular: "Atendimento", color: cor.brand500, bg: cor.brand100, textColor: cor.brand700 },
  compromisso: { label: "Compromissos", singular: "Compromisso", color: cor.purple500, bg: cor.purple100, textColor: cor.purple800 },
  tarefa:      { label: "Tarefas",      singular: "Tarefa",      color: cor.success500, bg: cor.success100, textColor: cor.success800 },
  audiencia:   { label: "Audiências",   singular: "Audiência",   color: cor.orange500, bg: cor.orange100, textColor: cor.orange700 },
  prazo:       { label: "Prazos",       singular: "Prazo",       color: cor.error500, bg: cor.error100, textColor: cor.error800 },
};

const ALL_TIPOS: TipoAtividade[] = ["atendimento", "compromisso", "tarefa", "audiencia", "prazo"];

// ─── Empty compromisso form ───────────────────────────────────────────────────

const emptyComp = {
  data: "", dataFim: "", horaInicio: "", horaFim: "", executor: "",
  compromisso: "", clienteNome: "", detalhamento: "", local: "", confirmado: false,
};

const emptyAtend = {
  clienteNome: "", data: "", horaInicio: "", horaFim: "",
  opcao: "Virtual", escritorio: "", executor: "",
  tipoAtendimento: "", assunto: "", detalhamento: "",
  notificacao: false as boolean | string, antecedencia: "",
};

// Set module-level para deduplicar eventos multi-dia na view Lista
const _listSeenIds = new Set<string>();

// ─── Sub-component: Calendar view ────────────────────────────────────────────

const CalendarioView: React.FC<{
  events: object[];
  onDateClick: (dateStr: string) => void;
  onEventClick: (rawId: number, tipo: TipoAtividade) => void;
}> = ({ events, onDateClick, onEventClick }) => (
  <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700">
    <FullCalendar
      plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
      initialView="dayGridMonth"
      locale={ptBr}
      headerToolbar={{
        left: "prev,next today",
        center: "title",
        right: "dayGridMonth,timeGridWeek,timeGridDay,listWeek",
      }}
      events={events}
      datesSet={() => { _listSeenIds.clear(); }}
      eventDidMount={(info) => {
        if (!info.view.type.startsWith("list")) return;
        const id = info.event.id;
        if (_listSeenIds.has(id)) {
          const row = info.el.closest("tr") as HTMLElement | null;
          if (row) {
            row.style.display = "none";
            // Esconde o cabeçalho do dia se todos os eventos ficaram ocultos
            let dayHeader: HTMLElement | null = null;
            let prev = row.previousElementSibling as HTMLElement | null;
            while (prev) {
              if (prev.classList.contains("fc-list-day")) { dayHeader = prev; break; }
              prev = prev.previousElementSibling as HTMLElement | null;
            }
            if (dayHeader) {
              let next = dayHeader.nextElementSibling as HTMLElement | null;
              let allHidden = true;
              while (next && !next.classList.contains("fc-list-day")) {
                if (next.style.display !== "none") { allHidden = false; break; }
                next = next.nextElementSibling as HTMLElement | null;
              }
              if (allHidden) dayHeader.style.display = "none";
            }
          }
        } else {
          _listSeenIds.add(id);
        }
      }}
      dateClick={(info) => onDateClick(info.dateStr)}
      eventClick={(info) => {
        const rawId = info.event.extendedProps.rawId as number;
        const tipo = info.event.extendedProps.tipo as TipoAtividade;
        onEventClick(rawId, tipo);
      }}
      eventContent={(arg) => {
        const tipo = arg.event.extendedProps.tipo as TipoAtividade;
        const cfg = TIPO_CONFIG[tipo];
        const clienteNome = arg.event.extendedProps.clienteNome as string | undefined;
        const executor = arg.event.extendedProps.executor as string | undefined;
        const detalhamento = arg.event.extendedProps.detalhamento as string | undefined;
        const horaFimRaw = arg.event.extendedProps.horaFim as string | undefined;
        const hora = !arg.event.allDay && arg.event.start
          ? arg.event.start.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
          : null;
        const horaFim = horaFimRaw ? horaFimRaw.slice(0, 5) : null;
        const isListView = arg.view.type.startsWith("list");
        const isDetailView = isListView || arg.view.type === "timeGridDay";

        if (isDetailView) {
          const horario = [hora, horaFim].filter(Boolean).join(" – ");
          const dataInicio = arg.event.extendedProps.dataInicio as string | undefined;
          const dataFimEvt = arg.event.extendedProps.dataFim as string | undefined;
          const periodo = dataFimEvt
            ? `${fmtDate(dataInicio || "")} – ${fmtDate(dataFimEvt)}`
            : dataInicio ? fmtDate(dataInicio) : null;
          return (
            <div
              className="flex flex-col py-1.5 px-2 text-xs gap-0.5 w-full overflow-hidden"
              style={{ borderLeft: `3px solid ${cfg.color}`, backgroundColor: cfg.bg, color: cfg.textColor, cursor: "pointer" }}
            >
              <div className="font-bold truncate">{cfg.singular}{horario ? ` · ${horario}` : ""}</div>
              {periodo && <div className="opacity-80 truncate"><span className="font-medium">Período:</span> {periodo}</div>}
              {clienteNome && <div className="opacity-90 truncate"><span className="font-medium">Cliente:</span> {clienteNome}</div>}
              {executor && <div className="opacity-75 italic truncate">Responsável: {executor}</div>}
              {detalhamento && <div className="opacity-70 break-words line-clamp-2"><span className="font-medium">Detalhamento:</span> {detalhamento}</div>}
            </div>
          );
        }

        const linha2 = [hora, clienteNome].filter(Boolean).join(" · ");
        const tooltipFull = cfg.singular + (linha2 ? ` | ${linha2}` : "") + (executor ? ` (${executor})` : "");
        return (
          <div
            className="flex flex-col px-1.5 py-0.5 rounded text-xs w-full overflow-hidden"
            style={{ borderLeft: `3px solid ${cfg.color}`, backgroundColor: cfg.bg, color: cfg.textColor, cursor: "pointer" }}
            title={tooltipFull}
          >
            <div className="font-semibold leading-tight truncate">{cfg.singular}</div>
            {linha2 && <div className="leading-tight opacity-90 truncate">{linha2}</div>}
            {executor && <div className="leading-tight opacity-75 italic truncate">({executor})</div>}
          </div>
        );
      }}
      height="auto"
      eventDisplay="block"
    />
  </div>
);

// ─── Sub-component: Kanban card ───────────────────────────────────────────────

const EventCard: React.FC<{ a: AtividadeUnificada; onClick?: () => void }> = ({ a, onClick }) => {
  const cfg = TIPO_CONFIG[a.tipo];
  return (
    <div
      className="bg-white dark:bg-gray-800 rounded-xl p-3 border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
      style={{ borderLeft: `4px solid ${cfg.color}` }}
      onClick={onClick}
    >
      <div className="font-medium text-sm text-gray-800 dark:text-white leading-tight truncate">
        {a.titulo}
      </div>
      {a.clienteNome && (
        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">{a.clienteNome}</div>
      )}
      <div className="flex items-center justify-between mt-2 gap-1">
        <span className="text-xs text-gray-400">{fmtDate(a.data)}</span>
        {a.horaInicio && (
          <span className="text-xs text-gray-400">
            {a.horaInicio}{a.horaFim ? ` – ${a.horaFim}` : ""}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between mt-1.5 gap-1">
        {a.executor && (
          <span className="text-xs font-medium truncate" style={{ color: cfg.color }}>{a.executor}</span>
        )}
        {a.tipo === "tarefa" && a.statusKanban ? (
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 text-white ${{ novas: 'bg-blue-500', andamento: 'bg-yellow-500', conferencia: 'bg-orange-500', concluidas: 'bg-green-500' }[a.statusKanban] ?? 'bg-gray-400'}`}>
            {{ novas: 'Nova', andamento: 'Andamento', conferencia: 'Conferência', concluidas: 'Concluída' }[a.statusKanban] ?? a.statusKanban}
          </span>
        ) : a.situacao && (
          <span
            className="text-xs px-2 py-0.5 rounded-full font-medium shrink-0"
            style={{ backgroundColor: cfg.bg, color: cfg.textColor }}
          >
            {a.situacao}
          </span>
        )}
      </div>
    </div>
  );
};

// ─── Sub-component: Columns/Kanban view ──────────────────────────────────────

const ColunasView: React.FC<{
  atividades: AtividadeUnificada[];
  tiposVisiveis: TipoAtividade[];
  onCardClick?: (a: AtividadeUnificada) => void;
  onAddClick?: (tipo: TipoAtividade) => void;
}> = ({ atividades, tiposVisiveis, onCardClick, onAddClick }) => {
  const byTipo = useMemo(() => {
    const map: Record<TipoAtividade, AtividadeUnificada[]> = {
      atendimento: [], compromisso: [], tarefa: [], audiencia: [], prazo: [],
    };
    atividades.forEach(a => map[a.tipo].push(a));
    (Object.values(map) as AtividadeUnificada[][]).forEach(arr =>
      arr.sort((x, y) => x.data.localeCompare(y.data))
    );
    return map;
  }, [atividades]);

  return (
    <div
      className="grid gap-3"
      style={{ gridTemplateColumns: `repeat(${tiposVisiveis.length}, minmax(0, 1fr))` }}
    >
      {tiposVisiveis.map(tipo => {
        const cfg = TIPO_CONFIG[tipo];
        const items = byTipo[tipo];
        return (
          <div key={tipo} className="flex flex-col gap-2 min-w-0">
            <div
              className="rounded-xl px-4 py-2.5 flex items-center justify-between font-semibold text-sm shadow-sm"
              style={{ backgroundColor: cfg.color, color: "#fff" }}
            >
              <span>{cfg.label}</span>
              <div className="flex items-center gap-1.5">
                <span className="bg-white/30 rounded-full px-2 py-0.5 text-xs font-bold min-w-[24px] text-center">
                  {items.length}
                </span>
                <button
                  onClick={e => { e.stopPropagation(); onAddClick?.(tipo); }}
                  className="bg-white/20 hover:bg-white/50 rounded-full w-5 h-5 flex items-center justify-center transition"
                  title={`Novo ${cfg.singular}`}
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-2 min-h-24">
              {items.length === 0 ? (
                <div className="text-center text-xs text-gray-400 dark:text-gray-600 py-8 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
                  Nenhum registro
                </div>
              ) : (
                items.map(a => <EventCard key={a.id} a={a} onClick={() => onCardClick?.(a)} />)
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ─── Sub-component: Atendimento modal (visualização) ─────────────────────────

interface AtendimentoDetalhe {
  id: number;
  data: string | null;
  horaInicio: string | null;
  horaFim: string | null;
  clienteNome: string | null;
  tipoAtendimento: string | null;
  assunto: string | null;
  executor: string | null;
  detalhamento: string | null;
  confirmado: boolean;
  confirmadoEm: string | null;
  confirmadoPor: string | null;
  escritorio: string | null;
}

const AtendimentoModal: React.FC<{
  data: AtendimentoDetalhe;
  onClose: () => void;
}> = ({ data: d, onClose }) => {
  const row = (label: string, value: string | null | undefined) =>
    value ? (
      <div className="flex flex-col gap-0.5">
        <span className={labelCls}>{label}</span>
        <span className="text-sm text-gray-800 dark:text-white">{value}</span>
      </div>
    ) : null;

  return (
    <Janela aoFechar={onClose} className={modalOverlayCls}>
      <div className={modalBoxCls} style={{ maxWidth: 560 }}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Detalhes do Atendimento</h2>
          <button aria-label="Fechar" onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto max-h-[70vh]">
          <div className="grid grid-cols-3 gap-4">
            {row("Data", d.data ? fmtDate(d.data) : null)}
            {row("Hora Início", d.horaInicio?.slice(0, 5) ?? null)}
            {row("Hora Fim", d.horaFim?.slice(0, 5) ?? null)}
          </div>
          {row("Cliente", d.clienteNome)}
          {row("Tipo de Atendimento", d.tipoAtendimento)}
          {row("Assunto", d.assunto)}
          <div className="grid grid-cols-2 gap-4">
            {row("Executor", d.executor)}
            {row("Escritório", d.escritorio)}
          </div>
          {row("Detalhamento", d.detalhamento)}
          <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                  d.confirmado ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
                }`}
              >
                {d.confirmado ? "Atendimento realizado" : "Pendente"}
              </span>
              {d.confirmadoEm && (
                <span className="text-xs text-gray-400">
                  em {new Date(d.confirmadoEm).toLocaleString("pt-BR")}
                  {d.confirmadoPor ? ` por ${d.confirmadoPor}` : ""}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className={modalFooterCls}>
          <button onClick={onClose} className={btnSecondaryCls}>Fechar</button>
        </div>
      </div>
    </Janela>
  );
};

// ─── Sub-component: Novo Atendimento modal (cadastro inline — versão completa) ─

const NovoAtendimentoModal: React.FC<{
  form: typeof emptyAtend;
  setField: (k: keyof typeof emptyAtend, v: string | boolean) => void;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
  onConfirmar?: () => void;
  escritorios: string[];
  tipos: string[];
  assuntos: string[];
  /** Põem na lista o item cadastrado pelo "+". */
  setTipos: React.Dispatch<React.SetStateAction<string[]>>;
  setAssuntos: React.Dispatch<React.SetStateAction<string[]>>;
  executores: string[];
  datasAdicionais: string[];
  setDatasAdicionais: React.Dispatch<React.SetStateAction<string[]>>;
  clienteSug: string[];
  clienteSugOpen: boolean;
  onClienteChange: (v: string) => void;
  onClienteSelect: (v: string) => void;
  setClienteSugOpen: (v: boolean) => void;
  atividades: AtividadeUnificada[];
  editing?: boolean;
}> = ({
  form, setField, saving, onSave, onClose, onConfirmar,
  escritorios, tipos, assuntos, setTipos, setAssuntos, executores,
  datasAdicionais, setDatasAdicionais,
  clienteSug, clienteSugOpen, onClienteChange, onClienteSelect, setClienteSugOpen,
  atividades, editing = false,
}) => {
  const [datasOpen, setDatasOpen] = useState(false);
  const [novaData, setNovaData] = useState("");
  const [horaInicioFocused, setHoraInicioFocused] = useState(false);
  const [horaFimFocused, setHoraFimFocused] = useState(false);
  const horaInicioRef = useRef<HTMLInputElement>(null);
  const horaFimRef = useRef<HTMLInputElement>(null);

  const agendaExRows = useMemo(() => {
    if (!form.executor) return [];
    type Row = { key: string; data: string; horaInicio: string; horaFim: string; clienteNome: string; tipo: string; fonte: string };
    const atRows: Row[] = atividades
      .filter(a => a.tipo === "atendimento" && a.executor === form.executor && (!form.data || a.data === form.data))
      .map(a => ({ key: `at-${a.id}`, data: a.data, horaInicio: a.horaInicio || "", horaFim: a.horaFim || "", clienteNome: a.clienteNome || "", tipo: a.titulo || "—", fonte: "Atendimento" }));
    const compRows: Row[] = atividades
      .filter(a => a.tipo === "compromisso" && a.executor === form.executor && (!form.data || a.data === form.data))
      .map(a => ({ key: `comp-${a.id}`, data: a.data, horaInicio: a.horaInicio || "", horaFim: a.horaFim || "", clienteNome: a.clienteNome || "", tipo: a.titulo || "—", fonte: "Compromisso" }));
    return [...atRows, ...compRows].sort((x, y) => x.data.localeCompare(y.data) || x.horaInicio.localeCompare(y.horaInicio));
  }, [atividades, form.executor, form.data]);

  return (
    <Janela aoFechar={onClose} className={modalOverlayCls}>
      <div className={modalBoxCls} style={{ maxWidth: 920 }}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{editing ? "Editar Atendimento" : "Novo Atendimento"}</h2>
          <button aria-label="Fechar" onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-400"><X size={20} /></button>
        </div>
        <div className="px-6 py-4 space-y-4 overflow-y-auto max-h-[75vh]">

          {/* Linha 1: Cliente + Notificação + Antecedência */}
          <div className="flex gap-3 items-end">
            <div className="flex-1 relative">
              <label htmlFor="agenda-unificada-cliente" className={labelCls}>Cliente</label>
              <input id="agenda-unificada-cliente"
                className={inputCls}
                placeholder="Digite o nome do cliente..."
                value={form.clienteNome}
                onChange={e => onClienteChange(e.target.value)}
                onFocus={() => { if (clienteSug.length > 0) setClienteSugOpen(true); }}
                onBlur={() => setTimeout(() => setClienteSugOpen(false), 150)}
                autoComplete="off"
              />
              {clienteSugOpen && clienteSug.length > 0 && (
                <ul className="absolute z-suspenso left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                  {clienteSug.map(s => (
                    <li key={s} className="px-3 py-2 hover:bg-brand-50 dark:hover:bg-brand-900/20 cursor-pointer text-gray-800 dark:text-gray-200" onMouseDown={() => onClienteSelect(s)}>{s}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="pb-1.5 shrink-0">
              <label className={checkLabelCls}>
                <input type="checkbox" className={checkboxCls} checked={!!form.notificacao} onChange={e => setField("notificacao", e.target.checked)} />
                Notificação automática
              </label>
            </div>
            <div className="shrink-0" style={{ width: "110px" }}>
              <label htmlFor="agenda-unificada-antecedencia-dias" className={labelCls + " whitespace-nowrap"}>Antecedência (dias)</label>
              <input id="agenda-unificada-antecedencia-dias" type="number" min={0} value={form.antecedencia} onChange={e => setField("antecedencia", e.target.value)} className={inputCls} placeholder="ex: 1" />
            </div>
          </div>

          {/* Linha 2: Data + CalendarPlus + Hora Início + Hora Fim + Opção + Escritório */}
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label htmlFor="agenda-unificada-data" className={labelCls}>Data</label>
              <div className="relative" style={{ width: "130px" }}>
                <DateInput id="agenda-unificada-data" value={form.data} onChange={e => setField("data", e.target.value)} className={inputCls} />
              </div>
            </div>
            {!editing && (
              <div className="pt-5 relative shrink-0">
                <button
                  type="button"
                  onClick={() => setDatasOpen(true)}
                  className="relative p-2 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition"
                  title="Datas adicionais — repetir em outras datas"
                >
                  <CalendarPlus size={16} />
                  {datasAdicionais.length > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-blue-600 text-white text-2xs font-bold rounded-full w-4 h-4 flex items-center justify-center">{datasAdicionais.length}</span>
                  )}
                </button>
              </div>
            )}
            <div>
              <label className={labelCls}>Hora Início</label>
              <div className="relative" style={{ width: "95px" }}>
                <input
                  ref={horaInicioRef}
                  type="time"
                  value={form.horaInicio}
                  onChange={e => setField("horaInicio", e.target.value)}
                  onFocus={() => setHoraInicioFocused(true)}
                  onBlur={() => setHoraInicioFocused(false)}
                  className={inputCls}
                  style={{ width: "95px" }}
                />
                {(form.horaInicio || horaInicioFocused) && (
                  <button aria-label="Fechar"
                    type="button"
                    onMouseDown={e => { e.preventDefault(); if (horaInicioRef.current) horaInicioRef.current.value = ""; setField("horaInicio", ""); setHoraInicioFocused(false); }}
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className={labelCls}>Hora Fim</label>
              <div className="relative" style={{ width: "95px" }}>
                <input
                  ref={horaFimRef}
                  type="time"
                  value={form.horaFim}
                  onChange={e => setField("horaFim", e.target.value)}
                  onFocus={() => setHoraFimFocused(true)}
                  onBlur={() => setHoraFimFocused(false)}
                  className={inputCls}
                  style={{ width: "95px" }}
                />
                {(form.horaFim || horaFimFocused) && (
                  <button aria-label="Fechar"
                    type="button"
                    onMouseDown={e => { e.preventDefault(); if (horaFimRef.current) horaFimRef.current.value = ""; setField("horaFim", ""); setHoraFimFocused(false); }}
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
            <div className="shrink-0">
              <label className={labelCls}>Opção</label>
              <div className="flex gap-3 mt-1">
                {["Virtual", "Presencial"].map(op => (
                  <label key={op} className={checkLabelCls}>
                    <input type="radio" name="novoAtendOpcao" value={op} checked={form.opcao === op} onChange={() => setField("opcao", op)} className={radioCls} />
                    {op}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex-1 min-w-[160px]">
              <label htmlFor="agenda-unificada-escritorio" className={labelCls}>Escritório</label>
              <select id="agenda-unificada-escritorio" value={form.escritorio} onChange={e => setField("escritorio", e.target.value)} className={selectCls}>
                <option value="">— Selecione —</option>
                {escritorios.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
          </div>

          {/* Linha 3: Executor + Tipo + Assunto */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="agenda-unificada-executor" className={labelCls}>Executor</label>
              <select id="agenda-unificada-executor" value={form.executor} onChange={e => setField("executor", e.target.value)} className={selectCls}>
                <option value="">— Selecione —</option>
                {executores.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="agenda-unificada-tipo-atendimento" className={labelCls}>Tipo Atendimento</label>
              <ComCadastroRapido tipo="tipos-atendimento" nomeItem="tipo de atendimento" aoCriar={(i) => { setTipos((l) => comTextoNovo(l, i.descricao)); setField("tipoAtendimento", i.descricao); }}>
                <select id="agenda-unificada-tipo-atendimento" value={form.tipoAtendimento} onChange={e => setField("tipoAtendimento", e.target.value)} className={selectCls}>
                  <option value="">— Selecione —</option>
                  {tipos.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </ComCadastroRapido>
            </div>
            <div>
              <label htmlFor="agenda-unificada-assunto" className={labelCls}>Assunto</label>
              <ComCadastroRapido tipo="assuntos-atendimento" nomeItem="assunto do atendimento" aoCriar={(i) => { setAssuntos((l) => comTextoNovo(l, i.descricao)); setField("assunto", i.descricao); }}>
                <select id="agenda-unificada-assunto" value={form.assunto} onChange={e => setField("assunto", e.target.value)} className={selectCls}>
                  <option value="">— Selecione —</option>
                  {assuntos.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </ComCadastroRapido>
            </div>
          </div>

          {/* Linha 4: Detalhamento */}
          <div>
            <label htmlFor="agenda-unificada-detalhamento" className={labelCls}>Detalhamento</label>
            <textarea id="agenda-unificada-detalhamento" className={textareaCls} value={form.detalhamento} onChange={e => setField("detalhamento", e.target.value)} />
          </div>

          {/* Agenda do Executor */}
          {form.executor && (
            <div className="border border-gray-200 dark:border-gray-600 rounded-xl overflow-hidden">
              <div className="bg-gray-50 dark:bg-gray-700/50 px-3 py-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">
                  Agenda do Executor — {form.executor}
                </span>
                <span className="text-2xs text-gray-400">{agendaExRows.length} registro(s)</span>
              </div>
              <div className="max-h-40 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-100 dark:bg-gray-700 sticky top-0">
                    <tr>
                      <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide">Data</th>
                      <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide">Início</th>
                      <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide">Fim</th>
                      <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide">Nome do Cliente</th>
                      <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide">Tipo</th>
                      <th className="px-2 py-1.5 text-left text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide">Origem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {agendaExRows.length === 0 ? (
                      <ListaVazia comoLinha compacto colunas={6} titulo="Nenhum registro agendado para este executor" />
                    ) : agendaExRows.map(it => (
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
          )}
        </div>
        <div className={modalFooterCls}>
          <button onClick={onClose} className={btnSecondaryCls}>Cancelar</button>
          {editing && onConfirmar && (
            <button
              onClick={onConfirmar}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition"
            >
              <Check size={15} /> Concluir Atendimento
            </button>
          )}
          <button onClick={onSave} disabled={saving} className={btnPrimaryCls}>
            {saving ? "Gravando..." : "Gravar"}
          </button>
        </div>
      </div>

      {/* Mini-modal: Datas adicionais */}
      {datasOpen && (
        <Janela aoFechar={() => setDatasOpen(false)} className={modalOverlayCls} onClick={e => { if (e.target === e.currentTarget) setDatasOpen(false); }}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Datas adicionais</h2>
              <button aria-label="Fechar" onClick={() => setDatasOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-3">
              <p className="text-sm text-gray-500 dark:text-gray-400">O registro será repetido nas datas selecionadas abaixo.</p>
              <div className="flex gap-2">
                <DateInput value={novaData} onChange={e => setNovaData(e.target.value)} className={`${inputCls} flex-1`} />
                <button
                  type="button"
                  onClick={() => {
                    if (novaData && !datasAdicionais.includes(novaData)) {
                      setDatasAdicionais(prev => [...prev, novaData].sort());
                      setNovaData("");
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
                      <span className="text-gray-800 dark:text-white">{fmtDate(d)}</span>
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
              <button onClick={() => setDatasOpen(false)} className={btnSecondaryCls}>Fechar</button>
            </div>
          </div>
        </Janela>
      )}
    </Janela>
  );
};

// ─── Sub-component: Detalhe genérico (tarefa / audiência / prazo) ────────────

const DetalheGenericoModal: React.FC<{
  a: AtividadeUnificada;
  onClose: () => void;
}> = ({ a, onClose }) => {
  const cfg = TIPO_CONFIG[a.tipo];
  const row = (label: string, value: string | null | undefined) =>
    value ? (
      <div className="flex flex-col gap-0.5">
        <span className={labelCls}>{label}</span>
        <span className="text-sm text-gray-800 dark:text-white">{value}</span>
      </div>
    ) : null;

  return (
    <Janela aoFechar={onClose} className={modalOverlayCls}>
      <div className={modalBoxCls} style={{ maxWidth: 520 }}>
        <div className={modalHeaderCls}>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full" style={{ backgroundColor: cfg.color }} />
            <h2 className={modalTitleCls}>Detalhes — {cfg.singular}</h2>
          </div>
          <button aria-label="Fechar" onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto max-h-[70vh]">
          {row("Título / Assunto", a.titulo)}
          <div className="grid grid-cols-2 gap-4">
            {row("Data", fmtDate(a.data))}
            {a.dataFim ? row("Data Fim", fmtDate(a.dataFim)) : null}
          </div>
          {(a.horaInicio || a.horaFim) && (
            <div className="grid grid-cols-2 gap-4">
              {row("Hora Início", a.horaInicio?.slice(0, 5) ?? null)}
              {row("Hora Fim", a.horaFim?.slice(0, 5) ?? null)}
            </div>
          )}
          {row("Cliente", a.clienteNome)}
          <div className="grid grid-cols-2 gap-4">
            {row("Executor / Responsável", a.executor)}
            {row("Setor", a.setor)}
          </div>
          {row("Detalhamento", a.detalhamento)}
          {a.situacao && (
            <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
              <span
                className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold"
                style={{ backgroundColor: cfg.bg, color: cfg.textColor }}
              >
                {a.situacao}
              </span>
            </div>
          )}
        </div>
        <div className={modalFooterCls}>
          {a.link && <Link to={a.link} className={btnSecondaryCls}>Abrir no Jurídico</Link>}
          <button onClick={onClose} className={btnSecondaryCls}>Fechar</button>
        </div>
      </div>
    </Janela>
  );
};

// ─── Sub-component: Compromisso modal ────────────────────────────────────────

const CompromissoModal: React.FC<{
  form: typeof emptyComp;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyComp>>;
  editing: boolean;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
  usuariosList: string[];
  tiposCompromisso: string[];
  /** Põe na lista o tipo cadastrado pelo "+". */
  setTiposCompromisso: React.Dispatch<React.SetStateAction<string[]>>;
}> = ({ form, setForm, editing, saving, onSave, onClose, usuariosList, tiposCompromisso, setTiposCompromisso }) => {
  const F = <K extends keyof typeof emptyComp>(k: K, v: (typeof emptyComp)[K]) =>
    setForm(p => ({ ...p, [k]: v }));

  return (
    <Janela aoFechar={onClose} className={modalOverlayCls}>
      <div className={modalBoxCls} style={{ maxWidth: 600 }}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{editing ? "Editar Compromisso" : "Novo Compromisso"}</h2>
          <button aria-label="Fechar" onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto max-h-[70vh]">
          <div className="w-1/2">
            <label htmlFor="agenda-unificada-executor-2" className={labelCls}>Executor</label>
            <select id="agenda-unificada-executor-2" value={form.executor} onChange={e => F("executor", e.target.value)} className={selectCls}>
              <option value="">-- Selecione --</option>
              {usuariosList.map(nome => (
                <option key={nome} value={nome}>{nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="agenda-unificada-compromisso" className={labelCls}>Compromisso</label>
            <ComCadastroRapido tipo="tipos-compromisso" nomeItem="tipo de compromisso" aoCriar={(i) => { setTiposCompromisso((l) => comTextoNovo(l, i.descricao)); F("compromisso", i.descricao); }}>
              <select id="agenda-unificada-compromisso" value={form.compromisso} onChange={e => F("compromisso", e.target.value)} className={selectCls}>
                <option value="">-- Selecione --</option>
                {tiposCompromisso.map(tipo => (
                  <option key={tipo} value={tipo}>{tipo}</option>
                ))}
              </select>
            </ComCadastroRapido>
          </div>
          <div>
            <label htmlFor="agenda-unificada-local" className={labelCls}>Local</label>
            <input id="agenda-unificada-local" type="text" value={form.local} onChange={e => F("local", e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div>
              <label htmlFor="agenda-unificada-data-inicio" className={labelCls}>Data Início</label>
              <DateInput id="agenda-unificada-data-inicio" value={form.data} onChange={e => F("data", e.target.value)} placeholder="dd/mm/aaaa" />
            </div>
            <div>
              <label htmlFor="agenda-unificada-hora-inicio" className={labelCls}>Hora Início</label>
              <input id="agenda-unificada-hora-inicio" type="time" value={form.horaInicio} onChange={e => F("horaInicio", e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="agenda-unificada-data-fim" className={labelCls}>Data Fim</label>
              <DateInput id="agenda-unificada-data-fim" value={form.dataFim} onChange={e => F("dataFim", e.target.value)} placeholder="dd/mm/aaaa" />
            </div>
            <div>
              <label htmlFor="agenda-unificada-hora-fim" className={labelCls}>Hora Fim</label>
              <input id="agenda-unificada-hora-fim" type="time" value={form.horaFim} onChange={e => F("horaFim", e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label htmlFor="agenda-unificada-detalhamento-2" className={labelCls}>Detalhamento</label>
            <textarea id="agenda-unificada-detalhamento-2" value={form.detalhamento} onChange={e => F("detalhamento", e.target.value)} rows={3} className={textareaCls} />
          </div>
          <label className={checkLabelCls}>
            <input
              type="checkbox"
              checked={form.confirmado}
              onChange={e => F("confirmado", e.target.checked)}
              className={checkboxCls}
            />
            Compromisso realizado
          </label>
        </div>
        <div className={modalFooterCls}>
          <button onClick={onClose} className={btnSecondaryCls}>Cancelar</button>
          <button onClick={onSave} disabled={saving} className={btnPrimaryCls}>
            {saving && <Loader2 size={14} className="animate-spin" />}
            Gravar
          </button>
        </div>
      </div>
    </Janela>
  );
};

// ─── Main component ───────────────────────────────────────────────────────────

const AgendaUnificadaPage: React.FC = () => {
  const pode = usePermission("agenda");
  const { user } = useAuthContext();
  const { toast, showToast } = useToast();
  const hasJuridico = user?.modules?.includes("juridico");
  const navigate = useNavigate();
  const hasAdministrativo = user?.modules?.includes("administrativo");

  const [viewMode, setViewMode] = useState<ViewMode>("calendario");
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [saving, setSaving] = useState(false);
  const [atividades, setAtividades] = useState<AtividadeUnificada[]>([]);

  // Filters
  const [filtroDataInicio, setFiltroDataInicio] = useState("");
  const [filtroDataFim, setFiltroDataFim] = useState("");
  const [filtroExecutor, setFiltroExecutor] = useState("");
  const [filtroSetor, setFiltroSetor] = useState("");
  const [filtroCliente, setFiltroCliente] = useState("");
  const [filtroSituacao, setFiltroSituacao] = useState("Não atendidos");
  const [filtroOpcaoImpressao, setFiltroOpcaoImpressao] = useState("Relatório completo");
  const [filtroTipos, setFiltroTipos] = useState<Set<TipoAtividade>>(new Set(ALL_TIPOS));

  const clienteSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [clienteSugestoes, setClienteSugestoes] = useState<string[]>([]);
  const [clienteSugestoesOpen, setClienteSugestoesOpen] = useState(false);
  const [clienteInputValue, setClienteInputValue] = useState("");

  // Atendimento modal (detalhe/visualização)
  const [atendimentoModal, setAtendimentoModal] = useState<AtendimentoDetalhe | null>(null);

  // Novo Atendimento modal (cadastro/edição)
  const [novoAtendOpen, setNovoAtendOpen] = useState(false);
  const [editingAtendId, setEditingAtendId] = useState<number | null>(null);
  const [novoAtendForm, setNovoAtendForm] = useState<typeof emptyAtend>({ ...emptyAtend });
  const [novoAtendSaving, setNovoAtendSaving] = useState(false);
  const [novoAtendDatas, setNovoAtendDatas] = useState<string[]>([]);
  const { dialog: atendConflictDialog, askConfirm: askAtendConfirm, closeDialog: closeAtendDialog } = useConfirmDialog();
  const [atendEscritorios, setAtendEscritorios] = useState<string[]>([]);
  const [atendTipos, setAtendTipos] = useState<string[]>([]);
  const [atendAssuntos, setAtendAssuntos] = useState<string[]>([]);
  const [atendClienteSug, setAtendClienteSug] = useState<string[]>([]);
  const [atendClienteSugOpen, setAtendClienteSugOpen] = useState(false);
  const atendClienteRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Detalhe genérico (tarefa / audiência / prazo)
  const [detalheGenerico, setDetalheGenerico] = useState<AtividadeUnificada | null>(null);

  // Nova Tarefa modal
  const emptyTarefa = {
    clienteNome: "", prazo: "", prazoDesejavel: "", dataSolicitacao: new Date().toISOString().slice(0, 10),
    classificacao: "", tipoTarefa: "", objetoDemanda: "", executor: "",
    setorResponsavel: "", gestor: "", materia: "", assunto: "",
    situacao: "em-andamento", statusKanban: "novas",
    conclusao: "", observacoesConclusao: "",
  };
  const [novaTarefaOpen, setNovaTarefaOpen] = useState(false);
  const [editingTarefaId, setEditingTarefaId] = useState<number | null>(null);
  const [tarefaModalTab, setTarefaModalTab] = useState<'registro' | 'ocorrencias' | 'documentos'>('registro');
  const [novaTarefaForm, setNovaTarefaForm] = useState({ ...emptyTarefa });
  const [novaTarefaSaving, setNovaTarefaSaving] = useState(false);
  const [tarefaOptsClassificacao, setTarefaOptsClassificacao] = useState<string[]>([]);
  const [tarefaOptsTipoTarefa, setTarefaOptsTipoTarefa] = useState<string[]>([]);
  const [tarefaOptsMateria, setTarefaOptsMateria] = useState<string[]>([]);
  const [tarefaOptsAssunto, setTarefaOptsAssunto] = useState<string[]>([]);
  const [tarefaOptsSetor, setTarefaOptsSetor] = useState<string[]>([]);
  const [tarefaExecutoresOpts, setTarefaExecutoresOpts] = useState<string[]>([]);
  const [tarefaClienteSug, setTarefaClienteSug] = useState<string[]>([]);
  const [tarefaClienteSugOpen, setTarefaClienteSugOpen] = useState(false);
  const tarefaClienteRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ocorrências da tarefa
  const emptyOcorrencia = { dataOcorrencia: '', executor: '', detalhamento: '' };
  const [tarefaOcorrencias, setTarefaOcorrencias] = useState<{ id: number; dataOcorrencia: string; executor: string; detalhamento: string }[]>([]);
  const [tarefaOcorrenciaForm, setTarefaOcorrenciaForm] = useState({ ...emptyOcorrencia });
  const [tarefaOcorrenciaSearch, setTarefaOcorrenciaSearch] = useState('');
  const [tarefaOcorrenciaEditingId, setTarefaOcorrenciaEditingId] = useState<number | null>(null);
  // Travam os botões Adicionar/Gravar enquanto gravam (sem gravação duplicada por clique duplo).
  const gravacaoOcorrencia = useAcaoUnica();
  const gravacaoDocumento = useAcaoUnica();

  // Documentos da tarefa
  const emptyDocumento = { dataRegistro: '', tipoDocumento: '', descricaoDocumento: '', arquivo: null as File | null, arquivoNome: '' };
  const [tarefaDocumentos, setTarefaDocumentos] = useState<{ id: number; dataRegistro: string; tipoDocumento: string; descricaoDocumento: string; arquivo: File | null; arquivoNome: string; arquivoPath?: string }[]>([]);
  const [tarefaDocumentoForm, setTarefaDocumentoForm] = useState({ ...emptyDocumento });
  const [tarefaDocumentoSearch, setTarefaDocumentoSearch] = useState('');
  const [tarefaDocumentoEditingId, setTarefaDocumentoEditingId] = useState<number | null>(null);
  const [tarefaTiposDocumento, setTarefaTiposDocumento] = useState<{ id: number; descricao: string }[]>([]);
  const [, setTarefaDragOver] = useState(false);
  const tarefaDocumentoFileRef = useRef<HTMLInputElement>(null);

  // Compromisso modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompId, setEditingCompId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyComp);
  const [usuariosList, setUsuariosList] = useState<string[]>([]);
  const [tiposCompromisso, setTiposCompromisso] = useState<string[]>([]);

  const tiposVisiveis = useMemo<TipoAtividade[]>(() => {
    const base: TipoAtividade[] = ["atendimento", "compromisso", "tarefa"];
    if (hasJuridico) base.push("audiencia", "prazo");
    return base;
  }, [hasJuridico]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      // Prazos e audiências do Jurídico: de 6 meses atrás a 1 ano à frente.
      const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
      const periodo = { params: { de: dia(-180), ate: dia(365) } };
      const doJuridico = (url: string) =>
        hasJuridico ? api.get(url, periodo).catch(() => ({ data: [] })) : Promise.resolve({ data: [] });
      const [atendRes, geralRes, tarefasRes, prazosRes, audienciasRes] = await Promise.all([
        api.get("/v1/administrativo/agendas-atendimento"),
        api.get("/v1/administrativo/agenda-geral"),
        api.get("/v1/administrativo/tarefas"),
        doJuridico("/v1/juridico/prazos/agenda"),
        doJuridico("/v1/juridico/audiencias/agenda"),
      ]);

      const normalize = (r: { data: unknown }) =>
        Array.isArray(r.data) ? r.data : (r.data as { data?: unknown[] })?.data ?? [];

      const atendimentos = normalize(atendRes) as {
        id: number; assunto: string; tipoAtendimento: string | null; clienteNome: string; executor: string;
        data: string; horaInicio: string; horaFim: string; confirmado: boolean;
        escritorio: string; detalhamento: string;
      }[];
      const geral = normalize(geralRes) as {
        id: number; compromisso: string; clienteNome: string; executor: string;
        data: string; horaInicio: string; horaFim: string; confirmado: boolean;
        detalhamento: string;
      }[];
      const tarefas = normalize(tarefasRes) as {
        id: number; assunto: string; objetoDemanda: string; clienteNome: string;
        executor: string; prazo: string; dataSolicitacao: string; situacao: string;
        statusKanban?: string;
      }[];

      const prazos = normalize(prazosRes) as {
        id: number; processoId: number; pasta: string | null; numero: string | null;
        cliente: string | null; adverso: string | null; compromisso: string | null; executor: string | null;
        prazoFatal: string; horarioFatal: string | null; cumpridoEm: string | null; atrasado: boolean;
        detalhamento: string | null;
      }[];

      const audiencias = normalize(audienciasRes) as {
        id: number; processoId: number; pasta: string | null; numero: string | null;
        cliente: string | null; adverso: string | null; tipo: string | null; advogado: string | null;
        operador: string | null; preposto: string | null; data: string; horario: string;
        realizadaPor: string | null; providencias: string | null;
      }[];
      const hojeLocal = dia(0);

      const unified: AtividadeUnificada[] = [
        ...audiencias.map(a => ({
          id: `audiencia-${a.id}`,
          tipo: "audiencia" as TipoAtividade,
          titulo: `${a.tipo || "Audiência"} — ${a.pasta || a.numero || `processo ${a.processoId}`}`,
          clienteNome: a.cliente ?? undefined,
          executor: a.advogado ?? a.operador ?? undefined,
          data: a.data,
          horaInicio: a.horario,
          situacao: a.realizadaPor ? "Realizada" : a.data < hojeLocal ? "Sem confirmação" : "A realizar",
          concluida: Boolean(a.realizadaPor),
          rawId: a.id,
          detalhamento: [
            a.adverso ? `Parte contrária: ${a.adverso}` : null,
            a.preposto ? `Preposto: ${a.preposto}` : null,
            a.providencias,
          ].filter(Boolean).join("\n") || undefined,
          link: `/juridico/audiencias/registro?processoId=${a.processoId}&situacao=todas`,
        })),
        ...prazos.map(z => ({
          id: `prazo-${z.id}`,
          tipo: "prazo" as TipoAtividade,
          titulo: `${z.compromisso || "Prazo"} — ${z.pasta || z.numero || `processo ${z.processoId}`}`,
          clienteNome: z.cliente ?? undefined,
          executor: z.executor ?? undefined,
          data: z.prazoFatal,
          horaInicio: z.horarioFatal ?? undefined,
          situacao: z.cumpridoEm ? "Cumprido" : z.atrasado ? "Em atraso" : "Em aberto",
          concluida: Boolean(z.cumpridoEm),
          rawId: z.id,
          detalhamento: [z.adverso ? `Parte contrária: ${z.adverso}` : null, z.detalhamento].filter(Boolean).join("\n") || undefined,
          link: `/juridico/prazos/cadastro?processoId=${z.processoId}`,
        })),
        ...atendimentos.map(a => ({
          id: `atendimento-${a.id}`,
          tipo: "atendimento" as TipoAtividade,
          titulo: a.tipoAtendimento || a.assunto || "Atendimento",
          clienteNome: a.clienteNome,
          executor: a.executor,
          setor: a.escritorio,
          data: a.data,
          horaInicio: a.horaInicio,
          horaFim: a.horaFim,
          situacao: a.confirmado ? "Atendido" : "Em aberto",
          concluida: a.confirmado === true,
          rawId: a.id,
          detalhamento: a.detalhamento,
        })),
        ...geral.map(g => ({
          id: `compromisso-${g.id}`,
          tipo: "compromisso" as TipoAtividade,
          titulo: g.compromisso || "Compromisso",
          clienteNome: g.clienteNome,
          executor: g.executor,
          data: g.data,
          dataFim: (g as { dataFim?: string }).dataFim || undefined,
          horaInicio: g.horaInicio,
          horaFim: g.horaFim,
          situacao: g.confirmado ? "Confirmado" : "Pendente",
          concluida: g.confirmado === true,
          rawId: g.id,
          detalhamento: g.detalhamento,
        })),
        ...tarefas.map(t => ({
          id: `tarefa-${t.id}`,
          tipo: "tarefa" as TipoAtividade,
          titulo: t.assunto || t.objetoDemanda || "Tarefa",
          clienteNome: t.clienteNome,
          executor: t.executor,
          data: t.prazo || t.dataSolicitacao,
          situacao: t.situacao,
          statusKanban: t.statusKanban,
          concluida: t.situacao === "concluida",
          rawId: t.id,
        })),
      ];

      setAtividades(unified);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, [hasJuridico]);

  useEffect(() => { loadData(); }, [loadData]);

  const executores = useMemo(() =>
    [...new Set(atividades.map(a => a.executor).filter(Boolean) as string[])].sort()
  , [atividades]);

  const setores = useMemo(() =>
    [...new Set(atividades.map(a => a.setor).filter(Boolean) as string[])].sort()
  , [atividades]);

  const filteredAtividades = useMemo(() => {
    return atividades.filter(a => {
      if (filtroSituacao === "Não atendidos" && a.concluida) return false;
      if (filtroSituacao === "Atendidos" && !a.concluida) return false;
      if (!tiposVisiveis.includes(a.tipo)) return false;
      if (!filtroTipos.has(a.tipo)) return false;
      if (filtroDataInicio && !filtroDataFim && a.data !== filtroDataInicio) return false;
      if (filtroDataInicio && filtroDataFim && a.data < filtroDataInicio) return false;
      if (filtroDataFim && a.data > filtroDataFim) return false;
      if (filtroExecutor && a.executor !== filtroExecutor) return false;
      if (filtroSetor && a.setor !== filtroSetor) return false;
      if (filtroCliente && !a.clienteNome?.toLowerCase().includes(filtroCliente.toLowerCase())) return false;
      return true;
    });
  }, [atividades, tiposVisiveis, filtroTipos, filtroSituacao, filtroDataInicio, filtroDataFim, filtroExecutor, filtroSetor, filtroCliente]);

  const calendarEvents = useMemo(() => {
    return filteredAtividades.map(a => {
      const cfg = TIPO_CONFIG[a.tipo];
      return {
        id: a.id,
        title: TIPO_CONFIG[a.tipo].singular,
        start: a.horaInicio ? `${a.data}T${a.horaInicio}` : a.data,
        end: a.dataFim
          ? (() => { const d = new Date(a.dataFim + "T00:00:00"); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); })()
          : a.horaFim ? `${a.data}T${a.horaFim}` : undefined,
        backgroundColor: cfg.bg,
        borderColor: cfg.color,
        textColor: cfg.textColor,
        extendedProps: { tipo: a.tipo, rawId: a.rawId, clienteNome: a.clienteNome, executor: a.executor, detalhamento: a.detalhamento, horaFim: a.horaFim, dataInicio: a.data, dataFim: a.dataFim },
      };
    });
  }, [filteredAtividades]);

  const toggleTipo = (tipo: TipoAtividade) => {
    setFiltroTipos(prev => {
      const next = new Set(prev);
      if (next.has(tipo)) next.delete(tipo);
      else next.add(tipo);
      return next;
    });
  };

  const buscarClientes = useCallback((texto: string) => {
    if (clienteSearchRef.current) clearTimeout(clienteSearchRef.current);
    if (!texto.trim() || texto.length < 2) { setClienteSugestoes([]); setClienteSugestoesOpen(false); return; }
    clienteSearchRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&limit=10`);
        const inner = res.data?.data ?? res.data;
        const data: { nome: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
        setClienteSugestoes(data.map(d => d.nome).filter(Boolean));
        setClienteSugestoesOpen(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
  }, []);

  const limparFiltros = () => {
    setFiltroExecutor("");
    setFiltroSetor("");
    setFiltroDataInicio("");
    setFiltroDataFim("");
    setFiltroSituacao("Não atendidos");
    setFiltroCliente("");
    setClienteInputValue("");
    setClienteSugestoes([]);
    setFiltroOpcaoImpressao("Relatório completo");
    setFiltroTipos(new Set(ALL_TIPOS));
  };

  const openEditTarefa = async (a: AtividadeUnificada) => {
    resetTarefaModal();
    try {
      const res = await api.get(`/v1/administrativo/tarefas/${a.rawId}`);
      const d = res.data?.data ?? res.data;
      setEditingTarefaId(a.rawId);
      setNovaTarefaForm({
        clienteNome: d.clienteNome || "",
        prazo: d.prazo || "",
        prazoDesejavel: d.prazoDesejavel || "",
        dataSolicitacao: d.dataSolicitacao || new Date().toISOString().slice(0, 10),
        classificacao: d.classificacao || "",
        tipoTarefa: d.tipoTarefa || "",
        objetoDemanda: d.objetoDemanda || "",
        executor: d.executor || "",
        setorResponsavel: d.setorResponsavel || "",
        gestor: d.gestor || "",
        materia: d.materia || "",
        assunto: d.assunto || "",
        situacao: d.situacao || "em-andamento",
        statusKanban: d.statusKanban || "novas",
        conclusao: d.conclusao || "",
        observacoesConclusao: d.observacoesConclusao || "",
      });
      setTarefaClienteSug([]);
      setTarefaClienteSugOpen(false);
      setNovaTarefaOpen(true);
      api.get(`/v1/administrativo/tarefas/${a.rawId}/ocorrencias`)
        .then(r => setTarefaOcorrencias(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
        .catch(() => {});
      api.get(`/v1/administrativo/tarefas/${a.rawId}/documentos`)
        .then(r => setTarefaDocumentos(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
        .catch(() => {});
      api.get("/v1/users?page=1&limit=100").then(r => {
        const lista = r.data?.data?.data ?? r.data?.data ?? [];
        setTarefaExecutoresOpts((lista as { nome: string }[]).map(u => u.nome).filter(Boolean).sort());
      }).catch(() => {});
      api.get("/v1/tabelas/class-tarefas").then(r => setTarefaOptsClassificacao(pickOpts(r, "descricao"))).catch(() => {});
      api.get("/v1/tabelas/tipos-tarefa").then(r => setTarefaOptsTipoTarefa(pickOpts(r, "descricao"))).catch(() => {});
      api.get("/v1/tabelas/materias").then(r => setTarefaOptsMateria(pickOpts(r, "descricao"))).catch(() => {});
      api.get("/v1/tabelas/assuntos-tarefas").then(r => setTarefaOptsAssunto(pickOpts(r, "descricao"))).catch(() => {});
      api.get("/v1/estrutura-organizacional").then(r => setTarefaOptsSetor(pickOpts(r, "setor"))).catch(() => {});
      if (tarefaTiposDocumento.length === 0) {
        api.get("/v1/tabelas/tipos-documentos").then(r => setTarefaTiposDocumento(Array.isArray(r.data) ? r.data : (r.data.data ?? []))).catch(() => {});
      }
    } catch {
      showToast("error", "Erro ao carregar tarefa");
    }
  };

  const handleCardClick = async (a: AtividadeUnificada) => {
    if (a.tipo === "atendimento" || a.tipo === "compromisso") {
      await handleEventClick(a.rawId, a.tipo);
    } else if (a.tipo === "tarefa") {
      await openEditTarefa(a);
    } else {
      setDetalheGenerico(a);
    }
  };

  const handleEventClick = async (rawId: number, tipo: TipoAtividade) => {
    if (tipo === "atendimento") {
      try {
        const res = await api.get(`/v1/administrativo/agendas-atendimento/${rawId}`);
        const d = res.data?.data ?? res.data;
        setEditingAtendId(rawId);
        setNovoAtendDatas([]);
        setNovoAtendForm({
          clienteNome: d.clienteNome || "",
          data: d.data || "",
          horaInicio: d.horaInicio || "",
          horaFim: d.horaFim || "",
          opcao: d.opcao || "Virtual",
          escritorio: d.escritorio || "",
          executor: d.executor || "",
          tipoAtendimento: d.tipoAtendimento || "",
          assunto: d.assunto || "",
          detalhamento: d.detalhamento || "",
          notificacao: d.notificacao ?? false,
          antecedencia: d.antecedencia != null ? String(d.antecedencia) : "",
        });
        setNovoAtendOpen(true);
        if (atendEscritorios.length === 0) {
          api.get("/v1/escritorios").then(r => {
            const inner = r.data?.data ?? r.data;
            setAtendEscritorios((Array.isArray(inner) ? inner : inner?.data ?? []).map((x: { escritorio: string }) => x.escritorio).filter(Boolean).sort());
          }).catch(() => {});
        }
        if (atendTipos.length === 0) {
          api.get("/v1/tabelas/tipos-atendimento").then(r => {
            const inner = r.data?.data ?? r.data;
            setAtendTipos((Array.isArray(inner) ? inner : inner?.data ?? []).map((x: { descricao: string }) => x.descricao).filter(Boolean).sort());
          }).catch(() => {});
        }
        if (atendAssuntos.length === 0) {
          api.get("/v1/tabelas/assuntos-atendimento").then(r => {
            const inner = r.data?.data ?? r.data;
            setAtendAssuntos((Array.isArray(inner) ? inner : inner?.data ?? []).map((x: { descricao: string }) => x.descricao).filter(Boolean).sort());
          }).catch(() => {});
        }
        if (usuariosList.length === 0) {
          api.get("/v1/users?page=1&limit=100").then(r => {
            const inner = r.data?.data ?? r.data;
            setUsuariosList((Array.isArray(inner) ? inner : inner?.data ?? []).map((u: { nome: string }) => u.nome).filter(Boolean).sort());
          }).catch(() => {});
        }
      } catch {
        showToast("error", "Erro ao carregar atendimento");
      }
      return;
    }
    if (tipo === "tarefa") {
      const a = atividades.find(x => x.tipo === "tarefa" && x.rawId === rawId);
      if (a) await openEditTarefa(a);
      return;
    }
    if (tipo !== "compromisso") return;
    try {
      const res = await api.get(`/v1/administrativo/agenda-geral/${rawId}`);
      const d = res.data?.data ?? res.data;
      setEditingCompId(rawId);
      setForm({
        data: d.data || "",
        dataFim: d.dataFim || "",
        horaInicio: d.horaInicio || "",
        horaFim: d.horaFim || "",
        executor: d.executor || "",
        compromisso: d.compromisso || "",
        clienteNome: d.clienteNome || "",
        detalhamento: d.detalhamento || "",
        local: d.local || "",
        confirmado: d.confirmado || false,
      });
      setModalOpen(true);
      if (usuariosList.length === 0) {
        api.get("/v1/users?page=1&limit=100").then(res2 => {
          const inner = res2.data?.data ?? res2.data;
          const data: { nome: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
          setUsuariosList(data.map((u: { nome: string }) => u.nome).filter(Boolean).sort());
        }).catch(() => {});
      }
      if (tiposCompromisso.length === 0) {
        api.get("/v1/tabelas/tipos-compromisso").then(res2 => {
          const inner = res2.data?.data ?? res2.data;
          const data: { descricao: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
          setTiposCompromisso(data.map((t: { descricao: string }) => t.descricao).filter(Boolean).sort());
        }).catch(() => {});
      }
    } catch {
      showToast("error", "Erro ao carregar compromisso");
    }
  };

  const openNovoCompromisso = (dateStr?: string) => {
    setEditingCompId(null);
    setForm({ ...emptyComp, data: dateStr || "" });
    setModalOpen(true);
    if (usuariosList.length === 0) {
      api.get("/v1/users?page=1&limit=100").then(res => {
        const inner = res.data?.data ?? res.data;
        const data: { nome: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
        setUsuariosList(data.map((u: { nome: string }) => u.nome).filter(Boolean).sort());
      }).catch(() => {});
    }
    if (tiposCompromisso.length === 0) {
      api.get("/v1/tabelas/tipos-compromisso").then(res => {
        const inner = res.data?.data ?? res.data;
        const data: { descricao: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
        setTiposCompromisso(data.map((t: { descricao: string }) => t.descricao).filter(Boolean).sort());
      }).catch(() => {});
    }
  };

  const handleSaveCompromisso = async () => {
    if (!form.data) {
      showToast("error", "Preencha a data de início");
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      horaInicio: form.horaInicio || null,
      horaFim: form.horaFim || null,
      dataFim: form.dataFim || null,
    };
    try {
      if (editingCompId !== null) {
        await api.put(`/v1/administrativo/agenda-geral/${editingCompId}`, payload);
        showToast("success", "Compromisso atualizado");
      } else {
        await api.post("/v1/administrativo/agenda-geral", payload);
        showToast("success", "Compromisso adicionado");
      }
      setModalOpen(false);
      await loadData();
    } catch {
      showToast("error", "Erro ao salvar compromisso");
    } finally {
      setSaving(false);
    }
  };

  const openNovoAtendimento = () => {
    setNovoAtendForm({ ...emptyAtend });
    setNovoAtendDatas([]);
    setEditingAtendId(null);
    setNovoAtendOpen(true);
    if (atendEscritorios.length === 0) {
      api.get("/v1/escritorios").then(res => {
        const inner = res.data?.data ?? res.data;
        setAtendEscritorios((Array.isArray(inner) ? inner : inner?.data ?? []).map((d: { escritorio: string }) => d.escritorio).filter(Boolean).sort());
      }).catch(() => {});
    }
    if (atendTipos.length === 0) {
      api.get("/v1/tabelas/tipos-atendimento").then(res => {
        const inner = res.data?.data ?? res.data;
        setAtendTipos((Array.isArray(inner) ? inner : inner?.data ?? []).map((d: { descricao: string }) => d.descricao).filter(Boolean).sort());
      }).catch(() => {});
    }
    if (atendAssuntos.length === 0) {
      api.get("/v1/tabelas/assuntos-atendimento").then(res => {
        const inner = res.data?.data ?? res.data;
        setAtendAssuntos((Array.isArray(inner) ? inner : inner?.data ?? []).map((d: { descricao: string }) => d.descricao).filter(Boolean).sort());
      }).catch(() => {});
    }
    if (usuariosList.length === 0) {
      api.get("/v1/users?page=1&limit=100").then(res2 => {
        const inner = res2.data?.data ?? res2.data;
        setUsuariosList((Array.isArray(inner) ? inner : inner?.data ?? []).map((u: { nome: string }) => u.nome).filter(Boolean).sort());
      }).catch(() => {});
    }
  };

  const doSaveAtendimento = async () => {
    setNovoAtendSaving(true);
    try {
      const payload = {
        ...novoAtendForm,
        antecedencia: novoAtendForm.antecedencia ? Number(novoAtendForm.antecedencia) : null,
      };
      if (editingAtendId !== null) {
        await api.put(`/v1/administrativo/agendas-atendimento/${editingAtendId}`, payload);
        showToast("success", "Atendimento atualizado");
      } else {
        const todasAsDatas = [novoAtendForm.data, ...novoAtendDatas.filter(d => d !== novoAtendForm.data)];
        await Promise.all(todasAsDatas.map(data => api.post("/v1/administrativo/agendas-atendimento", { ...payload, data })));
        showToast("success", todasAsDatas.length > 1 ? `${todasAsDatas.length} atendimentos adicionados` : "Atendimento adicionado");
      }
      setNovoAtendOpen(false);
      setEditingAtendId(null);
      setNovoAtendDatas([]);
      await loadData();
    } catch {
      showToast("error", "Erro ao salvar atendimento");
    } finally {
      setNovoAtendSaving(false);
    }
  };

  const handleConfirmarAtendimento = async () => {
    if (editingAtendId === null) return;
    try {
      await api.put(`/v1/administrativo/agendas-atendimento/${editingAtendId}`, {
        confirmado: true,
        confirmadoEm: new Date().toISOString(),
        confirmadoPor: user?.name ?? "",
      });
      showToast("success", "Atendimento concluído");
      setNovoAtendOpen(false);
      setEditingAtendId(null);
      await loadData();
    } catch {
      showToast("error", "Erro ao concluir atendimento");
    }
  };

  const handleSaveAtendimento = () => {
    if (!novoAtendForm.data) { showToast("error", "Preencha a data"); return; }
    const todasAsDatas = editingAtendId !== null
      ? [novoAtendForm.data]
      : [novoAtendForm.data, ...novoAtendDatas.filter(d => d !== novoAtendForm.data)];
    if (novoAtendForm.executor && novoAtendForm.horaInicio && novoAtendForm.horaFim) {
      const conflitos = atividades.filter(a => {
        if (a.tipo !== "atendimento") return false;
        if (a.rawId === editingAtendId) return false; // ignora o próprio registro
        if (a.executor !== novoAtendForm.executor) return false;
        if (!todasAsDatas.includes(a.data)) return false;
        return (a.horaInicio || "") < novoAtendForm.horaFim && (a.horaFim || "") > novoAtendForm.horaInicio;
      });
      if (conflitos.length > 0) {
        const c = conflitos[0];
        askAtendConfirm({
          title: "Conflito de horário detectado",
          message: `Já existe um atendimento para ${novoAtendForm.executor} neste horário:\n\n${fmtDate(c.data)} — ${c.horaInicio} às ${c.horaFim}\nCliente: ${c.clienteNome || "—"}\n\nDeseja incluir o registro mesmo assim?`,
          confirmLabel: "Incluir mesmo assim",
          variant: "warning",
          onConfirm: async () => { closeAtendDialog(); await doSaveAtendimento(); },
        });
        return;
      }
    }
    doSaveAtendimento();
  };

  const buscarClientesAtend = (texto: string) => {
    if (atendClienteRef.current) clearTimeout(atendClienteRef.current);
    if (!texto.trim() || texto.length < 2) { setAtendClienteSug([]); setAtendClienteSugOpen(false); return; }
    atendClienteRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&limit=10`);
        const inner = res.data?.data ?? res.data;
        setAtendClienteSug((Array.isArray(inner) ? inner : inner?.data ?? []).map((d: { nome: string }) => d.nome).filter(Boolean));
        setAtendClienteSugOpen(true);
      } catch { setAtendClienteSug([]); }
    }, 300);
  };

  const pickOpts = (res: { data: unknown }, field: string): string[] => {
    const outer = (res.data as { data?: unknown })?.data ?? res.data;
    const d = Array.isArray(outer) ? outer : ((outer as { data?: unknown })?.data ?? outer);
    return (Array.isArray(d) ? d : []).map((x: Record<string, string>) => x[field]).filter(Boolean).sort() as string[];
  };

  const resetTarefaModal = () => {
    setTarefaModalTab('registro');
    setTarefaOcorrencias([]);
    setTarefaOcorrenciaForm({ dataOcorrencia: '', executor: '', detalhamento: '' });
    setTarefaOcorrenciaSearch('');
    setTarefaOcorrenciaEditingId(null);
    setTarefaDocumentos([]);
    setTarefaDocumentoForm({ dataRegistro: '', tipoDocumento: '', descricaoDocumento: '', arquivo: null, arquivoNome: '' });
    setTarefaDocumentoSearch('');
    setTarefaDocumentoEditingId(null);
    setTarefaDragOver(false);
  };

  const openNovaTarefa = () => {
    setEditingTarefaId(null);
    setNovaTarefaForm({ ...emptyTarefa });
    setTarefaClienteSug([]);
    setTarefaClienteSugOpen(false);
    resetTarefaModal();
    setNovaTarefaOpen(true);
    if (tarefaTiposDocumento.length === 0) {
      api.get("/v1/tabelas/tipos-documentos").then(r => setTarefaTiposDocumento(Array.isArray(r.data) ? r.data : (r.data.data ?? []))).catch(() => {});
    }
    api.get("/v1/users?page=1&limit=100").then(r => {
      const lista = r.data?.data?.data ?? r.data?.data ?? [];
      setTarefaExecutoresOpts((lista as { nome: string }[]).map(u => u.nome).filter(Boolean).sort());
    }).catch(() => {});
    api.get("/v1/tabelas/class-tarefas").then(r => setTarefaOptsClassificacao(pickOpts(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/tipos-tarefa").then(r => setTarefaOptsTipoTarefa(pickOpts(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/materias").then(r => setTarefaOptsMateria(pickOpts(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/assuntos-tarefas").then(r => setTarefaOptsAssunto(pickOpts(r, "descricao"))).catch(() => {});
    api.get("/v1/estrutura-organizacional").then(r => setTarefaOptsSetor(pickOpts(r, "setor"))).catch(() => {});
  };

  const handleSaveTarefa = async () => {
    if (!novaTarefaForm.clienteNome.trim()) return;
    setNovaTarefaSaving(true);
    try {
      if (editingTarefaId !== null) {
        await api.put(`/v1/administrativo/tarefas/${editingTarefaId}`, novaTarefaForm);
        showToast("success", "Tarefa atualizada");
      } else {
        await api.post("/v1/administrativo/tarefas", novaTarefaForm);
        showToast("success", "Tarefa criada");
      }
      setNovaTarefaOpen(false);
      setEditingTarefaId(null);
      loadData();
    } catch {
      showToast("error", "Erro ao salvar tarefa");
    } finally {
      setNovaTarefaSaving(false);
    }
  };

  const buscarTarefaCliente = (texto: string) => {
    if (tarefaClienteRef.current) clearTimeout(tarefaClienteRef.current);
    if (!texto.trim() || texto.length < 2) { setTarefaClienteSug([]); setTarefaClienteSugOpen(false); return; }
    tarefaClienteRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&limit=10`);
        const inner = res.data?.data ?? res.data;
        const data: { nome: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
        setTarefaClienteSug(data.map(d => d.nome).filter(Boolean));
        setTarefaClienteSugOpen(true);
      } catch { setTarefaClienteSug([]); }
    }, 300);
  };

  const handleColumnAdd = (tipo: TipoAtividade) => {
    if (tipo === "compromisso") {
      openNovoCompromisso();
    } else if (tipo === "atendimento") {
      openNovoAtendimento();
    } else if (tipo === "tarefa") {
      openNovaTarefa();
    }
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Agenda</h1>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
            <button
              onClick={() => setViewMode("calendario")}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition ${
                viewMode === "calendario"
                  ? "bg-blue-500 text-white"
                  : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
              }`}
            >
              <Calendar size={15} /> Calendário
            </button>
            <button
              onClick={() => setViewMode("colunas")}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition ${
                viewMode === "colunas"
                  ? "bg-blue-500 text-white"
                  : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
              }`}
            >
              <Columns3 size={15} /> Colunas
            </button>
          </div>
          {/* Apagar Filtros */}
          <button onClick={limparFiltros} className={btnSecondaryCls}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          {/* Botões de ação — visíveis apenas no Calendário */}
          {viewMode === "calendario" && (<>
            {/* + Atendimento — apenas para clientes com módulo Administrativo */}
            {hasAdministrativo && (
              <button
                onClick={openNovoAtendimento}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-white text-sm font-medium transition"
                style={{ backgroundColor: cor.brand500 }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = cor.brand500)}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = cor.brand500)}
              >
                <CalendarPlus size={16} /> Atendimento
              </button>
            )}
            {/* + Tarefa — apenas para clientes com módulo Administrativo */}
            {hasAdministrativo && (
              <button
                onClick={openNovaTarefa}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-white text-sm font-medium transition"
                style={{ backgroundColor: cor.success500 }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = cor.success600)}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = cor.success500)}
              >
                <ClipboardList size={16} /> Tarefa
              </button>
            )}
            {/* + Audiência e + Prazo — apenas para clientes com módulo Jurídico */}
            {hasJuridico && (<>
              <button
                onClick={() => navigate("/juridico/audiencias/registro")}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-white text-sm font-medium transition"
                style={{ backgroundColor: cor.orange500 }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = cor.orange600)}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = cor.orange500)}
              >
                <Scale size={16} /> Audiência
              </button>
              <button
                onClick={() => navigate("/juridico/prazos/cadastro")}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-white text-sm font-medium transition"
                style={{ backgroundColor: cor.error500 }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = cor.error600)}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = cor.error500)}
              >
                <AlarmClock size={16} /> Prazo
              </button>
            </>)}
            {/* Agenda Google */}
            <button
              onClick={() => window.open("https://calendar.google.com", "_blank")}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 text-sm font-medium transition"
            >
              <ExternalLink size={16} /> Agenda Google
            </button>
          </>)}
        </div>
      </div>

      {/* ── Filter bar ── */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 space-y-3">

        {/* Linha 1: Executor | Setor | Período | Situação */}
        <div className="flex flex-wrap gap-3 items-end">
          <div className="min-w-[160px] flex-1">
            <label htmlFor="agenda-unificada-executor-designado" className={labelCls}>Executor designado</label>
            <select id="agenda-unificada-executor-designado" value={filtroExecutor} onChange={e => setFiltroExecutor(e.target.value)} className={inputCls}>
              <option value="">-- Selecione --</option>
              {executores.map(ex => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </div>
          <div className="min-w-[160px] flex-1">
            <label htmlFor="agenda-unificada-setor-lotacao" className={labelCls}>Setor (Lotação)</label>
            <select id="agenda-unificada-setor-lotacao" value={filtroSetor} onChange={e => setFiltroSetor(e.target.value)} className={inputCls}>
              <option value="">-- Selecione --</option>
              {setores.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Período</label>
            <div className="flex items-center gap-2">
              <DateInput value={filtroDataInicio} onChange={e => setFiltroDataInicio(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={filtroDataFim} onChange={e => setFiltroDataFim(e.target.value)} />
            </div>
          </div>
          <div className="ml-auto">
            <label className={labelCls}>Situação</label>
            <div className="flex gap-4 mt-1">
              {["Não atendidos", "Atendidos", "Todos"].map(op => (
                <label key={op} className={checkLabelCls}>
                  <input type="radio" name="situacaoAgenda" value={op} checked={filtroSituacao === op} onChange={() => setFiltroSituacao(op)} className={radioCls} />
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
                value={clienteInputValue}
                onChange={e => { setClienteInputValue(e.target.value); setFiltroCliente(""); buscarClientes(e.target.value); }}
                onFocus={() => { if (clienteSugestoes.length > 0) setClienteSugestoesOpen(true); }}
                onBlur={() => setTimeout(() => setClienteSugestoesOpen(false), 150)}
                className={inputCls}
                placeholder="Digite o nome do cliente..."
                autoComplete="off"
              />
              {clienteInputValue && (
                <button aria-label="Fechar" onClick={() => { setClienteInputValue(""); setFiltroCliente(""); setClienteSugestoes([]); setClienteSugestoesOpen(false); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <X size={14} />
                </button>
              )}
              {clienteSugestoesOpen && clienteSugestoes.length > 0 && (
                <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                  {clienteSugestoes.map((nome, i) => (
                    <li
                      key={i}
                      onMouseDown={() => { setClienteInputValue(nome); setFiltroCliente(nome); setClienteSugestoesOpen(false); }}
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
                  <input type="radio" name="opcaoImpressaoAgenda" value={op} checked={filtroOpcaoImpressao === op} onChange={() => setFiltroOpcaoImpressao(op)} className={radioCls} />
                  {op}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Linha 3: Tipos de atividade — só no calendário */}
        {viewMode === "calendario" && <div className="flex flex-wrap gap-2">
          {tiposVisiveis.map(tipo => {
            const cfg = TIPO_CONFIG[tipo];
            const active = filtroTipos.has(tipo);
            return (
              <button
                key={tipo}
                onClick={() => toggleTipo(tipo)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border-2 transition-all"
                style={active
                  ? { borderColor: cfg.color, backgroundColor: cfg.bg, color: cfg.textColor }
                  : { borderColor: cor.gray300, backgroundColor: "transparent", color: cor.gray400 }
                }
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: active ? cfg.color : cor.gray300 }} />
                {cfg.label}
              </button>
            );
          })}
        </div>}
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="py-20 flex justify-center text-gray-400">
          <Loader2 size={32} className="animate-spin" />
        </div>
      ) : erroCarga ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
          <ErroCarregamento oQue="a agenda" aoTentarDeNovo={() => loadData()} />
        </div>
      ) : viewMode === "calendario" ? (
        <CalendarioView events={calendarEvents} onDateClick={openNovoCompromisso} onEventClick={handleEventClick} />
      ) : (
        <ColunasView atividades={filteredAtividades} tiposVisiveis={tiposVisiveis} onCardClick={handleCardClick} onAddClick={handleColumnAdd} />
      )}

      {/* ── Atendimento modal (detalhe) ── */}
      {atendimentoModal && (
        <AtendimentoModal
          data={atendimentoModal}
          onClose={() => setAtendimentoModal(null)}
        />
      )}

      {/* ── Novo Atendimento modal (cadastro) ── */}
      {novoAtendOpen && (
        <NovoAtendimentoModal
          form={novoAtendForm}
          setField={(k, v) => setNovoAtendForm(prev => ({ ...prev, [k]: v }))}
          saving={novoAtendSaving}
          onSave={handleSaveAtendimento}
          onClose={() => setNovoAtendOpen(false)}
          onConfirmar={editingAtendId !== null ? handleConfirmarAtendimento : undefined}
          escritorios={atendEscritorios}
          tipos={atendTipos}
          assuntos={atendAssuntos}
          setTipos={setAtendTipos}
          setAssuntos={setAtendAssuntos}
          executores={usuariosList}
          datasAdicionais={novoAtendDatas}
          setDatasAdicionais={setNovoAtendDatas}
          clienteSug={atendClienteSug}
          clienteSugOpen={atendClienteSugOpen}
          onClienteChange={v => { setNovoAtendForm(prev => ({ ...prev, clienteNome: v })); buscarClientesAtend(v); }}
          onClienteSelect={v => { setNovoAtendForm(prev => ({ ...prev, clienteNome: v })); setAtendClienteSugOpen(false); }}
          setClienteSugOpen={setAtendClienteSugOpen}
          atividades={atividades}
          editing={editingAtendId !== null}
        />
      )}
      <ConfirmDialog
        {...atendConflictDialog}
        onCancel={() => { closeAtendDialog(); atendConflictDialog.onCancel?.(); }}
      />

      {/* ── Detalhe genérico (tarefa / audiência / prazo) ── */}
      {detalheGenerico && (
        <DetalheGenericoModal
          a={detalheGenerico}
          onClose={() => setDetalheGenerico(null)}
        />
      )}

      {/* ── Nova Tarefa modal ── */}
      {novaTarefaOpen && (
        <Janela aoFechar={() => { setNovaTarefaOpen(false); setEditingTarefaId(null); resetTarefaModal(); }} className={modalOverlayCls}>
          <div className={`${modalBoxCls} max-w-4xl`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingTarefaId !== null ? "Editar Tarefa" : "Nova Tarefa"}</h2>
              <button aria-label="Fechar" onClick={() => { setNovaTarefaOpen(false); setEditingTarefaId(null); resetTarefaModal(); }} className={iconBtnCls}><X size={18} /></button>
            </div>

            {/* Abas */}
            <div className="border-b border-gray-200 dark:border-gray-700 px-6">
              <nav className="flex gap-0 -mb-px">
                {([
                  { key: 'registro', label: 'Registro de Tarefa' },
                  { key: 'ocorrencias', label: 'Ocorrências' },
                  { key: 'documentos', label: 'Documentos' },
                ] as const).map(({ key, label }) => (
                  <button key={key} type="button" onClick={() => setTarefaModalTab(key)}
                    className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${tarefaModalTab === key ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}>
                    {label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto space-y-4">

              {/* ── ABA: Registro de Tarefa ── */}
              {tarefaModalTab === 'registro' && (<>
                {/* Linha 1: Solicitação | Cliente */}
                <div className="flex items-end gap-4">
                  <div className="shrink-0">
                    <label htmlFor="agenda-unificada-solicitacao" className={labelCls}>Solicitação</label>
                    <DateInput id="agenda-unificada-solicitacao" value={novaTarefaForm.dataSolicitacao} onChange={e => setNovaTarefaForm(p => ({ ...p, dataSolicitacao: e.target.value }))} className={inputCls} />
                  </div>
                  <div className="w-[380px] relative shrink-0">
                    <label htmlFor="agenda-unificada-cliente-2" className={labelCls}>Cliente</label>
                    <input id="agenda-unificada-cliente-2" value={novaTarefaForm.clienteNome}
                      onChange={e => { setNovaTarefaForm(p => ({ ...p, clienteNome: e.target.value })); buscarTarefaCliente(e.target.value); }}
                      onBlur={() => setTimeout(() => setTarefaClienteSugOpen(false), 150)}
                      className={inputCls + " w-full"} placeholder="Nome do cliente..." autoComplete="off" />
                    {tarefaClienteSugOpen && tarefaClienteSug.length > 0 && (
                      <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                        {tarefaClienteSug.map((nome, i) => (
                          <li key={i} onMouseDown={() => { setNovaTarefaForm(p => ({ ...p, clienteNome: nome })); setTarefaClienteSugOpen(false); }}
                            className="px-3 py-2 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 text-gray-800 dark:text-gray-200">{nome}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                {/* Linha 2: Classificação | Tipo | Matéria */}
                <div className="grid grid-cols-3 gap-4">
                  <div><label htmlFor="agenda-unificada-classificacao" className={labelCls}>Classificação</label>
                    <ComCadastroRapido tipo="class-tarefas" nomeItem="classificação de tarefa" aoCriar={(i) => { setTarefaOptsClassificacao((l) => comTextoNovo(l, i.descricao)); setNovaTarefaForm(p => ({ ...p, classificacao: i.descricao })); }}>
                      <select id="agenda-unificada-classificacao" className={selectCls} value={novaTarefaForm.classificacao} onChange={e => setNovaTarefaForm(p => ({ ...p, classificacao: e.target.value }))}>
                        <option value="">-- Selecione --</option>
                        {tarefaOptsClassificacao.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido></div>
                  <div><label htmlFor="agenda-unificada-tipo-de-tarefa" className={labelCls}>Tipo de Tarefa</label>
                    <ComCadastroRapido tipo="tipos-tarefa" nomeItem="tipo de tarefa" aoCriar={(i) => { setTarefaOptsTipoTarefa((l) => comTextoNovo(l, i.descricao)); setNovaTarefaForm(p => ({ ...p, tipoTarefa: i.descricao })); }}>
                      <select id="agenda-unificada-tipo-de-tarefa" className={selectCls} value={novaTarefaForm.tipoTarefa} onChange={e => setNovaTarefaForm(p => ({ ...p, tipoTarefa: e.target.value }))}>
                        <option value="">-- Selecione --</option>
                        {tarefaOptsTipoTarefa.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido></div>
                  <div><label htmlFor="agenda-unificada-materia" className={labelCls}>Matéria</label>
                    <ComCadastroRapido tipo="materias" nomeItem="matéria" aoCriar={(i) => { setTarefaOptsMateria((l) => comTextoNovo(l, i.descricao)); setNovaTarefaForm(p => ({ ...p, materia: i.descricao })); }}>
                      <select id="agenda-unificada-materia" className={selectCls} value={novaTarefaForm.materia} onChange={e => setNovaTarefaForm(p => ({ ...p, materia: e.target.value }))}>
                        <option value="">-- Selecione --</option>
                        {tarefaOptsMateria.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido></div>
                </div>
                {/* Linha 3: Assunto | Executor | Setor */}
                <div className="grid grid-cols-3 gap-4">
                  <div><label htmlFor="agenda-unificada-assunto-2" className={labelCls}>Assunto</label>
                    <ComCadastroRapido tipo="assuntos-tarefas" nomeItem="assunto de tarefa" aoCriar={(i) => { setTarefaOptsAssunto((l) => comTextoNovo(l, i.descricao)); setNovaTarefaForm(p => ({ ...p, assunto: i.descricao })); }}>
                      <select id="agenda-unificada-assunto-2" className={selectCls} value={novaTarefaForm.assunto} onChange={e => setNovaTarefaForm(p => ({ ...p, assunto: e.target.value }))}>
                        <option value="">-- Selecione --</option>
                        {tarefaOptsAssunto.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido></div>
                  <div><label htmlFor="agenda-unificada-executor-3" className={labelCls}>Executor</label>
                    <select id="agenda-unificada-executor-3" className={selectCls} value={novaTarefaForm.executor} onChange={e => setNovaTarefaForm(p => ({ ...p, executor: e.target.value }))}>
                      <option value="">-- Selecione --</option>
                      {tarefaExecutoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                    </select></div>
                  <div><label htmlFor="agenda-unificada-setor" className={labelCls}>Setor</label>
                    <select id="agenda-unificada-setor" className={selectCls} value={novaTarefaForm.setorResponsavel} onChange={e => setNovaTarefaForm(p => ({ ...p, setorResponsavel: e.target.value }))}>
                      <option value="">-- Selecione --</option>
                      {tarefaOptsSetor.map(o => <option key={o} value={o}>{o}</option>)}
                    </select></div>
                </div>
                {/* Linha 4: Gestor | Prazo Desejável | Prazo Final | Conclusão (só ao editar) */}
                <div className="flex items-end gap-4 flex-wrap">
                  <div><label htmlFor="agenda-unificada-gestor-interno" className={labelCls}>Gestor Interno</label>
                    <select id="agenda-unificada-gestor-interno" className={selectCls} value={novaTarefaForm.gestor} onChange={e => setNovaTarefaForm(p => ({ ...p, gestor: e.target.value }))}>
                      <option value="">-- Selecione --</option>
                      {tarefaExecutoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                    </select></div>
                  <div><label htmlFor="agenda-unificada-prazo-desejavel" className={labelCls}>Prazo Desejável</label>
                    <DateInput id="agenda-unificada-prazo-desejavel" value={novaTarefaForm.prazoDesejavel} onChange={e => setNovaTarefaForm(p => ({ ...p, prazoDesejavel: e.target.value }))} className={inputCls} /></div>
                  <div><label htmlFor="agenda-unificada-prazo-final" className={labelCls}>Prazo Final</label>
                    <DateInput id="agenda-unificada-prazo-final" value={novaTarefaForm.prazo} onChange={e => setNovaTarefaForm(p => ({ ...p, prazo: e.target.value }))} className={inputCls} /></div>
                  {editingTarefaId !== null && (
                    <div><label htmlFor="agenda-unificada-conclusao" className={labelCls}>Conclusão</label>
                      <DateInput id="agenda-unificada-conclusao" value={novaTarefaForm.conclusao} onChange={e => setNovaTarefaForm(p => ({ ...p, conclusao: e.target.value }))} className={inputCls} /></div>
                  )}
                </div>
                {/* Linha 5: Objeto da Demanda | Observações na Conclusão (só ao editar) */}
                <div className={editingTarefaId !== null ? "grid grid-cols-2 gap-4" : ""}>
                  <div>
                    <label htmlFor="agenda-unificada-objeto-da-demanda" className={labelCls}>Objeto da Demanda</label>
                    <textarea id="agenda-unificada-objeto-da-demanda" className={textareaCls + " w-full"} rows={3} value={novaTarefaForm.objetoDemanda} onChange={e => setNovaTarefaForm(p => ({ ...p, objetoDemanda: e.target.value }))} />
                  </div>
                  {editingTarefaId !== null && (
                    <div>
                      <label htmlFor="agenda-unificada-observacoes-na-conclusao" className={labelCls}>Observações na Conclusão</label>
                      <textarea id="agenda-unificada-observacoes-na-conclusao" className={textareaCls + " w-full"} rows={3} value={novaTarefaForm.observacoesConclusao} onChange={e => setNovaTarefaForm(p => ({ ...p, observacoesConclusao: e.target.value }))} />
                    </div>
                  )}
                </div>
              </>)}

              {/* ── ABA: Ocorrências ── */}
              {tarefaModalTab === 'ocorrencias' && (
                <div className="space-y-3">
                  <div className="space-y-3">
                    <div className="flex items-end gap-4">
                      <div className="shrink-0">
                        <label htmlFor="agenda-unificada-data-da-ocorrencia" className={labelCls}>Data da Ocorrência</label>
                        <DateInput id="agenda-unificada-data-da-ocorrencia" value={tarefaOcorrenciaForm.dataOcorrencia} onChange={e => setTarefaOcorrenciaForm(p => ({ ...p, dataOcorrencia: e.target.value }))} className={inputCls} />
                      </div>
                      <div className="w-[280px] shrink-0">
                        <label htmlFor="agenda-unificada-executor-4" className={labelCls}>Executor</label>
                        <select id="agenda-unificada-executor-4" className={selectCls + " w-full"} value={tarefaOcorrenciaForm.executor} onChange={e => setTarefaOcorrenciaForm(p => ({ ...p, executor: e.target.value }))}>
                          <option value="">-- Selecione --</option>
                          {tarefaExecutoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                      <div className="flex-1" />
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => { setTarefaOcorrenciaForm({ dataOcorrencia: '', executor: '', detalhamento: '' }); setTarefaOcorrenciaEditingId(null); }} className={btnSecondaryCls}>Cancelar</button>
                        <button type="button" disabled={gravacaoOcorrencia.ocupado} onClick={() => gravacaoOcorrencia.executar(async () => {
                          if (!tarefaOcorrenciaForm.dataOcorrencia || !tarefaOcorrenciaForm.detalhamento.trim()) return;
                          if (editingTarefaId !== null) {
                            try {
                              if (tarefaOcorrenciaEditingId) {
                                const res = await api.put(`/v1/administrativo/tarefas-ocorrencias/${tarefaOcorrenciaEditingId}`, tarefaOcorrenciaForm);
                                setTarefaOcorrencias(prev => prev.map(x => x.id === tarefaOcorrenciaEditingId ? { ...tarefaOcorrenciaForm, ...res.data } : x));
                                setTarefaOcorrenciaEditingId(null);
                              } else {
                                const res = await api.post(`/v1/administrativo/tarefas/${editingTarefaId}/ocorrencias`, tarefaOcorrenciaForm);
                                setTarefaOcorrencias(prev => [...prev, { ...tarefaOcorrenciaForm, ...res.data }]);
                              }
                            } catch { showToast("error", "Erro ao salvar ocorrência"); return; }
                          } else {
                            if (tarefaOcorrenciaEditingId) {
                              setTarefaOcorrencias(prev => prev.map(x => x.id === tarefaOcorrenciaEditingId ? { ...tarefaOcorrenciaForm, id: tarefaOcorrenciaEditingId } : x));
                              setTarefaOcorrenciaEditingId(null);
                            } else {
                              setTarefaOcorrencias(prev => [...prev, { ...tarefaOcorrenciaForm, id: Date.now() }]);
                            }
                          }
                          setTarefaOcorrenciaForm({ dataOcorrencia: '', executor: '', detalhamento: '' });
                        })} className={btnPrimaryCls}>{tarefaOcorrenciaEditingId ? 'Gravar' : 'Adicionar'}</button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="agenda-unificada-detalhamento-3" className={labelCls}>Detalhamento</label>
                      <textarea id="agenda-unificada-detalhamento-3" className={textareaCls + " w-full"} rows={3} value={tarefaOcorrenciaForm.detalhamento} onChange={e => setTarefaOcorrenciaForm(p => ({ ...p, detalhamento: e.target.value }))} />
                    </div>
                  </div>
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input className={inputCls + " w-full pl-8"} placeholder="Pesquisar ocorrências..." value={tarefaOcorrenciaSearch} onChange={e => setTarefaOcorrenciaSearch(e.target.value)} />
                    {tarefaOcorrenciaSearch && <button aria-label="Limpar" onClick={() => setTarefaOcorrenciaSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
                  </div>
                  <div className={tableCardCls}>
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-700">
                        <tr>
                          <th className={thCls}>Data</th>
                          <th className={thCls}>Executor</th>
                          <th className={thCls}>Detalhamento</th>
                          <th className={thIdCls}>Id</th>
                          <th className={thAcoesCls}>Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                        {tarefaOcorrencias.filter(o => {
                          const q = tarefaOcorrenciaSearch.toLowerCase();
                          return !q || [o.executor, o.detalhamento].some(v => v?.toLowerCase().includes(q));
                        }).map((o, idx) => (
                          <tr key={o.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition">
                            <td className={tdCls}>{fmtDate(o.dataOcorrencia)}</td>
                            <td className={tdCls}>{o.executor}</td>
                            <td className={tdCls}>{o.detalhamento}</td>
                            <td className={tdIdCls}><IdBadge id={idx + 1} /></td>
                            <td className={tdAcoesCls}>
                              <button type="button" className={iconBtnCls} title="Editar" onClick={() => { setTarefaOcorrenciaEditingId(o.id); setTarefaOcorrenciaForm({ dataOcorrencia: o.dataOcorrencia ?? '', executor: o.executor ?? '', detalhamento: o.detalhamento ?? '' }); }}><Pencil size={14} /></button>
                              {pode.canEdit && <button type="button" className={iconBtnCls} title="Excluir" onClick={async () => {
                                if (editingTarefaId !== null) { try { await api.delete(`/v1/administrativo/tarefas-ocorrencias/${o.id}`); } catch { showToast("error", "Erro ao excluir"); return; } }
                                setTarefaOcorrencias(prev => prev.filter(x => x.id !== o.id));
                              }}><Trash2 size={14} /></button>}
                            </td>
                          </tr>
                        ))}
                        {tarefaOcorrencias.length === 0 && (
                          <ListaVazia comoLinha colunas={5} titulo="Nenhuma ocorrência registrada ainda" />
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── ABA: Documentos ── */}
              {tarefaModalTab === 'documentos' && (
                <div className="space-y-3">
                  <div className="space-y-3">
                    <div className="flex items-end gap-4">
                      <div className="shrink-0">
                        <label htmlFor="agenda-unificada-data-registro" className={labelCls}>Data Registro</label>
                        <DateInput id="agenda-unificada-data-registro" value={tarefaDocumentoForm.dataRegistro} onChange={e => setTarefaDocumentoForm(p => ({ ...p, dataRegistro: e.target.value }))} className={inputCls} />
                      </div>
                      <div className="w-[220px] shrink-0">
                        <label htmlFor="agenda-unificada-tipo-de-documento" className={labelCls}>Tipo de Documento</label>
                        <ComCadastroRapido tipo="tipos-documentos" nomeItem="tipo de documento" aoCriar={(i) => { setTarefaTiposDocumento((l) => comItemNovo(l, i)); setTarefaDocumentoForm(p => ({ ...p, tipoDocumento: i.descricao })); }}>
                          <select id="agenda-unificada-tipo-de-documento" className={selectCls + " w-full"} value={tarefaDocumentoForm.tipoDocumento} onChange={e => setTarefaDocumentoForm(p => ({ ...p, tipoDocumento: e.target.value }))}>
                            <option value="">-- Selecione --</option>
                            {tarefaTiposDocumento.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                          </select>
                        </ComCadastroRapido>
                      </div>
                      <div className="flex-1" />
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => { setTarefaDocumentoForm({ dataRegistro: '', tipoDocumento: '', descricaoDocumento: '', arquivo: null, arquivoNome: '' }); setTarefaDocumentoEditingId(null); if (tarefaDocumentoFileRef.current) tarefaDocumentoFileRef.current.value = ''; }} className={btnSecondaryCls}>Cancelar</button>
                        <button type="button" disabled={gravacaoDocumento.ocupado} onClick={() => gravacaoDocumento.executar(async () => {
                          if (!tarefaDocumentoForm.dataRegistro || !tarefaDocumentoForm.arquivoNome) return;
                          if (editingTarefaId !== null) {
                            try {
                              const fd = new FormData();
                              fd.append('dataRegistro', tarefaDocumentoForm.dataRegistro);
                              fd.append('tipoDocumento', tarefaDocumentoForm.tipoDocumento);
                              fd.append('descricaoDocumento', tarefaDocumentoForm.descricaoDocumento);
                              if (tarefaDocumentoForm.arquivo) fd.append('arquivo', tarefaDocumentoForm.arquivo);
                              if (tarefaDocumentoEditingId) {
                                const res = await api.put(`/v1/administrativo/tarefas-documentos/${tarefaDocumentoEditingId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                                setTarefaDocumentos(prev => prev.map(x => x.id === tarefaDocumentoEditingId ? { ...tarefaDocumentoForm, ...res.data } : x));
                                setTarefaDocumentoEditingId(null);
                              } else {
                                const res = await api.post(`/v1/administrativo/tarefas/${editingTarefaId}/documentos`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                                setTarefaDocumentos(prev => [...prev, { ...tarefaDocumentoForm, ...res.data }]);
                              }
                            } catch { showToast("error", "Erro ao salvar documento"); return; }
                          } else {
                            if (tarefaDocumentoEditingId) {
                              setTarefaDocumentos(prev => prev.map(x => x.id === tarefaDocumentoEditingId ? { ...tarefaDocumentoForm, id: tarefaDocumentoEditingId } : x));
                              setTarefaDocumentoEditingId(null);
                            } else {
                              setTarefaDocumentos(prev => [...prev, { ...tarefaDocumentoForm, id: Date.now() }]);
                            }
                          }
                          setTarefaDocumentoForm({ dataRegistro: '', tipoDocumento: '', descricaoDocumento: '', arquivo: null, arquivoNome: '' });
                          if (tarefaDocumentoFileRef.current) tarefaDocumentoFileRef.current.value = '';
                        })} className={btnPrimaryCls}>{tarefaDocumentoEditingId ? 'Gravar' : 'Adicionar'}</button>
                      </div>
                    </div>
                    <div className="w-1/2">
                      <label htmlFor="agenda-unificada-descricao-do-documento" className={labelCls}>Descrição do Documento</label>
                      <input id="agenda-unificada-descricao-do-documento" className={inputCls + " w-full"} value={tarefaDocumentoForm.descricaoDocumento} onChange={e => setTarefaDocumentoForm(p => ({ ...p, descricaoDocumento: e.target.value }))} placeholder="Descreva o documento..." />
                    </div>
                    <div>
                      <label className={labelCls}>Documento</label>
                      <FileDropZone
                        file={tarefaDocumentoForm.arquivo}
                        onChange={f => setTarefaDocumentoForm(p => ({ ...p, arquivo: f, arquivoNome: f?.name ?? '' }))}
                      />
                    </div>
                  </div>
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input className={inputCls + " w-full pl-8"} placeholder="Pesquisar documentos..." value={tarefaDocumentoSearch} onChange={e => setTarefaDocumentoSearch(e.target.value)} />
                    {tarefaDocumentoSearch && <button aria-label="Limpar" onClick={() => setTarefaDocumentoSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
                  </div>
                  <div className={tableCardCls}>
                    <table className="w-full">
                      <thead className="bg-gray-50 dark:bg-gray-700">
                        <tr>
                          <th className={thCls}>Data</th>
                          <th className={thCls}>Tipo</th>
                          <th className={thCls}>Descrição</th>
                          <th className={thCls}>Arquivo</th>
                          <th className={thIdCls}>Id</th>
                          <th className={thAcoesCls}>Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                        {tarefaDocumentos.filter(d => {
                          const q = tarefaDocumentoSearch.toLowerCase();
                          return !q || [d.tipoDocumento, d.descricaoDocumento, d.arquivoNome].some(v => v?.toLowerCase().includes(q));
                        }).map((d, idx) => (
                          <tr key={d.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition">
                            <td className={tdCls}>{fmtDate(d.dataRegistro)}</td>
                            <td className={tdCls}>{d.tipoDocumento}</td>
                            <td className={tdCls}>{d.descricaoDocumento}</td>
                            <td className={tdCls}>
                              {(d.arquivo || d.arquivoPath) ? (
                                <a href="#" onClickCapture={(e) => { e.preventDefault(); void abrirDocumentoTarefa(d, "baixar"); }} className="text-blue-600 dark:text-blue-400 hover:underline text-xs" onClick={e => e.stopPropagation()}>{d.arquivoNome}</a>
                              ) : d.arquivoNome}
                            </td>
                            <td className={tdIdCls}><IdBadge id={idx + 1} /></td>
                            <td className={tdAcoesCls}>
                              <button type="button" className={iconBtnCls} title="Editar" onClick={() => { setTarefaDocumentoEditingId(d.id); setTarefaDocumentoForm({ dataRegistro: d.dataRegistro ?? '', tipoDocumento: d.tipoDocumento ?? '', descricaoDocumento: d.descricaoDocumento ?? '', arquivo: d.arquivo, arquivoNome: d.arquivoNome ?? '' }); }}><Pencil size={14} /></button>
                              {pode.canEdit && <button type="button" className={iconBtnCls} title="Excluir" onClick={async () => {
                                if (editingTarefaId !== null) { try { await api.delete(`/v1/administrativo/tarefas-documentos/${d.id}`); } catch { showToast("error", "Erro ao excluir"); return; } }
                                setTarefaDocumentos(prev => prev.filter(x => x.id !== d.id));
                              }}><Trash2 size={14} /></button>}
                            </td>
                          </tr>
                        ))}
                        {tarefaDocumentos.length === 0 && (
                          <ListaVazia comoLinha colunas={6} titulo="Nenhum documento anexado ainda" />
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>
            {/* Footer — só na aba Registro */}
            {tarefaModalTab === 'registro' && (
              <div className={modalFooterCls}>
                <button onClick={() => { setNovaTarefaOpen(false); setEditingTarefaId(null); resetTarefaModal(); }} className={btnSecondaryCls}>Cancelar</button>
                {(editingTarefaId ? pode.canEdit : pode.canCreate) && <button onClick={handleSaveTarefa} disabled={novaTarefaSaving} className={btnPrimaryCls}>
                  {novaTarefaSaving && <Loader2 size={14} className="animate-spin" />} Gravar
                </button>}
              </div>
            )}
          </div>
        </Janela>
      )}

      {/* ── Compromisso modal ── */}
      {modalOpen && (
        <CompromissoModal
          form={form}
          setForm={setForm}
          editing={editingCompId !== null}
          saving={saving}
          onSave={handleSaveCompromisso}
          onClose={() => setModalOpen(false)}
          usuariosList={usuariosList}
          tiposCompromisso={tiposCompromisso}
          setTiposCompromisso={setTiposCompromisso}
        />
      )}
    </div>
  );
};

export default AgendaUnificadaPage;
