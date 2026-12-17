import { useEffect, useState } from "react";
import { Loader2, X, Plus, Trash2, Pencil, CheckCircle2, Circle, RefreshCw, Handshake, Undo2, Search, Eraser } from "lucide-react";
import {
  inputCls, selectCls, labelCls, textareaCls, iconBtnCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls,
  btnPrimaryCls, btnSecondaryCls, tabActiveCls, tabCls, tabBarCls,
  modalOverlayCls, modalHeaderCls, modalTitleCls, sectionTitleCls,
  maskCurrency, fmtDate, searchInputCls,
} from "../../../styles/form";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { api, getErrorMessage } from "../../../services/api";
import { useAuth } from "../../../hooks/useAuth";
import { formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { usePermission } from "../../../hooks/usePermission";

const parseCurrencyBR = (v: string): number => {
  const d = v.replace(/\D/g, "");
  return d ? parseInt(d, 10) / 100 : 0;
};

const formatCurrencyBR = (n: number): string => maskCurrency(String(Math.round(n * 100)));

const todayISO = (): string => new Date().toISOString().slice(0, 10);

// Máscara de horário: só dígitos, formata como hh:mm enquanto digita.
const maskHorario = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}:${d.slice(2)}`;
};

// Colunas compactas — usadas só na grade de Itens da cobrança (17 colunas).
// Cabeçalhos quebram linha em vez de forçar rolagem horizontal.
const thItemCls =
  "px-1.5 py-2 text-2xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide text-left align-bottom leading-tight";
const tdItemCls = "px-1.5 py-2 text-xs text-gray-500 dark:text-gray-400";

const DETALHE_TABS = ["Cobrança", "Itens da cobrança", "Parcelas - Principal", "Histórico de contatos", "Tarefas"] as const;
type DetalheTab = (typeof DETALHE_TABS)[number];

export interface CobrancaResumo {
  id: number;
  clienteId: number;
  unidadeCobrancaId: number;
  unidade: string | null;
  proprietario: string | null;
  situacao: string;
  negociacao: string | null;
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

interface ItemCobranca {
  id: number;
  vencimento: string;
  competencia: string | null;
  valor: number | string;
  status: string;
  observacoes: string | null;
  dias: number;
  meses: number;
  principalAtualizado: number;
  percentualJurosMensal: number;
  percentualJurosProrata: number;
  juros: number;
  percentualMulta: number;
  multa: number;
  acrescimos: number;
  dividaTotal: number;
  percentualHonorarios: number;
  honorarios: number;
  valorTotal: number;
  negociacaoId: number | null;
  negociacaoParcelaIds: number[];
}

interface ParcelaCobranca {
  id: number;
  numeroParcela: number | null;
  vencimento: string;
  valor: number | string;
  status: string;
  negociacaoId: number | null;
  dataPagamento: string | null;
  valorPago: number | string | null;
  formaPagamento: string | null;
  observacoes: string | null;
}

interface FluxoTarefaResumoParcela {
  id: number;
  nome: string;
}

interface TarefaVinculadaFluxoParcela {
  tarefa: string | null;
  executor: string | null;
  prazoDesejavel: string | null;
  prazoFinal: string | null;
}

interface HistoricoContato {
  id: number;
  data: string;
  horario: string | null;
  detalhamento: string;
  operador: string | null;
}

interface TarefaCobranca {
  id: number;
  titulo: string;
  descricao: string | null;
  prazo: string | null;
  executor: string | null;
  status: string;
  solicitante: string | null;
  dataConclusao: string | null;
  createdAt: string;
}

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  variant?: "danger" | "warning" | "primary";
  onConfirm: () => void | Promise<unknown>;
}

interface DetalheCobrancaModalProps {
  cobranca: CobrancaResumo;
  clienteNome?: string | null;
  onClose: () => void;
  onSaved: () => void;
  showToast: (type: "success" | "error", msg: string) => void;
  askConfirm: (options: ConfirmOptions) => void;
  closeDialog: () => void;
}

export function DetalheCobrancaModal({
  cobranca, clienteNome, onClose, onSaved, showToast, askConfirm, closeDialog,
}: DetalheCobrancaModalProps) {
  const pode = usePermission("cobranca-registros");
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<DetalheTab>("Cobrança");
  // ─── Aba Cobrança ─────────────────────────────────────────────────────────
  const [form, setForm] = useState({
    dataLancamento: cobranca.dataLancamento ?? todayISO(),
    valorTotalParcelamento: cobranca.valorTotalParcelamento != null ? formatCurrencyBR(Number(cobranca.valorTotalParcelamento)) : "",
    objetoCobranca: cobranca.objetoCobranca ?? "",
    percentualHonorarios: String(cobranca.percentualHonorarios ?? "10"),
    percentualMulta: String(cobranca.percentualMulta ?? "2"),
    percentualJuros: String(cobranca.percentualJuros ?? "1"),
    acrescimos: cobranca.acrescimos && Number(cobranca.acrescimos) > 0 ? formatCurrencyBR(Number(cobranca.acrescimos)) : "",
    observacoes: cobranca.observacoes ?? "",
  });
  const [recalculando, setRecalculando] = useState(false);

  // Se a cobrança ainda não teve o Valor Total (dívida + honorários) salvo,
  // calcula e mostra esse valor assim que a tela abre — sem esperar o
  // usuário clicar em "Recalcular Parcelas". Só preenche o campo em tela;
  // a gravação continua acontecendo apenas ao clicar em "Recalcular Parcelas".
  useEffect(() => {
    if (cobranca.valorTotalParcelamento != null) return;
    (async () => {
      try {
        const res = await api.get(`/v1/gestao-cobranca/registros/itens/${cobranca.id}`);
        const itensAtuais: ItemCobranca[] = res.data?.data ?? res.data ?? [];
        if (itensAtuais.length === 0) return;
        const soma =
          itensAtuais.reduce((s, it) => s + Number(it.valorTotal), 0) + Number(cobranca.acrescimos ?? 0);
        setForm((p) => ({ ...p, valorTotalParcelamento: formatCurrencyBR(soma) }));
      } catch {
        // se falhar, o campo fica em branco e o usuário pode usar "Recalcular Parcelas"
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cobranca.id]);

  const recalcularParcelas = async () => {
    setRecalculando(true);
    try {
      const acrescimos = parseCurrencyBR(form.acrescimos);

      // Salva primeiro os percentuais e acréscimos digitados — se os itens
      // fossem calculados antes desse PUT, o cálculo usaria os percentuais
      // antigos (os que ainda estavam salvos), não os que acabaram de ser
      // alterados na tela.
      await api.put(`/v1/gestao-cobranca/cobrancas/${cobranca.id}`, {
        dataLancamento: form.dataLancamento || todayISO(),
        objetoCobranca: form.objetoCobranca || null,
        percentualHonorarios: parseFloat(form.percentualHonorarios.replace(",", ".")) || 0,
        percentualMulta: parseFloat(form.percentualMulta.replace(",", ".")) || 0,
        percentualJuros: parseFloat(form.percentualJuros.replace(",", ".")) || 0,
        acrescimos,
        observacoes: form.observacoes || null,
      });

      const res = await api.get(`/v1/gestao-cobranca/registros/itens/${cobranca.id}`);
      const itensAtuais: ItemCobranca[] = res.data?.data ?? res.data ?? [];
      const valorTotalParcelamento = itensAtuais.reduce((soma, it) => soma + Number(it.valorTotal), 0) + acrescimos;

      await api.put(`/v1/gestao-cobranca/cobrancas/${cobranca.id}`, { valorTotalParcelamento });

      setForm((p) => ({ ...p, valorTotalParcelamento: formatCurrencyBR(valorTotalParcelamento) }));
      showToast("success", "Parcelas recalculadas e dados salvos com sucesso!");
      onSaved();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setRecalculando(false);
    }
  };

  // ─── Aba Itens da cobrança ────────────────────────────────────────────────
  const [itens, setItens] = useState<ItemCobranca[]>([]);
  const [itensLoading, setItensLoading] = useState(false);

  const loadItens = async () => {
    setItensLoading(true);
    try {
      const res = await api.get(`/v1/gestao-cobranca/registros/itens/${cobranca.id}`);
      setItens(res.data?.data ?? res.data ?? []);
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setItensLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "Itens da cobrança") loadItens();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const excluirItem = (it: ItemCobranca) => {
    askConfirm({
      title: "Remover item",
      message: "Remover este item da cobrança?",
      confirmLabel: "Remover",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/gestao-cobranca/registros/${it.id}`);
            showToast("success", "Item removido com sucesso!");
            loadItens();
            onSaved();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // ─── Seleção e negociação de parcelamento (aba Itens da cobrança) ────────
  const [buscaItens, setBuscaItens] = useState("");
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());

  const itensFiltrados = itens.filter((it) => {
    if (!buscaItens.trim()) return true;
    const q = buscaItens.trim().toLowerCase();
    return (
      fmtDate(it.vencimento).includes(q) ||
      String(it.id).includes(q) ||
      fmtMoney(it.valor).toLowerCase().includes(q)
    );
  });

  const negociaveis = itensFiltrados.filter((it) => it.negociacaoId == null);

  const alternarSelecionado = (id: number) => {
    setSelecionados((prev) => {
      const novo = new Set(prev);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  };

  const marcarTodos = () => setSelecionados(new Set(negociaveis.map((it) => it.id)));
  const desmarcarTodos = () => setSelecionados(new Set());

  const excluirMarcados = () => {
    if (selecionados.size === 0) { showToast("error", "Nenhum item marcado."); return; }
    askConfirm({
      title: "Excluir marcados",
      message: `Excluir ${selecionados.size} item(ns) marcado(s)?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.post("/v1/gestao-cobranca/registros/excluir-lote", { ids: Array.from(selecionados) });
            showToast("success", "Itens excluídos com sucesso!");
            setSelecionados(new Set());
            loadItens();
            onSaved();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const [negociarModalOpen, setNegociarModalOpen] = useState(false);
  const [negociarForm, setNegociarForm] = useState({ valorExtraDescricao: "", valorExtraValor: "" });
  const [negociando, setNegociando] = useState(false);

  const abrirNegociarParcelamento = () => {
    if (selecionados.size === 0) { showToast("error", "Marque ao menos um item para negociar."); return; }
    setNegociarForm({ valorExtraDescricao: "", valorExtraValor: "" });
    setNegociarModalOpen(true);
  };

  const itensSelecionadosParaNegociar = itens.filter((it) => selecionados.has(it.id));
  const totalNegociaveis = itens.filter((it) => it.negociacaoId == null).length;
  const totalParcelasNegociacao = itensSelecionadosParaNegociar.reduce((s, it) => s + Number(it.dividaTotal), 0);
  const totalHonorariosNegociacao = itensSelecionadosParaNegociar.reduce((s, it) => s + Number(it.honorarios), 0);
  const valorExtraNegociacao = parseCurrencyBR(negociarForm.valorExtraValor);
  const totalGeralNegociacao = totalParcelasNegociacao + totalHonorariosNegociacao + valorExtraNegociacao;

  // ─── Definição das parcelas (aba Parcelas - Principal) ───────────────────
  const emptyBloco = () => ({ valor: "", vencimento: "", quantidade: "" });
  const emptyDefinicaoParcelas = () => ({ entradaValor: "", entradaVencimento: "", blocos: [emptyBloco(), emptyBloco(), emptyBloco()] });

  const [negociacaoPendente, setNegociacaoPendente] = useState(false);
  const [definicaoParcelas, setDefinicaoParcelas] = useState(emptyDefinicaoParcelas());

  const seguirParaNegociacao = () => {
    setNegociarModalOpen(false);
    setDefinicaoParcelas(emptyDefinicaoParcelas());
    setNegociacaoPendente(true);
    setActiveTab("Parcelas - Principal");
  };

  const atualizarBlocoParcelamento = (index: number, campo: "valor" | "vencimento" | "quantidade", valor: string) => {
    setDefinicaoParcelas((p) => ({
      ...p,
      blocos: p.blocos.map((b, i) => (i === index ? { ...b, [campo]: valor } : b)),
    }));
  };

  const confirmarDefinicaoParcelas = async () => {
    const entrada =
      definicaoParcelas.entradaValor && definicaoParcelas.entradaVencimento
        ? { valor: parseCurrencyBR(definicaoParcelas.entradaValor), vencimento: definicaoParcelas.entradaVencimento }
        : null;
    const blocos = definicaoParcelas.blocos
      .filter((b) => b.valor && b.vencimento && b.quantidade)
      .map((b) => ({ valor: parseCurrencyBR(b.valor), vencimento: b.vencimento, quantidade: parseInt(b.quantidade, 10) }));
    if (!entrada && blocos.length === 0) {
      showToast("error", "Defina a entrada ou ao menos um parcelamento.");
      return;
    }
    setNegociando(true);
    try {
      await api.post("/v1/gestao-cobranca/negociacoes", {
        cobrancaId: cobranca.id,
        registroIds: Array.from(selecionados),
        valorExtra: valorExtraNegociacao,
        valorExtraDescricao: negociarForm.valorExtraDescricao || null,
        entrada,
        blocos,
      });
      showToast("success", "Parcelamento negociado com sucesso!");
      setNegociacaoPendente(false);
      setSelecionados(new Set());
      setDefinicaoParcelas(emptyDefinicaoParcelas());
      loadItens();
      loadParcelas();
      onSaved();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setNegociando(false);
    }
  };

  const desfazerNegociacaoItem = (negociacaoId: number) => {
    askConfirm({
      title: "Desfazer negociação",
      message: "Desfazer esta negociação? Os débitos originais voltam ao estado anterior e as parcelas geradas são removidas.",
      confirmLabel: "Desfazer",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/gestao-cobranca/negociacoes/${negociacaoId}`);
            showToast("success", "Negociação desfeita com sucesso!");
            loadItens();
            loadParcelas();
            onSaved();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // ─── Aba Parcelas - Principal ─────────────────────────────────────────────
  const [parcelas, setParcelas] = useState<ParcelaCobranca[]>([]);
  const [parcelasLoading, setParcelasLoading] = useState(false);

  const loadParcelas = async () => {
    setParcelasLoading(true);
    try {
      const res = await api.get(`/v1/gestao-cobranca/negociacoes/parcelas/${cobranca.id}`);
      setParcelas(res.data?.data ?? res.data ?? []);
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setParcelasLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "Parcelas - Principal") loadParcelas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // ─── Editar parcela / Quitar parcela ──────────────────────────────────────
  const [parcelaSelecionada, setParcelaSelecionada] = useState<ParcelaCobranca | null>(null);
  const [editarParcelaForm, setEditarParcelaForm] = useState({ valor: "", vencimento: "", observacoes: "" });
  const [quitarParcelaForm, setQuitarParcelaForm] = useState({ pagamento: "", valorPago: "", formaPagamento: "" });
  const [fluxoParcelaId, setFluxoParcelaId] = useState("");
  const [salvandoEdicaoParcela, setSalvandoEdicaoParcela] = useState(false);
  const [salvandoQuitacaoParcela, setSalvandoQuitacaoParcela] = useState(false);
  const [lancandoTarefasFluxo, setLancandoTarefasFluxo] = useState(false);
  const [fluxosTarefasParcela, setFluxosTarefasParcela] = useState<FluxoTarefaResumoParcela[]>([]);
  const [formasPagamentoParcela, setFormasPagamentoParcela] = useState<{ id: number; descricao: string }[]>([]);

  useEffect(() => {
    api.get("/v1/administrativo/fluxos-tarefas").then((res) => setFluxosTarefasParcela(res.data?.data ?? res.data ?? [])).catch(() => {});
    api.get("/v1/cadastros/formas-pagamento").then((res) => setFormasPagamentoParcela(res.data?.data ?? res.data ?? [])).catch(() => {});
  }, []);

  const selecionarParcela = (p: ParcelaCobranca) => {
    setParcelaSelecionada(p);
    setEditarParcelaForm({ valor: formatCurrencyBR(Number(p.valor)), vencimento: p.vencimento, observacoes: p.observacoes ?? "" });
    setQuitarParcelaForm({
      pagamento: p.dataPagamento ?? "",
      valorPago: p.valorPago != null ? formatCurrencyBR(Number(p.valorPago)) : "",
      formaPagamento: p.formaPagamento ?? "",
    });
    setFluxoParcelaId("");
  };

  const fecharSelecaoParcela = () => {
    setParcelaSelecionada(null);
    setEditarParcelaForm({ valor: "", vencimento: "", observacoes: "" });
    setQuitarParcelaForm({ pagamento: "", valorPago: "", formaPagamento: "" });
    setFluxoParcelaId("");
  };

  const lancarTarefasFluxo = async () => {
    if (!parcelaSelecionada) { showToast("error", "Selecione uma parcela para editar."); return; }
    if (!fluxoParcelaId) { showToast("error", "Selecione um fluxo de tarefas."); return; }
    setLancandoTarefasFluxo(true);
    try {
      const fluxo = await api.get(`/v1/administrativo/fluxos-tarefas/${fluxoParcelaId}`);
      const vinculadas: TarefaVinculadaFluxoParcela[] = fluxo.data?.data?.tarefasVinculadas ?? fluxo.data?.tarefasVinculadas ?? [];
      const somarDias = (dias: string | null): string | null => {
        const n = Number(dias);
        if (!dias || Number.isNaN(n)) return null;
        const d = new Date();
        d.setDate(d.getDate() + n);
        return d.toISOString().slice(0, 10);
      };
      let count = 0;
      for (const t of vinculadas) {
        if (!t.tarefa?.trim()) continue;
        await api.post("/v1/gestao-cobranca/tarefas", {
          clienteId: cobranca.clienteId,
          cobrancaId: cobranca.id,
          titulo: t.tarefa.trim(),
          executor: t.executor || null,
          prazo: somarDias(t.prazoDesejavel) || somarDias(t.prazoFinal),
        });
        count++;
      }
      loadTarefasCobranca();
      showToast("success", count ? `${count} tarefa(s) lançada(s) com sucesso!` : "Este fluxo não tem tarefas cadastradas.");
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setLancandoTarefasFluxo(false);
    }
  };

  const gravarEdicaoParcela = async () => {
    if (!parcelaSelecionada) { showToast("error", "Selecione uma parcela para editar."); return; }
    setSalvandoEdicaoParcela(true);
    try {
      await api.put(`/v1/gestao-cobranca/registros/${parcelaSelecionada.id}`, {
        valor: parseCurrencyBR(editarParcelaForm.valor),
        vencimento: editarParcelaForm.vencimento,
        observacoes: editarParcelaForm.observacoes || null,
      });
      showToast("success", "Parcela atualizada com sucesso!");
      fecharSelecaoParcela();
      loadParcelas();
      onSaved();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSalvandoEdicaoParcela(false);
    }
  };

  const gravarQuitacaoParcela = async () => {
    if (!parcelaSelecionada) { showToast("error", "Selecione uma parcela para quitar."); return; }
    if (!quitarParcelaForm.pagamento) { showToast("error", "Informe a data do pagamento."); return; }
    setSalvandoQuitacaoParcela(true);
    try {
      await api.put(`/v1/gestao-cobranca/registros/${parcelaSelecionada.id}`, {
        dataPagamento: quitarParcelaForm.pagamento,
        valorPago: quitarParcelaForm.valorPago ? parseCurrencyBR(quitarParcelaForm.valorPago) : Number(parcelaSelecionada.valor),
        formaPagamento: quitarParcelaForm.formaPagamento || null,
      });
      showToast("success", "Parcela quitada com sucesso!");
      fecharSelecaoParcela();
      loadParcelas();
      onSaved();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSalvandoQuitacaoParcela(false);
    }
  };

  // ─── Aba Histórico de contatos ────────────────────────────────────────────
  const emptyHistForm = () => ({ data: new Date().toISOString().slice(0, 10), horario: "", detalhamento: "" });
  const [historico, setHistorico] = useState<HistoricoContato[]>([]);
  const [historicoLoading, setHistoricoLoading] = useState(false);
  const [histForm, setHistForm] = useState(emptyHistForm());
  const [savingHist, setSavingHist] = useState(false);
  const [contatoEmEdicaoId, setContatoEmEdicaoId] = useState<number | null>(null);

  const loadHistorico = async () => {
    setHistoricoLoading(true);
    try {
      const res = await api.get(`/v1/gestao-cobranca/historico-contatos?cobrancaId=${cobranca.id}`);
      setHistorico(res.data?.data ?? res.data ?? []);
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setHistoricoLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "Histórico de contatos") loadHistorico();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const salvarContato = async () => {
    if (!histForm.data) { showToast("error", "Informe a data do contato."); return; }
    if (!histForm.detalhamento.trim()) { showToast("error", "Informe o detalhamento do contato."); return; }
    setSavingHist(true);
    try {
      if (contatoEmEdicaoId != null) {
        await api.put(`/v1/gestao-cobranca/historico-contatos/${contatoEmEdicaoId}`, {
          data: histForm.data,
          horario: histForm.horario || null,
          detalhamento: histForm.detalhamento,
        });
        showToast("success", "Contato atualizado com sucesso!");
      } else {
        await api.post("/v1/gestao-cobranca/historico-contatos", {
          cobrancaId: cobranca.id,
          data: histForm.data,
          horario: histForm.horario || null,
          detalhamento: histForm.detalhamento,
        });
        showToast("success", "Contato registrado com sucesso!");
      }
      setHistForm(emptyHistForm());
      setContatoEmEdicaoId(null);
      loadHistorico();
      onSaved();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSavingHist(false);
    }
  };

  const editarContato = (h: HistoricoContato) => {
    setContatoEmEdicaoId(h.id);
    setHistForm({ data: h.data, horario: maskHorario(h.horario ?? ""), detalhamento: h.detalhamento });
  };

  const excluirContato = (h: HistoricoContato) => {
    askConfirm({
      title: "Remover contato",
      message: "Remover este registro do histórico de contatos?",
      confirmLabel: "Remover",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/gestao-cobranca/historico-contatos/${h.id}`);
            showToast("success", "Registro removido com sucesso!");
            loadHistorico();
            onSaved();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  // ─── Aba Tarefas ──────────────────────────────────────────────────────────
  const [tarefasCobranca, setTarefasCobranca] = useState<TarefaCobranca[]>([]);
  const [tarefasLoading, setTarefasLoading] = useState(false);
  const [selecionadosTarefas, setSelecionadosTarefas] = useState<Set<number>>(new Set());
  const [filtroSituacaoTarefas, setFiltroSituacaoTarefas] = useState<"andamento" | "concluidas" | "todas">("andamento");
  const [buscaTarefas, setBuscaTarefas] = useState("");

  const loadTarefasCobranca = async () => {
    setTarefasLoading(true);
    try {
      const res = await api.get(`/v1/gestao-cobranca/tarefas?clienteId=${cobranca.clienteId}&cobrancaId=${cobranca.id}`);
      setTarefasCobranca(res.data?.data ?? res.data ?? []);
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setTarefasLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "Tarefas") loadTarefasCobranca();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const alternarConclusaoTarefa = async (t: TarefaCobranca) => {
    try {
      await api.put(`/v1/gestao-cobranca/tarefas/${t.id}`, { status: t.status === "concluida" ? "pendente" : "concluida" });
      loadTarefasCobranca();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };

  const excluirTarefaCobranca = (t: TarefaCobranca) => {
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
            loadTarefasCobranca();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const tarefasFiltradas = tarefasCobranca.filter((t) => {
    if (filtroSituacaoTarefas === "andamento" && t.status === "concluida") return false;
    if (filtroSituacaoTarefas === "concluidas" && t.status !== "concluida") return false;
    if (buscaTarefas.trim()) {
      const q = buscaTarefas.trim().toLowerCase();
      if (
        !t.titulo.toLowerCase().includes(q) &&
        !(t.executor ?? "").toLowerCase().includes(q) &&
        !(t.solicitante ?? "").toLowerCase().includes(q)
      ) return false;
    }
    return true;
  });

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

  const excluirTarefasMarcadas = () => {
    if (selecionadosTarefas.size === 0) { showToast("error", "Nenhuma tarefa marcada."); return; }
    askConfirm({
      title: "Excluir tarefas marcadas",
      message: `Excluir ${selecionadosTarefas.size} tarefa(s) marcada(s)?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.post("/v1/gestao-cobranca/tarefas/excluir-lote", { ids: Array.from(selecionadosTarefas) });
            showToast("success", "Tarefas excluídas com sucesso!");
            setSelecionadosTarefas(new Set());
            loadTarefasCobranca();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  return (
    <>
    <Janela aoFechar={onClose} className={modalOverlayCls}>
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-[96vw] xl:max-w-[1500px] shadow-xl">
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>
            Cliente: {clienteNome ?? "—"}
            <span className="ml-4 text-gray-400 font-normal">
              Unidade de Cobrança: {cobranca.unidade ?? "—"} {cobranca.proprietario ?? ""}
            </span>
          </h2>
          <button aria-label="Fechar" onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
            <X size={18} />
          </button>
        </div>

        <div className={tabBarCls}>
          {DETALHE_TABS.map((tab) => (
            <button key={tab} className={tab === activeTab ? tabActiveCls : tabCls} onClick={() => setActiveTab(tab)}>
              {tab}
            </button>
          ))}
        </div>

        <div className="p-6 space-y-4 overflow-y-auto max-h-[82vh]">
          {/* ── Cobrança ─────────────────────────────────────────────────── */}
          {activeTab === "Cobrança" && (
            <div className="space-y-3">
              <div className="flex items-end gap-3">
                <div>
                  <label htmlFor="detalhe-cobranca-lancamento" className={labelCls}>Lançamento</label>
                  <DateInput id="detalhe-cobranca-lancamento" value={form.dataLancamento} onChange={(e) => setForm({ ...form, dataLancamento: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="detalhe-cobranca-valor-total-divida-honorarios" className={labelCls + " whitespace-nowrap"}>Valor Total (Dívida + Honorários)</label>
                  <input id="detalhe-cobranca-valor-total-divida-honorarios"
                    type="text" inputMode="decimal" className={inputCls + " text-right w-40"}
                    placeholder="R$ 0,00"
                    value={form.valorTotalParcelamento}
                    onChange={(e) => setForm({ ...form, valorTotalParcelamento: maskCurrency(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="detalhe-cobranca-objeto-da-cobranca" className={labelCls}>Objeto da Cobrança</label>
                <textarea id="detalhe-cobranca-objeto-da-cobranca"
                  className={textareaCls}
                  placeholder="Descrição do que está sendo cobrado"
                  value={form.objetoCobranca}
                  onChange={(e) => setForm({ ...form, objetoCobranca: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-5 gap-3 items-end">
                <div>
                  <label htmlFor="detalhe-cobranca-honorarios" className={labelCls}>Honorários (%)</label>
                  <input id="detalhe-cobranca-honorarios"
                    type="text" inputMode="decimal" className={inputCls + " text-right"}
                    value={form.percentualHonorarios}
                    onChange={(e) => setForm({ ...form, percentualHonorarios: e.target.value.replace(/[^0-9,.]/g, "") })}
                  />
                </div>
                <div>
                  <label htmlFor="detalhe-cobranca-multa" className={labelCls}>Multa (%)</label>
                  <input id="detalhe-cobranca-multa"
                    type="text" inputMode="decimal" className={inputCls + " text-right"}
                    value={form.percentualMulta}
                    onChange={(e) => setForm({ ...form, percentualMulta: e.target.value.replace(/[^0-9,.]/g, "") })}
                  />
                </div>
                <div>
                  <label htmlFor="detalhe-cobranca-juros-a-m" className={labelCls}>Juros (% a.m.)</label>
                  <input id="detalhe-cobranca-juros-a-m"
                    type="text" inputMode="decimal" className={inputCls + " text-right"}
                    value={form.percentualJuros}
                    onChange={(e) => setForm({ ...form, percentualJuros: e.target.value.replace(/[^0-9,.]/g, "") })}
                  />
                </div>
                <div>
                  <label htmlFor="detalhe-cobranca-acrescimos" className={labelCls}>Acréscimos</label>
                  <input id="detalhe-cobranca-acrescimos"
                    type="text" inputMode="decimal" className={inputCls + " text-right"}
                    placeholder="R$ 0,00"
                    value={form.acrescimos}
                    onChange={(e) => setForm({ ...form, acrescimos: maskCurrency(e.target.value) })}
                  />
                </div>
                <button className={btnPrimaryCls} onClick={recalcularParcelas} disabled={recalculando}>
                  {recalculando ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                  Recalcular Parcelas
                </button>
              </div>

              <div>
                <label htmlFor="detalhe-cobranca-observacao" className={labelCls}>Observação</label>
                <textarea id="detalhe-cobranca-observacao"
                  className={textareaCls}
                  value={form.observacoes}
                  onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* ── Itens da cobrança ────────────────────────────────────────── */}
          {activeTab === "Itens da cobrança" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button className={btnSecondaryCls} onClick={marcarTodos}>Marcar Todos</button>
                <button className={btnSecondaryCls} onClick={desmarcarTodos}>Desmarcar Todos</button>
                {pode.canDelete && <button className={btnSecondaryCls} onClick={excluirMarcados}>
                  <Trash2 size={14} /> Excluir Marcados
                </button>}
                <button className={btnPrimaryCls} onClick={abrirNegociarParcelamento}>
                  <Handshake size={14} /> Negociar Parcelamento
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Buscar item..."
                  value={buscaItens}
                  onChange={(e) => setBuscaItens(e.target.value)}
                  className={searchInputCls}
                />
                {buscaItens && (
                  <button aria-label="Limpar" onClick={() => setBuscaItens("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" style={{ tableLayout: "fixed" }}>
                    <colgroup>
                      <col style={{ width: 72 }} />
                      <col style={{ width: 78 }} />
                      <col style={{ width: 44 }} />
                      <col style={{ width: 82 }} />
                      <col style={{ width: 68 }} />
                      <col style={{ width: 68 }} />
                      <col style={{ width: 74 }} />
                      <col style={{ width: 48 }} />
                      <col style={{ width: 56 }} />
                      <col style={{ width: 74 }} />
                      <col style={{ width: 76 }} />
                      <col style={{ width: 80 }} />
                      <col style={{ width: 72 }} />
                      <col style={{ width: 80 }} />
                      <col style={{ width: 80 }} />
                      <col style={{ width: 76 }} />
                      <col style={{ width: 92 }} />
                    </colgroup>
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thItemCls}>Data Débito</th>
                        <th className={thItemCls}>Valor Débito</th>
                        <th className={thItemCls}>Dias</th>
                        <th className={thItemCls}>Principal Atualizado</th>
                        <th className={thItemCls}>Juros Mensal %</th>
                        <th className={thItemCls}>Juros Prorata %</th>
                        <th className={thItemCls}>Valor Juros</th>
                        <th className={thItemCls}>Meses</th>
                        <th className={thItemCls}>Multa %</th>
                        <th className={thItemCls}>Valor Multa</th>
                        <th className={thItemCls}>Acréscimos</th>
                        <th className={thItemCls}>Dívida Total</th>
                        <th className={thItemCls}>Honorários %</th>
                        <th className={thItemCls}>Valor Honorários</th>
                        <th className={thItemCls}>Valor Total</th>
                        <th className={thItemCls}>ID Negociações</th>
                        <th className={thItemCls + " text-center"}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {itensLoading ? (
                        <tr>
                          <td colSpan={17} className="text-center py-8">
                            <Loader2 size={22} className="animate-spin text-gray-400 mx-auto" />
                          </td>
                        </tr>
                      ) : itensFiltrados.length === 0 ? (
                        <ListaVazia comoLinha colunas={17} titulo="Nenhum item nesta cobrança" />
                      ) : (
                        itensFiltrados.map((it) => (
                          <tr key={it.id} className={trRowCls + (it.negociacaoId != null ? " opacity-60" : "")}>
                            <td className={tdItemCls}>{fmtDate(it.vencimento)}</td>
                            <td className={tdItemCls}>{fmtMoney(it.valor)}</td>
                            <td className={tdItemCls}>{it.dias}</td>
                            <td className={tdItemCls}>{fmtMoney(it.principalAtualizado)}</td>
                            <td className={tdItemCls}>{it.percentualJurosMensal.toFixed(2)}%</td>
                            <td className={tdItemCls}>{it.percentualJurosProrata.toFixed(2)}%</td>
                            <td className={tdItemCls}>{fmtMoney(it.juros)}</td>
                            <td className={tdItemCls}>{it.meses}</td>
                            <td className={tdItemCls}>{it.percentualMulta.toFixed(2)}%</td>
                            <td className={tdItemCls}>{fmtMoney(it.multa)}</td>
                            <td className={tdItemCls}>{fmtMoney(it.acrescimos)}</td>
                            <td className={tdItemCls}>{fmtMoney(it.dividaTotal)}</td>
                            <td className={tdItemCls}>{it.percentualHonorarios.toFixed(2)}%</td>
                            <td className={tdItemCls}>{fmtMoney(it.honorarios)}</td>
                            <td className={tdItemCls + " font-medium text-gray-800 dark:text-white"}>{fmtMoney(it.valorTotal)}</td>
                            <td className={tdItemCls}>{it.negociacaoId ?? "—"}</td>
                            <td className={tdItemCls + " text-center"}>
                              <div className="flex items-center justify-center gap-1">
                                <input
                                  type="checkbox"
                                  className="accent-blue-600 w-4 h-4"
                                  disabled={it.negociacaoId != null}
                                  checked={selecionados.has(it.id)}
                                  onChange={() => alternarSelecionado(it.id)}
                                />
                                {pode.canDelete && <button
                                  className={iconBtnCls + " disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed"}
                                  title="Excluir"
                                  onClick={() => excluirItem(it)}
                                  disabled={it.negociacaoId != null}
                                >
                                  <Trash2 size={14} />
                                </button>}
                                {it.negociacaoId != null && (
                                  <button className={iconBtnCls} title="Desfazer Negociação" onClick={() => desfazerNegociacaoItem(it.negociacaoId as number)}>
                                    <Undo2 size={14} />
                                  </button>
                                )}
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

          {/* ── Parcelas - Principal ─────────────────────────────────────── */}
          {activeTab === "Parcelas - Principal" && (
            <div className="space-y-4">
              {negociacaoPendente && (
                <p className="text-lg font-bold text-gray-800 dark:text-white">
                  Valor principal total: <span className="text-brand-600 dark:text-brand-400">{fmtMoney(totalGeralNegociacao)}</span>
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div>
                    <p className={sectionTitleCls + " mb-2"}>Definição das Parcelas</p>
                    <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-4 space-y-3">
                    <div className="space-y-0.5">
                      <div className="flex items-end gap-2">
                        <p className="w-24 shrink-0 text-xs font-medium text-gray-600 dark:text-gray-300 text-right">Entrada</p>
                        <div className="grid grid-cols-[2fr_2fr_1fr] gap-2 flex-1">
                          <div>
                            <label htmlFor="detalhe-cobranca-valor" className={labelCls}>Valor</label>
                            <input id="detalhe-cobranca-valor"
                              type="text" inputMode="decimal" className={inputCls + " text-right"} placeholder="R$ 0,00"
                              value={definicaoParcelas.entradaValor}
                              onChange={(e) => setDefinicaoParcelas({ ...definicaoParcelas, entradaValor: maskCurrency(e.target.value) })}
                            />
                          </div>
                          <div>
                            <label htmlFor="detalhe-cobranca-vencimento" className={labelCls}>Vencimento</label>
                            <DateInput id="detalhe-cobranca-vencimento"
                              value={definicaoParcelas.entradaVencimento}
                              onChange={(e) => setDefinicaoParcelas({ ...definicaoParcelas, entradaVencimento: e.target.value })}
                            />
                          </div>
                          <div className="flex flex-col justify-end h-full">
                            <label className="block text-rotulo font-medium text-gray-600 dark:text-gray-300">Qtd</label>
                          </div>
                        </div>
                      </div>

                      {definicaoParcelas.blocos.map((bloco, i) => (
                        <div key={i} className="flex items-end gap-2">
                          <p className="w-24 shrink-0 text-xs font-medium text-gray-600 dark:text-gray-300 text-right">Parcelamento {i + 1}</p>
                          <div className="grid grid-cols-[2fr_2fr_1fr] gap-2 flex-1">
                            <div>
                              <input
                                type="text" inputMode="decimal" className={inputCls + " text-right"} placeholder="R$ 0,00"
                                value={bloco.valor}
                                onChange={(e) => atualizarBlocoParcelamento(i, "valor", maskCurrency(e.target.value))}
                              />
                            </div>
                            <div>
                              <DateInput
                                value={bloco.vencimento}
                                onChange={(e) => atualizarBlocoParcelamento(i, "vencimento", e.target.value)}
                              />
                            </div>
                            <div>
                              <input
                                type="text" inputMode="numeric" className={inputCls + " text-right"}
                                value={bloco.quantidade}
                                onChange={(e) => atualizarBlocoParcelamento(i, "quantidade", e.target.value.replace(/\D/g, ""))}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button className={btnSecondaryCls} onClick={() => setDefinicaoParcelas(emptyDefinicaoParcelas())}><Eraser size={15} /> Apagar Campos</button>
                      {(pode.canCreate || pode.canEdit) && <button className={btnPrimaryCls} onClick={confirmarDefinicaoParcelas} disabled={negociando || !negociacaoPendente}>
                        {negociando && <Loader2 size={14} className="animate-spin" />} Gravar Parcelas
                      </button>}
                    </div>
                    </div>
                </div>

                <div>
                <p className={sectionTitleCls + " mb-2"}>Editar Parcela</p>
                <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-4 space-y-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {parcelaSelecionada ? `Parcela nº ${parcelaSelecionada.numeroParcela ?? parcelaSelecionada.id}` : "Clique em \"Editar\" numa parcela da lista abaixo"}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="detalhe-cobranca-valor-2" className={labelCls}>Valor</label>
                      <input id="detalhe-cobranca-valor-2"
                        type="text" inputMode="decimal" className={inputCls + " text-right"} placeholder="R$ 0,00"
                        value={editarParcelaForm.valor}
                        onChange={(e) => setEditarParcelaForm({ ...editarParcelaForm, valor: maskCurrency(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label htmlFor="detalhe-cobranca-vencimento-2" className={labelCls}>Vencimento</label>
                      <DateInput id="detalhe-cobranca-vencimento-2"
                        value={editarParcelaForm.vencimento}
                        onChange={(e) => setEditarParcelaForm({ ...editarParcelaForm, vencimento: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      className={btnSecondaryCls}
                      onClick={lancarTarefasFluxo}
                      disabled={lancandoTarefasFluxo || !fluxoParcelaId || !parcelaSelecionada}
                    >
                      {lancandoTarefasFluxo && <Loader2 size={14} className="animate-spin" />} Fluxo de Tarefas
                    </button>
                    <button className={btnSecondaryCls} onClick={() => setEditarParcelaForm({ valor: "", vencimento: "", observacoes: "" })}><Eraser size={15} /> Apagar Campos</button>
                    {pode.canEdit && <button className={btnPrimaryCls} onClick={gravarEdicaoParcela} disabled={salvandoEdicaoParcela || !parcelaSelecionada}>
                      {salvandoEdicaoParcela && <Loader2 size={14} className="animate-spin" />} Gravar Edição
                    </button>}
                  </div>
                </div>
                </div>

                <div>
                <p className={sectionTitleCls + " mb-2"}>Quitar Parcela</p>
                <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-4 space-y-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {parcelaSelecionada ? `Parcela nº ${parcelaSelecionada.numeroParcela ?? parcelaSelecionada.id}` : "Clique em \"Editar\" numa parcela da lista abaixo"}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="detalhe-cobranca-pagamento" className={labelCls}>Pagamento</label>
                      <DateInput id="detalhe-cobranca-pagamento"
                        value={quitarParcelaForm.pagamento}
                        onChange={(e) => setQuitarParcelaForm({ ...quitarParcelaForm, pagamento: e.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="detalhe-cobranca-valor-pago" className={labelCls}>Valor Pago</label>
                      <input id="detalhe-cobranca-valor-pago"
                        type="text" inputMode="decimal" className={inputCls + " text-right"} placeholder="R$ 0,00"
                        value={quitarParcelaForm.valorPago}
                        onChange={(e) => setQuitarParcelaForm({ ...quitarParcelaForm, valorPago: maskCurrency(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="detalhe-cobranca-forma-de-pagamento" className={labelCls}>Forma de Pagamento</label>
                    <select id="detalhe-cobranca-forma-de-pagamento"
                      className={selectCls}
                      value={quitarParcelaForm.formaPagamento}
                      onChange={(e) => setQuitarParcelaForm({ ...quitarParcelaForm, formaPagamento: e.target.value })}
                    >
                      <option value="">-- Selecione --</option>
                      {formasPagamentoParcela.map((f) => (
                        <option key={f.id} value={f.descricao}>{f.descricao}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button className={btnSecondaryCls} onClick={() => setQuitarParcelaForm({ pagamento: "", valorPago: "", formaPagamento: "" })}><Eraser size={15} /> Apagar Campos</button>
                    {pode.canEdit && <button className={btnPrimaryCls} onClick={gravarQuitacaoParcela} disabled={salvandoQuitacaoParcela || !parcelaSelecionada}>
                      {salvandoQuitacaoParcela && <Loader2 size={14} className="animate-spin" />} Gravar Quitação
                    </button>}
                  </div>
                </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 lg:flex-row">
                <div className="shrink-0">
                  <label htmlFor="detalhe-cobranca-fluxo-de-tarefas" className={labelCls}>Fluxo de Tarefas</label>
                  <select id="detalhe-cobranca-fluxo-de-tarefas"
                    className={selectCls.replace("w-full", "w-56")}
                    value={fluxoParcelaId}
                    onChange={(e) => setFluxoParcelaId(e.target.value)}
                  >
                    <option value="">-- Selecione --</option>
                    {fluxosTarefasParcela.map((f) => (
                      <option key={f.id} value={f.id}>{f.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label htmlFor="detalhe-cobranca-observacoes" className={labelCls}>Observações</label>
                  <input id="detalhe-cobranca-observacoes"
                    type="text"
                    className={inputCls}
                    value={editarParcelaForm.observacoes}
                    onChange={(e) => setEditarParcelaForm({ ...editarParcelaForm, observacoes: e.target.value })}
                  />
                </div>
              </div>

              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Parcela</th>
                        <th className={thCls}>Vencimento</th>
                        <th className={thCls}>Principal</th>
                        <th className={thCls}>Pagamento</th>
                        <th className={thCls}>Valor Pago</th>
                        <th className={thCls}>Opção de Pagamento</th>
                        <th className={thCls}>Status</th>
                        <th className={thCls}>ID Negociação</th>
                        <th className={thIdCls}>Id</th>
                        <th className={thAcoesCls}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {parcelasLoading ? (
                        <tr>
                          <td colSpan={10} className="text-center py-8">
                            <Loader2 size={22} className="animate-spin text-gray-400 mx-auto" />
                          </td>
                        </tr>
                      ) : parcelas.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="text-center py-8 text-gray-400">
                            Nenhuma parcela negociada ainda. Marque itens na aba "Itens da cobrança" e clique em "Negociar Parcelamento".
                          </td>
                        </tr>
                      ) : (
                        parcelas.map((p) => (
                          <tr key={p.id} className={trRowCls + (parcelaSelecionada?.id === p.id ? " bg-brand-50 dark:bg-brand-900/20" : "")}>
                            <td className={tdCls}>{p.numeroParcela ?? "—"}</td>
                            <td className={tdCls}>{fmtDate(p.vencimento)}</td>
                            <td className={tdCls + " font-medium text-gray-800 dark:text-white"}>{fmtMoney(p.valor)}</td>
                            <td className={tdCls}>{p.dataPagamento ? fmtDate(p.dataPagamento) : "—"}</td>
                            <td className={tdCls}>{p.valorPago != null ? fmtMoney(p.valorPago) : "—"}</td>
                            <td className={tdCls}>{p.formaPagamento ?? "—"}</td>
                            <td className={tdCls}>{p.status === "pago" ? "Pago" : p.status === "vencido" ? "Vencido" : "Em dia"}</td>
                            <td className={tdCls}>{p.negociacaoId ?? "—"}</td>
                            <td className={tdIdCls}><IdBadge id={p.id} /></td>
                            <td className={tdAcoesCls}>
                              <div className="flex items-center justify-center gap-1">
                                <button className={iconBtnCls} title="Editar" onClick={() => selecionarParcela(p)}>
                                  <Pencil size={14} />
                                </button>
                                {p.negociacaoId != null && (
                                  <button className={iconBtnCls} title="Desfazer Negociação" onClick={() => desfazerNegociacaoItem(p.negociacaoId as number)}>
                                    <Undo2 size={14} />
                                  </button>
                                )}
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

          {/* ── Histórico de contatos ────────────────────────────────────── */}
          {activeTab === "Histórico de contatos" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-6">
                <div>
                  <label htmlFor="detalhe-cobranca-data" className={labelCls}>Data</label>
                  <DateInput id="detalhe-cobranca-data" value={histForm.data} onChange={(e) => setHistForm({ ...histForm, data: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="detalhe-cobranca-horario" className={labelCls}>Horário</label>
                  <input id="detalhe-cobranca-horario"
                    type="text" inputMode="numeric" className={inputCls.replace("w-full", "w-20")} placeholder="hh:mm"
                    maxLength={5}
                    value={histForm.horario}
                    onChange={(e) => setHistForm({ ...histForm, horario: maskHorario(e.target.value) })}
                  />
                </div>
                <div className="ml-4">
                  <label className={labelCls}>Operador Responsável</label>
                  <p className="text-sm text-gray-700 dark:text-gray-200 py-1.5">{user?.name ?? "—"}</p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <button className={btnSecondaryCls} onClick={() => { setHistForm(emptyHistForm()); setContatoEmEdicaoId(null); }}><Eraser size={15} /> Apagar Campos</button>
                  {(pode.canCreate || pode.canEdit) && <button className={btnPrimaryCls} onClick={salvarContato} disabled={savingHist}>
                    {savingHist && <Loader2 size={14} className="animate-spin" />}
                    {contatoEmEdicaoId != null ? "Salvar Edição" : (<><Plus size={14} /> Registrar contato</>)}
                  </button>}
                </div>
              </div>
              <div>
                <label htmlFor="detalhe-cobranca-detalhamento" className={labelCls}>Detalhamento</label>
                <textarea id="detalhe-cobranca-detalhamento"
                  className={textareaCls}
                  placeholder="O que foi conversado / combinado com o cliente"
                  value={histForm.detalhamento}
                  onChange={(e) => setHistForm({ ...histForm, detalhamento: e.target.value })}
                />
              </div>

              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <colgroup>
                      <col style={{ width: 96 }} />
                      <col style={{ width: 80 }} />
                      <col />
                      <col style={{ width: 140 }} />
                      <col style={{ width: 64 }} />
                      <col style={{ width: 80 }} />
                    </colgroup>
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Data</th>
                        <th className={thCls}>Horário</th>
                        <th className={thCls}>Detalhamento</th>
                        <th className={thCls}>Operador</th>
                        <th className={thIdCls}>Id</th>
                        <th className={thAcoesCls}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {historicoLoading ? (
                        <tr>
                          <td colSpan={6} className="text-center py-8">
                            <Loader2 size={22} className="animate-spin text-gray-400 mx-auto" />
                          </td>
                        </tr>
                      ) : historico.length === 0 ? (
                        <ListaVazia comoLinha colunas={6} titulo="Nenhum contato registrado" />
                      ) : (
                        historico.map((h) => (
                          <tr key={h.id} className={trRowCls}>
                            <td className={tdCls}>{fmtDate(h.data)}</td>
                            <td className={tdCls}>{h.horario ? maskHorario(h.horario) : "—"}</td>
                            <td className={tdCls + " max-w-[320px] break-words whitespace-normal"}>{h.detalhamento}</td>
                            <td className={tdCls}>{h.operador ?? "—"}</td>
                            <td className={tdIdCls}><IdBadge id={h.id} /></td>
                            <td className={tdAcoesCls}>
                              <div className="flex items-center justify-center gap-1">
                                <button className={iconBtnCls} title="Editar" onClick={() => editarContato(h)}>
                                  <Pencil size={14} />
                                </button>
                                {pode.canDelete && <button className={iconBtnCls} title="Remover" onClick={() => excluirContato(h)}>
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
              </div>
            </div>
          )}

          {/* ── Tarefas ──────────────────────────────────────────────────── */}
          {activeTab === "Tarefas" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button className={btnSecondaryCls} onClick={marcarTodasTarefas}>Marcar Todas</button>
                {pode.canDelete && <button className={btnSecondaryCls} onClick={excluirTarefasMarcadas}>
                  <Trash2 size={14} /> Excluir Marcadas
                </button>}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className={labelCls}>Situação</label>
                <div className="flex flex-wrap gap-3">
                  {[
                    { value: "andamento", label: "Em andamento" },
                    { value: "concluidas", label: "Concluídas" },
                    { value: "todas", label: "Todas" },
                  ].map((o) => (
                    <label key={o.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                      <input
                        type="radio"
                        name="situacaoTarefas"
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

              <div className={tableCardCls}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Data Solicitação</th>
                        <th className={thCls}>Solicitante</th>
                        <th className={thCls}>Tarefa</th>
                        <th className={thCls}>Executor</th>
                        <th className={thCls}>Prazo Final</th>
                        <th className={thCls}>Conclusão</th>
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
                        <ListaVazia comoLinha colunas={8} titulo="Nenhuma tarefa para esta cobrança" />
                      ) : (
                        tarefasFiltradas.map((t) => (
                          <tr key={t.id} className={trRowCls}>
                            <td className={tdCls}>{fmtDate(t.createdAt)}</td>
                            <td className={tdCls}>{t.solicitante || "—"}</td>
                            <td className={tdCls + (t.status === "concluida" ? " line-through text-gray-400" : " text-gray-800 dark:text-white font-medium")}>
                              {t.titulo}
                            </td>
                            <td className={tdCls}>{t.executor || "—"}</td>
                            <td className={tdCls}>{fmtDate(t.prazo)}</td>
                            <td className={tdCls}>{fmtDate(t.dataConclusao)}</td>
                            <td className={tdIdCls}><IdBadge id={t.id} /></td>
                            <td className={tdAcoesCls}>
                              <div className="flex items-center justify-center gap-1">
                                <input
                                  type="checkbox"
                                  className="accent-blue-600 w-4 h-4"
                                  checked={selecionadosTarefas.has(t.id)}
                                  onChange={() => alternarSelecaoTarefa(t.id)}
                                />
                                <button title={t.status === "concluida" ? "Reabrir" : "Concluir"} onClick={() => alternarConclusaoTarefa(t)} className={iconBtnCls}>
                                  {t.status === "concluida" ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                                </button>
                                {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => excluirTarefaCobranca(t)}>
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
          )}
        </div>
      </div>
    </Janela>

    {negociarModalOpen && (
      <Janela aoFechar={() => setNegociarModalOpen(false)} className={modalOverlayCls}>
        <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-xl">
          <div className={modalHeaderCls}>
            <h2 className={modalTitleCls}>Resumo para Negociação</h2>
            <button aria-label="Fechar" onClick={() => setNegociarModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
              <X size={18} />
            </button>
          </div>

          <div className="p-6 space-y-4">
            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Parcelas Selecionadas</span>
                <span className="font-medium text-gray-800 dark:text-white">{selecionados.size} de {totalNegociaveis}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Total das Parcelas</span>
                <span className="font-medium text-gray-800 dark:text-white">{fmtMoney(totalParcelasNegociacao)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Total Honorários</span>
                <span className="font-medium text-gray-800 dark:text-white">{fmtMoney(totalHonorariosNegociacao)}</span>
              </div>
              <div className="flex items-center justify-between text-sm pt-1.5 border-t border-gray-200 dark:border-gray-600">
                <span className="text-gray-700 dark:text-gray-200 font-semibold">Total Geral</span>
                <span className="font-semibold text-gray-800 dark:text-white">{fmtMoney(totalGeralNegociacao)}</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-3">
                <label htmlFor="detalhe-cobranca-descricao-do-valor-extra" className={labelCls}>Descrição do Valor Extra</label>
                <input id="detalhe-cobranca-descricao-do-valor-extra"
                  type="text" className={inputCls}
                  placeholder="Ex.: Taxa de acordo"
                  value={negociarForm.valorExtraDescricao}
                  onChange={(e) => setNegociarForm({ ...negociarForm, valorExtraDescricao: e.target.value })}
                />
              </div>
              <div className="col-span-1">
                <label htmlFor="detalhe-cobranca-valor-extra" className={labelCls}>Valor Extra</label>
                <input id="detalhe-cobranca-valor-extra"
                  type="text" inputMode="decimal" className={inputCls + " text-right"}
                  placeholder="R$ 0,00"
                  value={negociarForm.valorExtraValor}
                  onChange={(e) => setNegociarForm({ ...negociarForm, valorExtraValor: maskCurrency(e.target.value) })}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-700">
            <button className={btnSecondaryCls} onClick={() => setNegociarModalOpen(false)}>Cancelar</button>
            <button className={btnPrimaryCls} onClick={seguirParaNegociacao}>Seguir para Negociação</button>
          </div>
        </div>
      </Janela>
    )}
    </>
  );
}
