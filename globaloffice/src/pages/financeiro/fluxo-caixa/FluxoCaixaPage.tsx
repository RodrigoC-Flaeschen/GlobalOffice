/*
 * FluxoCaixaPage — Fluxo de Caixa financeiro.
 * Rota: /financeiro/fluxo-caixa
 * API: GET /v1/financeiro/fluxo-caixa
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import {
  labelCls,
  selectCls,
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
  radioCls,
  checkLabelCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { TrendingUp, Loader2, Eraser, BarChart2, Search, X, Eye } from "lucide-react";
import { formatarMesAno as fmtMes, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";

interface FluxoMes {
  mes: string;
  totalReceitas: number;
  totalDespesas: number;
  saldo: number;
}

interface OpcaoSelect {
  id: number;
  descricao: string;
}

type OpcaoFluxo = "Geral" | "Mensal" | "Resultado financeiro";

const OPCOES: OpcaoFluxo[] = ["Geral", "Mensal", "Resultado financeiro"];

export default function FluxoCaixaPage() {
  const [items, setItems] = useState<FluxoMes[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [periodoDE, setPeriodoDE] = useState("");
  const [periodoATE, setPeriodoATE] = useState("");
  const [opcao, setOpcao] = useState<OpcaoFluxo>("Geral");
  const { toast, showToast } = useToast();

  const [escritorios, setEscritorios] = useState<OpcaoSelect[]>([]);
  const [gruposEconomicos, setGruposEconomicos] = useState<OpcaoSelect[]>([]);
  const [escritorioId, setEscritorioId] = useState("");
  const [grupoEconomicoId, setGrupoEconomicoId] = useState("");
  const [busca, setBusca] = useState("");

  useEffect(() => {
    api.get("/v1/escritorios").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setEscritorios(lista.map((e: any) => ({ id: e.id, descricao: e.escritorio ?? e.nome ?? "" })));
    }).catch(() => setEscritorios([]));

    api.get("/v1/tabelas/grupos-economicos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setGruposEconomicos(lista.map((g: any) => ({ id: g.id, descricao: g.descricao })));
    }).catch(() => setGruposEconomicos([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const params = new URLSearchParams();
      if (periodoDE) params.set("periodo_de", periodoDE);
      if (periodoATE) params.set("periodo_ate", periodoATE);
      if (escritorioId) params.set("escritorio_id", escritorioId);
      if (grupoEconomicoId) params.set("grupo_economico_id", grupoEconomicoId);
      params.set("opcao", opcao);
      const res = await api.get(`/v1/financeiro/fluxo-caixa?${params.toString()}`);
      const raw = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setItems(raw as FluxoMes[]);
    } catch {
      setErroCarga(true);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [periodoDE, periodoATE, escritorioId, grupoEconomicoId, opcao]);

  useEffect(() => {
    load();
  }, []);

  const handleApagarFiltro = () => {
    setPeriodoDE("");
    setPeriodoATE("");
    setEscritorioId("");
    setGrupoEconomicoId("");
    setOpcao("Geral");
    setBusca("");
  };

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((i) => fmtMes(i.mes).toLowerCase().includes(q));
  }, [items, busca]);

  const totalEntradas = useMemo(() => filtered.reduce((s, i) => s + (i.totalReceitas ?? 0), 0), [filtered]);
  const totalSaidas = useMemo(() => filtered.reduce((s, i) => s + (i.totalDespesas ?? 0), 0), [filtered]);
  const saldo = totalEntradas - totalSaidas;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Fluxo de Caixa</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {items.length} mês{items.length !== 1 ? "es" : ""} no fluxo
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          <button className={btnPrimaryCls} onClick={load} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : <BarChart2 size={15} />}
            Gerar Fluxo
          </button>
        </div>
      </div>

      {/* Filter card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label htmlFor="fluxo-caixa-escritorio" className={labelCls}>Escritório</label>
            <select id="fluxo-caixa-escritorio" className={selectCls} value={escritorioId} onChange={(e) => setEscritorioId(e.target.value)}>
              <option value="">--Selecione--</option>
              {escritorios.map((o) => (
                <option key={o.id} value={String(o.id)}>{o.descricao}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="fluxo-caixa-grupo-economico" className={labelCls}>Grupo Econômico</label>
            <select id="fluxo-caixa-grupo-economico" className={selectCls} value={grupoEconomicoId} onChange={(e) => setGrupoEconomicoId(e.target.value)}>
              <option value="">--Selecione--</option>
              {gruposEconomicos.map((o) => (
                <option key={o.id} value={String(o.id)}>{o.descricao}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className={`${labelCls} block mb-2`}>Período</label>
          <div className="flex items-center gap-2">
            <DateInput value={periodoDE} onChange={(e) => setPeriodoDE(e.target.value)} />
            <span className="text-xs text-gray-400">até</span>
            <DateInput value={periodoATE} onChange={(e) => setPeriodoATE(e.target.value)} />
          </div>
        </div>

        <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
          <label className={labelCls}>Opção</label>
          <div className="flex flex-wrap gap-4 mt-1">
            {OPCOES.map((op) => (
              <label key={op} className={checkLabelCls}>
                <input
                  type="radio"
                  className={radioCls}
                  name="opcaoFluxo"
                  value={op}
                  checked={opcao === op}
                  onChange={() => setOpcao(op)}
                />
                {op}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className={searchInputCls}
          placeholder="Buscar por mês..."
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

      {/* Table + Totals */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className={thCls}>Mês</th>
                <th className={thCls + " text-right"}>Entradas</th>
                <th className={thCls + " text-right"}>Saídas</th>
                <th className={thCls + " text-right"}>Saldo</th>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={6} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={6} aoTentarDeNovo={() => load()} />
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <TrendingUp size={32} strokeWidth={1.5} />
                      <span className="text-sm">Nenhum dado para o período selecionado</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <tr key={idx} className={trRowCls}>
                    <td className={tdCls + " font-medium text-gray-700 dark:text-gray-200"}>
                      {fmtMes(item.mes)}
                    </td>
                    <td className={tdCls + " text-right text-green-600 font-medium"}>
                      {fmtMoney(item.totalReceitas)}
                    </td>
                    <td className={tdCls + " text-right text-red-600 font-medium"}>
                      {fmtMoney(item.totalDespesas)}
                    </td>
                    <td className={tdCls + " text-right font-semibold " + (item.saldo >= 0 ? "text-green-700" : "text-red-700")}>
                      {fmtMoney(item.saldo)}
                    </td>
                    <td className={tdIdCls}><IdBadge id={idx + 1} /></td>
                    <td className={tdAcoesCls}>
                      <button
                        className={iconBtnCls}
                        title="Visualizar"
                        onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Totals section */}
        {!loading && filtered.length > 0 && (
          <div className="p-4 border-t border-gray-100 dark:border-gray-700 space-y-1">
            <div className="flex justify-between text-sm">
              <span className="font-medium text-gray-700 dark:text-gray-300">Total Entradas</span>
              <span className="text-green-600 font-semibold">{fmtMoney(totalEntradas)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="font-medium text-gray-700 dark:text-gray-300">Total Saídas</span>
              <span className="text-red-600 font-semibold">{fmtMoney(totalSaidas)}</span>
            </div>
            <div className="flex justify-between text-sm border-t pt-1 border-gray-100 dark:border-gray-600">
              <span className="font-bold text-gray-800 dark:text-white">Saldo</span>
              <span className={`font-bold ${saldo >= 0 ? "text-green-600" : "text-red-600"}`}>
                {fmtMoney(saldo)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
