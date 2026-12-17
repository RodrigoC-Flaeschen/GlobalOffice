/*
 * DocumentosDigitalizadosPage — Todos os Documentos (visão unificada)
 * Lista todos os documentos do sistema: digitalizados, de tarefas e registrados.
 * Permite adicionar novos documentos vinculados a clientes (Pessoas).
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { api } from "../../services/api";
import { abrirArquivoDaApi } from "../../utils/arquivoProtegido";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import {
  inputCls, labelCls, selectCls, textareaCls,
  btnPrimaryCls, btnSecondaryCls,
  iconBtnCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls,
  thAcoesCls, tdAcoesCls,
  fmtDate,
} from "../../styles/form";
import { Plus, Trash2, Loader2, Search, X, Eye, Download, FileText, Eraser, Save } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { FileDropZone } from "../../components/ui/FileDropZone";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { MensagemCampo } from "../../components/ui/MensagemCampo";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { cn } from "../../utils";
import { usePermission } from "../../hooks/usePermission";
import { ComCadastroRapido } from "../../components/common/CadastroRapidoTabela";
import { comItemNovo } from "../../components/common/cadastroRapido";

const API_BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:3000/api").replace(/\/api$/, "");

interface DocumentoUnificado {
  id: string;
  rawId: number;
  pessoaId?: number;
  origem: "Digitalizado" | "Tarefa" | "Registrado" | "Cliente";
  clienteNome: string;
  tipoDocumento: string;
  descricao: string;
  data: string;
  arquivoPath: string;
  arquivoNome: string;
  createdAt: string;
}

interface PessoaSugestao {
  id: number;
  nome: string;
  razaoSocial?: string;
  cpfCnpj?: string;
}

interface TipoDocumento {
  id: number;
  descricao: string;
}

interface DocForm {
  pessoaId: number | null;
  pessoaNome: string;
  nome: string;
  tipoDocumento: string;
  observacao: string;
  dataRegistro: string;
  arquivo: File | null;
}

const emptyDocForm: DocForm = {
  pessoaId: null, pessoaNome: "",
  nome: "", tipoDocumento: "", observacao: "", dataRegistro: "", arquivo: null,
};

// Corrige nomes de arquivo com dupla-codificação Latin-1→UTF-8 (ex.: "operÃÃo" → "operação")
function fixFilename(str: string | null | undefined): string {
  if (!str) return "";
  try {
    return decodeURIComponent(escape(str));
  } catch {
    return str;
  }
}

const ORIGEM_COLORS: Record<string, string> = {
  Digitalizado: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  Tarefa: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  Registrado: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  Cliente: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
};

const ORIGEM_LABELS: Record<string, string> = {
  Digitalizado: "Digitalizado",
  Tarefa: "Tarefa",
  Registrado: "Doc Registrado",
  Cliente: "Cliente",
};

export default function DocumentosDigitalizadosPage() {
  const pode = usePermission("docs-digitalizados");
  const [items, setItems] = useState<DocumentoUnificado[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [filtroOrigem, setFiltroOrigem] = useEstadoNaUrl<string>("origem", "");
  const [modalOpen, setModalOpen] = useState(false);
  const [docForm, setDocForm] = useState<DocForm>(emptyDocForm);
  const [, setIsDragging] = useState(false);
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumento[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filtro por cliente
  const [clienteNome, setClienteNome] = useState("");
  const [filtroCliente, setFiltroCliente] = useEstadoNaUrl<string>("cliente", "");
  const [sugestoes, setSugestoes] = useState<PessoaSugestao[]>([]);
  const [sugestoesOpen, setSugestoesOpen] = useState(false);
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const clienteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Autocomplete no modal
  const [modalClienteInput, setModalClienteInput] = useState("");
  const [modalSugestoes, setModalSugestoes] = useState<PessoaSugestao[]>([]);
  const [modalSugestoesOpen, setModalSugestoesOpen] = useState(false);
  const [modalBuscando, setModalBuscando] = useState(false);
  const modalClienteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { toast, showToast } = useToast();
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const loadData = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api.get("/v1/administrativo/documentos/todos")
      .then((r) => setItems(Array.isArray(r.data) ? r.data : (r.data?.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    api.get("/v1/tabelas/tipos-documentos")
      .then(r => setTiposDocumento(Array.isArray(r.data) ? r.data : (r.data?.data ?? [])))
      .catch(() => {});
  }, []);

  // Autocomplete filtro (painel de filtros)
  const buscarClientes = useCallback((texto: string) => {
    if (clienteTimerRef.current) clearTimeout(clienteTimerRef.current);
    if (!texto || texto.length < 2) { setSugestoes([]); setSugestoesOpen(false); return; }
    clienteTimerRef.current = setTimeout(() => {
      setBuscandoCliente(true);
      api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&tipoCliente=true`)
        .then(r => { const l: PessoaSugestao[] = Array.isArray(r.data) ? r.data : (r.data?.data ?? []); setSugestoes(l.slice(0, 8)); setSugestoesOpen(true); })
        .catch(() => setSugestoes([]))
        .finally(() => setBuscandoCliente(false));
    }, 300);
  }, []);

  const selecionarCliente = (p: PessoaSugestao) => {
    const nome = p.razaoSocial || p.nome;
    setClienteNome(nome);
    setFiltroCliente(nome);
    setSugestoes([]);
    setSugestoesOpen(false);
  };

  // Autocomplete modal
  const buscarClientesModal = useCallback((texto: string) => {
    if (modalClienteTimerRef.current) clearTimeout(modalClienteTimerRef.current);
    if (!texto || texto.length < 2) { setModalSugestoes([]); setModalSugestoesOpen(false); return; }
    modalClienteTimerRef.current = setTimeout(() => {
      setModalBuscando(true);
      api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&tipoCliente=true`)
        .then(r => { const l: PessoaSugestao[] = Array.isArray(r.data) ? r.data : (r.data?.data ?? []); setModalSugestoes(l.slice(0, 8)); setModalSugestoesOpen(true); })
        .catch(() => setModalSugestoes([]))
        .finally(() => setModalBuscando(false));
    }, 300);
  }, []);

  const selecionarClienteModal = (p: PessoaSugestao) => {
    const nome = p.razaoSocial || p.nome;
    setModalClienteInput(nome);
    setDocForm(f => ({ ...f, pessoaId: p.id, pessoaNome: nome }));
    setModalSugestoes([]);
    setModalSugestoesOpen(false);
  };

  const limparFiltros = () => {
    setClienteNome(""); setFiltroCliente(""); setFiltroOrigem(""); setBusca("");
    setSugestoes([]); setSugestoesOpen(false);
  };

  const closeModal = () => {
    setModalOpen(false);
    setDocForm(emptyDocForm);
    setModalClienteInput("");
    setModalSugestoes([]);
    setModalSugestoesOpen(false);
    setIsDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const filtered = useMemo(() =>
    items.filter((i) => {
      if (filtroOrigem && i.origem !== filtroOrigem) return false;
      if (filtroCliente && !i.clienteNome.toLowerCase().includes(filtroCliente.toLowerCase())) return false;
      if (!busca) return true;
      const q = busca.toLowerCase();
      return [i.clienteNome, i.tipoDocumento, fixFilename(i.arquivoNome), i.descricao, i.origem].join(" ").toLowerCase().includes(q);
    }),
    [items, busca, filtroOrigem, filtroCliente]
  );

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const handleSave = async () => {
    if (!docForm.pessoaId) { showToast("error", "Selecione um cliente"); return; }
    if (!docForm.nome.trim()) { campos.marcar("nome", "Informe o nome do documento."); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("nome", docForm.nome);
      if (docForm.tipoDocumento) fd.append("tipoDocumento", docForm.tipoDocumento);
      if (docForm.observacao) fd.append("observacao", docForm.observacao);
      if (docForm.dataRegistro) fd.append("dataRegistro", docForm.dataRegistro);
      if (docForm.arquivo) fd.append("arquivo", docForm.arquivo);
      await api.post(`/v1/pessoas/${docForm.pessoaId}/documentos`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      showToast("success", "Documento salvo");
      closeModal();
      loadData();
    } catch {
      showToast("error", "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = useCallback((item: DocumentoUnificado) => {
    askConfirm({
      message: "Deseja excluir este documento?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            if (item.origem === "Cliente" && item.pessoaId) {
              await api.delete(`/v1/pessoas/${item.pessoaId}/documentos/${item.rawId}`);
            } else if (item.origem === "Tarefa") {
              await api.delete(`/v1/administrativo/tarefas-documentos/${item.rawId}`);
            } else if (item.origem === "Registrado") {
              await api.delete(`/v1/administrativo/documentos/registrados/${item.rawId}`);
            } else {
              await api.delete(`/v1/administrativo/documentos/digitalizados/${item.rawId}`);
            }
            setItems((prev) => prev.filter((i) => i.id !== item.id));
            showToast("success", "Documento excluído");
          } catch {
            showToast("error", "Erro ao excluir");
          }
        } finally {
          closeDialog();
        }
      },
    });
  }, [showToast, askConfirm, closeDialog]);

  const buildDownloadUrl = (path: string) => {
    if (!path) return null;
    if (path.startsWith("http")) return path;
    const clean = path.startsWith("/") ? path : `/${path}`;
    return `${API_BASE}${clean}`;
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Todos os Documentos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} documento{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <button className={btnSecondaryCls} onClick={limparFiltros}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          {pode.canCreate && <button onClick={() => { campos.limparTodos(); setModalOpen(true); }} className={btnPrimaryCls}>
            <Plus size={16} /> Novo
          </button>}
        </div>
      </div>

      {/* Painel de filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Filtros de Documentos</p>

        <div className="flex flex-wrap items-end gap-3">
          {/* Campo Cliente com autocomplete */}
          <div className="relative w-96">
            <label className={labelCls}>Cliente</label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                className={inputCls + " pl-8"}
                placeholder="Digite o nome do cliente..."
                value={clienteNome}
                onChange={e => { setClienteNome(e.target.value); buscarClientes(e.target.value); if (!e.target.value) setFiltroCliente(""); }}
                onFocus={() => { if (sugestoes.length > 0) setSugestoesOpen(true); }}
                onBlur={() => setTimeout(() => setSugestoesOpen(false), 150)}
                autoComplete="off"
              />
              {buscandoCliente && <Loader2 size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin" />}
              {clienteNome && !buscandoCliente && (
                <button aria-label="Limpar" className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => { setClienteNome(""); setFiltroCliente(""); setSugestoes([]); }}>
                  <X size={13} />
                </button>
              )}
            </div>
            {sugestoesOpen && sugestoes.length > 0 && (
              <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                {sugestoes.map(p => (
                  <button key={p.id} className="w-full text-left px-3 py-2 text-sm hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-700 dark:text-gray-300 flex items-center gap-2"
                    onMouseDown={() => selecionarCliente(p)}>
                    <span className="font-medium">{p.razaoSocial || p.nome}</span>
                    {p.cpfCnpj && <span className="text-xs text-gray-400">{p.cpfCnpj}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Campo Origem */}
          <div>
            <label htmlFor="documentos-digitalizados-origem" className={labelCls}>Origem</label>
            <select id="documentos-digitalizados-origem" className={selectCls + " w-52"} value={filtroOrigem} onChange={(e) => setFiltroOrigem(e.target.value)}>
              <option value="">Todas as origens</option>
              <option value="Digitalizado">Digitalizado</option>
              <option value="Tarefa">Tarefa</option>
              <option value="Registrado">Doc Registrado</option>
              <option value="Cliente">Cliente (Pessoas)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Busca rápida */}
      <div className="relative w-full">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar em todos os campos..."
          value={busca} onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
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
                <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tipoDocumento" className={thCls}>Tipo / Título</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="arquivoNome" className={thCls}>Arquivo / Descrição</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="origem" className={thCls + " w-28"}>Origem</ThOrdenavel>
                <th className={thAcoesCls + " w-20"}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={6} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={6} aoTentarDeNovo={() => loadData()} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={6} titulo="Nenhum documento digitalizado" acao={{ rotulo: "Cadastrar documento", aoClicar: () => { campos.limparTodos(); setModalOpen(true); } }} filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                paginatedItems.map((item) => {
                  const downloadUrl = buildDownloadUrl(item.arquivoPath);
                  return (
                    <tr key={item.id} className={trRowCls}>
                      <td className={tdCls}>{item.clienteNome || "—"}</td>
                      <td className={tdCls}>{item.tipoDocumento || "—"}</td>
                      <td className={tdCls}>
                        {item.arquivoNome ? (
                          <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 max-w-[260px]" title={fixFilename(item.arquivoNome)}>
                            <FileText size={13} className="flex-shrink-0" />
                            <span className="truncate">{fixFilename(item.arquivoNome)}</span>
                          </span>
                        ) : item.descricao ? (
                          <span className="text-gray-500 dark:text-gray-400 text-xs">{item.descricao}</span>
                        ) : "—"}
                      </td>
                      <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.data || item.createdAt)}</td>
                      <td className={tdCls}>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${ORIGEM_COLORS[item.origem] ?? ""}`}>
                          {ORIGEM_LABELS[item.origem] ?? item.origem}
                        </span>
                      </td>
                      <td className={tdAcoesCls}>
                        <div className="flex items-center gap-1">
                          {downloadUrl ? (
                            <button type="button" onClick={() => void abrirArquivoDaApi(`/v1/administrativo/documentos/digitalizados/${item.id}/arquivo`, item.arquivoNome, "abrir")} className={iconBtnCls} title="Visualizar documento">
                              <Eye size={14} />
                            </button>
                          ) : (
                            <span className="p-1.5 text-gray-300 cursor-not-allowed"><Eye size={14} /></span>
                          )}
                          {downloadUrl ? (
                            <button type="button" onClick={() => void abrirArquivoDaApi(`/v1/administrativo/documentos/digitalizados/${item.id}/arquivo`, item.arquivoNome, "baixar")} className={iconBtnCls} title="Baixar documento">
                              <Download size={14} />
                            </button>
                          ) : (
                            <span className="p-1.5 text-gray-300 cursor-not-allowed"><Download size={14} /></span>
                          )}
                          {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => handleDelete(item)}>
                            <Trash2 size={14} />
                          </button>}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message}
        confirmLabel={dialog.confirmLabel} variant={dialog.variant}
        onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      {/* Modal — Novo Documento */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Novo Documento</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">

              {/* Cliente autocomplete */}
              <div className="relative">
                <label className={labelCls}>Cliente</label>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input
                    className={inputCls + " pl-8"}
                    placeholder="Digite o nome do cliente..."
                    value={modalClienteInput}
                    onChange={e => {
                      setModalClienteInput(e.target.value);
                      buscarClientesModal(e.target.value);
                      if (!e.target.value) setDocForm(f => ({ ...f, pessoaId: null, pessoaNome: "" }));
                    }}
                    onFocus={() => { if (modalSugestoes.length > 0) setModalSugestoesOpen(true); }}
                    onBlur={() => setTimeout(() => setModalSugestoesOpen(false), 150)}
                    autoComplete="off"
                  />
                  {modalBuscando && <Loader2 size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin" />}
                  {modalClienteInput && !modalBuscando && (
                    <button aria-label="Fechar" className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      onClick={() => { setModalClienteInput(""); setDocForm(f => ({ ...f, pessoaId: null, pessoaNome: "" })); setModalSugestoes([]); }}>
                      <X size={13} />
                    </button>
                  )}
                </div>
                {modalSugestoesOpen && modalSugestoes.length > 0 && (
                  <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                    {modalSugestoes.map(p => (
                      <button key={p.id} className="w-full text-left px-3 py-2 text-sm hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-700 dark:text-gray-300 flex items-center gap-2"
                        onMouseDown={() => selecionarClienteModal(p)}>
                        <span className="font-medium">{p.razaoSocial || p.nome}</span>
                        {p.cpfCnpj && <span className="text-xs text-gray-400">{p.cpfCnpj}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Nome + Tipo + Data */}
              <div className="grid grid-cols-[10fr_7fr_7fr] gap-3">
                <div>
                  <label htmlFor="documentos-digitalizados-nome" className={labelCls}>Nome</label>
                  <input id="documentos-digitalizados-nome" {...campos.props("nome")} className={campos.cls("nome", inputCls)} placeholder="Nome do documento"
                    value={docForm.nome} onChange={e => setDocForm(f => ({ ...f, nome: e.target.value }))} />
                  <MensagemCampo campos={campos} nome="nome" />
                </div>
                <div>
                  <label htmlFor="documentos-digitalizados-tipo-de-documento" className={labelCls}>Tipo de Documento</label>
                  <ComCadastroRapido tipo="tipos-documentos" nomeItem="tipo de documento" aoCriar={(i) => { setTiposDocumento((l) => comItemNovo(l, i)); setDocForm(f => ({ ...f, tipoDocumento: i.descricao })); }}>
                    <select id="documentos-digitalizados-tipo-de-documento" className={selectCls} value={docForm.tipoDocumento}
                      onChange={e => setDocForm(f => ({ ...f, tipoDocumento: e.target.value }))}>
                      <option value="">— Selecionar —</option>
                      {tiposDocumento.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div>
                  <label htmlFor="documentos-digitalizados-data-do-registro" className={labelCls}>Data do Registro</label>
                  <DateInput id="documentos-digitalizados-data-do-registro"
                    className={inputCls + " w-full"}
                    value={docForm.dataRegistro}
                    onChange={e => setDocForm(f => ({ ...f, dataRegistro: e.target.value }))}
                  />
                </div>
              </div>

              {/* Observação */}
              <div>
                <label htmlFor="documentos-digitalizados-observacao" className={labelCls}>Observação</label>
                <textarea id="documentos-digitalizados-observacao" className={textareaCls} rows={2}
                  value={docForm.observacao} onChange={e => setDocForm(f => ({ ...f, observacao: e.target.value }))} />
              </div>

              {/* Documento em Anexo */}
              <div>
                <label className={labelCls}>Documento em Anexo</label>
                <FileDropZone
                  file={docForm.arquivo}
                  onChange={f => setDocForm(p => ({ ...p, arquivo: f }))}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
              {pode.canCreate && <button onClick={handleSave} disabled={saving || !docForm.pessoaId || !docForm.nome.trim()} className={btnPrimaryCls}>
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
