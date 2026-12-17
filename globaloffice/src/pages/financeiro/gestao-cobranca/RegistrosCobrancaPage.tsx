import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search, X, Plus, CheckCircle2, Circle, Trash2, Loader2, Eye, ListChecks,
  MessageSquareMore, Pencil, Users, Ban, Scale, Eraser,
} from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  textareaCls,
  iconBtnCls,
  thCls,
  tdCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  trRowCls,
  tableCardCls,
  searchInputCls,
  btnPrimaryCls,
  btnSecondaryCls,
  tabActiveCls,
  tabCls,
  tabBarCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  maskCpf,
  maskCep,
  maskPhone,
  maskCurrency,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { NovaPessoaModal } from "../../../components/common/NovaPessoaModal";
import { DetalheCobrancaModal } from "./DetalheCobrancaModal";
import { api, getErrorMessage } from "../../../services/api";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";
import { ComCadastroRapido } from "../../../components/common/CadastroRapidoTabela";
import { comTextoNovo } from "../../../components/common/cadastroRapido";

const TABS = ["Clientes", "Cobrança", "Tarefas"] as const;
type Tab = (typeof TABS)[number];

interface Cliente {
  id: number;
  nome: string;
  cpfCnpj: string | null;
  cidade: string | null;
  uf: string | null;
  telefone: string | null;
  celular: string | null;
  email: string | null;
  totalUnidades: number;
}

interface UnidadeOpcao {
  id: number;
  identificacaoUnidade: string;
}

interface Cobranca {
  id: number;
  clienteId: number;
  unidadeCobrancaId: number;
  unidade: string | null;
  proprietario: string | null;
  telefone: string | null;
  celular: string | null;
  dataAbertura: string;
  dataVencimento: string;
  dias: number;
  valorTotal: number;
  inadimplencias: number;
  ultimoContato: string | null;
  ultimoContatoDetalhamento: string | null;
  negociacao: string | null;
  debitosComAcordo: number;
  situacao: string;
  tipoCobranca: string | null;
  numeroProcesso: string | null;
  objetoCobranca: string | null;
  percentualHonorarios: number | string;
  percentualMulta: number | string;
  percentualJuros: number | string;
  acrescimos: number | string;
  dataLancamento: string | null;
  valorTotalParcelamento: number | string | null;
  observacoes: string | null;
}

interface Contato {
  id: number;
  unidadeId: number;
  nomeContato: string;
  cpf: string | null;
  tipoContato: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
  observacoes: string | null;
}

interface Tarefa {
  id: number;
  titulo: string;
  descricao: string | null;
  prazo: string | null;
  executor: string | null;
  status: string;
  tipo: string | null;
  unidade: string | null;
  unidadeCobrancaId: number | null;
  dataConclusao: string | null;
}

interface FluxoTarefaResumo {
  id: number;
  titulo: string | null;
}

interface TarefaVinculadaFluxo {
  tarefa?: string;
  executor?: string;
  prazoDesejavel?: string;
  prazoFinal?: string;
}

interface LinhaDistribuicao {
  localId: number;
  titulo: string;
  executor: string;
  prazo: string;
}

const UF_ESTADOS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

const TIPOS_CONTATO_UNIDADE = ["Dependente", "Imobiliária", "Procurador", "Proprietário", "Residente"];

const PRAZO_OPCOES = [
  { value: "mais_30", label: "Mais de 30 dias" },
  { value: "mais_40", label: "Mais de 40 dias" },
  { value: "mais_45", label: "Mais de 45 dias" },
  { value: "mais_60", label: "Mais de 60 dias" },
  { value: "mais_90", label: "Mais de 90 dias" },
  { value: "todas", label: "Todas" },
];

const STATUS_OPCOES = [
  { value: "em_aberto", label: "Em aberto" },
  { value: "encerradas", label: "Encerradas" },
  { value: "todas", label: "Todas" },
];

const NEGOCIACAO_OPCOES = [
  { value: "com_acordo", label: "Com Acordo" },
  { value: "sem_acordo", label: "Sem Acordo" },
];

const TIPO_COBRANCA_OPCOES = [
  { value: "controladoria", label: "Controladoria" },
  { value: "extrajudicial", label: "ExtraJudicial" },
  { value: "judicial", label: "Judicial" },
];

const negociacaoLabel = (v: string | null, qtd: number) =>
  v === "com_acordo" ? `Com Acordo (${qtd})` : "Sem Acordo";

const tipoCobrancaLabel = (v: string | null) =>
  TIPO_COBRANCA_OPCOES.find((o) => o.value === v)?.label ?? "—";

const emptyContatoForm = () => ({
  nomeContato: "", cpf: "", tipoContato: "", cep: "", endereco: "", numero: "",
  complemento: "", bairro: "", cidade: "", uf: "", email: "", telefone: "", celular: "", observacoes: "",
});

const emptyCobrancaForm = () => ({
  unidadeCobrancaId: "" as number | "",
  vencimento: "",
  competencia: "",
  valor: "",
  observacoes: "",
});

const maskCompetencia = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 6);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
};

const parseCurrencyBR = (v: string): number => {
  const d = v.replace(/\D/g, "");
  return d ? parseInt(d, 10) / 100 : 0;
};

const situacaoBadge = (situacao: string) => <EtiquetaStatus status={situacao} />;

export default function RegistrosCobrancaPage() {
  const pode = usePermission("cobranca-registros");
  const [activeTab, setActiveTab] = useState<Tab>("Clientes");
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  // ─── Aba Clientes ─────────────────────────────────────────────────────
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [clientesLoading, setClientesLoading] = useState(false);
  const [buscaCliente, setBuscaCliente] = useEstadoNaUrl<string>("buscaCliente", "");

  const loadClientes = useCallback(() => {
    setClientesLoading(true);
    api
      .get("/v1/gestao-cobranca/clientes")
      .then((res) => setClientes(res.data?.data ?? res.data ?? []))
      .catch((err) => showToast("error", getErrorMessage(err)))
      .finally(() => setClientesLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadClientes();
  }, [loadClientes]);

  const clientesFiltrados = clientes.filter((c) => {
    if (!buscaCliente) return true;
    const q = buscaCliente.toLowerCase();
    return [c.nome, c.cpfCnpj ?? "", c.cidade ?? ""].some((f) => f.toLowerCase().includes(q));
  });
  // A aba de clientes ordena sem mexer no endereço (o endereço guarda a ordem das cobranças).
  const ordem = useOrdenacao(clientesFiltrados, { naUrl: false });

  const selecionarCliente = (c: Cliente) => {
    setClienteSelecionado(c);
    setActiveTab("Cobrança");
  };

  const [verDadosPessoaId, setVerDadosPessoaId] = useState<number | null>(null);

  // ─── Modal Distribuir Tarefas (a partir de um Fluxo de Tarefas) ────────
  const [distribuirCliente, setDistribuirCliente] = useState<Cliente | null>(null);
  const [fluxos, setFluxos] = useState<FluxoTarefaResumo[]>([]);
  const [fluxosLoading, setFluxosLoading] = useState(false);
  const [fluxoSelecionadoId, setFluxoSelecionadoId] = useState<number | null>(null);
  const [linhasDistribuicao, setLinhasDistribuicao] = useState<LinhaDistribuicao[]>([]);
  const [carregandoFluxo, setCarregandoFluxo] = useState(false);
  const [usuariosOpts, setUsuariosOpts] = useState<string[]>([]);
  const [distribuindo, setDistribuindo] = useState(false);

  useEffect(() => {
    api
      .get("/v1/users", { params: { page: 1, limit: 100 } })
      .then((res) => {
        const lista = res.data?.data?.data ?? res.data?.data ?? [];
        setUsuariosOpts((lista as { nome: string }[]).map((u) => u.nome).filter(Boolean).sort());
      })
      .catch(() => {});
  }, []);

  const distribuirTarefas = (c: Cliente) => {
    setDistribuirCliente(c);
    setFluxoSelecionadoId(null);
    setLinhasDistribuicao([]);
    setFluxosLoading(true);
    api
      .get("/v1/administrativo/fluxos-tarefas")
      .then((res) => setFluxos(res.data?.data ?? res.data ?? []))
      .catch((err) => showToast("error", getErrorMessage(err)))
      .finally(() => setFluxosLoading(false));
  };

  const fecharDistribuirModal = () => {
    setDistribuirCliente(null);
    setFluxoSelecionadoId(null);
    setLinhasDistribuicao([]);
  };

  const somarDias = (dias: string | undefined): string => {
    const n = Number(dias);
    if (!dias || Number.isNaN(n)) return "";
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  };

  const selecionarFluxo = (fluxoId: number) => {
    setFluxoSelecionadoId(fluxoId);
    setCarregandoFluxo(true);
    api
      .get(`/v1/administrativo/fluxos-tarefas/${fluxoId}`)
      .then((res) => {
        const fluxo = res.data?.data ?? res.data;
        const vinculadas: TarefaVinculadaFluxo[] = fluxo?.tarefasVinculadas ?? [];
        setLinhasDistribuicao(
          vinculadas
            .filter((t) => t.tarefa?.trim())
            .map((t, i) => ({
              localId: i,
              titulo: t.tarefa!.trim(),
              executor: t.executor || "",
              prazo: somarDias(t.prazoDesejavel) || somarDias(t.prazoFinal),
            }))
        );
      })
      .catch((err) => showToast("error", getErrorMessage(err)))
      .finally(() => setCarregandoFluxo(false));
  };

  const atualizarLinhaDistribuicao = (localId: number, campo: "executor" | "prazo", valor: string) => {
    setLinhasDistribuicao((prev) => prev.map((l) => (l.localId === localId ? { ...l, [campo]: valor } : l)));
  };

  const confirmarDistribuicao = async () => {
    if (!distribuirCliente || linhasDistribuicao.length === 0) return;
    setDistribuindo(true);
    try {
      await api.post("/v1/gestao-cobranca/tarefas/lote", {
        clienteId: distribuirCliente.id,
        tarefas: linhasDistribuicao.map((l) => ({ titulo: l.titulo, executor: l.executor || null, prazo: l.prazo || null })),
      });
      showToast("success", `${linhasDistribuicao.length} tarefa(s) distribuída(s) com sucesso!`);
      setClienteSelecionado(distribuirCliente);
      setActiveTab("Tarefas");
      fecharDistribuirModal();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setDistribuindo(false);
    }
  };

  const abrirWhatsapp = (c: { celular: string | null; telefone: string | null }) => {
    const numero = (c.celular || c.telefone || "").replace(/\D/g, "");
    if (!numero) {
      showToast("error", "Não há celular ou telefone cadastrado.");
      return;
    }
    window.open(`https://wa.me/55${numero}`, "_blank", "noopener,noreferrer");
  };

  // ─── Aba Cobrança ─────────────────────────────────────────────────────
  const [unidadesCliente, setUnidadesCliente] = useState<UnidadeOpcao[]>([]);
  const [cobrancas, setCobrancas] = useState<Cobranca[]>([]);
  const [cobrancasLoading, setCobrancasLoading] = useState(false);
  const [buscaCobranca, setBuscaCobranca] = useEstadoNaUrl<string>("buscaCobranca", "");
  const [filtroPrazo, setFiltroPrazo] = useEstadoNaUrl<string>("prazo", "mais_30");
  const [filtroStatus, setFiltroStatus] = useEstadoNaUrl<string>("status", "em_aberto");
  const [filtroNegociacao, setFiltroNegociacao] = useEstadoNaUrl<string>("negociacao", "");
  const [filtroTipoCobranca, setFiltroTipoCobranca] = useEstadoNaUrl<string>("tipoCobranca", "");

  useEffect(() => {
    if (!clienteSelecionado) {
      setUnidadesCliente([]);
      return;
    }
    api
      .get("/v1/gestao-cobranca/unidades", { params: { clienteId: clienteSelecionado.id } })
      .then((res) => setUnidadesCliente(res.data?.data ?? res.data ?? []))
      .catch(() => {});
  }, [clienteSelecionado]);

  const loadCobrancas = useCallback(() => {
    if (!clienteSelecionado) {
      setCobrancas([]);
      return;
    }
    setCobrancasLoading(true);
    const params: Record<string, string> = { clienteId: String(clienteSelecionado.id) };
    if (filtroPrazo) params.prazo = filtroPrazo;
    if (filtroStatus !== "todas") params.status = filtroStatus;
    if (filtroNegociacao) params.negociacao = filtroNegociacao;
    if (filtroTipoCobranca) params.tipoCobranca = filtroTipoCobranca;
    api
      .get("/v1/gestao-cobranca/cobrancas", { params })
      .then((res) => setCobrancas(res.data?.data ?? res.data ?? []))
      .catch((err) => showToast("error", getErrorMessage(err)))
      .finally(() => setCobrancasLoading(false));
  }, [clienteSelecionado, filtroPrazo, filtroStatus, filtroNegociacao, filtroTipoCobranca, showToast]);

  useEffect(() => {
    loadCobrancas();
  }, [loadCobrancas]);

  const cobrancasFiltradas = useMemo(() => {
    return cobrancas.filter((c) => {
      if (!buscaCobranca) return true;
      const q = buscaCobranca.toLowerCase();
      return [c.unidade ?? "", c.proprietario ?? ""].some((f) => f.toLowerCase().includes(q));
    });
  }, [cobrancas, buscaCobranca]);
  const ordemCobranca = useOrdenacao(cobrancasFiltradas);

  const {
    page: cobrancaPage,
    setPage: setCobrancaPage,
    totalPages: cobrancaTotalPages,
    paginatedItems: cobrancasPaginadas,
    total: cobrancaTotal,
    pageSize: cobrancaPageSize,
  } = usePagination(ordemCobranca.itens, 10, { naUrl: true });

  // ─── Modal Nova Cobrança ────────────────────────────────────────────────
  const [cobrancaModalOpen, setCobrancaModalOpen] = useState(false);
  const [cobrancaForm, setCobrancaForm] = useState(emptyCobrancaForm());
  const [savingCobranca, setSavingCobranca] = useState(false);

  const abrirNovaCobranca = (unidadeCobrancaId?: number) => {
    setCobrancaForm({ ...emptyCobrancaForm(), unidadeCobrancaId: unidadeCobrancaId ?? "" });
    setCobrancaModalOpen(true);
  };

  const fecharCobrancaModal = () => {
    setCobrancaModalOpen(false);
  };

  const salvarCobranca = async () => {
    if (!clienteSelecionado) return;
    if (!cobrancaForm.unidadeCobrancaId) {
      showToast("error", "Selecione a unidade.");
      return;
    }
    if (!cobrancaForm.vencimento) {
      showToast("error", "Informe o vencimento.");
      return;
    }
    if (!cobrancaForm.valor) {
      showToast("error", "Informe o valor.");
      return;
    }
    setSavingCobranca(true);
    try {
      const payload = {
        unidadeCobrancaId: Number(cobrancaForm.unidadeCobrancaId),
        vencimento: cobrancaForm.vencimento,
        competencia: cobrancaForm.competencia || null,
        valor: parseCurrencyBR(cobrancaForm.valor),
        observacoes: cobrancaForm.observacoes || null,
      };
      await api.post("/v1/gestao-cobranca/registros", payload);
      showToast("success", "Cobrança criada com sucesso!");
      fecharCobrancaModal();
      loadCobrancas();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSavingCobranca(false);
    }
  };

  // ─── Modal Detalhe da Cobrança ──────────────────────────────────────────
  const [detalheCobranca, setDetalheCobranca] = useState<Cobranca | null>(null);

  const encerrarCobranca = (c: Cobranca) => {
    askConfirm({
      title: "Encerrar cobrança",
      message: `Encerrar a cobrança da unidade "${c.unidade}"?`,
      confirmLabel: "Encerrar",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.put(`/v1/gestao-cobranca/cobrancas/${c.id}`, { situacao: "encerrada" });
            showToast("success", "Cobrança encerrada com sucesso!");
            loadCobrancas();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // ─── Modal Mudar Tipo de Cobrança ───────────────────────────────────────
  const [tipoCobrancaModalCobranca, setTipoCobrancaModalCobranca] = useState<Cobranca | null>(null);
  const [novoTipoCobrancaModal, setNovoTipoCobrancaModal] = useState("");
  const [novoNumeroProcessoModal, setNovoNumeroProcessoModal] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  const abrirMudarStatus = (c: Cobranca) => {
    setTipoCobrancaModalCobranca(c);
    setNovoTipoCobrancaModal(c.tipoCobranca ?? "");
    setNovoNumeroProcessoModal(c.numeroProcesso ?? "");
  };

  const salvarMudarStatus = async () => {
    if (!tipoCobrancaModalCobranca) return;
    setSavingStatus(true);
    try {
      await api.put(`/v1/gestao-cobranca/cobrancas/${tipoCobrancaModalCobranca.id}`, {
        tipoCobranca: novoTipoCobrancaModal || null,
        numeroProcesso: novoTipoCobrancaModal === "judicial" ? novoNumeroProcessoModal || null : null,
      });
      showToast("success", "Tipo de cobrança atualizado com sucesso!");
      setTipoCobrancaModalCobranca(null);
      loadCobrancas();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSavingStatus(false);
    }
  };

  // ─── Modal Lista de Contatos (da unidade da cobrança) ──────────────────
  const [contatosModal, setContatosModal] = useState<{ open: boolean; unidadeId: number | null; unidadeNome: string | null }>({
    open: false,
    unidadeId: null,
    unidadeNome: null,
  });
  const [contatos, setContatos] = useState<Contato[]>([]);
  const [contatosLoading, setContatosLoading] = useState(false);
  const [contatoForm, setContatoForm] = useState(emptyContatoForm());
  const [editingContatoId, setEditingContatoId] = useState<number | null>(null);
  const [showContatoForm, setShowContatoForm] = useState(false);
  const [contatoSaving, setContatoSaving] = useState(false);
  const [cepContatoLoading, setCepContatoLoading] = useState(false);

  const loadContatos = useCallback(
    (unidadeId: number) => {
      setContatosLoading(true);
      api
        .get(`/v1/gestao-cobranca/unidades/${unidadeId}/contatos`)
        .then((res) => setContatos(res.data?.data ?? res.data ?? []))
        .catch(() => showToast("error", "Erro ao carregar contatos."))
        .finally(() => setContatosLoading(false));
    },
    [showToast]
  );

  const handleListaContatos = (c: Cobranca) => {
    setContatosModal({ open: true, unidadeId: c.unidadeCobrancaId, unidadeNome: c.unidade });
    setContatoForm(emptyContatoForm());
    setEditingContatoId(null);
    setShowContatoForm(false);
    loadContatos(c.unidadeCobrancaId);
  };

  const closeContatosModal = () => {
    setContatosModal({ open: false, unidadeId: null, unidadeNome: null });
    setContatos([]);
    setContatoForm(emptyContatoForm());
    setEditingContatoId(null);
    setShowContatoForm(false);
  };

  const openNovoContatoForm = () => {
    setEditingContatoId(null);
    setContatoForm(emptyContatoForm());
    setShowContatoForm(true);
  };

  const buscarCepContato = async (cep: string) => {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setCepContatoLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setContatoForm((f) => ({
          ...f,
          endereco: data.logradouro || f.endereco,
          bairro: data.bairro || f.bairro,
          cidade: data.localidade || f.cidade,
          uf: data.uf || f.uf,
        }));
      }
    } catch {
      /* silencioso */
    } finally {
      setCepContatoLoading(false);
    }
  };

  const handleEditContato = (c: Contato) => {
    setEditingContatoId(c.id);
    setShowContatoForm(true);
    setContatoForm({
      nomeContato: c.nomeContato,
      cpf: c.cpf ?? "",
      tipoContato: c.tipoContato ?? "",
      cep: c.cep ?? "",
      endereco: c.endereco ?? "",
      numero: c.numero ?? "",
      complemento: c.complemento ?? "",
      bairro: c.bairro ?? "",
      cidade: c.cidade ?? "",
      uf: c.uf ?? "",
      email: c.email ?? "",
      telefone: c.telefone ?? "",
      celular: c.celular ?? "",
      observacoes: c.observacoes ?? "",
    });
  };

  const handleCancelEditContato = () => {
    setEditingContatoId(null);
    setContatoForm(emptyContatoForm());
    setShowContatoForm(false);
  };

  const handleSaveContato = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contatosModal.unidadeId) return;
    if (!contatoForm.nomeContato.trim()) {
      showToast("error", "Informe o nome do contato.");
      return;
    }
    setContatoSaving(true);
    try {
      const payload = {
        nomeContato: contatoForm.nomeContato.trim(),
        cpf: contatoForm.cpf || null,
        tipoContato: contatoForm.tipoContato || null,
        cep: contatoForm.cep || null,
        endereco: contatoForm.endereco || null,
        numero: contatoForm.numero || null,
        complemento: contatoForm.complemento || null,
        bairro: contatoForm.bairro || null,
        cidade: contatoForm.cidade || null,
        uf: contatoForm.uf || null,
        email: contatoForm.email || null,
        telefone: contatoForm.telefone || null,
        celular: contatoForm.celular || null,
        observacoes: contatoForm.observacoes || null,
      };
      const unidadeId = contatosModal.unidadeId;
      if (editingContatoId == null) {
        await api.post(`/v1/gestao-cobranca/unidades/${unidadeId}/contatos`, payload);
        showToast("success", "Contato adicionado com sucesso!");
      } else {
        await api.put(`/v1/gestao-cobranca/unidades/${unidadeId}/contatos/${editingContatoId}`, payload);
        showToast("success", "Contato atualizado com sucesso!");
      }
      setContatoForm(emptyContatoForm());
      setEditingContatoId(null);
      setShowContatoForm(false);
      loadContatos(unidadeId);
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setContatoSaving(false);
    }
  };

  const handleRemoveContato = (c: Contato) => {
    if (!contatosModal.unidadeId) return;
    const unidadeId = contatosModal.unidadeId;
    askConfirm({
      title: "Excluir contato",
      message: `Excluir o contato "${c.nomeContato}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/gestao-cobranca/unidades/${unidadeId}/contatos/${c.id}`);
            showToast("success", "Contato excluído com sucesso!");
            loadContatos(unidadeId);
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // ─── Aba Tarefas ──────────────────────────────────────────────────────
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [tarefasLoading, setTarefasLoading] = useState(false);
  const [showNovaTarefa, setShowNovaTarefa] = useState(false);
  const [tarefaEmEdicaoId, setTarefaEmEdicaoId] = useState<number | null>(null);
  const [novoTitulo, setNovoTitulo] = useState("");
  const [novoPrazo, setNovoPrazo] = useState("");
  const [novoExecutor, setNovoExecutor] = useState("");
  const [novoTipo, setNovoTipo] = useState("");
  const [novaUnidadeId, setNovaUnidadeId] = useState("");
  const [salvandoTarefa, setSalvandoTarefa] = useState(false);
  const [tiposTarefaOpts, setTiposTarefaOpts] = useState<string[]>([]);
  const [selecionadosTarefas, setSelecionadosTarefas] = useState<Set<number>>(new Set());
  const [filtroSituacaoTarefas, setFiltroSituacaoTarefas] = useEstadoNaUrl<"andamento" | "concluidas" | "todas">("situacaoTarefas", "andamento");
  const [filtroTipoTarefas, setFiltroTipoTarefas] = useEstadoNaUrl<string>("tipoTarefas", "");
  const [filtroExecutorTarefas, setFiltroExecutorTarefas] = useEstadoNaUrl<string>("executorTarefas", "");
  const [filtroUnidadeTarefas, setFiltroUnidadeTarefas] = useEstadoNaUrl<string>("unidadeTarefas", "");
  const [filtroPrazoDe, setFiltroPrazoDe] = useEstadoNaUrl<string>("prazoDe", "");
  const [filtroPrazoAte, setFiltroPrazoAte] = useEstadoNaUrl<string>("prazoAte", "");
  const [buscaTarefas, setBuscaTarefas] = useEstadoNaUrl<string>("buscaTarefas", "");

  const loadTarefas = useCallback(() => {
    if (!clienteSelecionado) {
      setTarefas([]);
      return;
    }
    setTarefasLoading(true);
    api
      .get("/v1/gestao-cobranca/tarefas", { params: { clienteId: clienteSelecionado.id } })
      .then((res) => setTarefas(res.data?.data ?? res.data ?? []))
      .catch((err) => showToast("error", getErrorMessage(err)))
      .finally(() => setTarefasLoading(false));
  }, [clienteSelecionado, showToast]);

  useEffect(() => {
    loadTarefas();
  }, [loadTarefas]);

  useEffect(() => {
    api.get("/v1/tabelas/tipos-tarefa")
      .then((res) => {
        const outer = res.data?.data ?? res.data ?? [];
        const lista = Array.isArray(outer) ? outer : [];
        setTiposTarefaOpts(lista.map((x: { descricao?: string }) => x.descricao).filter(Boolean) as string[]);
      })
      .catch(() => {});
  }, []);

  const abrirNovaTarefa = () => {
    setTarefaEmEdicaoId(null);
    setNovoTitulo("");
    setNovoPrazo("");
    setNovoExecutor("");
    setNovoTipo("");
    setNovaUnidadeId("");
    setShowNovaTarefa(true);
  };

  const editarTarefa = (t: Tarefa) => {
    setTarefaEmEdicaoId(t.id);
    setNovoTitulo(t.titulo);
    setNovoPrazo(t.prazo ?? "");
    setNovoExecutor(t.executor ?? "");
    setNovoTipo(t.tipo ?? "");
    setNovaUnidadeId(t.unidadeCobrancaId != null ? String(t.unidadeCobrancaId) : "");
    setShowNovaTarefa(true);
  };

  const salvarTarefa = async () => {
    if (!clienteSelecionado) return;
    if (!novoTitulo.trim()) {
      showToast("error", "Informe a observação da tarefa.");
      return;
    }
    setSalvandoTarefa(true);
    try {
      const payload = {
        clienteId: clienteSelecionado.id,
        titulo: novoTitulo.trim(),
        prazo: novoPrazo || null,
        executor: novoExecutor || null,
        tipo: novoTipo || null,
        unidadeCobrancaId: novaUnidadeId ? Number(novaUnidadeId) : null,
      };
      if (tarefaEmEdicaoId != null) {
        await api.put(`/v1/gestao-cobranca/tarefas/${tarefaEmEdicaoId}`, payload);
        showToast("success", "Tarefa atualizada com sucesso!");
      } else {
        await api.post("/v1/gestao-cobranca/tarefas", payload);
        showToast("success", "Tarefa criada com sucesso!");
      }
      setShowNovaTarefa(false);
      setTarefaEmEdicaoId(null);
      loadTarefas();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSalvandoTarefa(false);
    }
  };

  const alternarConclusao = async (t: Tarefa) => {
    try {
      await api.put(`/v1/gestao-cobranca/tarefas/${t.id}`, {
        status: t.status === "concluida" ? "pendente" : "concluida",
      });
      loadTarefas();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };

  const excluirTarefa = (t: Tarefa) => {
    askConfirm({
      title: "Excluir tarefa",
      message: `Excluir a tarefa "${t.titulo}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/gestao-cobranca/tarefas/${t.id}`);
            showToast("success", "Tarefa excluída com sucesso!");
            loadTarefas();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const tarefasFiltradas = tarefas.filter((t) => {
    if (filtroSituacaoTarefas === "andamento" && t.status === "concluida") return false;
    if (filtroSituacaoTarefas === "concluidas" && t.status !== "concluida") return false;
    if (filtroTipoTarefas && t.tipo !== filtroTipoTarefas) return false;
    if (filtroExecutorTarefas && t.executor !== filtroExecutorTarefas) return false;
    if (filtroUnidadeTarefas && String(t.unidadeCobrancaId ?? "") !== filtroUnidadeTarefas) return false;
    if (filtroPrazoDe && (!t.prazo || t.prazo < filtroPrazoDe)) return false;
    if (filtroPrazoAte && (!t.prazo || t.prazo > filtroPrazoAte)) return false;
    if (buscaTarefas.trim()) {
      const q = buscaTarefas.trim().toLowerCase();
      if (
        !t.titulo.toLowerCase().includes(q) &&
        !(t.executor ?? "").toLowerCase().includes(q) &&
        !(t.unidade ?? "").toLowerCase().includes(q)
      ) return false;
    }
    return true;
  });

  const limparFiltrosTarefas = () => {
    setFiltroSituacaoTarefas("andamento");
    setFiltroTipoTarefas("");
    setFiltroExecutorTarefas("");
    setFiltroUnidadeTarefas("");
    setFiltroPrazoDe("");
    setFiltroPrazoAte("");
    setBuscaTarefas("");
  };

  const alternarSelecaoTarefa = (id: number) => {
    setSelecionadosTarefas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const marcarTodasTarefas = () => {
    setSelecionadosTarefas(new Set(tarefasFiltradas.map((t) => t.id)));
  };

  const excluirTarefasPorIds = (ids: number[]) => {
    if (ids.length === 0) { showToast("error", "Nenhuma tarefa marcada."); return; }
    askConfirm({
      title: "Excluir tarefas",
      message: `Excluir ${ids.length} tarefa(s)?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.post("/v1/gestao-cobranca/tarefas/excluir-lote", { ids });
            showToast("success", "Tarefas excluídas com sucesso!");
            setSelecionadosTarefas(new Set());
            loadTarefas();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const excluirTarefasMarcadas = () => excluirTarefasPorIds(Array.from(selecionadosTarefas));
  const excluirTodasTarefas = () => excluirTarefasPorIds(tarefasFiltradas.map((t) => t.id));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Registros de Cobrança</h1>
      </div>

      <div className={tabBarCls}>
        {TABS.map((tab) => (
          <button key={tab} className={tab === activeTab ? tabActiveCls : tabCls} onClick={() => setActiveTab(tab)}>
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Clientes" && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Buscar por nome, CPF/CNPJ ou cidade..."
              value={buscaCliente}
              onChange={(e) => setBuscaCliente(e.target.value)}
              className={searchInputCls}
            />
            {buscaCliente && (
              <button aria-label="Limpar" onClick={() => setBuscaCliente("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className={tableCardCls}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-700">
                  <tr>
                    <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Cliente</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="cpfCnpj" className={thCls}>CPF/CNPJ</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="cidade" className={thCls}>Cidade/UF</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="telefone" className={thCls}>Telefone</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="celular" className={thCls}>Celular</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="email" className={thCls}>Email</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="totalUnidades" className={thCls}>Unidades</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>ID</ThOrdenavel>
                    <th className={thAcoesCls}>Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {clientesLoading ? (
                    <tr>
                      <td colSpan={9} className="text-center py-8">
                        <Loader2 size={22} className="animate-spin text-gray-400 mx-auto" />
                      </td>
                    </tr>
                  ) : clientesFiltrados.length === 0 ? (
                    <ListaVazia comoLinha colunas={9} titulo={`Nenhum cliente vinculado ao grupo "Cobrança"`} />
                  ) : (
                    ordem.itens.map((c) => (
                      <tr key={c.id} className={trRowCls}>
                        <td className={tdCls + " font-medium text-gray-800 dark:text-white"}>{c.nome}</td>
                        <td className={tdCls}>{c.cpfCnpj || "—"}</td>
                        <td className={tdCls}>{c.cidade ? `${c.cidade}${c.uf ? "/" + c.uf : ""}` : "—"}</td>
                        <td className={tdCls}>{c.telefone || "—"}</td>
                        <td className={tdCls}>{c.celular || "—"}</td>
                        <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[220px] break-all whitespace-normal">{c.email || "—"}</td>
                        <td className={tdCls}>{c.totalUnidades}</td>
                        <td className={tdIdCls}><IdBadge id={c.id} /></td>
                        <td className={tdAcoesCls}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              className={iconBtnCls}
                              title={clienteSelecionado?.id === c.id ? "Selecionado" : "Selecionar"}
                              onClick={() => selecionarCliente(c)}
                            >
                              {clienteSelecionado?.id === c.id ? (
                                <CheckCircle2 size={15} className="text-brand-600" />
                              ) : (
                                <Circle size={15} />
                              )}
                            </button>
                            <button className={iconBtnCls} title="Ver dados" onClick={() => setVerDadosPessoaId(c.id)}>
                              <Eye size={15} />
                            </button>
                            <button className={iconBtnCls} title="Distribuir Tarefas" onClick={() => distribuirTarefas(c)}>
                              <ListChecks size={15} />
                            </button>
                            <button className={iconBtnCls} title="Abrir conversa pelo WhatsApp" onClick={() => abrirWhatsapp(c)}>
                              <MessageSquareMore size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === "Cobrança" && (
        !clienteSelecionado ? (
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-10 text-center text-gray-400">
            Selecione um cliente na aba "Clientes" para ver as cobranças.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-lg font-bold text-brand-600 dark:text-brand-400">
                Cobranças do cliente: {clienteSelecionado.nome}
              </p>
              {pode.canCreate && <button className={btnPrimaryCls} onClick={() => abrirNovaCobranca()}>
                <Plus size={16} /> Nova Cobrança
              </button>}
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
              <div className="flex flex-wrap" style={{ columnGap: 48, rowGap: 16 }}>
                <div>
                  <label className={`${labelCls} block mb-2`}>Prazo</label>
                  <div className="flex flex-wrap gap-3">
                    {PRAZO_OPCOES.map((o) => (
                      <label key={o.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                        <input
                          type="radio"
                          name="prazo"
                          value={o.value}
                          checked={filtroPrazo === o.value}
                          onChange={() => setFiltroPrazo(o.value)}
                          className="accent-blue-600"
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className={`${labelCls} block mb-2`}>Status</label>
                  <div className="flex flex-wrap gap-3">
                    {STATUS_OPCOES.map((o) => (
                      <label key={o.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                        <input
                          type="radio"
                          name="status"
                          value={o.value}
                          checked={filtroStatus === o.value}
                          onChange={() => setFiltroStatus(o.value)}
                          className="accent-blue-600"
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-6">
                <div>
                  <label htmlFor="registros-cobranca-negociacao" className={labelCls}>Negociação</label>
                  <select id="registros-cobranca-negociacao" className={selectCls} style={{ width: 220 }} value={filtroNegociacao} onChange={(e) => setFiltroNegociacao(e.target.value)}>
                    <option value="">-- Selecione --</option>
                    {NEGOCIACAO_OPCOES.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="registros-cobranca-tipo-de-cobranca" className={labelCls}>Tipo de Cobrança</label>
                  <select id="registros-cobranca-tipo-de-cobranca" className={selectCls} style={{ width: 220 }} value={filtroTipoCobranca} onChange={(e) => setFiltroTipoCobranca(e.target.value)}>
                    <option value="">-- Selecione --</option>
                    {TIPO_COBRANCA_OPCOES.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Buscar por unidade ou proprietário..."
                value={buscaCobranca}
                onChange={(e) => setBuscaCobranca(e.target.value)}
                className={searchInputCls}
              />
              {buscaCobranca && (
                <button aria-label="Limpar" onClick={() => setBuscaCobranca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className={tableCardCls}>

              <div className="overflow-x-auto">
                <table className="w-full text-sm" style={{ tableLayout: "fixed" }}>
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <ThOrdenavel ordem={ordemCobranca} campo="unidade" className={thCls} style={{ width: 90, whiteSpace: "normal" }}>Unidade</ThOrdenavel>
                      {/* Proprietário fica sem largura fixa de propósito: é ela quem
                          absorve o espaço sobrando em telas largas (mostrando o nome
                          completo), em vez das outras colunas esticarem à toa. */}
                      <ThOrdenavel ordem={ordemCobranca} campo="proprietario" className={thCls} style={{ whiteSpace: "normal" }}>Proprietário</ThOrdenavel>
                      <ThOrdenavel ordem={ordemCobranca} campo="dataVencimento" className={thCls} style={{ width: 90, whiteSpace: "normal" }}>Data</ThOrdenavel>
                      <ThOrdenavel ordem={ordemCobranca} campo="dias" className={thCls} style={{ width: 50, whiteSpace: "normal" }}>Dias</ThOrdenavel>
                      <ThOrdenavel ordem={ordemCobranca} campo="valorTotal" className={thCls} style={{ width: 135, whiteSpace: "normal" }}>Valor Total</ThOrdenavel>
                      <ThOrdenavel ordem={ordemCobranca} campo="inadimplencias" className={thCls} style={{ width: 70 }}>Inadim<br />plências</ThOrdenavel>
                      <ThOrdenavel ordem={ordemCobranca} campo="ultimoContato" className={thCls} style={{ width: 150, whiteSpace: "normal" }}>Último contato</ThOrdenavel>
                      <ThOrdenavel ordem={ordemCobranca} campo="negociacao" className={thCls} style={{ width: 150, whiteSpace: "normal" }}>Negociação</ThOrdenavel>
                      <ThOrdenavel ordem={ordemCobranca} campo="situacao" className={thCls} style={{ width: 96, whiteSpace: "normal" }}>Situação</ThOrdenavel>
                      <ThOrdenavel ordem={ordemCobranca} campo="tipoCobranca" className={thCls} style={{ width: 102, whiteSpace: "normal" }}>Tipo de Cobrança</ThOrdenavel>
                      <th className={thAcoesCls} style={{ width: 170, whiteSpace: "normal" }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {cobrancasLoading ? (
                      <tr>
                        <td colSpan={11} className="text-center py-8">
                          <Loader2 size={22} className="animate-spin text-gray-400 mx-auto" />
                        </td>
                      </tr>
                    ) : cobrancasFiltradas.length === 0 ? (
                      <ListaVazia comoLinha colunas={11} titulo="Nenhuma cobrança encontrada" />
                    ) : (
                      cobrancasPaginadas.map((c) => (
                        <tr key={c.id} className={trRowCls}>
                          <td className={tdCls} style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{c.unidade ?? "—"}</td>
                          <td className={tdCls} style={{ overflow: "hidden", textOverflow: "ellipsis" }} title={c.proprietario ?? ""}>{c.proprietario ?? "—"}</td>
                          <td className={tdCls}>{fmtDate(c.dataVencimento)}</td>
                          <td className={tdCls}>{c.dias}</td>
                          <td className={tdCls} style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{fmtMoney(c.valorTotal)}</td>
                          <td className={tdCls}>{c.inadimplencias}</td>
                          <td
                            className={tdCls}
                            style={{ overflow: "hidden", textOverflow: "ellipsis", maxWidth: 200 }}
                            title={c.ultimoContatoDetalhamento ?? ""}
                          >
                            {c.ultimoContatoDetalhamento ?? "—"}
                          </td>
                          <td className={tdCls} style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{negociacaoLabel(c.negociacao, c.debitosComAcordo)}</td>
                          <td className={tdCls} style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{situacaoBadge(c.situacao)}</td>
                          <td className={tdCls} style={{ overflow: "hidden", textOverflow: "ellipsis" }} title={tipoCobrancaLabel(c.tipoCobranca)}>{tipoCobrancaLabel(c.tipoCobranca)}</td>
                          <td className={tdAcoesCls}>
                            <div className="flex flex-wrap items-center justify-center gap-1" style={{ width: 138, margin: "0 auto" }}>
                              <button className={iconBtnCls} title="Editar" onClick={() => setDetalheCobranca(c)}>
                                <Pencil size={15} />
                              </button>
                              {pode.canCreate && <button className={iconBtnCls} title="Nova Cobrança" onClick={() => abrirNovaCobranca(c.unidadeCobrancaId)}>
                                <Plus size={15} />
                              </button>}
                              <button className={iconBtnCls} title="Encerrar cobrança" onClick={() => encerrarCobranca(c)}>
                                <Ban size={15} />
                              </button>
                              <button className={iconBtnCls} title="Distribuir tarefas" onClick={() => distribuirTarefas(clienteSelecionado)}>
                                <ListChecks size={15} />
                              </button>
                              <button className={iconBtnCls} title="Lista de Contatos" onClick={() => handleListaContatos(c)}>
                                <Users size={15} />
                              </button>
                              <button className={iconBtnCls} title="Abrir conversa pelo WhatsApp" onClick={() => abrirWhatsapp(c)}>
                                <MessageSquareMore size={15} />
                              </button>
                              <button className={iconBtnCls} title="Mudar Tipo de Cobrança" onClick={() => abrirMudarStatus(c)}>
                                <Scale size={15} />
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
                page={cobrancaPage}
                totalPages={cobrancaTotalPages}
                total={cobrancaTotal}
                pageSize={cobrancaPageSize}
                onPageChange={setCobrancaPage}
              />
            </div>
          </div>
        )
      )}

      {activeTab === "Tarefas" && (
        !clienteSelecionado ? (
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-10 text-center text-gray-400">
            Selecione um cliente na aba "Clientes" para ver e criar tarefas.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-lg font-bold text-brand-600 dark:text-brand-400">
                Tarefas Distribuídas: {clienteSelecionado.nome}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button className={btnSecondaryCls} onClick={marcarTodasTarefas}>Marcar Todas</button>
                {pode.canDelete && <button className={btnSecondaryCls} onClick={excluirTarefasMarcadas}>
                  <Trash2 size={14} /> Excluir Marcadas
                </button>}
                {pode.canDelete && <button className={btnSecondaryCls} onClick={excluirTodasTarefas}>
                  <Trash2 size={14} /> Excluir Todas
                </button>}
                <button className={btnSecondaryCls} onClick={limparFiltrosTarefas}>
                  <Eraser size={15} /> Apagar Filtros
                </button>
                {pode.canCreate && <button className={btnPrimaryCls} onClick={abrirNovaTarefa}>
                  <Plus size={16} /> Nova
                </button>}
              </div>
            </div>

            {showNovaTarefa && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="registros-cobranca-observacao" className={labelCls}>Observação</label>
                    <input id="registros-cobranca-observacao"
                      type="text"
                      className={inputCls}
                      placeholder="Ex: Ligar cobrando unidade B-0102"
                      value={novoTitulo}
                      onChange={(e) => setNovoTitulo(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="registros-cobranca-tipo-de-tarefa" className={labelCls}>Tipo de tarefa</label>
                    <ComCadastroRapido tipo="tipos-tarefa" nomeItem="tipo de tarefa" aoCriar={(i) => { setTiposTarefaOpts((l) => comTextoNovo(l, i.descricao)); setNovoTipo(i.descricao); }}>
                      <select id="registros-cobranca-tipo-de-tarefa" className={selectCls} value={novoTipo} onChange={(e) => setNovoTipo(e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {tiposTarefaOpts.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </ComCadastroRapido>
                  </div>
                  <div>
                    <label htmlFor="registros-cobranca-executor" className={labelCls}>Executor</label>
                    <select id="registros-cobranca-executor" className={selectCls} value={novoExecutor} onChange={(e) => setNovoExecutor(e.target.value)}>
                      <option value="">-- Selecione --</option>
                      {usuariosOpts.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="registros-cobranca-unidade" className={labelCls}>Unidade</label>
                    <select id="registros-cobranca-unidade" className={selectCls} value={novaUnidadeId} onChange={(e) => setNovaUnidadeId(e.target.value)}>
                      <option value="">-- Selecione --</option>
                      {unidadesCliente.map((u) => (
                        <option key={u.id} value={u.id}>{u.identificacaoUnidade}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div>
                    <label htmlFor="registros-cobranca-prazo-final" className={labelCls}>Prazo Final</label>
                    <DateInput id="registros-cobranca-prazo-final" value={novoPrazo} onChange={(e) => setNovoPrazo(e.target.value)} />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button className={btnSecondaryCls} onClick={() => { setShowNovaTarefa(false); setTarefaEmEdicaoId(null); }}>
                    Cancelar
                  </button>
                  {(pode.canCreate || pode.canEdit) && <button className={btnPrimaryCls} onClick={salvarTarefa} disabled={salvandoTarefa}>
                    {salvandoTarefa && <Loader2 size={15} className="animate-spin" />} Gravar Tarefa
                  </button>}
                </div>
              </div>
            )}

            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
              <div className="flex flex-wrap" style={{ columnGap: 32, rowGap: 16 }}>
                <div>
                  <label className={`${labelCls} block mb-2`}>Prazo Final entre</label>
                  <div className="flex items-center gap-2">
                    <DateInput value={filtroPrazoDe} onChange={(e) => setFiltroPrazoDe(e.target.value)} />
                    <span className="text-xs text-gray-400">e</span>
                    <DateInput value={filtroPrazoAte} onChange={(e) => setFiltroPrazoAte(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label htmlFor="registros-cobranca-tipo-de-tarefa-2" className={`${labelCls} block mb-2`}>Tipo de tarefa</label>
                  <select id="registros-cobranca-tipo-de-tarefa-2" className={selectCls} value={filtroTipoTarefas} onChange={(e) => setFiltroTipoTarefas(e.target.value)}>
                    <option value="">-- Selecione --</option>
                    {tiposTarefaOpts.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="registros-cobranca-executor-2" className={`${labelCls} block mb-2`}>Executor</label>
                  <select id="registros-cobranca-executor-2" className={selectCls} value={filtroExecutorTarefas} onChange={(e) => setFiltroExecutorTarefas(e.target.value)}>
                    <option value="">-- Selecione --</option>
                    {usuariosOpts.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="registros-cobranca-unidade-2" className={`${labelCls} block mb-2`}>Unidade</label>
                  <select id="registros-cobranca-unidade-2" className={selectCls} value={filtroUnidadeTarefas} onChange={(e) => setFiltroUnidadeTarefas(e.target.value)}>
                    <option value="">-- Selecione --</option>
                    {unidadesCliente.map((u) => (
                      <option key={u.id} value={u.id}>{u.identificacaoUnidade}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={`${labelCls} block mb-2`}>Situação</label>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { value: "andamento", label: "Em andamento" },
                      { value: "concluidas", label: "Concluídas" },
                      { value: "todas", label: "Todas" },
                    ].map((o) => (
                      <label key={o.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                        <input
                          type="radio"
                          name="situacaoTarefasGeral"
                          value={o.value}
                          checked={filtroSituacaoTarefas === o.value}
                          onChange={() => setFiltroSituacaoTarefas(o.value as typeof filtroSituacaoTarefas)}
                          className="accent-blue-600"
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Buscar tarefa..."
                  value={buscaTarefas}
                  onChange={(e) => setBuscaTarefas(e.target.value)}
                  className={searchInputCls}
                />
                {buscaTarefas && (
                  <button aria-label="Limpar" onClick={() => setBuscaTarefas("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className={tableCardCls}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className={thCls}>Prazo Final</th>
                      <th className={thCls}>Tipo</th>
                      <th className={thCls}>Observação</th>
                      <th className={thCls}>Executor</th>
                      <th className={thCls}>Conclusão</th>
                      <th className={thCls}>Unidade</th>
                      <th className={thIdCls}>Id</th>
                      <th className={thAcoesCls}>Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {tarefasLoading ? (
                      <tr>
                        <td colSpan={8} className="text-center py-8">
                          <Loader2 size={22} className="animate-spin text-gray-400 mx-auto" />
                        </td>
                      </tr>
                    ) : tarefasFiltradas.length === 0 ? (
                      <ListaVazia comoLinha colunas={8} titulo="Nenhuma tarefa cadastrada para este cliente" />
                    ) : (
                      tarefasFiltradas.map((t) => (
                        <tr key={t.id} className={trRowCls}>
                          <td className={tdCls}>{fmtDate(t.prazo)}</td>
                          <td className={tdCls}>{t.tipo || "—"}</td>
                          <td className={tdCls + (t.status === "concluida" ? " line-through text-gray-400" : " text-gray-800 dark:text-white font-medium")}>
                            {t.titulo}
                          </td>
                          <td className={tdCls}>{t.executor || "—"}</td>
                          <td className={tdCls}>{fmtDate(t.dataConclusao)}</td>
                          <td className={tdCls}>{t.unidade || "—"}</td>
                          <td className={tdIdCls}><IdBadge id={t.id} /></td>
                          <td className={tdAcoesCls}>
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="checkbox"
                                className="accent-blue-600 w-4 h-4"
                                checked={selecionadosTarefas.has(t.id)}
                                onChange={() => alternarSelecaoTarefa(t.id)}
                              />
                              <button className={iconBtnCls} title="Editar" onClick={() => editarTarefa(t)}>
                                <Pencil size={15} />
                              </button>
                              <button title={t.status === "concluida" ? "Reabrir" : "Marcar como concluída"} onClick={() => alternarConclusao(t)} className={iconBtnCls}>
                                {t.status === "concluida" ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                              </button>
                              {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => excluirTarefa(t)}>
                                <Trash2 size={15} />
                              </button>}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}

      {verDadosPessoaId != null && (
        <NovaPessoaModal
          open={verDadosPessoaId != null}
          onClose={() => setVerDadosPessoaId(null)}
          onSaved={() => {
            setVerDadosPessoaId(null);
            loadClientes();
          }}
          pessoaId={verDadosPessoaId}
        />
      )}

      {distribuirCliente && (
        <Janela aoFechar={fecharDistribuirModal} className={modalOverlayCls}>
          <div className={modalBoxCls} style={{ width: "min(96vw, 900px)", maxWidth: "900px" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Distribuir Tarefas — {distribuirCliente.nome}</h2>
              <button aria-label="Fechar" onClick={fecharDistribuirModal} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div>
                <label htmlFor="registros-cobranca-fluxo-de-tarefas" className={labelCls}>Fluxo de Tarefas</label>
                <select id="registros-cobranca-fluxo-de-tarefas"
                  className={selectCls}
                  value={fluxoSelecionadoId ?? ""}
                  disabled={fluxosLoading}
                  onChange={(e) => selecionarFluxo(Number(e.target.value))}
                >
                  <option value="">{fluxosLoading ? "Carregando..." : "-- Selecione um fluxo --"}</option>
                  {fluxos.map((f) => (
                    <option key={f.id} value={f.id}>{f.titulo || `Fluxo #${f.id}`}</option>
                  ))}
                </select>
              </div>

              {carregandoFluxo ? (
                <div className="text-center py-8">
                  <Loader2 size={22} className="animate-spin text-gray-400 mx-auto" />
                </div>
              ) : fluxoSelecionadoId != null && linhasDistribuicao.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">Este fluxo não tem tarefas cadastradas.</p>
              ) : linhasDistribuicao.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Tarefa</th>
                        <th className={thCls}>Executor</th>
                        <th className={thCls}>Prazo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {linhasDistribuicao.map((l) => (
                        <tr key={l.localId} className={trRowCls}>
                          <td className={tdCls + " text-gray-800 dark:text-white font-medium"}>{l.titulo}</td>
                          <td className={tdCls}>
                            <select
                              className={selectCls}
                              value={l.executor}
                              onChange={(e) => atualizarLinhaDistribuicao(l.localId, "executor", e.target.value)}
                            >
                              <option value="">-- Selecione --</option>
                              {usuariosOpts.map((u) => (
                                <option key={u} value={u}>{u}</option>
                              ))}
                            </select>
                          </td>
                          <td className={tdCls}>
                            <DateInput
                              value={l.prazo}
                              onChange={(e) => atualizarLinhaDistribuicao(l.localId, "prazo", e.target.value)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={fecharDistribuirModal}>
                Cancelar
              </button>
              <button
                className={btnPrimaryCls}
                onClick={confirmarDistribuicao}
                disabled={distribuindo || linhasDistribuicao.length === 0}
              >
                {distribuindo && <Loader2 size={15} className="animate-spin" />} Distribuir Tarefas
              </button>
            </div>
          </div>
        </Janela>
      )}

      {cobrancaModalOpen && (
        <Janela aoFechar={fecharCobrancaModal} className={modalOverlayCls}>
          <div className={modalBoxCls} style={{ width: "min(96vw, 640px)", maxWidth: "640px" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Nova Cobrança</h2>
              <button aria-label="Fechar" onClick={fecharCobrancaModal} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-3 max-h-[75vh] overflow-y-auto">
              <div>
                <label htmlFor="registros-cobranca-unidade-3" className={labelCls}>Unidade</label>
                <select id="registros-cobranca-unidade-3"
                  className={selectCls}
                  value={cobrancaForm.unidadeCobrancaId}
                  onChange={(e) => setCobrancaForm({ ...cobrancaForm, unidadeCobrancaId: e.target.value ? Number(e.target.value) : "" })}
                >
                  <option value="">-- Selecione --</option>
                  {unidadesCliente.map((u) => (
                    <option key={u.id} value={u.id}>{u.identificacaoUnidade}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="registros-cobranca-vencimento" className={labelCls}>Vencimento</label>
                  <DateInput id="registros-cobranca-vencimento" value={cobrancaForm.vencimento} onChange={(e) => setCobrancaForm({ ...cobrancaForm, vencimento: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="registros-cobranca-competencia" className={labelCls}>Competência</label>
                  <input id="registros-cobranca-competencia"
                    type="text"
                    className={inputCls}
                    placeholder="mm/aaaa"
                    value={cobrancaForm.competencia}
                    onChange={(e) => setCobrancaForm({ ...cobrancaForm, competencia: maskCompetencia(e.target.value) })}
                  />
                </div>
                <div>
                  <label htmlFor="registros-cobranca-valor" className={labelCls}>Valor</label>
                  <input id="registros-cobranca-valor"
                    type="text"
                    inputMode="decimal"
                    className={inputCls}
                    placeholder="R$ 0,00"
                    value={cobrancaForm.valor}
                    onChange={(e) => setCobrancaForm({ ...cobrancaForm, valor: maskCurrency(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="registros-cobranca-observacao-2" className={labelCls}>Observação</label>
                <textarea id="registros-cobranca-observacao-2"
                  className={textareaCls}
                  placeholder="Observações sobre a cobrança"
                  value={cobrancaForm.observacoes}
                  onChange={(e) => setCobrancaForm({ ...cobrancaForm, observacoes: e.target.value })}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={fecharCobrancaModal}>
                Cancelar
              </button>
              {(pode.canCreate || pode.canEdit) && <button className={btnPrimaryCls} onClick={salvarCobranca} disabled={savingCobranca}>
                {savingCobranca && <Loader2 size={15} className="animate-spin" />} Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {detalheCobranca && (
        <DetalheCobrancaModal
          cobranca={detalheCobranca}
          clienteNome={clienteSelecionado?.nome ?? null}
          onClose={() => setDetalheCobranca(null)}
          onSaved={loadCobrancas}
          showToast={showToast}
          askConfirm={askConfirm}
          closeDialog={closeDialog}
        />
      )}

      {tipoCobrancaModalCobranca && (
        <Janela aoFechar={() => setTipoCobrancaModalCobranca(null)} className={modalOverlayCls}>
          <div className={modalBoxCls} style={{ width: "min(96vw, 420px)", maxWidth: "420px" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Mudar Tipo de Cobrança — {tipoCobrancaModalCobranca.unidade}</h2>
              <button aria-label="Fechar" onClick={() => setTipoCobrancaModalCobranca(null)} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <div>
                <label htmlFor="registros-cobranca-tipo-de-cobranca-2" className={labelCls}>Tipo de Cobrança</label>
                <select id="registros-cobranca-tipo-de-cobranca-2" className={selectCls} value={novoTipoCobrancaModal} onChange={(e) => setNovoTipoCobrancaModal(e.target.value)}>
                  <option value="">-- Selecione --</option>
                  {TIPO_COBRANCA_OPCOES.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              {novoTipoCobrancaModal === "judicial" && (
                <div>
                  <label htmlFor="registros-cobranca-n-processo" className={labelCls}>Nº Processo</label>
                  <input id="registros-cobranca-n-processo"
                    type="text"
                    className={inputCls}
                    value={novoNumeroProcessoModal}
                    onChange={(e) => setNovoNumeroProcessoModal(e.target.value)}
                    placeholder="Número do processo"
                  />
                </div>
              )}
            </div>
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setTipoCobrancaModalCobranca(null)}>
                Cancelar
              </button>
              {pode.canEdit && <button className={btnPrimaryCls} onClick={salvarMudarStatus} disabled={savingStatus}>
                {savingStatus && <Loader2 size={15} className="animate-spin" />} Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {contatosModal.open && (
        <Janela aoFechar={closeContatosModal} className={modalOverlayCls}>
          <div className={modalBoxCls} style={{ width: "min(96vw, 1000px)", maxWidth: "1000px" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Lista de Contatos - {contatosModal.unidadeNome}</h2>
              <button aria-label="Fechar" onClick={closeContatosModal} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Contatos cadastrados</p>
                {pode.canEdit && <button onClick={openNovoContatoForm} className={btnPrimaryCls}>
                  <Plus size={16} /> Novo Contato
                </button>}
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className={thCls}>Nome do Contato</th>
                      <th className={thCls}>CPF</th>
                      <th className={thCls}>Celular</th>
                      <th className={thCls}>Telefone</th>
                      <th className={thCls}>Email</th>
                      <th className={thCls}>Tipo</th>
                      <th className={thIdCls}>ID</th>
                      <th className={thAcoesCls}>Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {contatosLoading ? (
                      <tr>
                        <td colSpan={8} className="text-center py-6">
                          <Loader2 className="animate-spin text-gray-400 mx-auto" size={22} />
                        </td>
                      </tr>
                    ) : contatos.length === 0 ? (
                      <ListaVazia comoLinha compacto colunas={8} titulo="Nenhum contato cadastrado" />
                    ) : (
                      contatos.map((c) => (
                        <tr key={c.id} className={trRowCls}>
                          <td className={tdCls + " font-medium text-gray-800 dark:text-white max-w-[150px] break-words whitespace-normal"}>{c.nomeContato}</td>
                          <td className={tdCls}>{c.cpf || "—"}</td>
                          <td className={tdCls}>{c.celular || "—"}</td>
                          <td className={tdCls}>{c.telefone || "—"}</td>
                          <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[220px] break-all whitespace-normal">{c.email || "—"}</td>
                          <td className={tdCls}>{c.tipoContato || "—"}</td>
                          <td className={tdIdCls}><IdBadge id={c.id} /></td>
                          <td className={tdAcoesCls}>
                            <div className="flex items-center justify-center gap-1">
                              <button onClick={() => handleEditContato(c)} className={iconBtnCls} title="Editar contato">
                                <Pencil size={13} />
                              </button>
                              {pode.canEdit && <button onClick={() => handleRemoveContato(c)} className={iconBtnCls} title="Excluir contato">
                                <Trash2 size={13} />
                              </button>}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={closeContatosModal}>
                Fechar
              </button>
            </div>
          </div>
        </Janela>
      )}

      {showContatoForm && contatosModal.unidadeId != null && (
        <Janela aoFechar={handleCancelEditContato} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className={modalBoxCls} style={{ width: "min(96vw, 820px)", maxWidth: "820px" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingContatoId == null ? "Novo Contato" : `Editando: ${contatoForm.nomeContato}`}</h2>
              <button aria-label="Fechar" onClick={handleCancelEditContato} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveContato} className="p-6 space-y-3 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-6">
                  <label htmlFor="registros-cobranca-nome-do-contato" className={labelCls}>Nome do Contato</label>
                  <input id="registros-cobranca-nome-do-contato"
                    type="text"
                    className={inputCls}
                    placeholder="Nome do contato"
                    value={contatoForm.nomeContato}
                    onChange={(e) => setContatoForm({ ...contatoForm, nomeContato: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="registros-cobranca-cpf" className={labelCls}>CPF</label>
                  <input id="registros-cobranca-cpf"
                    type="text"
                    className={inputCls}
                    placeholder="000.000.000-00"
                    value={contatoForm.cpf}
                    onChange={(e) => setContatoForm({ ...contatoForm, cpf: maskCpf(e.target.value) })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="registros-cobranca-tipo-de-contato" className={labelCls}>Tipo de Contato</label>
                  <select id="registros-cobranca-tipo-de-contato"
                    className={selectCls}
                    value={contatoForm.tipoContato}
                    onChange={(e) => setContatoForm({ ...contatoForm, tipoContato: e.target.value })}
                  >
                    <option value="">-- Selecione --</option>
                    {TIPOS_CONTATO_UNIDADE.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-2">
                  <label htmlFor="registros-cobranca-cep" className={labelCls}>
                    CEP {cepContatoLoading && <span className="text-brand-500 normal-case text-3xs">buscando...</span>}
                  </label>
                  <input id="registros-cobranca-cep"
                    type="text"
                    className={inputCls}
                    placeholder="00000-000"
                    value={contatoForm.cep}
                    onChange={(e) => setContatoForm({ ...contatoForm, cep: maskCep(e.target.value) })}
                    onBlur={(e) => buscarCepContato(e.target.value)}
                  />
                </div>
                <div className="col-span-7">
                  <label htmlFor="registros-cobranca-endereco" className={labelCls}>Endereço</label>
                  <input id="registros-cobranca-endereco"
                    type="text"
                    className={inputCls}
                    placeholder="Rua, Avenida..."
                    value={contatoForm.endereco}
                    onChange={(e) => setContatoForm({ ...contatoForm, endereco: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="registros-cobranca-numero" className={labelCls}>Número</label>
                  <input id="registros-cobranca-numero"
                    type="text"
                    className={inputCls}
                    value={contatoForm.numero}
                    onChange={(e) => setContatoForm({ ...contatoForm, numero: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-4">
                  <label htmlFor="registros-cobranca-complemento" className={labelCls}>Complemento</label>
                  <input id="registros-cobranca-complemento"
                    type="text"
                    className={inputCls}
                    placeholder="Apto, Sala..."
                    value={contatoForm.complemento}
                    onChange={(e) => setContatoForm({ ...contatoForm, complemento: e.target.value })}
                  />
                </div>
                <div className="col-span-4">
                  <label htmlFor="registros-cobranca-bairro" className={labelCls}>Bairro</label>
                  <input id="registros-cobranca-bairro"
                    type="text"
                    className={inputCls}
                    value={contatoForm.bairro}
                    onChange={(e) => setContatoForm({ ...contatoForm, bairro: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="registros-cobranca-cidade" className={labelCls}>Cidade</label>
                  <input id="registros-cobranca-cidade"
                    type="text"
                    className={inputCls}
                    value={contatoForm.cidade}
                    onChange={(e) => setContatoForm({ ...contatoForm, cidade: e.target.value })}
                  />
                </div>
                <div className="col-span-1">
                  <label htmlFor="registros-cobranca-uf" className={labelCls}>UF</label>
                  <select id="registros-cobranca-uf"
                    className={selectCls}
                    value={contatoForm.uf}
                    onChange={(e) => setContatoForm({ ...contatoForm, uf: e.target.value })}
                  >
                    <option value="">UF</option>
                    {UF_ESTADOS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-6">
                  <label htmlFor="registros-cobranca-email" className={labelCls}>Email</label>
                  <input id="registros-cobranca-email"
                    type="email"
                    className={inputCls}
                    placeholder="email@exemplo.com"
                    value={contatoForm.email}
                    onChange={(e) => setContatoForm({ ...contatoForm, email: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="registros-cobranca-telefone" className={labelCls}>Telefone</label>
                  <input id="registros-cobranca-telefone"
                    type="text"
                    className={inputCls}
                    placeholder="(00) 0000-0000"
                    value={contatoForm.telefone}
                    onChange={(e) => setContatoForm({ ...contatoForm, telefone: maskPhone(e.target.value) })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="registros-cobranca-celular" className={labelCls}>Celular</label>
                  <input id="registros-cobranca-celular"
                    type="text"
                    className={inputCls}
                    placeholder="(00) 00000-0000"
                    value={contatoForm.celular}
                    onChange={(e) => setContatoForm({ ...contatoForm, celular: maskPhone(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="registros-cobranca-observacoes" className={labelCls}>Observações</label>
                <textarea id="registros-cobranca-observacoes"
                  className={textareaCls}
                  placeholder="Observações sobre o contato"
                  value={contatoForm.observacoes}
                  onChange={(e) => setContatoForm({ ...contatoForm, observacoes: e.target.value })}
                />
              </div>
            </form>

            <div className={modalFooterCls}>
              <button type="button" onClick={handleCancelEditContato} className={btnSecondaryCls}>
                Cancelar
              </button>
              {pode.canEdit && <button type="submit" onClick={handleSaveContato} disabled={contatoSaving || !contatoForm.nomeContato.trim()} className={btnPrimaryCls}>
                {contatoSaving ? <Loader2 size={14} className="animate-spin" /> : editingContatoId == null ? <Plus size={14} /> : <Pencil size={14} />}
                {editingContatoId == null ? "Gravar" : "Atualizar"}
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
