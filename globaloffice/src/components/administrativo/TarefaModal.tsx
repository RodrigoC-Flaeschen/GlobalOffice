/*
 * TarefaModal — Modal de criação e edição de tarefas (3 abas)
 * Componente reutilizável extraído de RegistroTarefasPage.
 * Usado em: RegistroTarefasPage, QuadroAtividadesPage.
 *
 * Props:
 *   open    — controla visibilidade
 *   tarefa  — null = nova tarefa; objeto = editar
 *   onClose — chamado ao fechar
 *   onSaved — chamado após salvar com sucesso (recarrega lista na página pai)
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "../../services/api";
import { abrirDocumentoTarefa } from "../../utils/arquivoProtegido";
import { useToast } from "../../hooks/useToast";
import { useAcaoUnica } from "../../hooks/useAcaoUnica";
import { Toast } from "../common/Toast";
import { IdBadge } from "../common/IdBadge";
import {
  inputCls, labelCls, selectCls, textareaCls,
  btnPrimaryCls, btnSecondaryCls,
  iconBtnCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, tableCardCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
import { Pencil, Trash2, Loader2, X, Search, Eye } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { FileDropZone } from "../../components/ui/FileDropZone";
import { Janela } from "../ui/Janela";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { MensagemCampo } from "../ui/MensagemCampo";
import { usePermission } from "../../hooks/usePermission";
import { ComCadastroRapido } from "../common/CadastroRapidoTabela";
import { comItemNovo, comTextoNovo } from "../common/cadastroRapido";

// ─── Tipos ───────────────────────────────────────────────────────────────────

export interface Tarefa {
  id: number;
  dataSolicitacao: string;
  prazo: string;
  prazoDesejavel: string;
  conclusao: string;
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
  observacoesConclusao: string;
}

interface Ocorrencia {
  id: number;
  dataOcorrencia: string;
  executor: string;
  detalhamento: string;
}

interface Documento {
  id: number;
  dataRegistro: string;
  tipoDocumento: string;
  descricaoDocumento: string;
  arquivo: File | null;
  arquivoNome: string;
  arquivoPath?: string;
}

export interface TarefaModalProps {
  open: boolean;
  tarefa: Tarefa | null;
  onClose: () => void;
  onSaved: () => void;
}

// ─── Constantes ──────────────────────────────────────────────────────────────

const emptyForm: Omit<Tarefa, "id"> = {
  clienteNome: "", prazo: "", prazoDesejavel: "", conclusao: "",
  dataSolicitacao: "", numeroRegistro: "",
  classificacao: "", tipoTarefa: "", objetoDemanda: "", executor: "",
  setorResponsavel: "", gestor: "", materia: "", assunto: "",
  situacao: "em-andamento", statusKanban: "novas", atividade: "",
  observacoesConclusao: "",
};

const emptyOcorrencia = { dataOcorrencia: "", executor: "", detalhamento: "" };
const emptyDocumento = { dataRegistro: "", tipoDocumento: "", descricaoDocumento: "", arquivo: null as File | null, arquivoNome: "" };

const today = () => new Date().toISOString().slice(0, 10);

const pick = (res: { data: unknown }, field: string): string[] => {
  const outer = (res.data as { data?: unknown })?.data ?? res.data;
  const d = Array.isArray(outer) ? outer : ((outer as { data?: unknown })?.data ?? outer);
  return (Array.isArray(d) ? d : []).map((x: Record<string, string>) => x[field]).filter(Boolean).sort() as string[];
};

// ─── Componente ──────────────────────────────────────────────────────────────

export function TarefaModal({ open, tarefa, onClose, onSaved }: TarefaModalProps) {
  const pode = usePermission(["registro-tarefas", "tarefas-consulta", "quadro-atividades", "kanban", "agenda"]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm, dataSolicitacao: today() });
  const [modalTab, setModalTab] = useState<"registro" | "ocorrencias" | "documentos">("registro");

  // Dropdowns
  const [executoresOpts, setExecutoresOpts] = useState<string[]>([]);
  const [optsClassificacao, setOptsClassificacao] = useState<string[]>([]);
  const [optsTipoTarefa, setOptsTipoTarefa] = useState<string[]>([]);
  const [optsMateria, setOptsMateria] = useState<string[]>([]);
  const [optsAssunto, setOptsAssunto] = useState<string[]>([]);
  const [optsSetor, setOptsSetor] = useState<string[]>([]);
  const [tiposDocumentoOpts, setTiposDocumentoOpts] = useState<{ id: number; descricao: string }[]>([]);

  // Autocomplete de cliente
  const [clienteSugestoes, setClienteSugestoes] = useState<string[]>([]);
  const [clienteSugestoesOpen, setClienteSugestoesOpen] = useState(false);
  const clienteSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ocorrências
  const [ocorrencias, setOcorrencias] = useState<Ocorrencia[]>([]);
  const [ocorrenciaForm, setOcorrenciaForm] = useState({ ...emptyOcorrencia });
  const [ocorrenciaSearch, setOcorrenciaSearch] = useState("");
  const [ocorrenciaEditingId, setOcorrenciaEditingId] = useState<number | null>(null);
  // Travam os botões Adicionar/Gravar enquanto gravam (sem gravação duplicada por clique duplo).
  const gravacaoOcorrencia = useAcaoUnica();
  const gravacaoDocumento = useAcaoUnica();

  // Documentos
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [documentoForm, setDocumentoForm] = useState({ ...emptyDocumento });
  const [documentoSearch, setDocumentoSearch] = useState("");
  const documentoFileRef = useRef<HTMLInputElement>(null);
  const [documentoEditingId, setDocumentoEditingId] = useState<number | null>(null);

  const { toast, showToast } = useToast();
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();

  // ── Carrega opções dos dropdowns uma única vez ──
  useEffect(() => {
    api.get("/v1/users?page=1&limit=100")
      .then((r) => {
        const lista = r.data?.data?.data ?? r.data?.data ?? [];
        setExecutoresOpts((lista as { nome: string }[]).map((u) => u.nome).filter(Boolean).sort());
      })
      .catch(() => {});
    api.get("/v1/tabelas/class-tarefas").then((r) => setOptsClassificacao(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/tipos-tarefa").then((r) => setOptsTipoTarefa(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/materias").then((r) => setOptsMateria(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/assuntos-tarefas").then((r) => setOptsAssunto(pick(r, "descricao"))).catch(() => {});
    api.get("/v1/estrutura-organizacional").then((r) => setOptsSetor(pick(r, "setor"))).catch(() => {});
    api.get("/v1/tabelas/tipos-documentos").then((r) => setTiposDocumentoOpts(Array.isArray(r.data) ? r.data : (r.data.data ?? []))).catch(() => {});
  }, []);

  // ── Helpers de reset ──
  const resetOcorrencias = () => {
    setOcorrencias([]);
    setOcorrenciaForm({ ...emptyOcorrencia });
    setOcorrenciaSearch("");
    setOcorrenciaEditingId(null);
  };

  const resetDocumentos = () => {
    setDocumentos([]);
    setDocumentoForm({ ...emptyDocumento });
    setDocumentoSearch("");
    setDocumentoEditingId(null);
    if (documentoFileRef.current) documentoFileRef.current.value = "";
  };

  // ── Sincroniza estado quando open/tarefa mudam ──
  useEffect(() => {
    if (!open) return;
    setModalTab("registro");
    setClienteSugestoes([]);
    setClienteSugestoesOpen(false);
    resetOcorrencias();
    resetDocumentos();

    if (tarefa) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id: _id, ...rest } = tarefa;
      setForm(rest);
      api.get(`/v1/administrativo/tarefas/${tarefa.id}/ocorrencias`)
        .then((r) => setOcorrencias(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
        .catch(() => {});
      api.get(`/v1/administrativo/tarefas/${tarefa.id}/documentos`)
        .then((r) => setDocumentos(Array.isArray(r.data) ? r.data : (r.data.data ?? [])))
        .catch(() => {});
    } else {
      setForm({ ...emptyForm, dataSolicitacao: today() });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarefa, open]);

  // ── Autocomplete de cliente ──
  const buscarClientes = useCallback((texto: string) => {
    if (clienteSearchRef.current) clearTimeout(clienteSearchRef.current);
    if (!texto.trim() || texto.length < 2) { setClienteSugestoes([]); setClienteSugestoesOpen(false); return; }
    clienteSearchRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&limit=10&tipoCliente=true`);
        const inner = res.data?.data ?? res.data;
        const data: { nome: string }[] = Array.isArray(inner) ? inner : (inner?.data ?? []);
        setClienteSugestoes(data.map((d) => d.nome).filter(Boolean));
        setClienteSugestoesOpen(true);
      } catch {
        setClienteSugestoes([]);
      }
    }, 300);
  }, []);

  // ── Fechar modal ──
  const handleClose = () => {
    setClienteSugestoes([]);
    resetOcorrencias();
    resetDocumentos();
    onClose();
  };

  // ── Salvar tarefa ──
  const handleSave = async () => {
    if (!form.clienteNome.trim()) { campos.marcar("clienteNome", "Informe o cliente da tarefa."); return; }
    setSaving(true);
    try {
      if (tarefa) {
        await api.put(`/v1/administrativo/tarefas/${tarefa.id}`, form);
        showToast("success", "Tarefa atualizada");
      } else {
        const res = await api.post("/v1/administrativo/tarefas", form);
        const inner = res.data?.data ?? res.data;
        const warning = inner?._emailWarning;
        showToast("success", "Tarefa criada");
        if (warning) setTimeout(() => showToast("error", warning), 500);
      }
      onSaved();
      handleClose();
    } catch {
      showToast("error", "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const setFrm = (k: keyof typeof emptyForm, v: string) => setForm((p) => ({ ...p, [k]: v }));

  if (!open) return null;

  return (
    <>
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <Janela aoFechar={handleClose} className={modalOverlayCls}>
        <div className={`${modalBoxCls} max-w-5xl`}>

          {/* Cabeçalho */}
          <div className={modalHeaderCls}>
            <h2 className={modalTitleCls}>{tarefa ? "Editar Tarefa" : "Nova Tarefa"}</h2>
            <button aria-label="Fechar" onClick={handleClose} className={iconBtnCls}><X size={18} /></button>
          </div>

          {/* Abas */}
          <div className="border-b border-gray-200 dark:border-gray-700 px-6">
            <nav className="flex gap-0 -mb-px">
              {([
                { key: "registro", label: "Registro de Tarefa" },
                { key: "ocorrencias", label: "Ocorrências" },
                { key: "documentos", label: "Documentos" },
              ] as const).map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setModalTab(key)}
                  className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                    modalTab === key
                      ? "border-blue-500 text-blue-600 dark:text-blue-400"
                      : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="p-6 max-h-[65vh] overflow-y-auto space-y-4">

            {/* ── ABA: Registro de Tarefa ── */}
            {modalTab === "registro" && (
              <div className="space-y-4">

                {/* Linha 1: Solicitação | Cliente */}
                <div className="flex items-end gap-4">
                  <div className="shrink-0">
                    <label htmlFor="tarefa-solicitacao" className={labelCls}>Solicitação</label>
                    <DateInput id="tarefa-solicitacao"
                      value={form.dataSolicitacao}
                      onChange={(e) => setFrm("dataSolicitacao", e.target.value)}
                      placeholder="dd/mm/aaaa"
                      className={inputCls}
                    />
                  </div>
                  <div className="w-[414px] relative shrink-0">
                    <label htmlFor="tarefa-cliente" className={labelCls}>Cliente</label>
                    <input id="tarefa-cliente"
                      value={form.clienteNome}
                      onChange={(e) => { setFrm("clienteNome", e.target.value); buscarClientes(e.target.value); }}
                      onFocus={() => { if (clienteSugestoes.length > 0) setClienteSugestoesOpen(true); }}
                      onBlur={() => setTimeout(() => setClienteSugestoesOpen(false), 150)}
                      {...campos.props("clienteNome")} className={campos.cls("clienteNome", inputCls + " w-full")}
                      placeholder="Digite o nome do cliente..."
                      autoComplete="off"
                    />
                    <MensagemCampo campos={campos} nome="clienteNome" />
                    {clienteSugestoesOpen && clienteSugestoes.length > 0 && (
                      <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                        {clienteSugestoes.map((nome, i) => (
                          <li
                            key={i}
                            onMouseDown={() => { setFrm("clienteNome", nome); setClienteSugestoesOpen(false); }}
                            className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-800 dark:text-gray-200"
                          >
                            {nome}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Linha 2: Classificação | Tipo de Tarefa | Matéria */}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="tarefa-classificacao" className={labelCls}>Classificação</label>
                    <ComCadastroRapido tipo="class-tarefas" nomeItem="classificação de tarefa" aoCriar={(i) => { setOptsClassificacao((l) => comTextoNovo(l, i.descricao)); setFrm("classificacao", i.descricao); }}>
                      <select id="tarefa-classificacao" className={selectCls} value={form.classificacao} onChange={(e) => setFrm("classificacao", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {optsClassificacao.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div>
                    <label htmlFor="tarefa-tipo-de-tarefa" className={labelCls}>Tipo de Tarefa</label>
                    <ComCadastroRapido tipo="tipos-tarefa" nomeItem="tipo de tarefa" aoCriar={(i) => { setOptsTipoTarefa((l) => comTextoNovo(l, i.descricao)); setFrm("tipoTarefa", i.descricao); }}>
                      <select id="tarefa-tipo-de-tarefa" className={selectCls} value={form.tipoTarefa} onChange={(e) => setFrm("tipoTarefa", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {optsTipoTarefa.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div>
                    <label htmlFor="tarefa-materia" className={labelCls}>Matéria</label>
                    <ComCadastroRapido tipo="materias" nomeItem="matéria" aoCriar={(i) => { setOptsMateria((l) => comTextoNovo(l, i.descricao)); setFrm("materia", i.descricao); }}>
                      <select id="tarefa-materia" className={selectCls} value={form.materia} onChange={(e) => setFrm("materia", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {optsMateria.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                </div>

                {/* Linha 3: Assunto | Executor | Setor */}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="tarefa-assunto" className={labelCls}>Assunto</label>
                    <ComCadastroRapido tipo="assuntos-tarefas" nomeItem="assunto de tarefa" aoCriar={(i) => { setOptsAssunto((l) => comTextoNovo(l, i.descricao)); setFrm("assunto", i.descricao); }}>
                      <select id="tarefa-assunto" className={selectCls} value={form.assunto} onChange={(e) => setFrm("assunto", e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {optsAssunto.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div>
                    <label htmlFor="tarefa-executor" className={labelCls}>Executor</label>
                    <select id="tarefa-executor" className={selectCls} value={form.executor} onChange={(e) => setFrm("executor", e.target.value)}>
                      <option value="">-- Selecione --</option>
                      {executoresOpts.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="tarefa-setor" className={labelCls}>Setor</label>
                    <select id="tarefa-setor" className={selectCls} value={form.setorResponsavel} onChange={(e) => setFrm("setorResponsavel", e.target.value)}>
                      <option value="">-- Selecione --</option>
                      {optsSetor.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>

                {/* Linha 4: Gestor Interno | Prazo Desejável | Prazo Final | Conclusão */}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="tarefa-gestor-interno" className={labelCls}>Gestor Interno</label>
                    <select id="tarefa-gestor-interno" className={selectCls} value={form.gestor} onChange={(e) => setFrm("gestor", e.target.value)}>
                      <option value="">-- Selecione --</option>
                      {executoresOpts.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2 flex items-end gap-4">
                    <div>
                      <label htmlFor="tarefa-prazo-desejavel" className={labelCls}>Prazo Desejável</label>
                      <DateInput id="tarefa-prazo-desejavel"
                        value={form.prazoDesejavel}
                        onChange={(e) => setFrm("prazoDesejavel", e.target.value)}
                        placeholder="dd/mm/aaaa"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="tarefa-prazo-final" className={labelCls}>Prazo Final</label>
                      <DateInput id="tarefa-prazo-final"
                        value={form.prazo}
                        onChange={(e) => setFrm("prazo", e.target.value)}
                        placeholder="dd/mm/aaaa"
                        className={inputCls}
                      />
                    </div>
                    {tarefa && (
                      <>
                        <div>
                          <label htmlFor="tarefa-conclusao" className={labelCls}>Conclusão</label>
                          <DateInput id="tarefa-conclusao"
                            value={form.conclusao}
                            onChange={(e) => setFrm("conclusao", e.target.value)}
                            placeholder="dd/mm/aaaa"
                            className={inputCls}
                          />
                        </div>
                        <div className="flex-1" />
                        <div className="w-[180px] shrink-0">
                          <label htmlFor="tarefa-situacao-kanban" className={labelCls}>Situação Kanban</label>
                          <select id="tarefa-situacao-kanban" className={selectCls + " w-full"} value={form.statusKanban} onChange={(e) => setFrm("statusKanban", e.target.value)}>
                            <option value="">-- Selecione --</option>
                            <option value="novas">Nova</option>
                            <option value="andamento">Andamento</option>
                            <option value="conferencia">Conferência</option>
                            <option value="concluidas">Concluído</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Linha 5: Objeto da Demanda | Observações na Conclusão */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="tarefa-objeto-da-demanda" className={labelCls}>Objeto da Demanda</label>
                    <textarea id="tarefa-objeto-da-demanda"
                      className={textareaCls}
                      value={form.objetoDemanda}
                      onChange={(e) => setFrm("objetoDemanda", e.target.value)}
                      rows={3}
                    />
                  </div>
                  {tarefa && (
                    <div>
                      <label htmlFor="tarefa-observacoes-na-conclusao" className={labelCls}>Observações na Conclusão</label>
                      <textarea id="tarefa-observacoes-na-conclusao"
                        className={textareaCls}
                        value={form.observacoesConclusao}
                        onChange={(e) => setFrm("observacoesConclusao", e.target.value)}
                        rows={3}
                      />
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* ── ABA: Ocorrências ── */}
            {modalTab === "ocorrencias" && (
              <div className="space-y-3">

                {/* Formulário de ocorrência */}
                <div className="space-y-3">
                  <div className="flex items-end gap-4">
                    <div className="shrink-0">
                      <label htmlFor="tarefa-data-da-ocorrencia" className={labelCls}>Data da Ocorrência</label>
                      <DateInput id="tarefa-data-da-ocorrencia"
                        value={ocorrenciaForm.dataOcorrencia}
                        onChange={(e) => setOcorrenciaForm((p) => ({ ...p, dataOcorrencia: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div className="w-[280px] shrink-0">
                      <label htmlFor="tarefa-executor-2" className={labelCls}>Executor</label>
                      <select id="tarefa-executor-2"
                        className={selectCls + " w-full"}
                        value={ocorrenciaForm.executor}
                        onChange={(e) => setOcorrenciaForm((p) => ({ ...p, executor: e.target.value }))}
                      >
                        <option value="">-- Selecione --</option>
                        {executoresOpts.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </div>
                    <div className="flex-1" />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => { setOcorrenciaForm({ ...emptyOcorrencia }); setOcorrenciaEditingId(null); }}
                        className={btnSecondaryCls}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={gravacaoOcorrencia.ocupado} onClick={() => gravacaoOcorrencia.executar(async () => {
                          if (!ocorrenciaForm.dataOcorrencia || !ocorrenciaForm.detalhamento.trim()) return;
                          if (tarefa) {
                            try {
                              if (ocorrenciaEditingId) {
                                const res = await api.put(`/v1/administrativo/tarefas-ocorrencias/${ocorrenciaEditingId}`, ocorrenciaForm);
                                setOcorrencias((prev) => prev.map((x) => x.id === ocorrenciaEditingId ? { ...ocorrenciaForm, ...res.data } : x));
                                setOcorrenciaEditingId(null);
                              } else {
                                const res = await api.post(`/v1/administrativo/tarefas/${tarefa.id}/ocorrencias`, ocorrenciaForm);
                                setOcorrencias((prev) => [...prev, { ...ocorrenciaForm, ...res.data }]);
                              }
                            } catch { showToast("error", "Erro ao salvar ocorrência"); return; }
                          } else {
                            if (ocorrenciaEditingId) {
                              setOcorrencias((prev) => prev.map((x) => x.id === ocorrenciaEditingId ? { ...ocorrenciaForm, id: ocorrenciaEditingId } : x));
                              setOcorrenciaEditingId(null);
                            } else {
                              setOcorrencias((prev) => [...prev, { ...ocorrenciaForm, id: Date.now() }]);
                            }
                          }
                          setOcorrenciaForm({ ...emptyOcorrencia });
                        })}
                        className={btnPrimaryCls}
                      >
                        {ocorrenciaEditingId ? "Gravar" : "Adicionar"}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="tarefa-detalhamento" className={labelCls}>Detalhamento</label>
                    <textarea id="tarefa-detalhamento"
                      className={textareaCls + " w-full"}
                      rows={3}
                      value={ocorrenciaForm.detalhamento}
                      onChange={(e) => setOcorrenciaForm((p) => ({ ...p, detalhamento: e.target.value }))}
                    />
                  </div>
                </div>

                {/* Busca */}
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input
                    className={inputCls + " pl-9 pr-8 w-full"}
                    placeholder="Pesquisar ocorrências..."
                    value={ocorrenciaSearch}
                    onChange={(e) => setOcorrenciaSearch(e.target.value)}
                  />
                  {ocorrenciaSearch && (
                    <button aria-label="Limpar" onClick={() => setOcorrenciaSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      <X size={13} />
                    </button>
                  )}
                </div>

                {/* Grid de ocorrências */}
                <div className={tableCardCls}>
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        <th className={thCls}>Data</th>
                        <th className={thCls}>Executor</th>
                        <th className={thCls}>Detalhamento</th>
                        <th className={thIdCls}>Id</th>
                        <th className={thAcoesCls}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {ocorrencias
                        .filter((o) => {
                          const q = ocorrenciaSearch.toLowerCase();
                          return !q || [o.executor, o.detalhamento].some((v) => v?.toLowerCase().includes(q));
                        })
                        .map((o, idx) => (
                          <tr key={o.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition">
                            <td className={tdCls}>{fmtDate(o.dataOcorrencia)}</td>
                            <td className={tdCls}>{o.executor}</td>
                            <td className={tdCls}>{o.detalhamento}</td>
                            <td className={tdIdCls}><IdBadge id={idx + 1} /></td>
                            <td className={tdAcoesCls}>
                              <button
                                type="button"
                                className={iconBtnCls}
                                title="Editar"
                                onClick={() => {
                                  setOcorrenciaEditingId(o.id);
                                  setOcorrenciaForm({ dataOcorrencia: o.dataOcorrencia ?? "", executor: o.executor ?? "", detalhamento: o.detalhamento ?? "" });
                                }}
                              >
                                <Pencil size={14} />
                              </button>
                              {pode.canEdit && <button
                                type="button"
                                className={iconBtnCls}
                                title="Excluir"
                                onClick={async () => {
                                  if (tarefa) {
                                    try { await api.delete(`/v1/administrativo/tarefas-ocorrencias/${o.id}`); }
                                    catch { showToast("error", "Erro ao excluir ocorrência"); return; }
                                  }
                                  setOcorrencias((prev) => prev.filter((x) => x.id !== o.id));
                                }}
                              >
                                <Trash2 size={14} />
                              </button>}
                            </td>
                          </tr>
                        ))}
                      {ocorrencias.length === 0 && (
                        <tr><td colSpan={5} className="text-center py-8 text-sm text-gray-400">Nenhuma ocorrência registrada ainda.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ── ABA: Documentos ── */}
            {modalTab === "documentos" && (
              <div className="space-y-3">

                {/* Formulário de documento */}
                <div className="space-y-3">
                  <div className="flex items-end gap-4">
                    <div className="shrink-0">
                      <label htmlFor="tarefa-data-registro" className={labelCls}>Data Registro</label>
                      <DateInput id="tarefa-data-registro"
                        value={documentoForm.dataRegistro}
                        onChange={(e) => setDocumentoForm((p) => ({ ...p, dataRegistro: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div className="w-[280px] shrink-0">
                      <label htmlFor="tarefa-tipo-de-documento" className={labelCls}>Tipo de Documento</label>
                      <ComCadastroRapido tipo="tipos-documentos" nomeItem="tipo de documento" aoCriar={(i) => { setTiposDocumentoOpts((l) => comItemNovo(l, i)); setDocumentoForm((p) => ({ ...p, tipoDocumento: i.descricao })); }}>
                        <select id="tarefa-tipo-de-documento"
                          className={selectCls + " w-full"}
                          value={documentoForm.tipoDocumento}
                          onChange={(e) => setDocumentoForm((p) => ({ ...p, tipoDocumento: e.target.value }))}
                        >
                          <option value="">-- Selecione --</option>
                          {tiposDocumentoOpts.map((t) => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    <div className="flex-1" />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setDocumentoForm({ ...emptyDocumento });
                          setDocumentoEditingId(null);
                          if (documentoFileRef.current) documentoFileRef.current.value = "";
                        }}
                        className={btnSecondaryCls}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={gravacaoDocumento.ocupado} onClick={() => gravacaoDocumento.executar(async () => {
                          if (!documentoForm.dataRegistro || !documentoForm.arquivoNome) return;
                          if (tarefa) {
                            try {
                              const fd = new FormData();
                              fd.append("dataRegistro", documentoForm.dataRegistro);
                              fd.append("tipoDocumento", documentoForm.tipoDocumento);
                              fd.append("descricaoDocumento", documentoForm.descricaoDocumento);
                              if (documentoForm.arquivo) fd.append("arquivo", documentoForm.arquivo);
                              if (documentoEditingId) {
                                const res = await api.put(`/v1/administrativo/tarefas-documentos/${documentoEditingId}`, fd, {
                                  headers: { "Content-Type": "multipart/form-data" },
                                });
                                setDocumentos((prev) => prev.map((x) => x.id === documentoEditingId ? { ...documentoForm, ...res.data } : x));
                                setDocumentoEditingId(null);
                              } else {
                                const res = await api.post(`/v1/administrativo/tarefas/${tarefa.id}/documentos`, fd, {
                                  headers: { "Content-Type": "multipart/form-data" },
                                });
                                setDocumentos((prev) => [...prev, { ...documentoForm, ...res.data }]);
                              }
                            } catch { showToast("error", "Erro ao salvar documento"); return; }
                          } else {
                            if (documentoEditingId) {
                              setDocumentos((prev) => prev.map((x) => x.id === documentoEditingId ? { ...documentoForm, id: documentoEditingId } : x));
                              setDocumentoEditingId(null);
                            } else {
                              setDocumentos((prev) => [...prev, { ...documentoForm, id: Date.now() }]);
                            }
                          }
                          setDocumentoForm({ ...emptyDocumento });
                          if (documentoFileRef.current) documentoFileRef.current.value = "";
                        })}
                        className={btnPrimaryCls}
                      >
                        {documentoEditingId ? "Gravar" : "Adicionar"}
                      </button>
                    </div>
                  </div>

                  <div className="w-1/2">
                    <label htmlFor="tarefa-descricao-do-documento" className={labelCls}>Descrição do Documento</label>
                    <input id="tarefa-descricao-do-documento"
                      className={inputCls + " w-full"}
                      value={documentoForm.descricaoDocumento}
                      onChange={(e) => setDocumentoForm((p) => ({ ...p, descricaoDocumento: e.target.value }))}
                      placeholder="Descreva o documento..."
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Documento</label>
                    <FileDropZone
                      file={documentoForm.arquivo}
                      onChange={(f) => setDocumentoForm((p) => ({ ...p, arquivo: f, arquivoNome: f?.name ?? "" }))}
                    />
                  </div>
                </div>

                {/* Busca */}
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input
                    className={inputCls + " pl-9 pr-8 w-full"}
                    placeholder="Pesquisar documentos..."
                    value={documentoSearch}
                    onChange={(e) => setDocumentoSearch(e.target.value)}
                  />
                  {documentoSearch && (
                    <button aria-label="Limpar" onClick={() => setDocumentoSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      <X size={13} />
                    </button>
                  )}
                </div>

                {/* Grid de documentos */}
                <div className={tableCardCls}>
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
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
                      {documentos
                        .filter((d) => {
                          const q = documentoSearch.toLowerCase();
                          return !q || [d.tipoDocumento, d.descricaoDocumento, d.arquivoNome].some((v) => v?.toLowerCase().includes(q));
                        })
                        .map((d, idx) => (
                          <tr key={d.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition">
                            <td className={tdCls}>{fmtDate(d.dataRegistro)}</td>
                            <td className={tdCls}>{d.tipoDocumento}</td>
                            <td className={tdCls}>{d.descricaoDocumento}</td>
                            <td className={tdCls}>
                              {(d.arquivo || d.arquivoPath) ? (
                                <a
                                  href="#"
                                  onClickCapture={(e) => { e.preventDefault(); void abrirDocumentoTarefa(d, "baixar"); }}
                                  className="text-blue-600 dark:text-blue-400 hover:underline text-xs"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {d.arquivoNome}
                                </a>
                              ) : d.arquivoNome}
                            </td>
                            <td className={tdIdCls}><IdBadge id={idx + 1} /></td>
                            <td className={tdAcoesCls}>
                              <div className="flex items-center gap-1 flex-nowrap">
                                {(d.arquivo || d.arquivoPath) && (
                                  <button
                                    type="button"
                                    className={iconBtnCls}
                                    title="Abrir documento"
                                    onClick={() => {
                                      void abrirDocumentoTarefa(d, "abrir");
                                    }}
                                  >
                                    <Eye size={14} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className={iconBtnCls}
                                  title="Editar"
                                  onClick={() => {
                                    setDocumentoEditingId(d.id);
                                    setDocumentoForm({ dataRegistro: d.dataRegistro ?? "", tipoDocumento: d.tipoDocumento ?? "", descricaoDocumento: d.descricaoDocumento ?? "", arquivo: d.arquivo, arquivoNome: d.arquivoNome ?? "" });
                                  }}
                                >
                                  <Pencil size={14} />
                                </button>
                                {pode.canEdit && <button
                                  type="button"
                                  className={iconBtnCls}
                                  title="Excluir"
                                  onClick={async () => {
                                    if (tarefa) {
                                      try { await api.delete(`/v1/administrativo/tarefas-documentos/${d.id}`); }
                                      catch { showToast("error", "Erro ao excluir documento"); return; }
                                    }
                                    setDocumentos((prev) => prev.filter((x) => x.id !== d.id));
                                  }}
                                >
                                  <Trash2 size={14} />
                                </button>}
                              </div>
                            </td>
                          </tr>
                        ))}
                      {documentos.length === 0 && (
                        <tr><td colSpan={6} className="text-center py-8 text-sm text-gray-400">Nenhum documento anexado ainda.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>

          {/* Rodapé — apenas na aba Registro */}
          {modalTab === "registro" && (
            <div className={modalFooterCls}>
              <button onClick={handleClose} className={btnSecondaryCls}>Cancelar</button>
              {(tarefa ? pode.canEdit : pode.canCreate) && <button onClick={handleSave} disabled={saving} className={btnPrimaryCls}>
                {saving && <Loader2 size={14} className="animate-spin" />} Gravar
              </button>}
            </div>
          )}

        </div>
      </Janela>
    </>
  );
}
