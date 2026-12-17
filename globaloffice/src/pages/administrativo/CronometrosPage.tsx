/*
 * CronometrosPage — Gerenciamento de Cronômetros
 * Exibe cronômetros em execução com contagem em tempo real.
 * Permite iniciar, pausar/retomar e finalizar atividades.
 * Dados de /v1/administrativo/cronometros.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import { useAuthContext } from "../../context/AuthContext";
import {
  inputCls,
  labelCls,
  textareaCls,
  btnPrimaryCls,
  iconBtnCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  btnSecondaryCls,
  thAcoesCls,
  tdAcoesCls,
  maskCurrency,
  checkboxCls,
  checkLabelCls,
} from "../../styles/form";
import { Play, Pause, Square, Timer, Plus, Loader2, X, Search, Pencil, Trash2, RotateCcw } from "lucide-react";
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
import { comTextoNovo } from "../../components/common/cadastroRapido";

interface Cronometro {
  id: number;
  inicio: string;
  tempoTotal: string;
  processo: string;
  clienteNome: string;
  tarefa: string;
  status: "em-andamento" | "pausado" | "finalizado";
  area: string;
  setor: string;
  tipoCobranca: string;
  tabelaHonorarios: string;
  valorDiferenciado: number;
  detalhamento: string;
}

const emptyForm = () => ({
  processo: "",
  clienteNome: "",
  tabelaHonorarios: "",
  area: "",
  tarefa: "",
  setor: "",
  tipoCobranca: "",
  valorDiferenciado: 0,
  cobrar: false,
  detalhamento: "",
});

const STATUS_LABEL: Record<string, string> = {
  "em-andamento": "Em andamento",
  pausado: "Pausado",
  finalizado: "Finalizado",
};

const STATUS_CLS: Record<string, string> = {
  "em-andamento": "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  pausado: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  finalizado: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400",
};

export default function CronometrosPage() {
  const pode = usePermission("cronometros");
  const { user } = useAuthContext();
  const hasJuridico = user?.isMasterTenant || (user?.modules ?? []).includes("juridico");

  const [items, setItems] = useState<Cronometro[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [tickTime, setTickTime] = useState(Date.now());
  const [valorDisplay, setValorDisplay] = useState("");

  // Options for selects
  const [areasOpts, setAreasOpts] = useState<string[]>([]);
  const [tarefasOpts, setTarefasOpts] = useState<string[]>([]);
  const [setoresOpts, setSetoresOpts] = useState<string[]>([]);
  const [tiposCobrancaOpts, setTiposCobrancaOpts] = useState<string[]>([]);
  const [tabelasHonorariosOpts, setTabelasHonorariosOpts] = useState<string[]>([]);

  // Cliente autocomplete
  const [clienteSugestoes, setClienteSugestoes] = useState<string[]>([]);
  const [clienteSugestoesOpen, setClienteSugestoesOpen] = useState(false);
  const clienteDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  // Load select options
  useEffect(() => {
    const pick = (res: { data: unknown }, field: string) => {
      const outer = (res.data as { data?: unknown })?.data ?? res.data;
      const d = Array.isArray(outer) ? outer : ((outer as { data?: unknown })?.data ?? outer);
      return (Array.isArray(d) ? d : []).map((x: Record<string, string>) => x[field]).filter(Boolean).sort() as string[];
    };
    api.get("/v1/tabelas/areas").then(res => setAreasOpts(pick(res, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/tipos-tarefa").then(res => setTarefasOpts(pick(res, "descricao"))).catch(() => {});
    api.get("/v1/estrutura-organizacional").then(res => setSetoresOpts(pick(res, "setor"))).catch(() => {});
    api.get("/v1/tabelas/tipos-cobranca").then(res => setTiposCobrancaOpts(pick(res, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/tabela-honorarios").then(res => setTabelasHonorariosOpts(pick(res, "descricao"))).catch(() => {});
  }, []);

  // Tick every second to update running timers
  useEffect(() => {
    const id = setInterval(() => setTickTime(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/administrativo/cronometros")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data.data ?? []))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const buscarClientes = (valor: string) => {
    if (clienteDebounceRef.current) clearTimeout(clienteDebounceRef.current);
    if (!valor.trim() || valor.length < 2) { setClienteSugestoes([]); setClienteSugestoesOpen(false); return; }
    clienteDebounceRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(valor)}&limit=10&tipoCliente=true`);
        const inner = (res.data as { data?: unknown })?.data ?? res.data;
        const list: { nome: string }[] = Array.isArray(inner) ? inner : ((inner as { data?: { nome: string }[] })?.data ?? []);
        setClienteSugestoes(list.map(d => d.nome).filter(Boolean));
        setClienteSugestoesOpen(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
  };

  const computeTempo = (c: Cronometro): string => {
    if (c.status !== "em-andamento") return c.tempoTotal || "00:00:00";
    const start = new Date(c.inicio).getTime();
    const diff = Math.floor((tickTime - start) / 1000);
    const h = Math.floor(diff / 3600).toString().padStart(2, "0");
    const m = Math.floor((diff % 3600) / 60).toString().padStart(2, "0");
    const s = (diff % 60).toString().padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  const parseTempoToSeconds = (tempo: string): number => {
    const [h, m, s] = (tempo || "00:00:00").split(":").map(Number);
    return (h || 0) * 3600 + (m || 0) * 60 + (s || 0);
  };

  const handleToggleStatus = async (c: Cronometro) => {
    const newStatus = c.status === "em-andamento" ? "pausado" : "em-andamento";
    const tempoAtual = newStatus === "pausado" ? computeTempo(c) : undefined;

    // Ao retomar: ajusta inicio para (agora - tempo_acumulado) para o contador continuar de onde parou
    const adjustedInicio = newStatus === "em-andamento" && c.tempoTotal
      ? new Date(Date.now() - parseTempoToSeconds(c.tempoTotal) * 1000).toISOString()
      : undefined;

    try {
      let updatedItems = [...items];

      // Se for retomar, pausa automaticamente qualquer outro que esteja em andamento
      if (newStatus === "em-andamento") {
        const ativo = items.find(i => i.id !== c.id && i.status === "em-andamento");
        if (ativo) {
          const tempoAtivo = computeTempo(ativo);
          await api.put(`/v1/administrativo/cronometros/${ativo.id}`, {
            status: "pausado",
            tempoTotal: tempoAtivo,
          });
          updatedItems = updatedItems.map(i =>
            i.id === ativo.id ? { ...i, status: "pausado", tempoTotal: tempoAtivo } : i
          );
        }
      }

      const payload: Record<string, unknown> = { status: newStatus };
      if (tempoAtual) payload.tempoTotal = tempoAtual;
      if (adjustedInicio) payload.inicio = adjustedInicio;

      await api.put(`/v1/administrativo/cronometros/${c.id}`, payload);
      updatedItems = updatedItems.map(i =>
        i.id === c.id
          ? {
              ...i,
              status: newStatus,
              ...(tempoAtual ? { tempoTotal: tempoAtual } : {}),
              ...(adjustedInicio ? { inicio: adjustedInicio } : {}),
            }
          : i
      );

      setItems(updatedItems);
      showToast("success", newStatus === "pausado" ? "Cronômetro pausado" : "Cronômetro retomado");
    } catch {
      showToast("error", "Erro ao atualizar status");
    }
  };

  const handleFinalizar = (c: Cronometro) => {
    askConfirm({
      title: "Confirmar finalização",
      message: "Deseja finalizar este cronômetro? O registro será salvo em Lançamento de Atividades.",
      confirmLabel: "Finalizar",
      variant: "warning",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            const tempo = computeTempo(c);
            const agora = new Date().toISOString();

            // Cria lançamento em banco-horas com os dados do cronômetro
            await api.post("/v1/administrativo/banco-horas", {
              data: agora.slice(0, 10),
              processo: c.processo ?? "",
              clienteNome: c.clienteNome ?? "",
              executor: user?.name ?? "",
              area: c.area ?? "",
              tarefa: c.tarefa ?? "",
              setor: c.setor ?? "",
              tipoCobranca: c.tipoCobranca ?? "",
              tabelaHonorarios: c.tabelaHonorarios ?? "",
              valorDiferenciado: c.valorDiferenciado ?? 0,
              detalhamento: c.detalhamento ?? "",
              inicio: c.inicio,
              fim: agora,
              tempoTotal: tempo,
              cobrar: false,
            });

            // Remove o cronômetro da lista
            await api.delete(`/v1/administrativo/cronometros/${c.id}`);
            setItems((prev) => prev.filter((item) => item.id !== c.id));
            showToast("success", "Cronômetro finalizado e salvo em Lançamento de Atividades");
          } catch {
            showToast("error", "Erro ao finalizar cronômetro");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const openEdit = (c: Cronometro) => {
    setEditingId(c.id);
    setForm({
      processo: c.processo ?? "",
      clienteNome: c.clienteNome ?? "",
      tabelaHonorarios: c.tabelaHonorarios ?? "",
      area: c.area ?? "",
      tarefa: c.tarefa ?? "",
      setor: c.setor ?? "",
      tipoCobranca: c.tipoCobranca ?? "",
      valorDiferenciado: c.valorDiferenciado ?? 0,
      cobrar: (c as Cronometro & { cobrar?: boolean }).cobrar ?? false,
      detalhamento: c.detalhamento ?? "",
    });
    if (c.valorDiferenciado) {
      setValorDisplay(
        (c.valorDiferenciado).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      );
    } else {
      setValorDisplay("");
    }
    setShowModal(true);
  };

  const handleDelete = (c: Cronometro) => {
    askConfirm({
      title: "Excluir cronômetro",
      message: "Deseja excluir este cronômetro permanentemente?",
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/cronometros/${c.id}`);
            setItems((prev) => prev.filter((item) => item.id !== c.id));
            showToast("success", "Cronômetro excluído");
          } catch {
            showToast("error", "Erro ao excluir cronômetro");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/v1/administrativo/cronometros/${editingId}`, form);
        showToast("success", "Cronômetro atualizado");
      } else {
        const payload = {
          ...form,
          inicio: new Date().toISOString(),
          status: "em-andamento",
        };
        await api.post("/v1/administrativo/cronometros", payload);
        showToast("success", "Cronômetro iniciado");
      }
      setShowModal(false);
      setEditingId(null);
      setForm(emptyForm());
      setValorDisplay("");
      load();
    } catch {
      showToast("error", editingId ? "Erro ao atualizar cronômetro" : "Erro ao iniciar cronômetro");
    } finally {
      setSaving(false);
    }
  };

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((c) =>
      c.processo?.toLowerCase().includes(q) ||
      c.clienteNome?.toLowerCase().includes(q) ||
      c.tarefa?.toLowerCase().includes(q) ||
      c.area?.toLowerCase().includes(q) ||
      c.status?.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const setField = (key: keyof ReturnType<typeof emptyForm>, value: string | number | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Timer size={20} className="text-brand-600" />
          <div>
            <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Cronômetros</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <button className={btnPrimaryCls} onClick={async () => {
          const ativo = items.find(i => i.status === "em-andamento");
          if (ativo) {
            const tempo = computeTempo(ativo);
            try {
              await api.put(`/v1/administrativo/cronometros/${ativo.id}`, { status: "pausado", tempoTotal: tempo });
              setItems(prev => prev.map(i => i.id === ativo.id ? { ...i, status: "pausado", tempoTotal: tempo } : i));
            } catch { /* segue mesmo se falhar */ }
          }
          setEditingId(null);
          setForm(emptyForm());
          setValorDisplay("");
          setShowModal(true);
        }}>
          <Plus size={15} /> Iniciar
        </button>
      </div>

      {/* Busca rápida */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="inicio" className={cn(thCls, "text-right")}>Início</ThOrdenavel>
                <th className={thCls}>Tempo</th>
                <ThOrdenavel ordem={ordem} campo="processo" className={thCls}>Processo</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tarefa" className={thCls}>Tarefa</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={7} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={7} aoTentarDeNovo={() => load()} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={7} titulo="Nenhum cronômetro encontrado" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                paginatedItems.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{new Date(c.inicio).toLocaleString("pt-BR")}</td>
                    <td className={`${tdCls} font-mono font-semibold ${c.status === "em-andamento" ? "text-green-600 dark:text-green-400" : ""}`}>
                      {computeTempo(c)}
                    </td>
                    <td className={tdCls}>{c.processo}</td>
                    <td className={tdCls}>{c.clienteNome}</td>
                    <td className={tdCls}>{c.tarefa}</td>
                    <td className={tdCls}>
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_CLS[c.status] ?? ""}`}>
                        {STATUS_LABEL[c.status] ?? c.status}
                      </span>
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        {c.status === "em-andamento" && (
                          <button className={iconBtnCls} title="Pausar" onClick={() => handleToggleStatus(c)}>
                            <Pause size={15} />
                          </button>
                        )}
                        {c.status === "pausado" && (
                          <button className={iconBtnCls} title="Reiniciar tarefa pausada" onClick={() => handleToggleStatus(c)}>
                            <RotateCcw size={15} />
                          </button>
                        )}
                        {c.status !== "finalizado" && (
                          <button className={iconBtnCls} title="Finalizar" onClick={() => handleFinalizar(c)}>
                            <Square size={15} />
                          </button>
                        )}
                        <button className={iconBtnCls} title="Editar" onClick={() => openEdit(c)}>
                          <Pencil size={15} />
                        </button>
                        {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => handleDelete(c)}>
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
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      {/* Modal — Iniciar Cronômetro */}
      {showModal && (
        <Janela aoFechar={() => { setShowModal(false); setEditingId(null); setForm(emptyForm()); setValorDisplay(""); }} className={modalOverlayCls} onClick={() => setShowModal(false)}>
          <div className={modalBoxCls} onClick={(e) => e.stopPropagation()}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingId ? "Editar Cronômetro" : "Iniciar Cronômetro"}</h2>
              <button aria-label="Fechar" className="text-gray-400 hover:text-gray-600 transition" onClick={() => { setShowModal(false); setEditingId(null); setForm(emptyForm()); setValorDisplay(""); }}>
                <X size={20} />
              </button>
            </div>

            <div className="p-6 grid grid-cols-2 gap-4">

              {/* Processo (só Jurídico) + Cliente */}
              {hasJuridico && (
                <div className="col-span-2">
                  <label className={labelCls}>Processo</label>
                  <div className="relative">
                    <input
                      className={`${inputCls} pr-7`}
                      value={form.processo}
                      onChange={(e) => setField("processo", e.target.value)}
                      placeholder="Número ou nome do processo..."
                      autoComplete="off"
                    />
                    {form.processo && (
                      <button aria-label="Fechar" type="button" onClick={() => setField("processo", "")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Cliente */}
              <div className={hasJuridico ? "" : "col-span-2"}>
                <label className={labelCls}>Cliente</label>
                <div className="relative">
                  <input
                    className={`${inputCls} pr-7`}
                    value={form.clienteNome}
                    onChange={(e) => { setField("clienteNome", e.target.value); buscarClientes(e.target.value); }}
                    onFocus={() => { if (clienteSugestoes.length > 0) setClienteSugestoesOpen(true); }}
                    onBlur={() => setTimeout(() => setClienteSugestoesOpen(false), 150)}
                    placeholder="Digite o nome do cliente..."
                    autoComplete="off"
                  />
                  {form.clienteNome && (
                    <button aria-label="Fechar" type="button" onClick={() => { setField("clienteNome", ""); setClienteSugestoes([]); setClienteSugestoesOpen(false); }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                      <X size={13} />
                    </button>
                  )}
                  {clienteSugestoesOpen && clienteSugestoes.length > 0 && (
                    <ul className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg max-h-48 overflow-y-auto text-sm">
                      {clienteSugestoes.map((nome, i) => (
                        <li key={i} onMouseDown={() => { setField("clienteNome", nome); setClienteSugestoesOpen(false); }}
                          className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-800 dark:text-gray-200">
                          {nome}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Tabela de Honorários (só Jurídico) */}
              {hasJuridico && (
                <div>
                  <label htmlFor="cronometros-tabela-de-honorarios" className={labelCls}>Tabela de Honorários</label>
                  <ComCadastroRapido tipo="tabela-honorarios" nomeItem="tabela de honorários" aoCriar={(i) => { setTabelasHonorariosOpts((l) => comTextoNovo(l, i.descricao)); setField("tabelaHonorarios", i.descricao); }}>
                    <select id="cronometros-tabela-de-honorarios" className={inputCls} value={form.tabelaHonorarios} onChange={(e) => setField("tabelaHonorarios", e.target.value)}>
                      <option value="">— Selecione —</option>
                      {tabelasHonorariosOpts.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
              )}

              {/* Área */}
              <div>
                <label htmlFor="cronometros-area" className={labelCls}>Área</label>
                <ComCadastroRapido tipo="areas" nomeItem="área" aoCriar={(i) => { setAreasOpts((l) => comTextoNovo(l, i.descricao)); setField("area", i.descricao); }}>
                  <select id="cronometros-area" className={inputCls} value={form.area} onChange={(e) => setField("area", e.target.value)}>
                    <option value="">— Selecione —</option>
                    {areasOpts.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </ComCadastroRapido>
              </div>

              {/* Tarefa */}
              <div>
                <label htmlFor="cronometros-tarefa" className={labelCls}>Tarefa</label>
                <ComCadastroRapido tipo="tipos-tarefa" nomeItem="tipo de tarefa" aoCriar={(i) => { setTarefasOpts((l) => comTextoNovo(l, i.descricao)); setField("tarefa", i.descricao); }}>
                  <select id="cronometros-tarefa" className={inputCls} value={form.tarefa} onChange={(e) => setField("tarefa", e.target.value)}>
                    <option value="">— Selecione —</option>
                    {tarefasOpts.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </ComCadastroRapido>
              </div>

              {/* Setor */}
              <div>
                <label htmlFor="cronometros-setor" className={labelCls}>Setor</label>
                <select id="cronometros-setor" className={inputCls} value={form.setor} onChange={(e) => setField("setor", e.target.value)}>
                  <option value="">— Selecione —</option>
                  {setoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>

              {/* Tipo de Cobrança */}
              <div>
                <label htmlFor="cronometros-tipo-de-cobranca" className={labelCls}>Tipo de Cobrança</label>
                <ComCadastroRapido tipo="tipos-cobranca" nomeItem="tipo de cobrança" aoCriar={(i) => { setTiposCobrancaOpts((l) => comTextoNovo(l, i.descricao)); setField("tipoCobranca", i.descricao); }}>
                  <select id="cronometros-tipo-de-cobranca" className={inputCls} value={form.tipoCobranca} onChange={(e) => setField("tipoCobranca", e.target.value)}>
                    <option value="">— Selecione —</option>
                    {tiposCobrancaOpts.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </ComCadastroRapido>
              </div>

              {/* Valor Diferenciado + Cobrar */}
              <div className="col-span-2 flex items-end gap-3">
                <div className="w-[30%]">
                  <label className={labelCls}>Valor Diferenciado</label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      className={`${inputCls} pr-6`}
                      value={valorDisplay}
                      placeholder="R$ 0,00"
                      onChange={(e) => {
                        const masked = maskCurrency(e.target.value);
                        setValorDisplay(masked);
                        const digits = e.target.value.replace(/\D/g, "");
                        setField("valorDiferenciado", digits ? parseInt(digits, 10) / 100 : 0);
                      }}
                    />
                    {valorDisplay && (
                      <button aria-label="Limpar" type="button" onClick={() => { setValorDisplay(""); setField("valorDiferenciado", 0); }}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                        <X size={11} />
                      </button>
                    )}
                  </div>
                </div>
                <label className={`${checkLabelCls} whitespace-nowrap pb-1.5 ml-auto`}>
                  <input
                    type="checkbox"
                    className={checkboxCls}
                    checked={form.cobrar ?? false}
                    onChange={(e) => setField("cobrar", e.target.checked)}
                  />
                  Cobrar
                </label>
              </div>

              {/* Detalhamento */}
              <div className="col-span-2">
                <label htmlFor="cronometros-detalhamento" className={labelCls}>Detalhamento</label>
                <textarea id="cronometros-detalhamento" className={textareaCls} value={form.detalhamento} onChange={(e) => setField("detalhamento", e.target.value)} />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => { setShowModal(false); setEditingId(null); setForm(emptyForm()); setValorDisplay(""); }}>
                Cancelar
              </button>
              {(editingId ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 size={15} className="animate-spin" /> : editingId ? <Pencil size={15} /> : <Play size={15} />}
                {editingId ? "Gravar alterações" : "Iniciar cronômetro"}
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
