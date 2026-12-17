/*
 * RegistroAtendimentoPage — Registro de Atendimento
 * Layout com abas: Clientes | Assuntos Jurídicos | Processos | Documentos | Financeiro
 * Carrega pessoas de /v1/pessoas e exibe na aba Clientes.
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { NovaPessoaModal } from "../../components/common/NovaPessoaModal";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import {
  labelCls, selectCls, inputCls, btnPrimaryCls, btnSecondaryCls,
  iconBtnCls, thCls, tdCls, trRowCls, tableCardCls,
  tabActiveCls, tabCls, tabBarCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  checkboxCls, radioCls, checkLabelCls, textareaCls, fmtDate,
} from "../../styles/form";
import { Eye, MessageSquareMore, Check, Trash2, Plus, Loader2, Search, X as XIcon, Users, History, Eraser, CalendarPlus, ClipboardList, Save, Pencil, Receipt, TrendingUp, FileSignature, BarChart2 } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { FileDropZone } from "../../components/ui/FileDropZone";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { cn } from "../../utils";
import { usePermission } from "../../hooks/usePermission";
import { ComCadastroRapido } from "../../components/common/CadastroRapidoTabela";
import { comItemNovo } from "../../components/common/cadastroRapido";

interface ProcessoRow {
  id: number;
  pasta: string;
  processoOriginario: string;
  materia: string;
  objetoDaAcao: string;
  foro: string;
  tipoAcao: string;
  situacao: string;
}

interface DocumentoRow {
  id: number;
  nome: string;
  tipoDocumento: string | null;
  dataRegistro: string | null;
  arquivoNome: string | null;
  arquivoMime: string | null;
  createdAt: string;
}

interface AtendimentoRow {
  id: number;
  data: string;
  hora: string;
  tipoAtendimento: string;
  assunto: string;
  detalhamento: string;
  executor: string;
  opcao: string;
  userId?: string | null;
}

interface Pessoa {
  id: number;
  nome: string;
  cpfCnpj: string;
  cidade: string;
  uf: string;
  telefone: string;
  celular: string;
  email: string;
  senhaInss?: string;
  noBeneficiario?: string;
}

export default function RegistroAtendimentoPage() {
  const pode = usePermission("registro-atendimento");
  const { user } = useAuth();
  const isMaster = !!user?.isMasterTenant;
  const hasJuridico = isMaster || (user?.modules ?? []).includes("juridico");
  const isGerente = user?.userType === 'gerente';
  const canEditAtendimento = (record: { userId?: string | null }) =>
    isMaster || isGerente || !!user?.editarAtendimento || record.userId === user?.id;
  const hasFinanceiro = isMaster || isGerente
    ? (isMaster || (user?.modules ?? []).includes("financeiro"))
    : (user?.modules ?? []).includes("financeiro") && !!user?.editarAtendimentoFinanceiro;

  const TABS = useMemo(() => {
    const tabs = ["Clientes", "Assuntos do Atendimento"];
    if (hasJuridico) tabs.push("Processos Individuais", "Processos Coletivos");
    tabs.push("Documentos");
    if (hasFinanceiro) tabs.push("Assuntos Financeiros", "Documentos Financeiros");
    return tabs;
  }, [hasJuridico, hasFinanceiro]);

  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [novaPessoaOpen, setNovaPessoaOpen] = useState(false);
  const [novaPessoaId, setNovaPessoaId] = useState<number | undefined>(undefined);
  const [gruposClientes, setGruposClientes] = useState<{ id: number; descricao: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [activeTab, setActiveTab] = useState("Clientes");
  const [search, setSearch] = useEstadoNaUrl<string>("busca", "");
  const [grupoFiltro, setGrupoFiltro] = useState("");
  const [selectedCliente, setSelectedCliente] = useState<Pessoa | null>(null);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [gruposModal, setGruposModal] = useState<{open: boolean; pessoa: Pessoa | null; grupos: {id: number; descricao: string}[]}>({open: false, pessoa: null, grupos: []});

  const [atendForm, setAtendForm] = useState({
    data: "", hora: "", tipoAtendimento: "", assunto: "",
    formaAtendimento: "presencial", detalhamento: "",
  });
  const [tiposAtendimento, setTiposAtendimento] = useState<{ id: number; descricao: string }[]>([]);
  const [assuntosAtendimento, setAssuntosAtendimento] = useState<{ id: number; descricao: string }[]>([]);
  const [gravandoAtendimento, setGravandoAtendimento] = useState(false);
  const [editingAtendId, setEditingAtendId] = useState<number | null>(null);
  const [editingCanSave, setEditingCanSave] = useState(true);

  // Modal Agenda de Atendimento
  const agendaEmptyForm = {
    data: "", horaInicio: "", horaFim: "", clienteNome: "",
    assunto: "", executor: "", confirmado: false, confirmadoEm: null as string | null,
    confirmadoPor: null as string | null, tipoAtendimento: "", opcao: "Virtual",
    escritorio: "", notificacao: false, antecedencia: null as number | null,
    detalhamento: "",
  };
  const [agendaModalOpen, setAgendaModalOpen] = useState(false);
  const [agendaForm, setAgendaForm] = useState({ ...agendaEmptyForm });
  const [agendaSaving, setAgendaSaving] = useState(false);
  const [agendaExecutores, setAgendaExecutores] = useState<string[]>([]);
  const [agendaEscritorios, setAgendaEscritorios] = useState<string[]>([]);
  const [agendaHoraInicioFocused, setAgendaHoraInicioFocused] = useState(false);
  const [agendaHoraFimFocused, setAgendaHoraFimFocused] = useState(false);
  const [agendaClienteSugestoes, setAgendaClienteSugestoes] = useState<string[]>([]);
  const [agendaClienteSugestoesOpen, setAgendaClienteSugestoesOpen] = useState(false);
  const agendaHoraInicioRef = useRef<HTMLInputElement>(null);
  const agendaHoraFimRef = useRef<HTMLInputElement>(null);
  const agendaClienteSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [agendaModalItems, setAgendaModalItems] = useState<{id:number;data:string;horaInicio:string;horaFim:string;clienteNome:string;tipoAtendimento:string;executor:string;confirmado:boolean}[]>([]);
  const [agendaModalCompromissos, setAgendaModalCompromissos] = useState<{id:number;data:string|null;horaInicio:string|null;horaFim:string|null;clienteNome:string|null;executor:string|null;compromisso:string|null}[]>([]);

  const carregarPessoas = useCallback(async (grupoId?: string) => {
    setLoading(true);
    setErroCarga(false);
    try {
      const url = grupoId ? `/v1/pessoas?grupoId=${grupoId}` : "/v1/pessoas";
      const pRes = await api.get(url);
      setPessoas(Array.isArray(pRes.data) ? pRes.data : pRes.data.data ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api.get("/v1/tabelas/grupos-clientes").then((r) => setGruposClientes(Array.isArray(r.data) ? r.data : r.data.data ?? [])).catch(() => {});
    api.get("/v1/tabelas/tipos-atendimento").then((r) => setTiposAtendimento(Array.isArray(r.data) ? r.data : r.data.data ?? [])).catch(() => {});
    api.get("/v1/tabelas/assuntos-atendimento").then((r) => setAssuntosAtendimento(Array.isArray(r.data) ? r.data : r.data.data ?? [])).catch(() => {});
    api.get("/v1/users").then(r => { const d = r.data?.data ?? r.data; setAgendaExecutores((Array.isArray(d) ? d : d?.data ?? []).map((u: {nome:string}) => u.nome).filter(Boolean).sort()); }).catch(() => {});
    api.get("/v1/escritorios").then(r => { const d = r.data?.data ?? r.data; setAgendaEscritorios((Array.isArray(d) ? d : d?.data ?? []).map((e: {escritorio:string}) => e.escritorio).filter(Boolean).sort()); }).catch(() => {});
    api.get("/v1/tabelas/tipos-documentos").then(r => setTiposDocumento(Array.isArray(r.data) ? r.data : r.data.data ?? [])).catch(() => {});
    carregarPessoas();
  }, [carregarPessoas]);

  const openVerDados = (p: Pessoa) => {
    setNovaPessoaId(p.id);
    setNovaPessoaOpen(true);
  };

  const openGruposModal = async (p: Pessoa) => {
    setGruposModal({ open: true, pessoa: p, grupos: [] });
    try {
      const res = await api.get(`/v1/pessoas/${p.id}/grupos`);
      const grupos = Array.isArray(res.data) ? res.data : res.data.data || [];
      setGruposModal({ open: true, pessoa: p, grupos });
    } catch {
      setGruposModal({ open: true, pessoa: p, grupos: [] });
    }
  };

  const handleAddGrupo = async (grupoId: number) => {
    if (!gruposModal.pessoa) return;
    try {
      await api.post(`/v1/pessoas/${gruposModal.pessoa.id}/grupos/${grupoId}`);
      const grupo = gruposClientes.find(g => g.id === grupoId);
      if (grupo) setGruposModal(m => ({ ...m, grupos: [...m.grupos, grupo] }));
    } catch {
      showToast("error", "Erro ao adicionar ao grupo.");
    }
  };

  const handleRemoveGrupo = async (grupoId: number) => {
    if (!gruposModal.pessoa) return;
    try {
      await api.delete(`/v1/pessoas/${gruposModal.pessoa.id}/grupos/${grupoId}`);
      setGruposModal(m => ({ ...m, grupos: m.grupos.filter(g => g.id !== grupoId) }));
    } catch {
      showToast("error", "Erro ao remover do grupo.");
    }
  };

  const handleGrupoChange = (grupoId: string) => {
    setGrupoFiltro(grupoId);
    carregarPessoas(grupoId || undefined);
  };

  const filtered = useMemo(() => {
    return pessoas.filter((p) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        p.nome?.toLowerCase().includes(q) ||
        p.cpfCnpj?.includes(search) ||
        p.cidade?.toLowerCase().includes(q) ||
        p.uf?.toLowerCase().includes(q) ||
        p.telefone?.includes(search) ||
        p.celular?.includes(search) ||
        p.email?.toLowerCase().includes(q)
      );
    });
  }, [pessoas, search]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  // Aba Processos Individuais
  const [processos, setProcessos] = useState<ProcessoRow[]>([]);
  const [loadingProcessos, setLoadingProcessos] = useState(false);
  const [searchProcessos, setSearchProcessos] = useState("");
  const [situacaoProcessos, setSituacaoProcessos] = useState("Ativos");

  const carregarProcessos = useCallback(async (pessoaId: number) => {
    setLoadingProcessos(true);
    try {
      const r = await api.get(`/v1/juridico/processos?pessoaId=${pessoaId}`);
      setProcessos(Array.isArray(r.data) ? r.data : r.data.data ?? []);
    } catch {
      setProcessos([]);
    } finally {
      setLoadingProcessos(false);
    }
  }, []);

  const filteredProcessos = useMemo(() => {
    let list = processos;
    if (situacaoProcessos !== "Todos") {
      list = list.filter(p => situacaoProcessos === "Ativos" ? p.situacao !== "Encerrado" : p.situacao === "Encerrado");
    }
    if (!searchProcessos.trim()) return list;
    const q = searchProcessos.toLowerCase();
    return list.filter(p =>
      p.pasta?.toLowerCase().includes(q) ||
      p.processoOriginario?.toLowerCase().includes(q) ||
      p.materia?.toLowerCase().includes(q) ||
      p.objetoDaAcao?.toLowerCase().includes(q) ||
      p.foro?.toLowerCase().includes(q) ||
      p.tipoAcao?.toLowerCase().includes(q)
    );
  }, [processos, searchProcessos, situacaoProcessos]);

  // Aba Processos Coletivos
  const [processosColetivos, setProcessosColetivos] = useState<ProcessoRow[]>([]);
  const [loadingProcessosColetivos, setLoadingProcessosColetivos] = useState(false);
  const [searchProcessosColetivos, setSearchProcessosColetivos] = useState("");

  const carregarProcessosColetivos = useCallback(async (pessoaId: number) => {
    setLoadingProcessosColetivos(true);
    try {
      const r = await api.get(`/v1/juridico/processos-coletivos?pessoaId=${pessoaId}`);
      setProcessosColetivos(Array.isArray(r.data) ? r.data : r.data.data ?? []);
    } catch {
      setProcessosColetivos([]);
    } finally {
      setLoadingProcessosColetivos(false);
    }
  }, []);

  const filteredProcessosColetivos = useMemo(() => {
    if (!searchProcessosColetivos.trim()) return processosColetivos;
    const q = searchProcessosColetivos.toLowerCase();
    return processosColetivos.filter(p =>
      p.pasta?.toLowerCase().includes(q) ||
      p.processoOriginario?.toLowerCase().includes(q) ||
      p.materia?.toLowerCase().includes(q) ||
      p.objetoDaAcao?.toLowerCase().includes(q) ||
      p.foro?.toLowerCase().includes(q) ||
      p.tipoAcao?.toLowerCase().includes(q)
    );
  }, [processosColetivos, searchProcessosColetivos]);

  // Aba Documentos
  const [documentos, setDocumentos] = useState<DocumentoRow[]>([]);
  const [loadingDocumentos, setLoadingDocumentos] = useState(false);
  const [searchDocumentos, setSearchDocumentos] = useState("");
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [docForm, setDocForm] = useState({ nome: "", tipoDocumento: "", dataRegistro: "", arquivo: null as File | null });
  const [docSaving, setDocSaving] = useState(false);
  const [editingDocumento, setEditingDocumento] = useState<DocumentoRow | null>(null);
  const [docCategoria, setDocCategoria] = useState("geral");
  const [tiposDocumento, setTiposDocumento] = useState<{ id: number; descricao: string }[]>([]);
  const docFileRef = useRef<HTMLInputElement>(null);

  // Aba Documentos Financeiros
  const [documentosFinanceiros, setDocumentosFinanceiros] = useState<DocumentoRow[]>([]);
  const [loadingDocFinanceiros, setLoadingDocFinanceiros] = useState(false);
  const [searchDocFinanceiros, setSearchDocFinanceiros] = useState("");

  const carregarDocumentos = useCallback(async (pessoaId: number) => {
    setLoadingDocumentos(true);
    try {
      const r = await api.get(`/v1/pessoas/${pessoaId}/documentos?categoria=geral`);
      setDocumentos(Array.isArray(r.data) ? r.data : r.data.data ?? []);
    } catch {
      setDocumentos([]);
    } finally {
      setLoadingDocumentos(false);
    }
  }, []);

  const filteredDocumentos = useMemo(() => {
    if (!searchDocumentos.trim()) return documentos;
    const q = searchDocumentos.toLowerCase();
    return documentos.filter(d =>
      d.nome?.toLowerCase().includes(q) ||
      d.tipoDocumento?.toLowerCase().includes(q) ||
      d.arquivoNome?.toLowerCase().includes(q)
    );
  }, [documentos, searchDocumentos]);

  const carregarDocumentosFinanceiros = useCallback(async (pessoaId: number) => {
    setLoadingDocFinanceiros(true);
    try {
      const r = await api.get(`/v1/pessoas/${pessoaId}/documentos?categoria=financeiro`);
      setDocumentosFinanceiros(Array.isArray(r.data) ? r.data : r.data.data ?? []);
    } catch {
      setDocumentosFinanceiros([]);
    } finally {
      setLoadingDocFinanceiros(false);
    }
  }, []);

  const filteredDocumentosFinanceiros = useMemo(() => {
    if (!searchDocFinanceiros.trim()) return documentosFinanceiros;
    const q = searchDocFinanceiros.toLowerCase();
    return documentosFinanceiros.filter(d =>
      d.nome?.toLowerCase().includes(q) ||
      d.tipoDocumento?.toLowerCase().includes(q) ||
      d.arquivoNome?.toLowerCase().includes(q)
    );
  }, [documentosFinanceiros, searchDocFinanceiros]);

  const [atendimentos, setAtendimentos] = useState<AtendimentoRow[]>([]);
  const [loadingAtend, setLoadingAtend] = useState(false);
  const [searchAtend, setSearchAtend] = useState("");

  // Aba Assuntos Financeiros — estados separados
  const [atendFinanceiros, setAtendFinanceiros] = useState<AtendimentoRow[]>([]);
  const [loadingAtendFinan, setLoadingAtendFinan] = useState(false);
  const [searchAtendFinan, setSearchAtendFinan] = useState("");
  const [atendFinanForm, setAtendFinanForm] = useState({ data: "", hora: "", tipoAtendimento: "", assunto: "", formaAtendimento: "presencial", detalhamento: "" });
  const [editingAtendFinanId, setEditingAtendFinanId] = useState<number | null>(null);
  const [editingCanSaveFinan, setEditingCanSaveFinan] = useState(true);
  const [gravandoAtendFinan, setGravandoAtendFinan] = useState(false);

  const carregarAtendimentos = useCallback(async (pessoaId: number) => {
    setLoadingAtend(true);
    try {
      const r = await api.get(`/v1/administrativo/atendimentos?pessoaId=${pessoaId}&modulo=geral`);
      setAtendimentos(Array.isArray(r.data) ? r.data : r.data.data ?? []);
    } catch {
      setAtendimentos([]);
    } finally {
      setLoadingAtend(false);
    }
  }, []);

  const filteredAtend = useMemo(() => {
    const list = !searchAtend.trim() ? atendimentos : (() => {
      const q = searchAtend.toLowerCase();
      return atendimentos.filter(a =>
        a.tipoAtendimento?.toLowerCase().includes(q) ||
        a.assunto?.toLowerCase().includes(q) ||
        a.detalhamento?.toLowerCase().includes(q) ||
        a.executor?.toLowerCase().includes(q) ||
        a.opcao?.toLowerCase().includes(q)
      );
    })();
    return [...list].sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  }, [atendimentos, searchAtend]);

  const ordemAtend = useOrdenacao(filteredAtend, { naUrl: false });
  const { page: pageA, setPage: setPageA, totalPages: totalPagesA, paginatedItems: paginatedAtend, total: totalAtend, pageSize: pageSizeA } = usePagination(ordemAtend.itens, undefined);

  const carregarAtendimentosFinanceiros = useCallback(async (pessoaId: number) => {
    setLoadingAtendFinan(true);
    try {
      const r = await api.get(`/v1/administrativo/atendimentos?pessoaId=${pessoaId}&modulo=financeiro`);
      setAtendFinanceiros(Array.isArray(r.data) ? r.data : r.data.data ?? []);
    } catch {
      setAtendFinanceiros([]);
    } finally {
      setLoadingAtendFinan(false);
    }
  }, []);

  const filteredAtendFinanceiros = useMemo(() => {
    const list = !searchAtendFinan.trim() ? atendFinanceiros : (() => {
      const q = searchAtendFinan.toLowerCase();
      return atendFinanceiros.filter(a =>
        a.tipoAtendimento?.toLowerCase().includes(q) ||
        a.assunto?.toLowerCase().includes(q) ||
        a.detalhamento?.toLowerCase().includes(q) ||
        a.executor?.toLowerCase().includes(q) ||
        a.opcao?.toLowerCase().includes(q)
      );
    })();
    return [...list].sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  }, [atendFinanceiros, searchAtendFinan]);

  const ordemAtendFinan = useOrdenacao(filteredAtendFinanceiros, { naUrl: false });
  const { page: pageAF, setPage: setPageAF, totalPages: totalPagesAF, paginatedItems: paginatedAtendFinan, total: totalAtendFinan, pageSize: pageSizeAF } = usePagination(ordemAtendFinan.itens, undefined);

  const handleSelecionar = useCallback(
    (p: Pessoa) => {
      setSelectedCliente(p);
      setActiveTab("Assuntos do Atendimento");
      setSearchAtend("");
      setSearchAtendFinan("");
      setSearchProcessos("");
      setSearchProcessosColetivos("");
      setSearchDocumentos("");
      setSearchDocFinanceiros("");
      carregarAtendimentos(p.id);
      carregarAtendimentosFinanceiros(p.id);
      carregarProcessos(p.id);
      carregarProcessosColetivos(p.id);
      carregarDocumentos(p.id);
      carregarDocumentosFinanceiros(p.id);
      showToast("success", `Cliente selecionado: ${p.nome}`);
    },
    [showToast, carregarAtendimentos, carregarAtendimentosFinanceiros, carregarProcessos, carregarProcessosColetivos, carregarDocumentos, carregarDocumentosFinanceiros]
  );

  const handleExcluir = useCallback(
    (id: number) => {
      askConfirm({
        message: "Deseja excluir este registro?",
        onConfirm: async () => {
          // A janela só fecha no fim, mostrando o andamento enquanto grava.
          try {
            try {
              await api.delete(`/v1/pessoas/${id}`);
              setPessoas((prev) => prev.filter((p) => p.id !== id));
              showToast("success", "Registro excluído com sucesso");
            } catch {
              showToast("error", "Erro ao excluir registro");
            }
          } finally {
            closeDialog();
          }
        },
      });
    },
    [showToast, askConfirm, closeDialog]
  );

  const handleGravarAtendimento = async () => {
    if (!selectedCliente) { showToast("error", "Selecione um cliente primeiro."); return; }
    setGravandoAtendimento(true);
    try {
      const payload = {
        pessoaId: selectedCliente.id,
        clienteNome: selectedCliente.nome,
        executor: user?.name ?? "",
        data: atendForm.data,
        hora: atendForm.hora,
        tipoAtendimento: atendForm.tipoAtendimento,
        assunto: atendForm.assunto,
        opcao: atendForm.formaAtendimento,
        detalhamento: atendForm.detalhamento,
        modulo: "geral",
      };
      if (editingAtendId) {
        await api.put(`/v1/administrativo/atendimentos/${editingAtendId}`, payload);
        showToast("success", "Atendimento atualizado com sucesso!");
        setEditingAtendId(null);
      } else {
        await api.post("/v1/administrativo/atendimentos", payload);
        showToast("success", "Atendimento gravado com sucesso!");
      }
      setAtendForm({ data: "", hora: "", tipoAtendimento: "", assunto: "", formaAtendimento: "presencial", detalhamento: "" });
      carregarAtendimentos(selectedCliente.id);
    } catch {
      showToast("error", "Erro ao gravar atendimento.");
    } finally {
      setGravandoAtendimento(false);
    }
  };

  const handleEditarAtendimento = (a: AtendimentoRow) => {
    setEditingAtendId(a.id);
    setEditingCanSave(canEditAtendimento(a));
    setAtendForm({
      data: a.data ?? "",
      hora: a.hora ?? "",
      tipoAtendimento: a.tipoAtendimento ?? "",
      assunto: a.assunto ?? "",
      formaAtendimento: a.opcao ?? "presencial",
      detalhamento: a.detalhamento ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleTentarExcluirAtendimento = (a: AtendimentoRow) => {
    if (!canEditAtendimento(a)) {
      showToast("error", "Você não tem permissão para excluir este atendimento. Somente o responsável pelo lançamento ou usuários com permissão de editar atendimento podem excluir registros.");
      return;
    }
    askConfirm({
      message: "Deseja excluir este atendimento?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/atendimentos/${a.id}`);
            if (selectedCliente) carregarAtendimentos(selectedCliente.id);
            showToast("success", "Atendimento excluído.");
          } catch {
            showToast("error", "Erro ao excluir.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const limparCamposAtendimento = () => {
    setEditingAtendId(null);
    setEditingCanSave(true);
    setAtendForm({ data: "", hora: "", tipoAtendimento: "", assunto: "", formaAtendimento: "presencial", detalhamento: "" });
  };

  const handleGravarAtendFinanceiro = async () => {
    if (!selectedCliente) { showToast("error", "Selecione um cliente primeiro."); return; }
    setGravandoAtendFinan(true);
    try {
      const payload = {
        pessoaId: selectedCliente.id,
        clienteNome: selectedCliente.nome,
        executor: user?.name ?? "",
        data: atendFinanForm.data,
        hora: atendFinanForm.hora,
        tipoAtendimento: atendFinanForm.tipoAtendimento,
        assunto: atendFinanForm.assunto,
        opcao: atendFinanForm.formaAtendimento,
        detalhamento: atendFinanForm.detalhamento,
        modulo: "financeiro",
      };
      if (editingAtendFinanId) {
        await api.put(`/v1/administrativo/atendimentos/${editingAtendFinanId}`, payload);
        showToast("success", "Atendimento financeiro atualizado!");
        setEditingAtendFinanId(null);
      } else {
        await api.post("/v1/administrativo/atendimentos", payload);
        showToast("success", "Atendimento financeiro gravado!");
      }
      setAtendFinanForm({ data: "", hora: "", tipoAtendimento: "", assunto: "", formaAtendimento: "presencial", detalhamento: "" });
      carregarAtendimentosFinanceiros(selectedCliente.id);
    } catch {
      showToast("error", "Erro ao gravar atendimento.");
    } finally {
      setGravandoAtendFinan(false);
    }
  };

  const handleEditarAtendFinanceiro = (a: AtendimentoRow) => {
    setEditingAtendFinanId(a.id);
    setEditingCanSaveFinan(canEditAtendimento(a));
    setAtendFinanForm({
      data: a.data ?? "",
      hora: a.hora ?? "",
      tipoAtendimento: a.tipoAtendimento ?? "",
      assunto: a.assunto ?? "",
      formaAtendimento: a.opcao ?? "presencial",
      detalhamento: a.detalhamento ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleTentarExcluirAtendFinanceiro = (a: AtendimentoRow) => {
    if (!canEditAtendimento(a)) {
      showToast("error", "Você não tem permissão para excluir este atendimento. Somente o responsável pelo lançamento ou usuários com permissão de editar atendimento podem excluir registros.");
      return;
    }
    askConfirm({
      message: "Deseja excluir este atendimento?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/atendimentos/${a.id}`);
            if (selectedCliente) carregarAtendimentosFinanceiros(selectedCliente.id);
            showToast("success", "Atendimento excluído.");
          } catch {
            showToast("error", "Erro ao excluir.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const limparCamposAtendFinan = () => {
    setEditingAtendFinanId(null);
    setEditingCanSaveFinan(true);
    setAtendFinanForm({ data: "", hora: "", tipoAtendimento: "", assunto: "", formaAtendimento: "presencial", detalhamento: "" });
  };

  useEffect(() => {
    if (!agendaModalOpen) return;
    api.get("/v1/administrativo/agendas-atendimento").then(r => {
      const d = r.data?.data ?? r.data; setAgendaModalItems(Array.isArray(d) ? d : d?.data ?? []);
    }).catch(() => {});
    api.get("/v1/administrativo/agenda-geral").then(r => {
      const d = r.data?.data ?? r.data; setAgendaModalCompromissos(Array.isArray(d) ? d : d?.data ?? []);
    }).catch(() => {});
  }, [agendaModalOpen]);

  const setAgendaField = useCallback((key: string, value: unknown) => {
    setAgendaForm(p => ({ ...p, [key]: value }));
  }, []);

  const buscarClientesAgenda = useCallback((texto: string) => {
    if (agendaClienteSearchRef.current) clearTimeout(agendaClienteSearchRef.current);
    if (!texto.trim() || texto.length < 2) { setAgendaClienteSugestoes([]); setAgendaClienteSugestoesOpen(false); return; }
    agendaClienteSearchRef.current = setTimeout(async () => {
      try {
        const r = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&limit=10&tipoCliente=true`);
        const d = r.data?.data ?? r.data;
        setAgendaClienteSugestoes((Array.isArray(d) ? d : d?.data ?? []).map((p: {nome:string}) => p.nome).filter(Boolean));
        setAgendaClienteSugestoesOpen(true);
      } catch { setAgendaClienteSugestoes([]); }
    }, 300);
  }, []);

  const handleAbrirDocumento = async (docId: number) => {
    if (!selectedCliente) return;
    try {
      const r = await api.get(`/v1/pessoas/${selectedCliente.id}/documentos/${docId}/arquivo`, { responseType: "blob" });
      const url = URL.createObjectURL(r.data);
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      showToast("error", "Não foi possível abrir o arquivo.");
    }
  };

  const handleOpenDocModal = (doc?: DocumentoRow, categoria = "geral") => {
    setDocCategoria(categoria);
    setEditingDocumento(doc ?? null);
    const dataFallback = doc ? (doc.dataRegistro || (doc.createdAt ? new Date(doc.createdAt).toISOString().split('T')[0] : '')) : '';
    setDocForm(doc ? { nome: doc.nome, tipoDocumento: doc.tipoDocumento ?? "", dataRegistro: dataFallback, arquivo: null } : { nome: "", tipoDocumento: "", dataRegistro: "", arquivo: null });
    if (docFileRef.current) docFileRef.current.value = "";
    setDocModalOpen(true);
  };

  const handleSaveDocumento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCliente || !docForm.nome.trim()) return;
    setDocSaving(true);
    try {
      const fd = new FormData();
      fd.append("nome", docForm.nome.trim());
      fd.append("categoria", docCategoria);
      if (docForm.tipoDocumento) fd.append("tipoDocumento", docForm.tipoDocumento);
      if (docForm.dataRegistro) fd.append("dataRegistro", docForm.dataRegistro);
      if (docForm.arquivo) fd.append("arquivo", docForm.arquivo);
      const headers = { "Content-Type": "multipart/form-data" };
      if (editingDocumento) {
        await api.patch(`/v1/pessoas/${selectedCliente.id}/documentos/${editingDocumento.id}`, fd, { headers });
        showToast("success", "Documento atualizado!");
      } else {
        await api.post(`/v1/pessoas/${selectedCliente.id}/documentos`, fd, { headers });
        showToast("success", "Documento adicionado!");
      }
      setDocModalOpen(false);
      carregarDocumentos(selectedCliente.id);
      carregarDocumentosFinanceiros(selectedCliente.id);
    } catch {
      showToast("error", "Erro ao salvar o documento.");
    } finally {
      setDocSaving(false);
    }
  };

  const handleExcluirDocumento = (docId: number) => {
    if (!selectedCliente) return;
    askConfirm({
      message: "Deseja excluir este documento?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/pessoas/${selectedCliente.id}/documentos/${docId}`);
            carregarDocumentos(selectedCliente.id);
            carregarDocumentosFinanceiros(selectedCliente.id);
            showToast("success", "Documento excluído.");
          } catch {
            showToast("error", "Erro ao excluir o documento.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleOpenAgendaModal = () => {
    setAgendaForm({ ...agendaEmptyForm, clienteNome: selectedCliente?.nome ?? "" });
    setAgendaModalOpen(true);
  };

  const handleSaveAgenda = async () => {
    setAgendaSaving(true);
    try {
      await api.post("/v1/administrativo/agendas-atendimento", agendaForm);
      showToast("success", "Agendado com sucesso!");
      setAgendaModalOpen(false);
    } catch {
      showToast("error", "Erro ao agendar.");
    } finally {
      setAgendaSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <NovaPessoaModal
        open={novaPessoaOpen}
        pessoaId={novaPessoaId}
        onClose={() => setNovaPessoaOpen(false)}
        onSaved={() => { setNovaPessoaOpen(false); carregarPessoas(grupoFiltro || undefined); showToast("success", novaPessoaId ? "Cliente atualizado com sucesso!" : "Cliente cadastrado com sucesso!"); }}
      />

      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Registro de Atendimento</h1>

      {/* Tab bar */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className={tabBarCls}>
          {TABS.map((tab) => (
            <button
              key={tab}
              className={tab === activeTab ? tabActiveCls : tabCls}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="p-4">
          {activeTab === "Clientes" ? (
            <div className="space-y-3">
              {/* Filters row */}
              <div className="flex flex-wrap gap-3 items-end">
                <div className="w-56">
                  <label htmlFor="registro-atendimento-grupos-de-clientes" className={labelCls}>Grupos de clientes</label>
                  <select id="registro-atendimento-grupos-de-clientes"
                    className={selectCls}
                    value={grupoFiltro}
                    onChange={(e) => handleGrupoChange(e.target.value)}
                  >
                    <option value="">-- Selecione --</option>
                    {gruposClientes.map((g) => (
                      <option key={g.id} value={String(g.id)}>
                        {g.descricao}
                      </option>
                    ))}
                  </select>
                </div>
                {pode.canCreate && <button
                  className={btnPrimaryCls + " ml-auto"}
                  onClick={() => { setNovaPessoaId(undefined); setNovaPessoaOpen(true); }}
                >
                  <Plus size={16} /> Novo cliente
                </button>}
              </div>

              {/* Busca rápida */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Pesquisar por nome, CPF/CNPJ, cidade, e-mail..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {search && (
                  <button aria-label="Limpar"
                    onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <XIcon size={13} />
                  </button>
                )}
              </div>

              {/* Table */}
              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome/Razão Social</ThOrdenavel>
                        <ThOrdenavel ordem={ordem} campo="cpfCnpj" className={thCls}>CPF/CNPJ</ThOrdenavel>
                        <ThOrdenavel ordem={ordem} campo="cidade" className={thCls}>Cidade</ThOrdenavel>
                        <ThOrdenavel ordem={ordem} campo="uf" className={thCls}>UF</ThOrdenavel>
                        <ThOrdenavel ordem={ordem} campo="celular" className={thCls}>Celular</ThOrdenavel>
                        <ThOrdenavel ordem={ordem} campo="email" className={thCls}>eMail</ThOrdenavel>
                        <th className={thCls}>Id</th>
                        <th className={`${thCls.replace("text-left", "")} text-center`}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {loading ? (
                        <EsqueletoTabela comoLinhas colunas={8} />
                      ) : erroCarga ? (
                        <ErroCarregamento comoLinha colunas={8} aoTentarDeNovo={() => carregarPessoas()} />
                      ) : paginatedItems.length === 0 ? (
                        <ListaVazia comoLinha colunas={8} titulo="Nenhum registro encontrado" />
                      ) : (
                        paginatedItems.map((p) => (
                          <tr key={p.id} className={trRowCls}>
                            <td className={tdCls}>{p.nome}</td>
                            <td className={tdCls}>{p.cpfCnpj}</td>
                            <td className={tdCls}>{p.cidade}</td>
                            <td className={tdCls}>{p.uf}</td>
                            <td className={tdCls}>{p.celular}</td>
                            <td className={tdCls}>{p.email}</td>
                            <td className={tdCls}>{p.id}</td>
                            <td className={tdCls + " text-center"}>
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  className={iconBtnCls}
                                  title="Selecionar cliente para atendimento"
                                  onClick={() => handleSelecionar(p)}
                                >
                                  <Check size={15} />
                                </button>
                                <button
                                  className={iconBtnCls}
                                  title="Ver dados do cliente"
                                  onClick={() => openVerDados(p)}
                                >
                                  <Eye size={15} />
                                </button>
                                <button
                                  className={iconBtnCls}
                                  title="Abrir conversa no WhatsApp"
                                  onClick={() =>
                                    window.open(
                                      `https://wa.me/55${(p.celular || p.telefone || "").replace(/\D/g, "")}`,
                                      "_blank"
                                    )
                                  }
                                >
                                  <MessageSquareMore size={15} />
                                </button>
                                <button
                                  className={iconBtnCls}
                                  title="Grupos do cliente"
                                  onClick={() => openGruposModal(p)}
                                >
                                  <Users size={15} />
                                </button>
                                <button
                                  className={iconBtnCls}
                                  title="Excluir"
                                  onClick={() => handleExcluir(p.id)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  total={total}
                  pageSize={pageSize}
                  onPageChange={setPage}
                />
              </div>
            </div>
          ) : activeTab === "Assuntos do Atendimento" ? (
            <div className="space-y-5">
              {/* Botões de ação — topo */}
              <div className="flex flex-wrap gap-2 justify-end">
                <button className={btnSecondaryCls} title="Ver histórico de atendimentos">
                  <History size={15} /> Histórico
                </button>
                <button className={btnSecondaryCls} onClick={limparCamposAtendimento} title="Limpar campos">
                  <Eraser size={15} /> Limpar Campos
                </button>
                <button className={btnSecondaryCls} title="Adicionar tarefa">
                  <ClipboardList size={15} /> + Tarefas
                </button>
                <button className={btnSecondaryCls} title="Adicionar à agenda de atendimento" onClick={handleOpenAgendaModal}>
                  <CalendarPlus size={15} /> + Agenda de Atendimento
                </button>
                {(editingAtendId ? pode.canEdit : pode.canCreate) && <button
                  className={btnPrimaryCls}
                  onClick={handleGravarAtendimento}
                  disabled={gravandoAtendimento || (!!editingAtendId && !editingCanSave)}
                  title={editingAtendId && !editingCanSave ? "Você não tem permissão para editar este atendimento" : "Gravar atendimento"}
                >
                  {gravandoAtendimento ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  {editingAtendId ? "Gravar Alterações" : "+ Gravar Atendimento"}
                </button>}
              </div>

              {/* Info do cliente selecionado */}
              {selectedCliente ? (
                <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 rounded-xl p-4">
                  <div className="grid grid-cols-4 gap-x-6 text-sm">
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Cliente</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.nome}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">CPF/CNPJ</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.cpfCnpj}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Senha Meu INSS</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.senhaInss || "—"}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Nº do Beneficiário</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.noBeneficiario || "—"}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-3 text-sm text-yellow-700 dark:text-yellow-300">
                  Selecione um cliente na aba <strong>Clientes</strong> para registrar o atendimento.
                </div>
              )}

              {/* Campos do atendimento */}
              <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap gap-3 items-end">
                  <div className="w-28">
                    <label htmlFor="registro-atendimento-data" className={labelCls}>Data</label>
                    <DateInput id="registro-atendimento-data" value={atendForm.data} onChange={(e) => setAtendForm(f => ({ ...f, data: (e as React.ChangeEvent<HTMLInputElement>).target.value }))} />
                  </div>
                  <div className="w-24">
                    <label htmlFor="registro-atendimento-hora" className={labelCls}>Hora</label>
                    <input id="registro-atendimento-hora" type="time" value={atendForm.hora} onChange={(e) => setAtendForm(f => ({ ...f, hora: e.target.value }))} className={inputCls} />
                  </div>
                  <div className="w-52">
                    <label htmlFor="registro-atendimento-tipo-de-atendimento" className={labelCls}>Tipo de Atendimento</label>
                    <ComCadastroRapido tipo="tipos-atendimento" nomeItem="tipo de atendimento" aoCriar={(i) => { setTiposAtendimento((l) => comItemNovo(l, i)); setAtendForm(f => ({ ...f, tipoAtendimento: i.descricao })); }}>
                      <select id="registro-atendimento-tipo-de-atendimento" value={atendForm.tipoAtendimento} onChange={(e) => setAtendForm(f => ({ ...f, tipoAtendimento: e.target.value }))} className={selectCls}>
                        <option value="">-- Selecione --</option>
                        {tiposAtendimento.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div className="w-52">
                    <label htmlFor="registro-atendimento-assunto-do-atendimento" className={labelCls}>Assunto do Atendimento</label>
                    <ComCadastroRapido tipo="assuntos-atendimento" nomeItem="assunto do atendimento" aoCriar={(i) => { setAssuntosAtendimento((l) => comItemNovo(l, i)); setAtendForm(f => ({ ...f, assunto: i.descricao })); }}>
                      <select id="registro-atendimento-assunto-do-atendimento" value={atendForm.assunto} onChange={(e) => setAtendForm(f => ({ ...f, assunto: e.target.value }))} className={selectCls}>
                        <option value="">-- Selecione --</option>
                        {assuntosAtendimento.map(a => <option key={a.id} value={a.descricao}>{a.descricao}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div>
                    <label className={labelCls}>Forma de Atendimento</label>
                    <div className="flex flex-wrap gap-3 mt-1.5 py-1.5">
                      {[["presencial", "Presencial"], ["telefone", "Telefone"], ["email", "E-mail"], ["site", "Site"], ["whatsapp", "WhatsApp"]].map(([val, label]) => (
                        <label key={val} className="flex items-center gap-1.5 cursor-pointer">
                          <input type="radio" name="formaAtendimento" value={val} checked={atendForm.formaAtendimento === val} onChange={() => setAtendForm(f => ({ ...f, formaAtendimento: val }))} className="w-3.5 h-3.5 text-brand-600" />
                          <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Detalhamento */}
                <div>
                  <label htmlFor="registro-atendimento-detalhamento" className={labelCls}>Detalhamento</label>
                  <textarea id="registro-atendimento-detalhamento" value={atendForm.detalhamento} onChange={(e) => setAtendForm(f => ({ ...f, detalhamento: e.target.value }))} rows={3} placeholder="Descreva o que foi tratado no atendimento..." className={textareaCls} />
                </div>
              </div>

              {/* Busca + Grid de atendimentos */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Pesquisar atendimentos..."
                  value={searchAtend}
                  onChange={(e) => setSearchAtend(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {searchAtend && (
                  <button aria-label="Limpar" onClick={() => setSearchAtend("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <XIcon size={13} />
                  </button>
                )}
              </div>

              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <ThOrdenavel ordem={ordemAtend} campo="data" className={cn(thCls + " w-24", "text-right")}>Data</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtend} campo="tipoAtendimento" className={thCls + " w-48"}>Tipo</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtend} campo="assunto" className={thCls + " w-48"}>Assunto</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtend} campo="detalhamento" className={thCls}>Detalhamento</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtend} campo="executor" className={thCls}>Operador</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtend} campo="opcao" className={thCls}>Opção</ThOrdenavel>
                        <th className={thCls + " w-12"}>ID</th>
                        <th className={`${thCls.replace("text-left", "")} text-center w-16`}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {loadingAtend ? (
                        <tr><td colSpan={8} className="text-center py-8"><Loader2 size={18} className="animate-spin mx-auto text-gray-400" /></td></tr>
                      ) : paginatedAtend.length === 0 ? (
                        <ListaVazia comoLinha colunas={8} titulo="Nenhum atendimento registrado" />
                      ) : (
                        paginatedAtend.map((a) => (
                          <tr key={a.id} className={trRowCls}>
                            <td className={cn(tdCls, "text-right tabular-nums")}>{a.data ? new Date(a.data + "T00:00:00").toLocaleDateString("pt-BR") : "—"}</td>
                            <td className={tdCls + " max-w-[192px] truncate"} title={a.tipoAtendimento || ""}>{a.tipoAtendimento || "—"}</td>
                            <td className={tdCls + " max-w-[192px] truncate"} title={a.assunto || ""}>{a.assunto || "—"}</td>
                            <td className={tdCls + " max-w-[200px] truncate"} title={a.detalhamento}>{a.detalhamento || "—"}</td>
                            <td className={tdCls}>{a.executor || "—"}</td>
                            <td className={tdCls}>{a.opcao || "—"}</td>
                            <td className={tdCls + " w-12"}>{a.id}</td>
                            <td className={tdCls + " text-center"}>
                              <div className="flex items-center justify-center gap-1">
                                <button className={iconBtnCls} title="Visualizar / Editar atendimento" onClick={() => handleEditarAtendimento(a)}>
                                  <Pencil size={14} />
                                </button>
                                {pode.canDelete && <button className={iconBtnCls} title="Excluir atendimento" onClick={() => handleTentarExcluirAtendimento(a)}>
                                  <Trash2 size={14} />
                                </button>}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination page={pageA} totalPages={totalPagesA} total={totalAtend} pageSize={pageSizeA} onPageChange={setPageA} />
              </div>
            </div>
          ) : activeTab === "Processos Individuais" ? (
            <div className="space-y-5">
              {/* Botão + Processo */}
              <div className="flex justify-end">
                <button className={btnPrimaryCls}>
                  <Plus size={15} /> Processo
                </button>
              </div>

              {/* Info do cliente selecionado */}
              {selectedCliente ? (
                <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 rounded-xl p-4">
                  <div className="grid grid-cols-4 gap-x-6 text-sm">
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Cliente</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.nome}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">CPF/CNPJ</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.cpfCnpj}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Senha Meu INSS</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.senhaInss || "—"}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Nº do Beneficiário</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.noBeneficiario || "—"}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-3 text-sm text-yellow-700 dark:text-yellow-300">
                  Selecione um cliente na aba <strong>Clientes</strong> para visualizar os processos.
                </div>
              )}

              {/* Filtro Situação */}
              <div className="flex gap-5 items-center justify-end">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Situação:</span>
                {["Ativos", "Encerrados", "Todos"].map(s => (
                  <label key={s} className={checkLabelCls}>
                    <input
                      type="radio"
                      name="situacaoProcessos"
                      value={s}
                      checked={situacaoProcessos === s}
                      onChange={() => setSituacaoProcessos(s)}
                      className={radioCls}
                    />
                    {s}
                  </label>
                ))}
              </div>

              {/* Busca rápida */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Buscar processo..."
                  value={searchProcessos}
                  onChange={e => setSearchProcessos(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {searchProcessos && (
                  <button aria-label="Limpar"
                    onClick={() => setSearchProcessos("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <XIcon size={13} />
                  </button>
                )}
              </div>

              {/* Grid de processos */}
              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Pasta</th>
                        <th className={thCls}>Processo Originário</th>
                        <th className={thCls}>Matéria</th>
                        <th className={thCls}>Objeto da Ação</th>
                        <th className={thCls}>Foro</th>
                        <th className={thCls}>Tipo de Ação</th>
                        <th className={thCls + " w-12"}>ID</th>
                        <th className={`${thCls.replace("text-left", "")} text-center w-16`}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {loadingProcessos ? (
                        <tr>
                          <td colSpan={8} className="text-center py-8 text-gray-400">
                            <Loader2 size={20} className="animate-spin inline" />
                          </td>
                        </tr>
                      ) : filteredProcessos.length === 0 ? (
                        <ListaVazia comoLinha colunas={8} titulo="Nenhum processo encontrado" />
                      ) : filteredProcessos.map(p => (
                        <tr key={p.id} className={trRowCls}>
                          <td className={tdCls}>{p.pasta}</td>
                          <td className={tdCls}>{p.processoOriginario}</td>
                          <td className={tdCls}>{p.materia}</td>
                          <td className={tdCls}>{p.objetoDaAcao}</td>
                          <td className={tdCls}>{p.foro}</td>
                          <td className={tdCls}>{p.tipoAcao}</td>
                          <td className={tdCls + " w-12"}>{p.id}</td>
                          <td className={tdCls + " w-16 text-center"}>
                            <div className="flex justify-center gap-1">
                              <button className={iconBtnCls} title="Visualizar"><Eye size={14} /></button>
                              {pode.canDelete && <button className={iconBtnCls} title="Excluir"><Trash2 size={14} /></button>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === "Processos Coletivos" ? (
            <div className="space-y-5">
              {/* Info do cliente selecionado */}
              {selectedCliente ? (
                <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 rounded-xl p-4">
                  <div className="grid grid-cols-4 gap-x-6 text-sm">
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Cliente</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.nome}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">CPF/CNPJ</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.cpfCnpj}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Senha Meu INSS</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.senhaInss || "—"}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Nº do Beneficiário</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.noBeneficiario || "—"}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-3 text-sm text-yellow-700 dark:text-yellow-300">
                  Selecione um cliente na aba <strong>Clientes</strong> para visualizar os processos coletivos.
                </div>
              )}

              {/* Busca rápida */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Buscar processo coletivo..."
                  value={searchProcessosColetivos}
                  onChange={e => setSearchProcessosColetivos(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {searchProcessosColetivos && (
                  <button aria-label="Limpar"
                    onClick={() => setSearchProcessosColetivos("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <XIcon size={13} />
                  </button>
                )}
              </div>

              {/* Grid de processos coletivos */}
              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Pasta</th>
                        <th className={thCls}>Processo Originário</th>
                        <th className={thCls}>Matéria</th>
                        <th className={thCls}>Objeto da Ação</th>
                        <th className={thCls}>Foro</th>
                        <th className={thCls}>Tipo de Ação</th>
                        <th className={thCls + " w-12"}>ID</th>
                        <th className={`${thCls.replace("text-left", "")} text-center w-16`}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {loadingProcessosColetivos ? (
                        <tr>
                          <td colSpan={8} className="text-center py-8 text-gray-400">
                            <Loader2 size={20} className="animate-spin inline" />
                          </td>
                        </tr>
                      ) : filteredProcessosColetivos.length === 0 ? (
                        <ListaVazia comoLinha colunas={8} titulo="Nenhum processo coletivo encontrado" />
                      ) : filteredProcessosColetivos.map(p => (
                        <tr key={p.id} className={trRowCls}>
                          <td className={tdCls}>{p.pasta}</td>
                          <td className={tdCls}>{p.processoOriginario}</td>
                          <td className={tdCls}>{p.materia}</td>
                          <td className={tdCls}>{p.objetoDaAcao}</td>
                          <td className={tdCls}>{p.foro}</td>
                          <td className={tdCls}>{p.tipoAcao}</td>
                          <td className={tdCls + " w-12"}>{p.id}</td>
                          <td className={tdCls + " w-16 text-center"}>
                            <div className="flex justify-center gap-1">
                              <button className={iconBtnCls} title="Visualizar"><Eye size={14} /></button>
                              {pode.canDelete && <button className={iconBtnCls} title="Excluir"><Trash2 size={14} /></button>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === "Documentos" ? (
            <div className="space-y-5">
              {/* Botão + Novo Documento */}
              <div className="flex justify-end">
                <button className={btnPrimaryCls} onClick={() => handleOpenDocModal()} disabled={!selectedCliente}>
                  <Plus size={16} /> Novo Documento
                </button>
              </div>

              {/* Info do cliente selecionado */}
              {selectedCliente ? (
                <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 rounded-xl p-4">
                  <div className="grid grid-cols-4 gap-x-6 text-sm">
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Cliente</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.nome}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">CPF/CNPJ</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.cpfCnpj}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Senha Meu INSS</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.senhaInss || "—"}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Nº do Beneficiário</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.noBeneficiario || "—"}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-3 text-sm text-yellow-700 dark:text-yellow-300">
                  Selecione um cliente na aba <strong>Clientes</strong> para visualizar os documentos.
                </div>
              )}

              {/* Busca rápida */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Buscar documento..."
                  value={searchDocumentos}
                  onChange={e => setSearchDocumentos(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {searchDocumentos && (
                  <button aria-label="Limpar"
                    onClick={() => setSearchDocumentos("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <XIcon size={13} />
                  </button>
                )}
              </div>

              {/* Grid de documentos */}
              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Documento</th>
                        <th className={thCls}>Tipo de Documento</th>
                        <th className={thCls}>Arquivo</th>
                        <th className={thCls}>Formato</th>
                        <th className={thCls}>Recebimento</th>
                        <th className={thCls + " w-12"}>ID</th>
                        <th className={`${thCls.replace("text-left", "")} text-center w-20`}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {loadingDocumentos ? (
                        <tr>
                          <td colSpan={7} className="text-center py-8 text-gray-400">
                            <Loader2 size={20} className="animate-spin inline" />
                          </td>
                        </tr>
                      ) : filteredDocumentos.length === 0 ? (
                        <ListaVazia comoLinha colunas={7} titulo="Nenhum documento encontrado" />
                      ) : filteredDocumentos.map(d => (
                        <tr key={d.id} className={trRowCls}>
                          <td className={tdCls}>{d.nome}</td>
                          <td className={tdCls}>{d.tipoDocumento || "—"}</td>
                          <td className={tdCls}>{d.arquivoNome || "—"}</td>
                          <td className={tdCls}>{d.arquivoNome ? d.arquivoNome.split('.').pop()?.toUpperCase() : d.arquivoMime?.split('/').pop()?.toUpperCase() || "—"}</td>
                          <td className={tdCls}>{d.createdAt ? fmtDate(d.createdAt) : "—"}</td>
                          <td className={tdCls + " w-12"}>{d.id}</td>
                          <td className={tdCls + " w-20 text-center"}>
                            <div className="flex justify-center gap-1">
                              <button className={iconBtnCls} title="Abrir documento" onClick={() => handleAbrirDocumento(d.id)}><Eye size={14} /></button>
                              <button className={iconBtnCls} title="Editar" onClick={() => handleOpenDocModal(d)}><Pencil size={14} /></button>
                              <button className={iconBtnCls} title="Excluir" onClick={() => handleExcluirDocumento(d.id)}><Trash2 size={14} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === "Documentos Financeiros" ? (
            <div className="space-y-5">
              {/* Botão + Novo Documento */}
              <div className="flex justify-end">
                <button className={btnPrimaryCls} onClick={() => handleOpenDocModal(undefined, "financeiro")} disabled={!selectedCliente}>
                  <Plus size={16} /> Novo Documento
                </button>
              </div>

              {/* Info do cliente selecionado */}
              {selectedCliente ? (
                <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 rounded-xl p-4">
                  <div className="grid grid-cols-4 gap-x-6 text-sm">
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Cliente</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.nome}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">CPF/CNPJ</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.cpfCnpj}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Senha Meu INSS</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.senhaInss || "—"}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Nº do Beneficiário</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.noBeneficiario || "—"}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-3 text-sm text-yellow-700 dark:text-yellow-300">
                  Selecione um cliente na aba <strong>Clientes</strong> para visualizar os documentos financeiros.
                </div>
              )}

              {/* Busca rápida */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Buscar documento financeiro..."
                  value={searchDocFinanceiros}
                  onChange={e => setSearchDocFinanceiros(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {searchDocFinanceiros && (
                  <button aria-label="Limpar"
                    onClick={() => setSearchDocFinanceiros("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <XIcon size={13} />
                  </button>
                )}
              </div>

              {/* Grid de documentos financeiros */}
              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Documento</th>
                        <th className={thCls}>Tipo de Documento</th>
                        <th className={thCls}>Arquivo</th>
                        <th className={thCls}>Formato</th>
                        <th className={thCls}>Recebimento</th>
                        <th className={thCls + " w-12"}>ID</th>
                        <th className={`${thCls.replace("text-left", "")} text-center w-20`}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {loadingDocFinanceiros ? (
                        <tr>
                          <td colSpan={7} className="text-center py-8 text-gray-400">
                            <Loader2 size={20} className="animate-spin inline" />
                          </td>
                        </tr>
                      ) : filteredDocumentosFinanceiros.length === 0 ? (
                        <ListaVazia comoLinha colunas={7} titulo="Nenhum documento financeiro encontrado" />
                      ) : filteredDocumentosFinanceiros.map(d => (
                        <tr key={d.id} className={trRowCls}>
                          <td className={tdCls}>{d.nome}</td>
                          <td className={tdCls}>{d.tipoDocumento || "—"}</td>
                          <td className={tdCls}>{d.arquivoNome || "—"}</td>
                          <td className={tdCls}>{d.arquivoNome ? d.arquivoNome.split('.').pop()?.toUpperCase() : d.arquivoMime?.split('/').pop()?.toUpperCase() || "—"}</td>
                          <td className={tdCls}>{d.createdAt ? fmtDate(d.createdAt) : "—"}</td>
                          <td className={tdCls + " w-12"}>{d.id}</td>
                          <td className={tdCls + " w-20 text-center"}>
                            <div className="flex justify-center gap-1">
                              <button className={iconBtnCls} title="Abrir documento" onClick={() => handleAbrirDocumento(d.id)}><Eye size={14} /></button>
                              <button className={iconBtnCls} title="Editar" onClick={() => handleOpenDocModal(d, "financeiro")}><Pencil size={14} /></button>
                              <button className={iconBtnCls} title="Excluir" onClick={() => handleExcluirDocumento(d.id)}><Trash2 size={14} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === "Assuntos Financeiros" ? (
            <div className="space-y-5">
              {/* Botões de ação — topo */}
              <div className="flex flex-wrap gap-2 justify-end">
                <button className={btnSecondaryCls} title="Ver histórico de atendimentos">
                  <History size={15} /> Histórico
                </button>
                <button className={btnSecondaryCls} title="Ver boletos">
                  <Receipt size={15} /> Boletos
                </button>
                <button className={btnSecondaryCls} title="Ver receitas">
                  <TrendingUp size={15} /> Receitas
                </button>
                <button className={btnSecondaryCls} title="Contrato de Honorários">
                  <FileSignature size={15} /> Contrato de Honorários
                </button>
                <button className={btnSecondaryCls} title="Extrato do Cliente">
                  <BarChart2 size={15} /> Extrato do Cliente
                </button>
                <button className={btnSecondaryCls} onClick={limparCamposAtendFinan} title="Limpar campos">
                  <Eraser size={15} /> Limpar Campos
                </button>
                {(editingAtendFinanId ? pode.canEdit : pode.canCreate) && <button
                  className={btnPrimaryCls}
                  onClick={handleGravarAtendFinanceiro}
                  disabled={gravandoAtendFinan || (!!editingAtendFinanId && !editingCanSaveFinan)}
                  title={editingAtendFinanId && !editingCanSaveFinan ? "Você não tem permissão para editar este atendimento" : "Gravar atendimento"}
                >
                  {gravandoAtendFinan ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  {editingAtendFinanId ? "Gravar Alterações" : "+ Gravar Atendimento"}
                </button>}
              </div>

              {/* Info do cliente selecionado */}
              {selectedCliente ? (
                <div className="bg-brand-50 dark:bg-brand-900/20 border border-brand-100 dark:border-brand-800 rounded-xl p-4">
                  <div className="grid grid-cols-4 gap-x-6 text-sm">
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Cliente</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.nome}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">CPF/CNPJ</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.cpfCnpj}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Senha Meu INSS</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.senhaInss || "—"}</span>
                    </div>
                    <div>
                      <span className="block text-2xs font-semibold text-brand-500 uppercase tracking-wide mb-0.5">Nº do Beneficiário</span>
                      <span className="font-medium text-gray-800 dark:text-white">{selectedCliente.noBeneficiario || "—"}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl p-3 text-sm text-yellow-700 dark:text-yellow-300">
                  Selecione um cliente na aba <strong>Clientes</strong> para registrar o atendimento financeiro.
                </div>
              )}

              {/* Campos do atendimento financeiro */}
              <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap gap-3 items-end">
                  <div className="w-28">
                    <label htmlFor="registro-atendimento-data-2" className={labelCls}>Data</label>
                    <DateInput id="registro-atendimento-data-2" value={atendFinanForm.data} onChange={(e) => setAtendFinanForm(f => ({ ...f, data: (e as React.ChangeEvent<HTMLInputElement>).target.value }))} />
                  </div>
                  <div className="w-24">
                    <label htmlFor="registro-atendimento-hora-2" className={labelCls}>Hora</label>
                    <input id="registro-atendimento-hora-2" type="time" value={atendFinanForm.hora} onChange={(e) => setAtendFinanForm(f => ({ ...f, hora: e.target.value }))} className={inputCls} />
                  </div>
                  <div className="w-52">
                    <label htmlFor="registro-atendimento-tipo-de-atendimento-2" className={labelCls}>Tipo de Atendimento</label>
                    <ComCadastroRapido tipo="tipos-atendimento" nomeItem="tipo de atendimento" aoCriar={(i) => { setTiposAtendimento((l) => comItemNovo(l, i)); setAtendFinanForm(f => ({ ...f, tipoAtendimento: i.descricao })); }}>
                      <select id="registro-atendimento-tipo-de-atendimento-2" value={atendFinanForm.tipoAtendimento} onChange={(e) => setAtendFinanForm(f => ({ ...f, tipoAtendimento: e.target.value }))} className={selectCls}>
                        <option value="">-- Selecione --</option>
                        {tiposAtendimento.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div className="w-52">
                    <label htmlFor="registro-atendimento-assunto-do-atendimento-2" className={labelCls}>Assunto do Atendimento</label>
                    <ComCadastroRapido tipo="assuntos-atendimento" nomeItem="assunto do atendimento" aoCriar={(i) => { setAssuntosAtendimento((l) => comItemNovo(l, i)); setAtendFinanForm(f => ({ ...f, assunto: i.descricao })); }}>
                      <select id="registro-atendimento-assunto-do-atendimento-2" value={atendFinanForm.assunto} onChange={(e) => setAtendFinanForm(f => ({ ...f, assunto: e.target.value }))} className={selectCls}>
                        <option value="">-- Selecione --</option>
                        {assuntosAtendimento.map(a => <option key={a.id} value={a.descricao}>{a.descricao}</option>)}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div>
                    <label className={labelCls}>Forma de Atendimento</label>
                    <div className="flex flex-wrap gap-3 mt-1.5 py-1.5">
                      {[["presencial", "Presencial"], ["telefone", "Telefone"], ["email", "E-mail"], ["site", "Site"], ["whatsapp", "WhatsApp"]].map(([val, label]) => (
                        <label key={val} className="flex items-center gap-1.5 cursor-pointer">
                          <input type="radio" name="formaAtendimentoFinan" value={val} checked={atendFinanForm.formaAtendimento === val} onChange={() => setAtendFinanForm(f => ({ ...f, formaAtendimento: val }))} className="w-3.5 h-3.5 text-brand-600" />
                          <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Detalhamento */}
                <div>
                  <label htmlFor="registro-atendimento-detalhamento-2" className={labelCls}>Detalhamento</label>
                  <textarea id="registro-atendimento-detalhamento-2" value={atendFinanForm.detalhamento} onChange={(e) => setAtendFinanForm(f => ({ ...f, detalhamento: e.target.value }))} rows={3} placeholder="Descreva o que foi tratado no atendimento financeiro..." className={textareaCls} />
                </div>
              </div>

              {/* Busca + Grid de atendimentos financeiros */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Pesquisar atendimentos financeiros..."
                  value={searchAtendFinan}
                  onChange={(e) => setSearchAtendFinan(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                {searchAtendFinan && (
                  <button aria-label="Limpar" onClick={() => setSearchAtendFinan("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <XIcon size={13} />
                  </button>
                )}
              </div>

              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <ThOrdenavel ordem={ordemAtendFinan} campo="data" className={cn(thCls + " w-24", "text-right")}>Data</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtendFinan} campo="tipoAtendimento" className={thCls + " w-48"}>Tipo</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtendFinan} campo="assunto" className={thCls + " w-48"}>Assunto</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtendFinan} campo="detalhamento" className={thCls}>Detalhamento</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtendFinan} campo="executor" className={thCls}>Operador</ThOrdenavel>
                        <ThOrdenavel ordem={ordemAtendFinan} campo="opcao" className={thCls}>Opção</ThOrdenavel>
                        <th className={thCls + " w-12"}>ID</th>
                        <th className={`${thCls.replace("text-left", "")} text-center w-16`}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {loadingAtendFinan ? (
                        <tr><td colSpan={8} className="text-center py-8"><Loader2 size={18} className="animate-spin mx-auto text-gray-400" /></td></tr>
                      ) : paginatedAtendFinan.length === 0 ? (
                        <ListaVazia comoLinha colunas={8} titulo="Nenhum atendimento financeiro registrado" />
                      ) : (
                        paginatedAtendFinan.map((a) => (
                          <tr key={a.id} className={trRowCls}>
                            <td className={cn(tdCls, "text-right tabular-nums")}>{a.data ? new Date(a.data + "T00:00:00").toLocaleDateString("pt-BR") : "—"}</td>
                            <td className={tdCls + " max-w-[192px] truncate"} title={a.tipoAtendimento || ""}>{a.tipoAtendimento || "—"}</td>
                            <td className={tdCls + " max-w-[192px] truncate"} title={a.assunto || ""}>{a.assunto || "—"}</td>
                            <td className={tdCls + " max-w-[200px] truncate"} title={a.detalhamento}>{a.detalhamento || "—"}</td>
                            <td className={tdCls}>{a.executor || "—"}</td>
                            <td className={tdCls}>{a.opcao || "—"}</td>
                            <td className={tdCls + " w-12"}>{a.id}</td>
                            <td className={tdCls + " text-center"}>
                              <div className="flex items-center justify-center gap-1">
                                <button className={iconBtnCls} title="Visualizar / Editar atendimento" onClick={() => handleEditarAtendFinanceiro(a)}>
                                  <Pencil size={14} />
                                </button>
                                {pode.canDelete && <button className={iconBtnCls} title="Excluir atendimento" onClick={() => handleTentarExcluirAtendFinanceiro(a)}>
                                  <Trash2 size={14} />
                                </button>}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination page={pageAF} totalPages={totalPagesAF} total={totalAtendFinan} pageSize={pageSizeAF} onPageChange={setPageAF} />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center py-20 text-sm text-gray-400">
              Em desenvolvimento.
            </div>
          )}
        </div>
      </div>

      {/* Modal Agenda de Atendimento */}
      {agendaModalOpen && (
        <Janela aoFechar={() => setAgendaModalOpen(false)} className={modalOverlayCls} onClick={e => e.target === e.currentTarget && setAgendaModalOpen(false)}>
          <div className={modalBoxCls + " !max-w-4xl"}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Inclusão de Atendimentos — Agenda</h2>
              <button aria-label="Fechar" onClick={() => setAgendaModalOpen(false)} className={iconBtnCls}><XIcon size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-4">

              {/* Cliente + Notificação + Antecedência */}
              <div className="flex gap-3 items-end">
                <div className="flex-1 relative">
                  <label htmlFor="registro-atendimento-cliente" className={labelCls}>Cliente</label>
                  <input id="registro-atendimento-cliente"
                    value={agendaForm.clienteNome}
                    onChange={e => { setAgendaField("clienteNome", e.target.value); buscarClientesAgenda(e.target.value); }}
                    onFocus={() => { if (agendaClienteSugestoes.length > 0) setAgendaClienteSugestoesOpen(true); }}
                    onBlur={() => setTimeout(() => setAgendaClienteSugestoesOpen(false), 150)}
                    className={inputCls}
                    placeholder="Digite o nome do cliente..."
                    autoComplete="off"
                  />
                  {agendaClienteSugestoesOpen && agendaClienteSugestoes.length > 0 && (
                    <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                      {agendaClienteSugestoes.map((nome, i) => (
                        <li key={i} onMouseDown={() => { setAgendaField("clienteNome", nome); setAgendaClienteSugestoesOpen(false); }}
                          className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-800 dark:text-gray-200">
                          {nome}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="pb-1.5 shrink-0">
                  <label className={checkLabelCls}>
                    <input type="checkbox" checked={agendaForm.notificacao} onChange={e => setAgendaField("notificacao", e.target.checked)} className={checkboxCls} />
                    Notificação automática
                  </label>
                </div>
                <div className="shrink-0" style={{ width: "110px" }}>
                  <label htmlFor="registro-atendimento-antecedencia-dias" className={labelCls + " whitespace-nowrap"}>Antecedência (dias)</label>
                  <input id="registro-atendimento-antecedencia-dias" type="number" min={0} value={agendaForm.antecedencia ?? ""} onChange={e => setAgendaField("antecedencia", e.target.value ? Number(e.target.value) : null)} className={inputCls} placeholder="ex: 1" />
                </div>
              </div>

              {/* Data + Horários + Opção + Escritório */}
              <div className="flex flex-wrap gap-3 items-end">
                <div>
                  <label className={labelCls}>Data</label>
                  <div className="relative" style={{ width: "130px" }}>
                    <DateInput value={agendaForm.data} onChange={e => setAgendaField("data", (e as React.ChangeEvent<HTMLInputElement>).target.value)} className={inputCls} style={{ width: "130px" }} />
                    {agendaForm.data && (
                      <button aria-label="Fechar" type="button" onClick={() => setAgendaField("data", "")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <XIcon size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Hora Início</label>
                  <div className="relative" style={{ width: "95px" }}>
                    <input ref={agendaHoraInicioRef} type="time" value={agendaForm.horaInicio} onChange={e => setAgendaField("horaInicio", e.target.value)} onFocus={() => setAgendaHoraInicioFocused(true)} onBlur={() => setAgendaHoraInicioFocused(false)} className={inputCls} style={{ width: "95px" }} />
                    {(agendaForm.horaInicio || agendaHoraInicioFocused) && (
                      <button aria-label="Fechar" type="button" onMouseDown={e => { e.preventDefault(); if (agendaHoraInicioRef.current) agendaHoraInicioRef.current.value = ""; setAgendaField("horaInicio", ""); setAgendaHoraInicioFocused(false); }} className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <XIcon size={12} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Hora Fim</label>
                  <div className="relative" style={{ width: "95px" }}>
                    <input ref={agendaHoraFimRef} type="time" value={agendaForm.horaFim} onChange={e => setAgendaField("horaFim", e.target.value)} onFocus={() => setAgendaHoraFimFocused(true)} onBlur={() => setAgendaHoraFimFocused(false)} className={inputCls} style={{ width: "95px" }} />
                    {(agendaForm.horaFim || agendaHoraFimFocused) && (
                      <button aria-label="Fechar" type="button" onMouseDown={e => { e.preventDefault(); if (agendaHoraFimRef.current) agendaHoraFimRef.current.value = ""; setAgendaField("horaFim", ""); setAgendaHoraFimFocused(false); }} className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <XIcon size={12} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Opção</label>
                  <div className="flex gap-3 mt-1">
                    {["Virtual", "Presencial"].map(op => (
                      <label key={op} className={checkLabelCls}>
                        <input type="radio" name="agendaOpcao" value={op} checked={agendaForm.opcao === op} onChange={() => setAgendaField("opcao", op)} className={radioCls} />
                        {op}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex-1 min-w-[130px]">
                  <label htmlFor="registro-atendimento-escritorio" className={labelCls}>Escritório</label>
                  <select id="registro-atendimento-escritorio" value={agendaForm.escritorio} onChange={e => setAgendaField("escritorio", e.target.value)} className={inputCls}>
                    <option value="">— Selecione —</option>
                    {agendaEscritorios.map(e => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>
              </div>

              {/* Executor + Tipo + Assunto */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="registro-atendimento-executor" className={labelCls}>Executor</label>
                  <select id="registro-atendimento-executor" value={agendaForm.executor} onChange={e => setAgendaField("executor", e.target.value)} className={inputCls}>
                    <option value="">— Selecione —</option>
                    {agendaExecutores.map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="registro-atendimento-tipo-atendimento" className={labelCls}>Tipo Atendimento</label>
                  <ComCadastroRapido tipo="tipos-atendimento" nomeItem="tipo de atendimento" aoCriar={(i) => { setTiposAtendimento((l) => comItemNovo(l, i)); setAgendaField("tipoAtendimento", i.descricao); }}>
                    <select id="registro-atendimento-tipo-atendimento" value={agendaForm.tipoAtendimento} onChange={e => setAgendaField("tipoAtendimento", e.target.value)} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {tiposAtendimento.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div>
                  <label htmlFor="registro-atendimento-assunto" className={labelCls}>Assunto</label>
                  <ComCadastroRapido tipo="assuntos-atendimento" nomeItem="assunto do atendimento" aoCriar={(i) => { setAssuntosAtendimento((l) => comItemNovo(l, i)); setAgendaField("assunto", i.descricao); }}>
                    <select id="registro-atendimento-assunto" value={agendaForm.assunto} onChange={e => setAgendaField("assunto", e.target.value)} className={inputCls}>
                      <option value="">— Selecione —</option>
                      {assuntosAtendimento.map(a => <option key={a.id} value={a.descricao}>{a.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
              </div>

              <div>
                <label htmlFor="registro-atendimento-detalhamento-3" className={labelCls}>Detalhamento</label>
                <textarea id="registro-atendimento-detalhamento-3" value={agendaForm.detalhamento} onChange={e => setAgendaField("detalhamento", e.target.value)} className={textareaCls} rows={3} />
              </div>

              {agendaForm.executor && (() => {
                const atRows = agendaModalItems
                  .filter(it => it.executor === agendaForm.executor && (agendaForm.data ? it.data === agendaForm.data : !it.confirmado))
                  .map(it => ({ key: `at-${it.id}`, data: it.data, horaInicio: it.horaInicio, horaFim: it.horaFim, clienteNome: it.clienteNome, tipo: it.tipoAtendimento || "—", fonte: "Atendimento" }));
                const compRows = agendaModalCompromissos
                  .filter(it => it.executor === agendaForm.executor && (agendaForm.data ? it.data === agendaForm.data : !!it.data))
                  .map(it => ({ key: `comp-${it.id}`, data: it.data || "", horaInicio: it.horaInicio || "", horaFim: it.horaFim || "", clienteNome: it.clienteNome || "", tipo: it.compromisso || "—", fonte: "Compromisso" }));
                const rows = [...atRows, ...compRows].sort((a, b) => a.data.localeCompare(b.data) || a.horaInicio.localeCompare(b.horaInicio));
                return (
                  <div className="border border-gray-200 dark:border-gray-600 rounded-xl overflow-hidden">
                    <div className="bg-gray-50 dark:bg-gray-700/50 px-3 py-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide">
                        Agenda do Executor — {agendaForm.executor}{agendaForm.data ? ` | ${fmtDate(agendaForm.data)}` : ""}
                      </span>
                      <span className="text-2xs text-gray-400">{rows.length} registro(s)</span>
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
                          {rows.length === 0 ? (
                            <tr><td colSpan={6} className="px-2 py-3 text-center text-gray-400">Nenhum registro agendado para este executor{agendaForm.data ? " nesta data" : ""}</td></tr>
                          ) : rows.map(it => (
                            <tr key={it.key} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{fmtDate(it.data)}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.horaInicio}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.horaFim}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.clienteNome}</td>
                              <td className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{it.tipo}</td>
                              <td className="px-2 py-1.5">
                                <span className={`text-2xs font-semibold px-1.5 py-0.5 rounded ${it.fonte === "Atendimento" ? "bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300" : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"}`}>
                                  {it.fonte}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setAgendaModalOpen(false)}>Cancelar</button>
              <button className={btnPrimaryCls} onClick={handleSaveAgenda} disabled={agendaSaving}>
                {agendaSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                Agendar
              </button>
            </div>
          </div>
        </Janela>
      )}

      {/* Modal Grupos do Cliente */}
      {gruposModal.open && (
        <Janela aoFechar={() => setGruposModal({ open: false, pessoa: null, grupos: [] })} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-800 dark:text-white">
                Grupos — {gruposModal.pessoa?.nome}
              </h2>
              <button aria-label="Fechar" onClick={() => setGruposModal({ open: false, pessoa: null, grupos: [] })} className="text-gray-400 hover:text-gray-600">
                <XIcon size={18} />
              </button>
            </div>
            <div>
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Grupos vinculados</p>
                  {gruposModal.grupos.length === 0 ? (
                    <p className="text-sm text-gray-400 italic">Nenhum grupo vinculado.</p>
                  ) : (
                    <ul className="space-y-1">
                      {gruposModal.grupos.map(g => (
                        <li key={g.id} className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 px-3 py-2 rounded-lg text-sm">
                          <span className="text-gray-700 dark:text-gray-200">{g.descricao}</span>
                          <button onClick={() => handleRemoveGrupo(g.id)} className="text-gray-400 hover:text-brand-600 transition" title="Remover">
                            <XIcon size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {gruposClientes.filter(g => !gruposModal.grupos.some(v => v.id === g.id)).length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Adicionar a grupo</p>
                    <div className="flex flex-col gap-1">
                      {gruposClientes.filter(g => !gruposModal.grupos.some(v => v.id === g.id)).map(g => (
                        <button key={g.id} onClick={() => handleAddGrupo(g.id)} className="flex items-center gap-2 text-left px-3 py-2 rounded-lg text-sm text-gray-600 dark:text-gray-300 hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 transition">
                          <Plus size={13} />
                          {g.descricao}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
          </div>
        </Janela>
      )}
      {/* Modal Novo/Editar Documento */}
      {docModalOpen && (
        <Janela aoFechar={() => setDocModalOpen(false)} className={modalOverlayCls} onClick={e => e.target === e.currentTarget && setDocModalOpen(false)}>
          <div className={modalBoxCls + " !max-w-2xl"}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingDocumento ? "Editar Documento" : "Novo Documento"}</h2>
              <button aria-label="Fechar" onClick={() => setDocModalOpen(false)} className="text-gray-400 hover:text-gray-600"><XIcon size={18} /></button>
            </div>
            <form onSubmit={handleSaveDocumento} className="px-6 py-5 space-y-4">
              <div className="grid grid-cols-[10fr_9fr_6fr] gap-3">
                <div>
                  <label htmlFor="registro-atendimento-nome" className={labelCls}>Nome *</label>
                  <input id="registro-atendimento-nome"
                    required
                    value={docForm.nome}
                    onChange={e => setDocForm(f => ({ ...f, nome: e.target.value }))}
                    placeholder="Nome do documento"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="registro-atendimento-tipo-de-documento" className={labelCls}>Tipo de Documento</label>
                  <ComCadastroRapido tipo="tipos-documentos" nomeItem="tipo de documento" aoCriar={(i) => { setTiposDocumento((l) => comItemNovo(l, i)); setDocForm(f => ({ ...f, tipoDocumento: i.descricao })); }}>
                    <select id="registro-atendimento-tipo-de-documento" value={docForm.tipoDocumento} onChange={e => setDocForm(f => ({ ...f, tipoDocumento: e.target.value }))} className={selectCls}>
                      <option value="">— Selecionar —</option>
                      {tiposDocumento.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div>
                  <label htmlFor="registro-atendimento-data-do-registro" className={labelCls}>Data do Registro</label>
                  <DateInput id="registro-atendimento-data-do-registro"
                    className={inputCls + " w-full"}
                    value={docForm.dataRegistro}
                    onChange={e => setDocForm(f => ({ ...f, dataRegistro: (e as React.ChangeEvent<HTMLInputElement>).target.value }))}
                  />
                </div>
                <div className="col-span-full">
                  <label className={labelCls}>Documento em Anexo</label>
                  <FileDropZone
                    file={docForm.arquivo}
                    onChange={f => setDocForm(p => ({ ...p, arquivo: f }))}
                  />
                </div>
              </div>
              <div className={modalFooterCls}>
                <button type="button" className={btnSecondaryCls} onClick={() => setDocModalOpen(false)}>Cancelar</button>
                <button type="submit" className={btnPrimaryCls} disabled={docSaving || !docForm.nome.trim()}>
                  {docSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  {editingDocumento ? "Atualizar" : "Gravar"}
                </button>
              </div>
            </form>
          </div>
        </Janela>
      )}
    </div>
  );
}
