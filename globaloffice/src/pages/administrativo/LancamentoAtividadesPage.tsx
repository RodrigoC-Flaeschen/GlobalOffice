/*
 * LancamentoAtividadesPage — Lançamento de Atividades (Banco de Horas)
 * CRUD completo sobre /v1/administrativo/banco-horas.
 * Filtro de período (últimos 5 dias por padrão).
 * Modal de registro com cálculo automático de tempo total.
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import {
  inputCls,
  labelCls,
  textareaCls,
  btnPrimaryCls,
  btnSecondaryCls,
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
  checkboxCls,
  checkLabelCls,
  thAcoesCls,
  tdAcoesCls,
  thIdCls,
  tdIdCls,
  fmtDate,
  maskCurrency,
} from "../../styles/form";
import { Pencil, Trash2, Plus, Loader2, X, Timer, Search } from "lucide-react";
import { DateInput } from "../../components/ui/DateInput";
import { IdBadge } from "../../components/common/IdBadge";
import { useAuthContext } from "../../context/AuthContext";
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

interface LancamentoBH {
  id: number;
  data: string;
  processo: string;
  advogado: string;
  clienteNome: string;
  tarefa: string;
  tempoTotal: string;
  inicio: string;
  fim: string;
  detalhamento: string;
  area?: string;
  executor?: string;
  setor?: string;
  tipoCobranca?: string;
  tabelaHonorarios?: string;
  cobrar?: boolean;
  valorDiferenciado?: number;
}

const getLast5Days = () => {
  const now = new Date();
  const ago = new Date();
  ago.setDate(ago.getDate() - 5);
  return {
    de: ago.toISOString().slice(0, 10),
    ate: now.toISOString().slice(0, 10),
  };
};

const emptyForm = (): Partial<LancamentoBH> => ({
  data: new Date().toISOString().slice(0, 10),
  processo: "",
  clienteNome: "",
  area: "",
  executor: "",
  tarefa: "",
  setor: "",
  tipoCobranca: "",
  tabelaHonorarios: "",
  detalhamento: "",
  inicio: new Date().toISOString().slice(0, 19),
  fim: "",
  tempoTotal: "",
  cobrar: false,
  valorDiferenciado: 0,
});

export default function LancamentoAtividadesPage() {
  const pode = usePermission("lancamento-atividades");
  const { user } = useAuthContext();
  const hasJuridico = user?.isMasterTenant || (user?.modules ?? []).includes("juridico");
  const defaultPeriodo = getLast5Days();
  const [items, setItems] = useState<LancamentoBH[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<Partial<LancamentoBH>>(emptyForm());
  const [periodoDE, setPeriodoDE] = useState(defaultPeriodo.de);
  const [periodoATE, setPeriodoATE] = useState(defaultPeriodo.ate);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [areasOpts, setAreasOpts] = useState<string[]>([]);
  const [executoresOpts, setExecutoresOpts] = useState<string[]>([]);
  const [setoresOpts, setSetoresOpts] = useState<string[]>([]);
  const [tarefasOpts, setTarefasOpts] = useState<string[]>([]);
  const [tiposCobrancaOpts, setTiposCobrancaOpts] = useState<string[]>([]);
  const [tabelasHonorariosOpts, setTabelasHonorariosOpts] = useState<string[]>([]);
  const [clienteSugestoes, setClienteSugestoes] = useState<string[]>([]);
  const [clienteSugestoesOpen, setClienteSugestoesOpen] = useState(false);
  const clienteSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [valorDisplay, setValorDisplay] = useState("");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/administrativo/banco-horas")
      .then((res) => {
        const inner = res.data?.data ?? res.data;
        setItems(Array.isArray(inner) ? inner : []);
      })
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const pick = (res: { data: unknown }, field: string) => {
      const outer = (res.data as { data?: unknown })?.data ?? res.data;
      const d = Array.isArray(outer) ? outer : ((outer as { data?: unknown })?.data ?? outer);
      return (Array.isArray(d) ? d : []).map((x: Record<string, string>) => x[field]).filter(Boolean).sort() as string[];
    };
    api.get("/v1/tabelas/areas").then(res => setAreasOpts(pick(res, "descricao"))).catch(() => {});
    api.get("/v1/users").then(res => setExecutoresOpts(pick(res, "nome"))).catch(() => {});
    api.get("/v1/estrutura-organizacional").then(res => setSetoresOpts(pick(res, "setor"))).catch(() => {});
    api.get("/v1/tabelas/tipos-tarefa").then(res => setTarefasOpts(pick(res, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/tipos-cobranca").then(res => setTiposCobrancaOpts(pick(res, "descricao"))).catch(() => {});
    api.get("/v1/tabelas/tabela-honorarios").then(res => setTabelasHonorariosOpts(pick(res, "descricao"))).catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    return items.filter((b) => {
      const dataISO = (b.inicio ?? b.data ?? "").slice(0, 10);
      if (periodoDE && dataISO < periodoDE) return false;
      if (periodoATE && dataISO > periodoATE) return false;
      if (busca.trim()) {
        const q = busca.toLowerCase();
        return [b.processo, b.clienteNome, b.advogado, b.tarefa, b.executor, b.area, b.tempoTotal]
          .some(f => f?.toLowerCase().includes(q));
      }
      return true;
    });
  }, [items, periodoDE, periodoATE, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const setField = <K extends keyof LancamentoBH>(key: K, value: LancamentoBH[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      // Recalculate tempoTotal when fim changes
      if (key === "fim" || key === "inicio") {
        const inicio = key === "inicio" ? (value as string) : prev.inicio;
        const fim = key === "fim" ? (value as string) : prev.fim;
        if (inicio && fim) {
          const diff = new Date(fim as string).getTime() - new Date(inicio as string).getTime();
          if (diff > 0) {
            const h = Math.floor(diff / 3600000).toString().padStart(2, "0");
            const m = Math.floor((diff % 3600000) / 60000).toString().padStart(2, "0");
            const s = Math.floor((diff % 60000) / 1000).toString().padStart(2, "0");
            next.tempoTotal = `${h}:${m}:${s}`;
          } else {
            next.tempoTotal = "";
          }
        } else {
          next.tempoTotal = "";
        }
      }
      return next;
    });
  };

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm());
    setValorDisplay("");
    setShowModal(true);
  };

  const openEdit = (item: LancamentoBH) => {
    setEditingId(item.id);
    setForm({ ...item });
    setValorDisplay(item.valorDiferenciado ? maskCurrency(String(Math.round((item.valorDiferenciado) * 100))) : "");
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // data sempre derivada do início (data real da atividade)
      const dataReal = form.inicio?.slice(0, 10) ?? form.data ?? new Date().toISOString().slice(0, 10);
      const payload = { ...form, data: dataReal };
      if (editingId) {
        await api.put(`/v1/administrativo/banco-horas/${editingId}`, payload);
        showToast("success", "Registro atualizado com sucesso");
      } else {
        await api.post("/v1/administrativo/banco-horas", payload);
        showToast("success", "Registro criado com sucesso");
      }
      // Ajusta o filtro de período para garantir que o registro salvo fique visível
      if (dataReal) {
        if (periodoDE && dataReal < periodoDE) setPeriodoDE(dataReal);
        if (periodoATE && dataReal > periodoATE) setPeriodoATE(dataReal);
      }
      setShowModal(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar registro");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = useCallback(
    (id: number) => {
      askConfirm({
        message: "Deseja excluir este registro?",
        onConfirm: async () => {
          // A janela só fecha no fim, mostrando o andamento enquanto grava.
          try {
            try {
              await api.delete(`/v1/administrativo/banco-horas/${id}`);
              setItems((prev) => prev.filter((b) => b.id !== id));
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

  const buscarClientes = useCallback((texto: string) => {
    if (clienteSearchRef.current) clearTimeout(clienteSearchRef.current);
    if (!texto.trim() || texto.length < 2) { setClienteSugestoes([]); setClienteSugestoesOpen(false); return; }
    clienteSearchRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(texto)}&limit=10&tipoCliente=true`);
        const inner = (res.data as { data?: unknown })?.data ?? res.data;
        const data: { nome: string }[] = Array.isArray(inner) ? inner : ((inner as { data?: { nome: string }[] })?.data ?? []);
        setClienteSugestoes(data.map(d => d.nome).filter(Boolean));
        setClienteSugestoesOpen(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
  }, []);


  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="space-y-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Lançamento de Atividades</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex items-end justify-between gap-4">
          <div>
            <label className={`${labelCls} block mb-2`}>Período</label>
            <div className="flex items-center gap-2">
              <DateInput value={periodoDE} onChange={e => setPeriodoDE(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={periodoATE} onChange={e => setPeriodoATE(e.target.value)} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              className={btnSecondaryCls}
              onClick={() => (window.location.href = "/administrativo/banco-horas/cronometros")}
            >
              <Timer size={15} /> Cronômetro
            </button>
            {pode.canCreate && <button className={btnPrimaryCls} onClick={openNew}>
              <Plus size={16} /> Novo
            </button>}
          </div>
        </div>
      </div>

      {/* Busca */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={14} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="inicio" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                {hasJuridico && <th className={thCls}>Processo</th>}
                <ThOrdenavel ordem={ordem} campo="executor" className={thCls}>Executor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tarefa" className={thCls}>Tarefa</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="tempoTotal" className={thCls}>Tempo</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={hasJuridico ? 8 : 7} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={hasJuridico ? 8 : 7} aoTentarDeNovo={() => load()} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={hasJuridico ? 8 : 7} titulo="Nenhuma atividade lançada" acao={{ rotulo: "Lançar atividade", aoClicar: openNew }} filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                paginatedItems.map((b) => (
                  <tr key={b.id} className={trRowCls}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(b.inicio ?? b.data)}</td>
                    {hasJuridico && <td className={tdCls}>{b.processo}</td>}
                    <td className={tdCls}>{b.executor}</td>
                    <td className={tdCls}>{b.clienteNome}</td>
                    <td className={tdCls}>{b.tarefa}</td>
                    <td className={tdCls}>{b.tempoTotal}</td>
                    <td className={tdIdCls}><IdBadge id={b.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        <button className={iconBtnCls} title="Editar" onClick={() => openEdit(b)}>
                          <Pencil size={15} />
                        </button>
                        {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => handleDelete(b.id)}>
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

      {/* Modal */}
      {showModal && (
        <Janela aoFechar={() => setShowModal(false)} className={modalOverlayCls} onClick={() => setShowModal(false)}>
          <div className={`${modalBoxCls} !max-w-5xl`} onClick={(e) => e.stopPropagation()}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Registro de banco de horas</h2>
              <button aria-label="Fechar" className="text-gray-400 hover:text-gray-600 transition" onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="p-6 grid grid-cols-2 gap-4">

              {/* Data */}
              <div>
                <label htmlFor="lancamento-atividades-data" className={labelCls}>Data</label>
                <DateInput id="lancamento-atividades-data"
                  value={(form.data ?? "").slice(0, 10)}
                  onChange={e => setField("data", e.target.value)}
                  placeholder="dd/mm/aaaa"
                  className={inputCls}
                />
              </div>

              {/* espaço vazio para manter grid de 2 colunas */}
              <div />

              {/* Linha 1: Cliente | Processo */}
              <div>
                <label className={labelCls}>Cliente</label>
                <div className="relative">
                  <input
                    className={`${inputCls} pr-7`}
                    value={form.clienteNome ?? ""}
                    onChange={e => { setField("clienteNome", e.target.value); buscarClientes(e.target.value); }}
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

              {hasJuridico && (
                <div>
                  <label className={labelCls}>Processo</label>
                  <div className="relative">
                    <input
                      className={`${inputCls} pr-7`}
                      value={form.processo ?? ""}
                      onChange={e => setField("processo", e.target.value)}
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

              {/* Linha 2: Área | Executor Responsável */}
              <div>
                <label htmlFor="lancamento-atividades-area" className={labelCls}>Área</label>
                <ComCadastroRapido tipo="areas" nomeItem="área" aoCriar={(i) => { setAreasOpts((l) => comTextoNovo(l, i.descricao)); setField("area", i.descricao); }}>
                  <select id="lancamento-atividades-area" className={inputCls} value={form.area ?? ""} onChange={e => setField("area", e.target.value)}>
                    <option value="">— Selecione —</option>
                    {areasOpts.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </ComCadastroRapido>
              </div>

              <div>
                <label htmlFor="lancamento-atividades-executor-responsavel" className={labelCls}>Executor Responsável</label>
                <select id="lancamento-atividades-executor-responsavel" className={inputCls} value={form.executor ?? ""} onChange={e => setField("executor", e.target.value)}>
                  <option value="">— Selecione —</option>
                  {executoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>

              {/* Linha 3: Tarefa | Setor */}
              <div>
                <label htmlFor="lancamento-atividades-tarefa" className={labelCls}>Tarefa</label>
                <ComCadastroRapido tipo="tipos-tarefa" nomeItem="tipo de tarefa" aoCriar={(i) => { setTarefasOpts((l) => comTextoNovo(l, i.descricao)); setField("tarefa", i.descricao); }}>
                  <select id="lancamento-atividades-tarefa" className={inputCls} value={form.tarefa ?? ""} onChange={e => setField("tarefa", e.target.value)}>
                    <option value="">— Selecione —</option>
                    {tarefasOpts.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </ComCadastroRapido>
              </div>

              <div>
                <label htmlFor="lancamento-atividades-setor" className={labelCls}>Setor</label>
                <select id="lancamento-atividades-setor" className={inputCls} value={form.setor ?? ""} onChange={e => setField("setor", e.target.value)}>
                  <option value="">— Selecione —</option>
                  {setoresOpts.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>

              {/* Linha 4: Tipo Cobrança | Tabela Honorários */}
              <div>
                <label htmlFor="lancamento-atividades-tipo-de-cobranca" className={labelCls}>Tipo de Cobrança</label>
                <ComCadastroRapido tipo="tipos-cobranca" nomeItem="tipo de cobrança" aoCriar={(i) => { setTiposCobrancaOpts((l) => comTextoNovo(l, i.descricao)); setField("tipoCobranca", i.descricao); }}>
                  <select id="lancamento-atividades-tipo-de-cobranca" className={inputCls} value={form.tipoCobranca ?? ""} onChange={e => setField("tipoCobranca", e.target.value)}>
                    <option value="">— Selecione —</option>
                    {tiposCobrancaOpts.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </ComCadastroRapido>
              </div>

              {hasJuridico && (
                <div>
                  <label htmlFor="lancamento-atividades-tabela-de-honorarios" className={labelCls}>Tabela de Honorários</label>
                  <ComCadastroRapido tipo="tabela-honorarios" nomeItem="tabela de honorários" aoCriar={(i) => { setTabelasHonorariosOpts((l) => comTextoNovo(l, i.descricao)); setField("tabelaHonorarios", i.descricao); }}>
                    <select id="lancamento-atividades-tabela-de-honorarios" className={inputCls} value={form.tabelaHonorarios ?? ""} onChange={e => setField("tabelaHonorarios", e.target.value)}>
                      <option value="">— Selecione —</option>
                      {tabelasHonorariosOpts.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
              )}

              {/* Linha 5: Detalhamento full width */}
              <div className="col-span-2">
                <label className={labelCls}>Detalhamento</label>
                <div className="relative">
                  <textarea className={`${textareaCls} pr-7`} value={form.detalhamento ?? ""} onChange={e => setField("detalhamento", e.target.value)} />
                  {form.detalhamento && (
                    <button aria-label="Fechar" type="button" onClick={() => setField("detalhamento", "")}
                      className="absolute right-2 top-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* Linha 6: Início | Fim | Tempo Total | Valor Diferenciado | Cobrar — tudo na mesma faixa */}
              <div className="col-span-2">
                <div className="flex items-end gap-3 flex-nowrap">
                  <div>
                    <label className={labelCls}>Início</label>
                    <div className="flex gap-1.5 items-center">
                      <div className="relative w-[115px] shrink-0">
                        <DateInput
                          value={form.inicio?.slice(0, 10) ?? ""}
                          onChange={e => setField("inicio", `${e.target.value}T${form.inicio?.slice(11) || "00:00:00"}`)}
                          placeholder="dd/mm/aaaa"
                          className={inputCls}
                        />
                        {form.inicio?.slice(0, 10) && (
                          <button aria-label="Fechar" type="button" onClick={() => setField("inicio", "")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                            <X size={13} />
                          </button>
                        )}
                      </div>
                      <div className="relative shrink-0">
                        <input
                          type="time"
                          step="1"
                          className={`${inputCls} !w-[94px]`}
                          value={form.inicio?.slice(11, 19) ?? ""}
                          onChange={e => setField("inicio", `${form.inicio?.slice(0, 10) || new Date().toISOString().slice(0, 10)}T${e.target.value}`)}
                        />
                        {form.inicio?.slice(11, 19) && (
                          <button aria-label="Fechar" type="button" onClick={() => setField("inicio", form.inicio?.slice(0, 10) ? `${form.inicio.slice(0, 10)}T` : "")}
                            className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                            <X size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Fim</label>
                    <div className="flex gap-1.5 items-center">
                      <div className="relative w-[115px] shrink-0">
                        <DateInput
                          value={form.fim?.slice(0, 10) ?? ""}
                          onChange={e => setField("fim", `${e.target.value}T${form.fim?.slice(11) || "00:00:00"}`)}
                          placeholder="dd/mm/aaaa"
                          className={inputCls}
                        />
                        {form.fim?.slice(0, 10) && (
                          <button aria-label="Fechar" type="button" onClick={() => setField("fim", "")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                            <X size={13} />
                          </button>
                        )}
                      </div>
                      <div className="relative shrink-0">
                        <input
                          type="time"
                          step="1"
                          className={`${inputCls} !w-[94px]`}
                          value={form.fim?.slice(11, 19) ?? ""}
                          onChange={e => setField("fim", `${form.fim?.slice(0, 10) || new Date().toISOString().slice(0, 10)}T${e.target.value}`)}
                        />
                        {form.fim?.slice(11, 19) && (
                          <button aria-label="Fechar" type="button" onClick={() => setField("fim", form.fim?.slice(0, 10) ? `${form.fim.slice(0, 10)}T` : "")}
                            className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                            <X size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pb-1.5 self-end whitespace-nowrap">
                    <span className="text-2xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Tempo Total: </span>
                    <span className="text-sm font-mono tracking-widest text-gray-800 dark:text-white">{form.tempoTotal ?? ""}</span>
                  </div>

                  <div className="ml-auto">
                    <label className={labelCls}>Valor Diferenciado</label>
                    <div className="relative inline-block">
                      <input
                        type="text"
                        inputMode="numeric"
                        className={`${inputCls} !w-[137px] pr-6`}
                        value={valorDisplay}
                        placeholder="R$ 0,00"
                        onChange={e => {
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

                  <label className={`${checkLabelCls} whitespace-nowrap pb-1.5`}>
                    <input type="checkbox" className={checkboxCls} checked={form.cobrar ?? false} onChange={e => setField("cobrar", e.target.checked)} />
                    Cobrar
                  </label>
                </div>
              </div>

            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setShowModal(false)}>
                Cancelar
              </button>
              {(editingId ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
