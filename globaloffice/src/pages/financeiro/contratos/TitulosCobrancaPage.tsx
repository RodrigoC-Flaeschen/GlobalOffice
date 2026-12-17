/*
 * TitulosCobrancaPage — Financeiro > Contratos > Títulos de Cobrança
 * Lista títulos (faturas) gerados a partir de contratos ativos e permite gerar novos
 * em lote, aplicando um conjunto de filtros (cliente, escritório, tipo de cobrança,
 * série de NFe, centro de custo, forma de pagamento).
 */
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Search, X, Eraser, Receipt, Loader2, Eye } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  checkboxCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  searchInputCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { IdBadge } from "../../../components/common/IdBadge";
import { formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";
import { ComCadastroRapido } from "../../../components/common/CadastroRapidoTabela";
import { comItemNovo } from "../../../components/common/cadastroRapido";

interface OpcaoSelect {
  id: number;
  descricao: string;
}

interface Titulo {
  id: number;
  numero: string | null;
  data: string;
  valor: number;
  status: string;
  contratoId: number | null;
  cliente: string;
}

interface ContratoDetalhe {
  numero: string | null;
  status: string;
  dataInicio: string | null;
  dataFim: string | null;
  valor: number | null;
  indiceCorrecao: string | null;
  escritorioId: number | null;
  observacoes: string | null;
}

const STATUS_BADGE: Record<string, string> = {
  aberto: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  vencido: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  pago: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  cancelado: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400",
};

const CONTRATO_STATUS_BADGE: Record<string, string> = {
  ativo: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  encerrado: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
  cancelado: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

export default function TitulosCobrancaPage() {
  const pode = usePermission("titulos-cobranca");
  const { toast, showToast } = useToast();

  // Filtro — Cliente (autocomplete)
  const [clienteNome, setClienteNome] = useState("");
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [clienteSugestoes, setClienteSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipClienteSearchRef = useRef(false);

  // Filtros — selects
  const [escritorios, setEscritorios] = useState<OpcaoSelect[]>([]);
  const [tiposCobranca, setTiposCobranca] = useState<OpcaoSelect[]>([]);
  const [seriesNfe, setSeriesNfe] = useState<OpcaoSelect[]>([]);
  const [centrosCusto, setCentrosCusto] = useState<OpcaoSelect[]>([]);
  const [formasPagamento, setFormasPagamento] = useState<OpcaoSelect[]>([]);

  const [escritorioId, setEscritorioId] = useState("");
  const [tipoCobrancaId, setTipoCobrancaId] = useState("");
  const [serieNfeId, setSerieNfeId] = useState("");
  const [centroCustoId, setCentroCustoId] = useState("");
  const [formaPagamentoId, setFormaPagamentoId] = useState("");

  const [items, setItems] = useState<Titulo[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useState("");
  const [gerando, setGerando] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());

  const [detalheModal, setDetalheModal] = useState<{ open: boolean; loading: boolean; cliente: string; contrato: ContratoDetalhe | null }>(
    { open: false, loading: false, cliente: "", contrato: null },
  );

  useEffect(() => {
    if (skipClienteSearchRef.current) { skipClienteSearchRef.current = false; return; }
    const q = clienteNome.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: "true" } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setClienteDropdown(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [clienteNome]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    api.get("/v1/escritorios").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setEscritorios(lista.map((e: any) => ({ id: e.id, descricao: e.escritorio ?? e.nome ?? "" })));
    }).catch(() => setEscritorios([]));

    api.get("/v1/tabelas/tipos-cobranca").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setTiposCobranca(lista.map((t: any) => ({ id: t.id, descricao: t.descricao })));
    }).catch(() => setTiposCobranca([]));

    api.get("/v1/tabelas/series-nfe").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setSeriesNfe(lista.map((t: any) => ({ id: t.id, descricao: t.descricao })));
    }).catch(() => setSeriesNfe([]));

    api.get("/v1/tabelas/centros-custos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setCentrosCusto(lista.map((t: any) => ({ id: t.id, descricao: t.descricao })));
    }).catch(() => setCentrosCusto([]));

    api.get("/v1/cadastros/formas-pagamento").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setFormasPagamento(lista.map((f: any) => ({ id: f.id, descricao: f.descricao ?? f.opcao ?? "" })));
    }).catch(() => setFormasPagamento([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const params: Record<string, string> = {};
      if (clienteId) params.clienteId = String(clienteId);
      if (escritorioId) params.escritorioId = escritorioId;
      if (tipoCobrancaId) params.tipoCobrancaId = tipoCobrancaId;
      if (serieNfeId) params.serieNfeId = serieNfeId;
      if (centroCustoId) params.centroCustoId = centroCustoId;
      if (formaPagamentoId) params.formaPagamentoId = formaPagamentoId;
      const res = await api.get("/v1/financeiro/titulos", { params });
      setItems(Array.isArray(res.data) ? res.data : (res.data?.data ?? []));
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, [clienteId, escritorioId, tipoCobrancaId, serieNfeId, centroCustoId, formaPagamentoId]);

  useEffect(() => { load(); }, [load]);

  const handleApagarFiltro = () => {
    setClienteNome("");
    setClienteId(null);
    setEscritorioId("");
    setTipoCobrancaId("");
    setSerieNfeId("");
    setCentroCustoId("");
    setFormaPagamentoId("");
    setBusca("");
  };

  const handleGerarFaturas = async () => {
    setGerando(true);
    try {
      const body: Record<string, string> = {};
      if (clienteId) body.clienteId = String(clienteId);
      if (escritorioId) body.escritorioId = escritorioId;
      if (tipoCobrancaId) body.tipoCobrancaId = tipoCobrancaId;
      if (serieNfeId) body.serieNfeId = serieNfeId;
      if (centroCustoId) body.centroCustoId = centroCustoId;
      if (formaPagamentoId) body.formaPagamentoId = formaPagamentoId;
      const res = await api.post("/v1/financeiro/titulos/gerar", body);
      const resultado = res.data?.data ?? res.data;
      if (!resultado.total) {
        showToast("error", "Nenhum contrato ativo encontrado para os filtros selecionados.");
      } else {
        showToast("success", `${resultado.total} fatura(s) gerada(s) com sucesso.`);
        load();
      }
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setGerando(false);
    }
  };

  const toggleSelecionado = (id: number) => {
    setSelecionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleVerDetalhes = async (titulo: Titulo) => {
    if (!titulo.contratoId) {
      showToast("error", "Este título não está vinculado a um contrato.");
      return;
    }
    setDetalheModal({ open: true, loading: true, cliente: titulo.cliente, contrato: null });
    try {
      const res = await api.get(`/v1/financeiro/contratos/${titulo.contratoId}`);
      const contrato = res.data?.data ?? res.data;
      setDetalheModal({ open: true, loading: false, cliente: titulo.cliente, contrato });
    } catch (err) {
      showToast("error", getErrorMessage(err));
      setDetalheModal({ open: false, loading: false, cliente: "", contrato: null });
    }
  };

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (t) =>
        (t.cliente ?? "").toLowerCase().includes(q) ||
        (t.numero ?? "").toLowerCase().includes(q) ||
        String(t.id).includes(q),
    );
  }, [items, busca]);
  const ordem = useOrdenacao(filtered);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Títulos de Cobrança</h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          {pode.canCreate && <button className={btnPrimaryCls} onClick={handleGerarFaturas} disabled={gerando}>
            {gerando ? <Loader2 size={15} className="animate-spin" /> : <Receipt size={15} />}
            Gerar Faturas
          </button>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div ref={clienteRef} className="relative">
            <label htmlFor="titulos-cobranca-cliente" className={labelCls}>Cliente</label>
            <input id="titulos-cobranca-cliente"
              type="text"
              className={inputCls}
              placeholder="Nome do cliente"
              value={clienteNome}
              onChange={(e) => { setClienteNome(e.target.value); setClienteId(null); setClienteDropdown(true); }}
              onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
              autoComplete="off"
            />
            {clienteDropdown && clienteSugestoes.length > 0 && (
              <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                {clienteSugestoes.map((c) => (
                  <li
                    key={c.id}
                    className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                    onMouseDown={() => { skipClienteSearchRef.current = true; setClienteNome(c.nome); setClienteId(c.id); setClienteSugestoes([]); setClienteDropdown(false); }}
                  >
                    {c.nome}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label htmlFor="titulos-cobranca-escritorio" className={labelCls}>Escritório</label>
            <select id="titulos-cobranca-escritorio" className={selectCls} value={escritorioId} onChange={(e) => setEscritorioId(e.target.value)}>
              <option value="">--Selecione--</option>
              {escritorios.map((o) => (
                <option key={o.id} value={String(o.id)}>{o.descricao}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="titulos-cobranca-tipo-de-cobranca" className={labelCls}>Tipo de Cobrança</label>
            <ComCadastroRapido tipo="tipos-cobranca" nomeItem="tipo de cobrança" aoCriar={(i) => { setTiposCobranca((l) => comItemNovo(l, i)); setTipoCobrancaId(String(i.id)); }}>
              <select id="titulos-cobranca-tipo-de-cobranca" className={selectCls} value={tipoCobrancaId} onChange={(e) => setTipoCobrancaId(e.target.value)}>
                <option value="">--Selecione--</option>
                {tiposCobranca.map((o) => (
                  <option key={o.id} value={String(o.id)}>{o.descricao}</option>
                ))}
              </select>
            </ComCadastroRapido>
          </div>

          <div>
            <label htmlFor="titulos-cobranca-serie-nfe" className={labelCls}>Série NFe</label>
            <ComCadastroRapido tipo="series-nfe" nomeItem="série de NF-e" aoCriar={(i) => { setSeriesNfe((l) => comItemNovo(l, i)); setSerieNfeId(String(i.id)); }}>
              <select id="titulos-cobranca-serie-nfe" className={selectCls} value={serieNfeId} onChange={(e) => setSerieNfeId(e.target.value)}>
                <option value="">--Selecione--</option>
                {seriesNfe.map((o) => (
                  <option key={o.id} value={String(o.id)}>{o.descricao}</option>
                ))}
              </select>
            </ComCadastroRapido>
          </div>

          <div>
            <label htmlFor="titulos-cobranca-centro-de-custo" className={labelCls}>Centro de Custo</label>
            <ComCadastroRapido tipo="centros-custos" nomeItem="centro de custos" aoCriar={(i) => { setCentrosCusto((l) => comItemNovo(l, i)); setCentroCustoId(String(i.id)); }}>
              <select id="titulos-cobranca-centro-de-custo" className={selectCls} value={centroCustoId} onChange={(e) => setCentroCustoId(e.target.value)}>
                <option value="">--Selecione--</option>
                {centrosCusto.map((o) => (
                  <option key={o.id} value={String(o.id)}>{o.descricao}</option>
                ))}
              </select>
            </ComCadastroRapido>
          </div>

          <div>
            <label htmlFor="titulos-cobranca-forma-de-pagamento" className={labelCls}>Forma de Pagamento</label>
            <select id="titulos-cobranca-forma-de-pagamento" className={selectCls} value={formaPagamentoId} onChange={(e) => setFormaPagamentoId(e.target.value)}>
              <option value="">--Selecione--</option>
              {formasPagamento.map((o) => (
                <option key={o.id} value={String(o.id)}>{o.descricao}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className={searchInputCls}
          placeholder="Buscar por número ou cliente..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {busca && (
          <button aria-label="Limpar"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            onClick={() => setBusca("")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700/50">
              <tr>
                <ThOrdenavel ordem={ordem} campo="data" className={thCls}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numero" className={thCls}>Número</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valor" className={thCls + " text-right"}>Valor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Status</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={7} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={7} aoTentarDeNovo={() => load()} />
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className={tdCls + " text-center py-8"}>Nenhum título encontrado.</td></tr>
              ) : (
                ordem.itens.map((t) => (
                  <tr key={t.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(t.data)}</td>
                    <td className={tdCls}>{t.numero || "—"}</td>
                    <td className={tdCls}>{t.cliente}</td>
                    <td className={tdCls + " text-right font-medium text-gray-700 dark:text-gray-200"}>{fmtMoney(t.valor)}</td>
                    <td className={tdCls}>
                      <span className={"inline-block px-2 py-0.5 rounded-full text-xs font-semibold " + (STATUS_BADGE[t.status] ?? STATUS_BADGE.aberto)}>
                        {t.status.charAt(0).toUpperCase() + t.status.slice(1)}
                      </span>
                    </td>
                    <td className={tdIdCls}><IdBadge id={t.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-2">
                        <input
                          type="checkbox"
                          className={checkboxCls}
                          checked={selecionados.has(t.id)}
                          onChange={() => toggleSelecionado(t.id)}
                          title="Selecionar"
                        />
                        <button
                          className={iconBtnCls}
                          title="Ver detalhes"
                          onClick={() => handleVerDetalhes(t)}
                        >
                          <Eye className="w-4 h-4" />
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

      {detalheModal.open && (
        <Janela aoFechar={() => setDetalheModal({ open: false, loading: false, cliente: "", contrato: null })} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes do Contrato</h2>
              <button aria-label="Fechar"
                onClick={() => setDetalheModal({ open: false, loading: false, cliente: "", contrato: null })}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            {detalheModal.loading || !detalheModal.contrato ? (
              <div className="p-10 flex justify-center">
                <Loader2 className="animate-spin text-gray-400" size={24} />
              </div>
            ) : (
              <div className="p-6 grid grid-cols-2 gap-4">
                <div>
                  <p className={labelCls}>Número</p>
                  <p className="text-sm text-gray-800 dark:text-white">{detalheModal.contrato.numero || "—"}</p>
                </div>
                <div>
                  <p className={labelCls}>Status</p>
                  <span className={"inline-block px-2 py-0.5 rounded-full text-xs font-medium " + (CONTRATO_STATUS_BADGE[detalheModal.contrato.status] ?? CONTRATO_STATUS_BADGE.ativo)}>
                    {detalheModal.contrato.status}
                  </span>
                </div>
                <div>
                  <p className={labelCls}>Cliente</p>
                  <p className="text-sm text-gray-800 dark:text-white">{detalheModal.cliente || "—"}</p>
                </div>
                <div>
                  <p className={labelCls}>Escritório</p>
                  <p className="text-sm text-gray-800 dark:text-white">
                    {escritorios.find((e) => e.id === detalheModal.contrato?.escritorioId)?.descricao || "—"}
                  </p>
                </div>
                <div>
                  <p className={labelCls}>Data Início</p>
                  <p className="text-sm text-gray-800 dark:text-white">{fmtDate(detalheModal.contrato.dataInicio)}</p>
                </div>
                <div>
                  <p className={labelCls}>Data Fim</p>
                  <p className="text-sm text-gray-800 dark:text-white">{fmtDate(detalheModal.contrato.dataFim)}</p>
                </div>
                <div>
                  <p className={labelCls}>Valor</p>
                  <p className="text-sm text-gray-800 dark:text-white">{fmtMoney(detalheModal.contrato.valor)}</p>
                </div>
                <div>
                  <p className={labelCls}>Índice de Correção</p>
                  <p className="text-sm text-gray-800 dark:text-white">{detalheModal.contrato.indiceCorrecao || "—"}</p>
                </div>
                <div className="col-span-2">
                  <p className={labelCls}>Observações</p>
                  <p className="text-sm text-gray-800 dark:text-white">{detalheModal.contrato.observacoes || "—"}</p>
                </div>
              </div>
            )}
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setDetalheModal({ open: false, loading: false, cliente: "", contrato: null })}>
                Fechar
              </button>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
