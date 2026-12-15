/*
 * CalendarioPage.tsx
 * Exibe um calendário interativo com eventos de Agenda de Atendimento
 * e Agenda Geral usando o FullCalendar.
 * Inclui botões de ação rápida (Atendimento, Audiência, Prazo, Tarefa)
 * e painel de filtros de período e fonte.
 */

import React, { useState, useEffect, useCallback } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import ptBr from "@fullcalendar/core/locales/pt-br";
import { Loader2 } from "lucide-react";
import { api } from "../../services/api";
import { useAuthContext } from "../../context/AuthContext";
import { useToast } from "../../hooks/useToast";
import { Toast } from "../../components/common/Toast";
import {
  inputCls, labelCls, selectCls, btnPrimaryCls, btnSecondaryCls,
} from "../../styles/form";
import { cor } from "../../styles/cores";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";

import { DateInput } from "../../components/ui/DateInput";
interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end?: string;
  color?: string;
}

const CalendarioPage: React.FC = () => {
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const { toast, showToast } = useToast();
  const { user } = useAuthContext();
  const hasJuridico = user?.modules?.includes("juridico");

  const [filtroResponsavel, setFiltroResponsavel] = useState("");
  const [filtroPeriodoInicio, setFiltroPeriodoInicio] = useState("");
  const [filtroPeriodoFim, setFiltroPeriodoFim] = useState("");
  const [filtroTipoCompromisso, setFiltroTipoCompromisso] = useState("");
  const [filtroSetor, setFiltroSetor] = useState("");
  const [filtroFonte, setFiltroFonte] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const [atendRes, geralRes] = await Promise.all([
        api.get("/v1/administrativo/agendas-atendimento"),
        api.get("/v1/administrativo/agenda-geral"),
      ]);

      const atendimentos = Array.isArray(atendRes.data) ? atendRes.data : atendRes.data.data ?? [];
      const geralItems = Array.isArray(geralRes.data) ? geralRes.data : geralRes.data.data ?? [];

      const eventsAtend: CalendarEvent[] = atendimentos.map((a: {
        id: number; clienteNome: string; assunto: string; data: string; horaInicio: string; horaFim: string;
      }) => ({
        id: String(a.id),
        title: `${a.clienteNome} - ${a.assunto}`,
        start: `${a.data}T${a.horaInicio}`,
        end: `${a.data}T${a.horaFim}`,
        color: cor.brand500,
      }));

      const eventsGeral: CalendarEvent[] = geralItems.map((g: {
        id: number; compromisso: string; clienteNome: string; data: string; horaInicio: string; cor: string;
      }) => {
        let color = cor.purple500;
        if (g.cor === "Vermelho") color = cor.error500;
        else if (g.cor === "Verde") color = cor.success500;
        else if (g.cor === "Azul") color = cor.brand500;
        else if (g.cor === "Amarelo") color = cor.warning400;
        else if (g.cor === "Laranja") color = cor.orange500;
        return {
          id: `g${g.id}`,
          title: g.compromisso + (g.clienteNome ? ` - ${g.clienteNome}` : ""),
          start: `${g.data}T${g.horaInicio}`,
          color,
        };
      });

      setCalendarEvents([...eventsAtend, ...eventsGeral]);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadEvents(); }, [loadEvents]);

  const handleQuickAction = (label: string) => {
    showToast("success", `${label} — funcionalidade em breve`);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Calendário</h1>
      </div>

      {/* Botões de ação rápida */}
      <div className="flex flex-wrap gap-2">
        {["Atendimento", "Tarefa"].map(label => (
          <button
            key={label}
            onClick={() => handleQuickAction(label)}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-medium transition"
          >
            {label}
          </button>
        ))}
        {hasJuridico && ["Audiência", "Prazo"].map(label => (
          <button
            key={label}
            onClick={() => handleQuickAction(label)}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-medium transition"
          >
            {label}
          </button>
        ))}
        <button
          onClick={() => handleQuickAction("Agenda Google")}
          className={btnSecondaryCls}
        >
          Agenda Google
        </button>
      </div>

      {/* Painel de filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 items-end">
          <div>
            <label htmlFor="calendario-compromissos-de" className={labelCls}>Compromissos de</label>
            <select id="calendario-compromissos-de" value={filtroResponsavel} onChange={e => setFiltroResponsavel(e.target.value)} className={selectCls}>
              <option value="">Todos</option>
            </select>
          </div>
          <div>
            <label htmlFor="calendario-tipo-compromisso" className={labelCls}>Tipo compromisso</label>
            <select id="calendario-tipo-compromisso" value={filtroTipoCompromisso} onChange={e => setFiltroTipoCompromisso(e.target.value)} className={selectCls}>
              <option value="">Todos</option>
            </select>
          </div>
          <div>
            <label htmlFor="calendario-setor-lotacao" className={labelCls}>Setor/Lotação</label>
            <select id="calendario-setor-lotacao" value={filtroSetor} onChange={e => setFiltroSetor(e.target.value)} className={selectCls}>
              <option value="">Todos</option>
            </select>
          </div>
          <div>
            <label htmlFor="calendario-fonte" className={labelCls}>Fonte</label>
            <select id="calendario-fonte" value={filtroFonte} onChange={e => setFiltroFonte(e.target.value)} className={selectCls}>
              <option value="">Todas</option>
              <option value="atendimento">Atendimento</option>
              <option value="geral">Agenda Geral</option>
            </select>
          </div>
          <div>
            <label htmlFor="calendario-periodo-de" className={labelCls}>Período de</label>
            <DateInput id="calendario-periodo-de" value={filtroPeriodoInicio} onChange={e => setFiltroPeriodoInicio(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="calendario-periodo-ate" className={labelCls}>Período até</label>
            <DateInput id="calendario-periodo-ate" value={filtroPeriodoFim} onChange={e => setFiltroPeriodoFim(e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button onClick={loadEvents} className={btnPrimaryCls}>
            {loading && <Loader2 size={14} className="animate-spin" />}
            Aplicar filtro
          </button>
        </div>
      </div>

      {/* Calendário */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700">
        {loading ? (
          <div className="py-16 flex justify-center text-gray-400">
            <Loader2 size={32} className="animate-spin" />
          </div>
        ) : erroCarga ? (
          <ErroCarregamento oQue="o calendário" aoTentarDeNovo={() => loadEvents()} />
        ) : (
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            locale={ptBr}
            headerToolbar={{
              left: "prev,next today",
              center: "title",
              right: "dayGridMonth,timeGridWeek,timeGridDay,listWeek",
            }}
            events={calendarEvents}
            height="auto"
          />
        )}
      </div>
    </div>
  );
};

export default CalendarioPage;
