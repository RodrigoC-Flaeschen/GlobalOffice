/*
 * QuadroKanbanPage — Quadro Kanban de Tarefas
 * Colunas: Novas | Andamento | Conferência | Concluídas
 * Usa react-dnd para arrastar e soltar cards entre colunas.
 * Ao clicar em um card, abre o modal completo de edição com 3 abas.
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { DndProvider, useDrag, useDrop } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { api } from "../../services/api";
import { abrirDocumentoTarefa } from "../../utils/arquivoProtegido";
import { useToast } from "../../hooks/useToast";
import { useAcaoUnica } from "../../hooks/useAcaoUnica";
import { Toast } from "../../components/common/Toast";
import { IdBadge } from "../../components/common/IdBadge";
import { SemaforoPrazo } from "../../components/ui/SemaforoPrazo";
import {
  inputCls, selectCls, labelCls, textareaCls,
  btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, tableCardCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
import { Plus, Pencil, Trash2, Loader2, X, Search, Eye, ArrowRightLeft } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { FileDropZone } from "../../components/ui/FileDropZone";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { MensagemCampo } from "../../components/ui/MensagemCampo";
import { usePermission } from "../../hooks/usePermission";
import { ComCadastroRapido } from "../../components/common/CadastroRapidoTabela";
import { comItemNovo, comTextoNovo } from "../../components/common/cadastroRapido";

/* ── Types ── */
interface TarefaKanban {
  id: number;
  clienteNome: string;
  tipoTarefa: string;
  prazo: string;
  executor: string;
  statusKanban: "novas" | "andamento" | "conferencia" | "concluidas";
  situacao: string;
}

interface TarefaFull extends TarefaKanban {
  dataSolicitacao: string;
  prazoDesejavel: string;
  conclusao: string;
  numeroRegistro: string;
  classificacao: string;
  objetoDemanda: string;
  setorResponsavel: string;
  gestor: string;
  materia: string;
  assunto: string;
  atividade: string;
  observacoesConclusao: string;
}

interface Ocorrencia { id: number; dataOcorrencia: string; executor: string; detalhamento: string; }
interface Documento { id: number; dataRegistro: string; tipoDocumento: string; descricaoDocumento: string; arquivo: File | null; arquivoNome: string; arquivoPath?: string; }

const COLUMNS: { key: TarefaKanban["statusKanban"]; label: string; color: string }[] = [
  { key: "novas", label: "Novas", color: "bg-blue-500" },
  { key: "andamento", label: "Andamento", color: "bg-yellow-500" },
  { key: "conferencia", label: "Conferência", color: "bg-orange-500" },
  { key: "concluidas", label: "Concluídas", color: "bg-green-500" },
];

const emptyForm = {
  clienteNome: "", prazo: "", prazoDesejavel: "", conclusao: "",
  dataSolicitacao: "", numeroRegistro: "",
  classificacao: "", tipoTarefa: "", objetoDemanda: "", executor: "",
  setorResponsavel: "", gestor: "", materia: "", assunto: "",
  situacao: "em-andamento", statusKanban: "novas", atividade: "", observacoesConclusao: "",
};

const emptyOcorrencia = { dataOcorrencia: '', executor: '', detalhamento: '' };
const emptyDocumento = { dataRegistro: '', tipoDocumento: '', descricaoDocumento: '', arquivo: null as File | null, arquivoNome: '' };

const today = () => new Date().toISOString().slice(0, 10);

/* ── Kanban Card ── */
interface CardProps {
  tarefa: TarefaKanban;
  onMove: (id: number, col: TarefaKanban["statusKanban"]) => void;
  onClick: (tarefa: TarefaKanban) => void;
}

const KanbanCard: React.FC<CardProps> = ({ tarefa, onMove, onClick }) => {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: "CARD",
    item: { id: tarefa.id },
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  }));
  const outras = COLUMNS.filter((c) => c.key !== tarefa.statusKanban);

  return (
    <div
      ref={drag as unknown as React.Ref<HTMLDivElement>}
      style={{ opacity: isDragging ? 0.5 : 1 }}
      role="button"
      tabIndex={0}
      aria-label={`Abrir tarefa de ${tarefa.clienteNome}`}
      onClick={() => onClick(tarefa)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick(tarefa);
        }
      }}
      className="bg-white dark:bg-gray-700 rounded-xl p-3 shadow-sm border border-gray-200 dark:border-gray-600 cursor-pointer mb-2 select-none hover:border-brand-400 focus-visible:outline-2 focus-visible:outline-brand-500 transition"
    >
      <div className="text-sm font-medium text-gray-800 dark:text-white truncate">{tarefa.clienteNome}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">{tarefa.tipoTarefa}</div>
      {tarefa.prazo && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-400 mt-1">
          <span>Prazo: {fmtDate(tarefa.prazo)}</span>
          <SemaforoPrazo prazo={tarefa.prazo} cumprido={tarefa.statusKanban === "concluidas"} />
        </div>
      )}
      {/* Alternativa ao arrastar: funciona no celular, no tablet e pelo teclado. */}
      <div className="mt-2 flex justify-end" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        <label className="relative inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-2xs font-medium text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus-within:outline-2 focus-within:outline-brand-500">
          <ArrowRightLeft size={11} aria-hidden="true" />
          <span aria-hidden="true">Mover para…</span>
          <select
            aria-label={`Mover tarefa de ${tarefa.clienteNome} para`}
            value=""
            onChange={(e) => {
              const destino = e.target.value as TarefaKanban["statusKanban"];
              if (destino) onMove(tarefa.id, destino);
            }}
            className="absolute inset-0 opacity-0 cursor-pointer"
          >
            <option value="" disabled>Mover para…</option>
            {outras.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
};

/* ── Kanban Column ── */
interface ColumnProps {
  col: TarefaKanban["statusKanban"];
  label: string;
  color: string;
  items: TarefaKanban[];
  onDrop: (id: number, col: TarefaKanban["statusKanban"]) => void;
  onAdd?: () => void;
  onCardClick: (tarefa: TarefaKanban) => void;
}

const KanbanColumn: React.FC<ColumnProps> = ({ col, label, color, items, onDrop, onAdd, onCardClick }) => {
  const [{ isOver }, drop] = useDrop(() => ({
    accept: "CARD",
    drop: (item: { id: number }) => onDrop(item.id, col),
    collect: (monitor) => ({ isOver: monitor.isOver() }),
  }));

  return (
    <div
      ref={drop as unknown as React.Ref<HTMLDivElement>}
      role="region"
      aria-label={`Coluna ${label}`}
      className={`flex-1 min-w-[220px] bg-gray-100 dark:bg-gray-800 rounded-2xl p-3 ${isOver ? "ring-2 ring-brand-500" : ""} transition`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${color}`} />
          <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full px-2 py-0.5">
            {items.length}
          </span>
          {onAdd && (
            <button onClick={onAdd} className="text-gray-400 hover:text-brand-600 transition" title="Adicionar">
              <Plus size={14} />
            </button>
          )}
        </div>
      </div>
      <div className="space-y-2 min-h-[80px]">
        {items.map((t) => (
          <KanbanCard key={t.id} tarefa={t} onMove={onDrop} onClick={onCardClick} />
        ))}
        {items.length === 0 && (
          <div className="text-center text-xs text-gray-400 py-6 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl">
            Solte aqui
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Main Page ── */
export default function QuadroKanbanPage() {
  const pode = usePermission("kanban");
  const [tarefas, setTarefas] = useState<TarefaKanban[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [executorFilter, setExecutorFilter] = useState("");
  const [periodoDe, setPeriodoDe] = useState("");
  const [periodoAte, setPeriodoAte] = useState("");
  const { toast, showToast } = useToast();
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TarefaFull | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalTab, setModalTab] = useState<'registro' | 'ocorrencias' | 'documentos'>('registro');
  const [form, setForm] = useState({ ...emptyForm });
  const setFrm = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  // Opções de selects
  const [executoresOpts, setExecutoresOpts] = useState<string[]>([]);
  const [optsClassificacao, setOptsClassificacao] = useState<string[]>([]);
  const [optsTipoTarefa, setOptsTipoTarefa] = useState<string[]>([]);
  const [optsMateria, setOptsMateria] = useState<string[]>([]);
  const [optsAssunto, setOptsAssunto] = useState<string[]>([]);
  const [optsSetor, setOptsSetor] = useState<string[]>([]);

  // Autocomplete cliente
  const [clienteSugestoes, setClienteSugestoes] = useState<string[]>([]);
  const [clienteSugestoesOpen, setClienteSugestoesOpen] = useState(false);
  const clienteSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ocorrências
  const [ocorrencias, setOcorrencias] = useState<Ocorrencia[]>([]);
  const [ocorrenciaForm, setOcorrenciaForm] = useState(emptyOcorrencia);
  const [ocorrenciaSearch, setOcorrenciaSearch] = useState('');
  const [ocorrenciaEditingId, setOcorrenciaEditingId] = useState<number | null>(null);
  // Travam os botões Adicionar/Gravar enquanto gravam (sem gravação duplicada por clique duplo).
  const gravacaoOcorrencia = useAcaoUnica();
  const gravacaoDocumento = useAcaoUnica();

  // Documentos
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [documentoForm, setDocumentoForm] = useState(emptyDocumento);
  const [documentoSearch, setDocumentoSearch] = useState('');
  const [tiposDocumentoOpts, setTiposDocumentoOpts] = useState<{ id: number; descricao: string }[]>([]);
  const documentoFileRef = useRef<HTMLInputElement>(null);
  const [, setDragOver] = useState(false);
  const [documentoEditingId, setDocumentoEditingId] = useState<number | null>(null);

  const pick = (res: { data: unknown }, field: string): string[] => {
    const outer = (res.data as { data?: unknown })?.data ?? res.data;
    const d = Array.isArray(outer) ? outer : ((outer as { data?: unknown })?.data ?? outer);
    return (Array.isArray(d) ? d : []).map((x: Record<string, string>) => x[field]).filter(Boolean).sort() as string[];
  };

  useEffect(() => {
    api.get("/v1/users?page=1&limit=100")
      .then((r) => {
        const lista = r.data?.data?.data ?? r.data?.data ?? [];
        setExecutoresOpts((lista as { nome: string }[]).map((u) => u.nome).filter(Boolean).sort());
      }).catch(() => {});
    api.get("/v1/tabelas/class-tarefas").then((r) => setOptsClassificacao(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/tipos-tarefa").then((r) => setOptsTipoTarefa(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/materias").then((r) => setOptsMateria(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/assuntos-tarefas").then((r) => setOptsAssunto(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/estrutura-organizacional").then((r) => setOptsSetor(pick(r, "setor"))).catch(() => {});
    api.get("/v1/tabelas/tipos-documentos").then((r) => setTiposDocumentoOpts(Array.isArray(r.data) ? r.data : (r.data.data ?? []))).catch(() => {});
  }, []);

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

  const loadData = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api.get("/v1/administrativo/tarefas")
      .then((r) => setTarefas(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const resetModal = () => {
    setEditing(null);
    setModalTab('registro');
    setForm({ ...emptyForm });
    setClienteSugestoes([]);
    setClienteSugestoesOpen(false);
    setOcorrencias([]);
    setOcorrenciaForm({ ...emptyOcorrencia });
    setOcorrenciaSearch('');
    setOcorrenciaEditingId(null);
    setDocumentos([]);
    setDocumentoForm({ ...emptyDocumento });
    setDocumentoSearch('');
    setDocumentoEditingId(null);
    setDragOver(false);
  };

  const openNew = () => {
    resetModal();
    setForm({ ...emptyForm, dataSolicitacao: today() });
    campos.limparTodos(); setModalOpen(true);
  };

  const openEdit = async (t: TarefaKanban) => {
    resetModal();
    try {
      const res = await api.get(`/v1/administrativo/tarefas/${t.id}`);
      const data = res.data?.data ?? res.data;
      const full: TarefaFull = data;
      setEditing(full);
      const { id: _id, ...rest } = full;
      void _id;
      setForm({ ...emptyForm, ...rest });
      setModalTab('registro');
      campos.limparTodos(); setModalOpen(true);
      api.get(`/v1/administrativo/tarefas/${t.id}/ocorrencias`)
        .then(r => setOcorrencias(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
        .catch(() => {});
      api.get(`/v1/administrativo/tarefas/${t.id}/documentos`)
        .then(r => setDocumentos(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
        .catch(() => {});
    } catch {
      showToast("error", "Erro ao carregar tarefa");
    }
  };

  const handleSave = async () => {
    if (!form.clienteNome.trim()) { campos.marcar("clienteNome", "Informe o cliente da tarefa."); return; }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/v1/administrativo/tarefas/${editing.id}`, form);
        showToast("success", "Tarefa atualizada");
      } else {
        const res = await api.post("/v1/administrativo/tarefas", form);
        const inner = res.data?.data ?? res.data;
        const warning = inner?._emailWarning;
        showToast("success", "Tarefa criada");
        if (warning) setTimeout(() => showToast("error", warning), 500);
      }
      setModalOpen(false);
      resetModal();
      loadData();
    } catch {
      showToast("error", "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const handleDrop = useCallback(async (id: number, newCol: TarefaKanban["statusKanban"]) => {
    setTarefas((prev) => prev.map((t) => (t.id === id ? { ...t, statusKanban: newCol } : t)));
    try {
      await api.put(`/v1/administrativo/tarefas/${id}`, { statusKanban: newCol });
      showToast("success", `Tarefa movida para ${COLUMNS.find((c) => c.key === newCol)?.label ?? newCol}.`);
    } catch {
      showToast("error", "Erro ao mover tarefa");
      loadData();
    }
  }, [showToast, loadData]);

  const filtered = tarefas.filter((t) => {
    if (executorFilter && t.executor !== executorFilter) return false;
    if (periodoDe && t.prazo < periodoDe) return false;
    if (periodoAte && t.prazo > periodoAte) return false;
    return true;
  });

  const grouped = (col: TarefaKanban["statusKanban"]) => filtered.filter((t) => t.statusKanban === col);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={28} className="animate-spin text-gray-400" />
      </div>
    );
  }

  if (erroCarga) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
        <ErroCarregamento oQue="o quadro de tarefas" aoTentarDeNovo={loadData} />
      </div>
    );
  }

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="space-y-4">
        {toast && <Toast type={toast.type} msg={toast.msg} />}

        {/* Filtros */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Quadro Kanban</h1>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className={`${labelCls} block mb-2`}>Período</label>
              <div className="flex items-center gap-2">
                <DateInput value={periodoDe} onChange={(e) => setPeriodoDe(e.target.value)} />
                <span className="text-xs text-gray-400">até</span>
                <DateInput value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="quadro-kanban-executor" className={labelCls}>Executor</label>
              <select id="quadro-kanban-executor" className={`${selectCls} w-52`} value={executorFilter} onChange={(e) => setExecutorFilter(e.target.value)}>
                <option value="">-- Selecione --</option>
                {executoresOpts.map((e) => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Colunas */}
        <div className="flex gap-4 overflow-x-auto pb-4">
          {COLUMNS.map((col) => (
            <KanbanColumn
              key={col.key}
              col={col.key}
              label={col.label}
              color={col.color}
              items={grouped(col.key)}
              onDrop={handleDrop}
              onAdd={col.key === "novas" && pode.canCreate ? openNew : undefined}
              onCardClick={openEdit}
            />
          ))}
        </div>

        {/* Legenda */}
        <div className="flex gap-4 text-xs text-gray-500">
          {COLUMNS.map((col) => (
            <span key={col.key} className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${col.color}`} />
              {col.label}
            </span>
          ))}
        </div>

        {/* ── Modal ── */}
        {modalOpen && (
          <Janela aoFechar={() => { setModalOpen(false); resetModal(); }} className={modalOverlayCls}>
            <div className={`${modalBoxCls} max-w-5xl`}>
              <div className={modalHeaderCls}>
                <h2 className={modalTitleCls}>{editing ? "Editar Tarefa" : "Nova Tarefa"}</h2>
                <button aria-label="Fechar" onClick={() => { setModalOpen(false); resetModal(); }} className={iconBtnCls}><X size={18} /></button>
              </div>

              {/* Abas */}
              <div className="border-b border-gray-200 dark:border-gray-700 px-6">
                <nav className="flex gap-0 -mb-px">
                  {([
                    { key: 'registro', label: 'Registro de Tarefa' },
                    { key: 'ocorrencias', label: 'Ocorrências' },
                    { key: 'documentos', label: 'Documentos' },
                  ] as const).map(({ key, label }) => (
                    <button key={key} type="button" onClick={() => setModalTab(key)}
                      className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${modalTab === key ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}>
                      {label}
                    </button>
                  ))}
                </nav>
              </div>

              <div className="p-6 max-h-[65vh] overflow-y-auto space-y-4">

                {/* ── ABA: Registro de Tarefa ── */}
                {modalTab === 'registro' && (
                  <div className="space-y-4">
                    {/* Linha 1: Solicitação | Cliente */}
                    <div className="flex items-end gap-4">
                      <div className="shrink-0">
                        <label htmlFor="quadro-kanban-solicitacao" className={labelCls}>Solicitação</label>
                        <DateInput id="quadro-kanban-solicitacao" value={form.dataSolicitacao} onChange={(e) => setFrm("dataSolicitacao", e.target.value)} placeholder="dd/mm/aaaa" className={inputCls} />
                      </div>
                      <div className="w-[414px] relative shrink-0">
                        <label htmlFor="quadro-kanban-cliente" className={labelCls}>Cliente</label>
                        <input id="quadro-kanban-cliente" value={form.clienteNome}
                          onChange={(e) => { setFrm("clienteNome", e.target.value); buscarClientes(e.target.value); }}
                          onFocus={() => { if (clienteSugestoes.length > 0) setClienteSugestoesOpen(true); }}
                          onBlur={() => setTimeout(() => setClienteSugestoesOpen(false), 150)}
                          {...campos.props("clienteNome")} className={campos.cls("clienteNome", inputCls + " w-full")} placeholder="Digite o nome do cliente..." autoComplete="off" />
                        <MensagemCampo campos={campos} nome="clienteNome" />
                        {clienteSugestoesOpen && clienteSugestoes.length > 0 && (
                          <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                            {clienteSugestoes.map((nome, i) => (
                              <li key={i} onMouseDown={() => { setFrm("clienteNome", nome); setClienteSugestoesOpen(false); }}
                                className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-800 dark:text-gray-200">{nome}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* Linha 2: Classificação | Tipo | Matéria */}
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="quadro-kanban-classificacao" className={labelCls}>Classificação</label>
                        <ComCadastroRapido tipo="class-tarefas" nomeItem="classificação de tarefa" aoCriar={(i) => { setOptsClassificacao((l) => comTextoNovo(l, i.descricao)); setFrm("classificacao", i.descricao); }}>
                          <select id="quadro-kanban-classificacao" className={selectCls} value={form.classificacao} onChange={(e) => setFrm("classificacao", e.target.value)}>
                            <option value="">-- Selecione --</option>
                            {optsClassificacao.map(o => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </ComCadastroRapido>
                      </div>
                      <div>
                        <label htmlFor="quadro-kanban-tipo-de-tarefa" className={labelCls}>Tipo de Tarefa</label>
                        <ComCadastroRapido tipo="tipos-tarefa" nomeItem="tipo de tarefa" aoCriar={(i) => { setOptsTipoTarefa((l) => comTextoNovo(l, i.descricao)); setFrm("tipoTarefa", i.descricao); }}>
                          <select id="quadro-kanban-tipo-de-tarefa" className={selectCls} value={form.tipoTarefa} onChange={(e) => setFrm("tipoTarefa", e.target.value)}>
                            <option value="">-- Selecione --</option>
                            {optsTipoTarefa.map(o => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </ComCadastroRapido>
                      </div>
                      <div>
                        <label htmlFor="quadro-kanban-materia" className={labelCls}>Matéria</label>
                        <ComCadastroRapido tipo="materias" nomeItem="matéria" aoCriar={(i) => { setOptsMateria((l) => comTextoNovo(l, i.descricao)); setFrm("materia", i.descricao); }}>
                          <select id="quadro-kanban-materia" className={selectCls} value={form.materia} onChange={(e) => setFrm("materia", e.target.value)}>
                            <option value="">-- Selecione --</option>
                            {optsMateria.map(o => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </ComCadastroRapido>
                      </div>
                    </div>

                    {/* Linha 3: Assunto | Executor | Setor */}
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="quadro-kanban-assunto" className={labelCls}>Assunto</label>
                        <ComCadastroRapido tipo="assuntos-tarefas" nomeItem="assunto de tarefa" aoCriar={(i) => { setOptsAssunto((l) => comTextoNovo(l, i.descricao)); setFrm("assunto", i.descricao); }}>
                          <select id="quadro-kanban-assunto" className={selectCls} value={form.assunto} onChange={(e) => setFrm("assunto", e.target.value)}>
                            <option value="">-- Selecione --</option>
                            {optsAssunto.map(o => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </ComCadastroRapido>
                      </div>
                      <div>
                        <label htmlFor="quadro-kanban-executor-2" className={labelCls}>Executor</label>
                        <select id="quadro-kanban-executor-2" className={selectCls} value={form.executor} onChange={(e) => setFrm("executor", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {executoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="quadro-kanban-setor" className={labelCls}>Setor</label>
                        <select id="quadro-kanban-setor" className={selectCls} value={form.setorResponsavel} onChange={(e) => setFrm("setorResponsavel", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {optsSetor.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                    </div>

                    {/* Linha 4: Gestor | Prazo Desejável | Prazo Final | (edit: Conclusão | Situação) */}
                    <div className="flex items-end gap-4 flex-wrap">
                      <div>
                        <label htmlFor="quadro-kanban-gestor-interno" className={labelCls}>Gestor Interno</label>
                        <select id="quadro-kanban-gestor-interno" className={selectCls} value={form.gestor} onChange={(e) => setFrm("gestor", e.target.value)}>
                          <option value="">-- Selecione --</option>
                          {executoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="quadro-kanban-prazo-desejavel" className={labelCls}>Prazo Desejável</label>
                        <DateInput id="quadro-kanban-prazo-desejavel" value={form.prazoDesejavel} onChange={(e) => setFrm("prazoDesejavel", e.target.value)} placeholder="dd/mm/aaaa" className={inputCls} />
                      </div>
                      <div>
                        <label htmlFor="quadro-kanban-prazo-final" className={labelCls}>Prazo Final</label>
                        <DateInput id="quadro-kanban-prazo-final" value={form.prazo} onChange={(e) => setFrm("prazo", e.target.value)} placeholder="dd/mm/aaaa" className={inputCls} />
                      </div>
                      {editing && (<>
                        <div>
                          <label htmlFor="quadro-kanban-conclusao" className={labelCls}>Conclusão</label>
                          <DateInput id="quadro-kanban-conclusao" value={form.conclusao} onChange={(e) => setFrm("conclusao", e.target.value)} placeholder="dd/mm/aaaa" className={inputCls} />
                        </div>
                        <div className="flex-1" />
                        <div className="w-[180px] shrink-0">
                          <label htmlFor="quadro-kanban-situacao-kanban" className={labelCls}>Situação Kanban</label>
                          <select id="quadro-kanban-situacao-kanban" className={selectCls + " w-full"} value={form.statusKanban} onChange={(e) => setFrm("statusKanban", e.target.value)}>
                            <option value="">-- Selecione --</option>
                            <option value="novas">Nova</option>
                            <option value="andamento">Andamento</option>
                            <option value="conferencia">Conferência</option>
                            <option value="concluidas">Concluído</option>
                          </select>
                        </div>
                      </>)}
                    </div>

                    {/* Linha 5: Objeto da Demanda | Observações na Conclusão */}
                    <div className={editing ? "grid grid-cols-2 gap-4" : ""}>
                      <div>
                        <label htmlFor="quadro-kanban-objeto-da-demanda" className={labelCls}>Objeto da Demanda</label>
                        <textarea id="quadro-kanban-objeto-da-demanda" className={textareaCls + " w-full"} value={form.objetoDemanda} onChange={(e) => setFrm("objetoDemanda", e.target.value)} rows={3} />
                      </div>
                      {editing && (
                        <div>
                          <label htmlFor="quadro-kanban-observacoes-na-conclusao" className={labelCls}>Observações na Conclusão</label>
                          <textarea id="quadro-kanban-observacoes-na-conclusao" className={textareaCls + " w-full"} value={form.observacoesConclusao} onChange={(e) => setFrm("observacoesConclusao", e.target.value)} rows={3} />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ── ABA: Ocorrências ── */}
                {modalTab === 'ocorrencias' && (
                  <div className="space-y-3">
                    <div className="space-y-3">
                      <div className="flex items-end gap-4">
                        <div className="shrink-0">
                          <label htmlFor="quadro-kanban-data-da-ocorrencia" className={labelCls}>Data da Ocorrência</label>
                          <DateInput id="quadro-kanban-data-da-ocorrencia" value={ocorrenciaForm.dataOcorrencia} onChange={(e) => setOcorrenciaForm(p => ({ ...p, dataOcorrencia: e.target.value }))} className={inputCls} />
                        </div>
                        <div className="w-[280px] shrink-0">
                          <label htmlFor="quadro-kanban-executor-3" className={labelCls}>Executor</label>
                          <select id="quadro-kanban-executor-3" className={selectCls + " w-full"} value={ocorrenciaForm.executor} onChange={(e) => setOcorrenciaForm(p => ({ ...p, executor: e.target.value }))}>
                            <option value="">-- Selecione --</option>
                            {executoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </div>
                        <div className="flex-1" />
                        <div className="flex items-center gap-2 shrink-0">
                          <button type="button" onClick={() => { setOcorrenciaForm({ ...emptyOcorrencia }); setOcorrenciaEditingId(null); }} className={btnSecondaryCls}>Cancelar</button>
                          <button type="button" disabled={gravacaoOcorrencia.ocupado} onClick={() => gravacaoOcorrencia.executar(async () => {
                            if (!ocorrenciaForm.dataOcorrencia || !ocorrenciaForm.detalhamento.trim()) return;
                            if (editing) {
                              try {
                                if (ocorrenciaEditingId) {
                                  const res = await api.put(`/v1/administrativo/tarefas-ocorrencias/${ocorrenciaEditingId}`, ocorrenciaForm);
                                  setOcorrencias(prev => prev.map(x => x.id === ocorrenciaEditingId ? { ...ocorrenciaForm, ...res.data } : x));
                                  setOcorrenciaEditingId(null);
                                } else {
                                  const res = await api.post(`/v1/administrativo/tarefas/${editing.id}/ocorrencias`, ocorrenciaForm);
                                  setOcorrencias(prev => [...prev, { ...ocorrenciaForm, ...res.data }]);
                                }
                              } catch { showToast("error", "Erro ao salvar ocorrência"); return; }
                            } else {
                              if (ocorrenciaEditingId) {
                                setOcorrencias(prev => prev.map(x => x.id === ocorrenciaEditingId ? { ...ocorrenciaForm, id: ocorrenciaEditingId } : x));
                                setOcorrenciaEditingId(null);
                              } else {
                                setOcorrencias(prev => [...prev, { ...ocorrenciaForm, id: Date.now() }]);
                              }
                            }
                            setOcorrenciaForm({ ...emptyOcorrencia });
                          })} className={btnPrimaryCls}>{ocorrenciaEditingId ? 'Gravar' : 'Adicionar'}</button>
                        </div>
                      </div>
                      <div>
                        <label htmlFor="quadro-kanban-detalhamento" className={labelCls}>Detalhamento</label>
                        <textarea id="quadro-kanban-detalhamento" className={textareaCls + " w-full"} rows={3} value={ocorrenciaForm.detalhamento} onChange={(e) => setOcorrenciaForm(p => ({ ...p, detalhamento: e.target.value }))} />
                      </div>
                    </div>

                    <div className="relative">
                      <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input className={inputCls + " w-full pl-8"} placeholder="Pesquisar ocorrências..." value={ocorrenciaSearch} onChange={(e) => setOcorrenciaSearch(e.target.value)} />
                      {ocorrenciaSearch && <button aria-label="Limpar" onClick={() => setOcorrenciaSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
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
                          {ocorrencias.filter(o => {
                            const q = ocorrenciaSearch.toLowerCase();
                            return !q || [o.executor, o.detalhamento].some(v => v?.toLowerCase().includes(q));
                          }).map((o, idx) => (
                            <tr key={o.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition">
                              <td className={tdCls}>{fmtDate(o.dataOcorrencia)}</td>
                              <td className={tdCls}>{o.executor}</td>
                              <td className={tdCls}>{o.detalhamento}</td>
                              <td className={tdIdCls}><IdBadge id={idx + 1} /></td>
                              <td className={tdAcoesCls}>
                                <button type="button" className={iconBtnCls} title="Editar" onClick={() => { setOcorrenciaEditingId(o.id); setOcorrenciaForm({ dataOcorrencia: o.dataOcorrencia ?? '', executor: o.executor ?? '', detalhamento: o.detalhamento ?? '' }); }}><Pencil size={14} /></button>
                                {pode.canEdit && <button type="button" className={iconBtnCls} title="Excluir" onClick={async () => {
                                  if (editing) { try { await api.delete(`/v1/administrativo/tarefas-ocorrencias/${o.id}`); } catch { showToast("error", "Erro ao excluir"); return; } }
                                  setOcorrencias(prev => prev.filter(x => x.id !== o.id));
                                }}><Trash2 size={14} /></button>}
                              </td>
                            </tr>
                          ))}
                          {ocorrencias.length === 0 && (
                            <ListaVazia comoLinha colunas={5} titulo="Nenhuma ocorrência registrada ainda" />
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ── ABA: Documentos ── */}
                {modalTab === 'documentos' && (
                  <div className="space-y-3">
                    <div className="space-y-3">
                      <div className="flex items-end gap-4">
                        <div className="shrink-0">
                          <label htmlFor="quadro-kanban-data-registro" className={labelCls}>Data Registro</label>
                          <DateInput id="quadro-kanban-data-registro" value={documentoForm.dataRegistro} onChange={(e) => setDocumentoForm(p => ({ ...p, dataRegistro: e.target.value }))} className={inputCls} />
                        </div>
                        <div className="w-[220px] shrink-0">
                          <label htmlFor="quadro-kanban-tipo-de-documento" className={labelCls}>Tipo de Documento</label>
                          <ComCadastroRapido tipo="tipos-documentos" nomeItem="tipo de documento" aoCriar={(i) => { setTiposDocumentoOpts((l) => comItemNovo(l, i)); setDocumentoForm(p => ({ ...p, tipoDocumento: i.descricao })); }}>
                            <select id="quadro-kanban-tipo-de-documento" className={selectCls + " w-full"} value={documentoForm.tipoDocumento} onChange={(e) => setDocumentoForm(p => ({ ...p, tipoDocumento: e.target.value }))}>
                              <option value="">-- Selecione --</option>
                              {tiposDocumentoOpts.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                            </select>
                          </ComCadastroRapido>
                        </div>
                        <div className="flex-1" />
                        <div className="flex items-center gap-2 shrink-0">
                          <button type="button" onClick={() => { setDocumentoForm({ ...emptyDocumento }); setDocumentoEditingId(null); if (documentoFileRef.current) documentoFileRef.current.value = ''; }} className={btnSecondaryCls}>Cancelar</button>
                          <button type="button" disabled={gravacaoDocumento.ocupado} onClick={() => gravacaoDocumento.executar(async () => {
                            if (!documentoForm.dataRegistro || !documentoForm.arquivoNome) return;
                            if (editing) {
                              try {
                                const fd = new FormData();
                                fd.append('dataRegistro', documentoForm.dataRegistro);
                                fd.append('tipoDocumento', documentoForm.tipoDocumento);
                                fd.append('descricaoDocumento', documentoForm.descricaoDocumento);
                                if (documentoForm.arquivo) fd.append('arquivo', documentoForm.arquivo);
                                if (documentoEditingId) {
                                  const res = await api.put(`/v1/administrativo/tarefas-documentos/${documentoEditingId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                                  setDocumentos(prev => prev.map(x => x.id === documentoEditingId ? { ...documentoForm, ...res.data } : x));
                                  setDocumentoEditingId(null);
                                } else {
                                  const res = await api.post(`/v1/administrativo/tarefas/${editing.id}/documentos`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                                  setDocumentos(prev => [...prev, { ...documentoForm, ...res.data }]);
                                }
                              } catch { showToast("error", "Erro ao salvar documento"); return; }
                            } else {
                              if (documentoEditingId) {
                                setDocumentos(prev => prev.map(x => x.id === documentoEditingId ? { ...documentoForm, id: documentoEditingId } : x));
                                setDocumentoEditingId(null);
                              } else {
                                setDocumentos(prev => [...prev, { ...documentoForm, id: Date.now() }]);
                              }
                            }
                            setDocumentoForm({ ...emptyDocumento });
                            if (documentoFileRef.current) documentoFileRef.current.value = '';
                          })} className={btnPrimaryCls}>{documentoEditingId ? 'Gravar' : 'Adicionar'}</button>
                        </div>
                      </div>

                      <div className="w-1/2">
                        <label htmlFor="quadro-kanban-descricao-do-documento" className={labelCls}>Descrição do Documento</label>
                        <input id="quadro-kanban-descricao-do-documento" className={inputCls + " w-full"} value={documentoForm.descricaoDocumento} onChange={(e) => setDocumentoForm(p => ({ ...p, descricaoDocumento: e.target.value }))} placeholder="Descreva o documento..." />
                      </div>

                      <div>
                        <label className={labelCls}>Documento</label>
                        <FileDropZone
                          file={documentoForm.arquivo}
                          onChange={f => setDocumentoForm(p => ({ ...p, arquivo: f, arquivoNome: f?.name ?? '' }))}
                        />
                      </div>
                    </div>

                    <div className="relative">
                      <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input className={inputCls + " w-full pl-8"} placeholder="Pesquisar documentos..." value={documentoSearch} onChange={(e) => setDocumentoSearch(e.target.value)} />
                      {documentoSearch && <button aria-label="Limpar" onClick={() => setDocumentoSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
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
                          {documentos.filter(d => {
                            const q = documentoSearch.toLowerCase();
                            return !q || [d.tipoDocumento, d.descricaoDocumento, d.arquivoNome].some(v => v?.toLowerCase().includes(q));
                          }).map((d, idx) => (
                            <tr key={d.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition">
                              <td className={tdCls}>{fmtDate(d.dataRegistro)}</td>
                              <td className={tdCls}>{d.tipoDocumento}</td>
                              <td className={tdCls}>{d.descricaoDocumento}</td>
                              <td className={tdCls}>
                                {(d.arquivo || d.arquivoPath) ? (
                                  <a href="#" onClickCapture={(e) => { e.preventDefault(); void abrirDocumentoTarefa(d, "baixar"); }} className="text-blue-600 dark:text-blue-400 hover:underline text-xs" onClick={(e) => e.stopPropagation()}>{d.arquivoNome}</a>
                                ) : d.arquivoNome}
                              </td>
                              <td className={tdIdCls}><IdBadge id={idx + 1} /></td>
                              <td className={tdAcoesCls}>
                                <div className="flex items-center gap-1 flex-nowrap">
                                  {(d.arquivo || d.arquivoPath) && (
                                    <button type="button" className={iconBtnCls} title="Abrir documento"
                                      onClick={() => {
                                        void abrirDocumentoTarefa(d, "abrir");
                                      }}>
                                      <Eye size={14} />
                                    </button>
                                  )}
                                  <button type="button" className={iconBtnCls} title="Editar" onClick={() => { setDocumentoEditingId(d.id); setDocumentoForm({ dataRegistro: d.dataRegistro ?? '', tipoDocumento: d.tipoDocumento ?? '', descricaoDocumento: d.descricaoDocumento ?? '', arquivo: d.arquivo, arquivoNome: d.arquivoNome ?? '' }); }}><Pencil size={14} /></button>
                                  {pode.canEdit && <button type="button" className={iconBtnCls} title="Excluir" onClick={async () => {
                                    if (editing) { try { await api.delete(`/v1/administrativo/tarefas-documentos/${d.id}`); } catch { showToast("error", "Erro ao excluir"); return; } }
                                    setDocumentos(prev => prev.filter(x => x.id !== d.id));
                                  }}><Trash2 size={14} /></button>}
                                </div>
                              </td>
                            </tr>
                          ))}
                          {documentos.length === 0 && (
                            <ListaVazia comoLinha colunas={6} titulo="Nenhum documento anexado ainda" />
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

              </div>

              {/* Footer — só na aba Registro */}
              {modalTab === 'registro' && (
                <div className={modalFooterCls}>
                  <button onClick={() => { setModalOpen(false); resetModal(); }} className={btnSecondaryCls}>Cancelar</button>
                  {(editing ? pode.canEdit : pode.canCreate) && <button onClick={handleSave} disabled={saving} className={btnPrimaryCls}>
                    {saving && <Loader2 size={14} className="animate-spin" />} Gravar
                  </button>}
                </div>
              )}
            </div>
          </Janela>
        )}
      </div>
    </DndProvider>
  );
}
