/*
 * ConsultaCalendarioPage.tsx
 * Listagem consolidada de eventos de Atendimento e Agenda Geral.
 * Exibe eventos combinados com filtros de período (padrão: hoje + 15 dias),
 * fonte e responsável. Sem modal de criação — somente consulta.
 */

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Pencil, Search, Filter, Printer, Eraser } from "lucide-react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import {
  inputCls, labelCls, btnSecondaryCls,
  iconBtnCls, thCls, tdCls, trRowCls, tableCardCls,
  checkboxCls, checkLabelCls,
  thIdCls, tdIdCls,
  fmtDate,
} from "../../styles/form";
import { IdBadge } from "../../components/common/IdBadge";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { cn } from "../../utils";

import { DateInput } from "../../components/ui/DateInput";
interface EventoCalendario {
  id: number;
  fonte: string;
  data: string;
  horaInicio: string;
  horaFim: string;
  responsavel: string;
  compromisso: string;
  clienteNome: string;
}

const todayStr = () => {
  const d = new Date();
  return d.toISOString().split("T")[0];
};

const addDays = (dateStr: string, days: number) => {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
};

const ConsultaCalendarioPage: React.FC = () => {
  const [items, setItems] = useState<EventoCalendario[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const { toast } = useToast();

  const [showFilters, setShowFilters] = useState(true);
  const today = todayStr();
  const [filterDataInicio, setFilterDataInicio] = useState(today);
  const [filterDataFim, setFilterDataFim] = useState(addDays(today, 15));
  const [filterFontes, setFilterFontes] = useState<Set<string>>(new Set(["Atendimento", "Agenda Geral"]));
  const [filterResponsavel, setFilterResponsavel] = useEstadoNaUrl<string>("responsavel", "");

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const [atendRes, geralRes] = await Promise.all([
        api.get("/v1/administrativo/agendas-atendimento"),
        api.get("/v1/administrativo/agenda-geral"),
      ]);

      const atendimentos = Array.isArray(atendRes.data) ? atendRes.data : atendRes.data.data ?? [];
      const geralItems = Array.isArray(geralRes.data) ? geralRes.data : geralRes.data.data ?? [];

      const eventsAtend: EventoCalendario[] = atendimentos.map((a: {
        id: number; data: string; horaInicio: string; horaFim: string;
        executor: string; assunto: string; clienteNome: string;
      }) => ({
        id: a.id,
        fonte: "Atendimento",
        data: a.data,
        horaInicio: a.horaInicio,
        horaFim: a.horaFim,
        responsavel: a.executor,
        compromisso: a.assunto,
        clienteNome: a.clienteNome,
      }));

      const eventsGeral: EventoCalendario[] = geralItems.map((g: {
        id: number; data: string; horaInicio: string; horaFim: string;
        executor: string; compromisso: string; clienteNome: string;
      }) => ({
        id: g.id,
        fonte: "Agenda Geral",
        data: g.data,
        horaInicio: g.horaInicio,
        horaFim: g.horaFim,
        responsavel: g.executor,
        compromisso: g.compromisso,
        clienteNome: g.clienteNome,
      }));

      const combined = [...eventsAtend, ...eventsGeral].sort((a, b) =>
        a.data.localeCompare(b.data) || a.horaInicio.localeCompare(b.horaInicio)
      );
      setItems(combined);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleFonte = (fonte: string) => {
    setFilterFontes(prev => {
      const next = new Set(prev);
      next.has(fonte) ? next.delete(fonte) : next.add(fonte);
      return next;
    });
  };

  const clearFilters = () => {
    setFilterDataInicio(today);
    setFilterDataFim(addDays(today, 15));
    setFilterFontes(new Set(["Atendimento", "Agenda Geral"]));
    setFilterResponsavel("");
    setBusca("");
  };

  const filtered = useMemo(() => {
    return items.filter(item => {
      if (filterDataInicio && item.data < filterDataInicio) return false;
      if (filterDataFim && item.data > filterDataFim) return false;
      if (filterFontes.size > 0 && !filterFontes.has(item.fonte)) return false;
      if (filterResponsavel && !item.responsavel.toLowerCase().includes(filterResponsavel.toLowerCase())) return false;
      if (busca) {
        const q = busca.toLowerCase();
        if (
          !item.compromisso.toLowerCase().includes(q) &&
          !item.clienteNome.toLowerCase().includes(q) &&
          !item.responsavel.toLowerCase().includes(q)
        ) return false;
      }
      return true;
    });
  }, [items, filterDataInicio, filterDataFim, filterFontes, filterResponsavel, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Calendário</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowFilters(v => !v)} className={btnSecondaryCls}>
            <Filter size={16} /> Filtrar
          </button>
          <button onClick={clearFilters} className={btnSecondaryCls}>
            <Eraser size={16} /> Apagar filtro
          </button>
          <button onClick={() => window.print()} className={btnSecondaryCls}>
            <Printer size={16} /> Imprimir
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label htmlFor="consulta-calendario-periodo-de" className={labelCls}>Período de</label>
            <DateInput id="consulta-calendario-periodo-de" value={filterDataInicio} onChange={e => setFilterDataInicio(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="consulta-calendario-periodo-ate" className={labelCls}>Período até</label>
            <DateInput id="consulta-calendario-periodo-ate" value={filterDataFim} onChange={e => setFilterDataFim(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="consulta-calendario-responsavel" className={labelCls}>Responsável</label>
            <input id="consulta-calendario-responsavel" value={filterResponsavel} onChange={e => setFilterResponsavel(e.target.value)} className={inputCls} placeholder="Responsável..." />
          </div>
          <div>
            <label className={labelCls}>Fontes</label>
            <div className="flex flex-col gap-1 mt-1">
              {["Atendimento", "Agenda Geral"].map(f => (
                <label key={f} className={checkLabelCls}>
                  <input type="checkbox" checked={filterFontes.has(f)} onChange={() => toggleFonte(f)} className={checkboxCls} />
                  {f}
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={busca}
          onChange={e => setBusca(e.target.value)}
          placeholder="Buscar por compromisso, cliente, responsável..."
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      <div className={tableCardCls}>
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-700">
            <tr>
              <ThOrdenavel ordem={ordem} campo="fonte" className={thCls}>Fonte</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="horaInicio" className={cn(thCls, "text-right")}>Início</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="horaFim" className={cn(thCls, "text-right")}>Fim</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="responsavel" className={thCls}>Responsável</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="compromisso" className={thCls}>Compromisso</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Cliente</ThOrdenavel>
              <th className={thIdCls}>Id</th>
              <th className={thCls}>Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <EsqueletoTabela comoLinhas colunas={9} />
            ) : erroCarga ? (
              <ErroCarregamento comoLinha colunas={9} aoTentarDeNovo={() => load()} />
            ) : paginatedItems.length === 0 ? (
              <ListaVazia comoLinha colunas={9} titulo="Nenhum evento no calendário" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
            ) : paginatedItems.map((item, idx) => (
              <tr key={`${item.fonte}-${item.id}-${idx}`} className={trRowCls}>
                <td className={tdCls}>
                  <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${
                    item.fonte === "Atendimento"
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                      : "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
                  }`}>
                    {item.fonte}
                  </span>
                </td>
                <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.data)}</td>
                <td className={cn(tdCls, "text-right tabular-nums")}>{item.horaInicio}</td>
                <td className={cn(tdCls, "text-right tabular-nums")}>{item.horaFim}</td>
                <td className={tdCls}>{item.responsavel}</td>
                <td className={tdCls}>{item.compromisso}</td>
                <td className={tdCls}>{item.clienteNome}</td>
                <td className={tdIdCls}><IdBadge id={item.id} /></td>
                <td className={tdCls}>
                  <button
                    className={iconBtnCls}
                    title={`Editar em ${item.fonte}`}
                    onClick={() => {/* navigation handled by router */}}
                  >
                    <Pencil size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
    </div>
  );
};

export default ConsultaCalendarioPage;
