import { useState, useCallback } from "react";
import {
  inputCls,
  labelCls,
  btnPrimaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  radioCls,
  checkLabelCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";
import { FileText, Loader2 } from "lucide-react";
import { formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";

interface DreLinhaRaw {
  classificacao_id: string | null;
  tipo: string;
  total: string;
}

interface DreData {
  receitas: DreLinhaRaw[];
  despesas: DreLinhaRaw[];
  totalReceitas: number;
  totalDespesas: number;
  resultado: number;
}

const EMPTY: DreData = {
  receitas: [],
  despesas: [],
  totalReceitas: 0,
  totalDespesas: 0,
  resultado: 0,
};

export default function DrePage() {
  const [data, setData] = useState<DreData>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [periodoDE, setPeriodoDE] = useState("");
  const [periodoATE, setPeriodoATE] = useState("");
  const [opcao, setOpcao] = useState<"Geral" | "Mensal">("Geral");
  const { toast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const params = new URLSearchParams();
      if (periodoDE) params.set("periodo_de", periodoDE);
      if (periodoATE) params.set("periodo_ate", periodoATE);
      params.set("opcao", opcao);
      const res = await api.get(`/v1/financeiro/dre?${params.toString()}`);
      const d = res.data as DreData;
      setData({
        receitas: Array.isArray(d?.receitas) ? d.receitas : [],
        despesas: Array.isArray(d?.despesas) ? d.despesas : [],
        totalReceitas: Number(d?.totalReceitas ?? 0),
        totalDespesas: Number(d?.totalDespesas ?? 0),
        resultado: Number(d?.resultado ?? 0),
      });
    } catch {
      setErroCarga(true);
      setData(EMPTY);
    } finally {
      setLoading(false);
    }
  }, [periodoDE, periodoATE, opcao]);

  const totalLinhas = data.receitas.length + data.despesas.length;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
            DRE — Demonstrativo de Resultado
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {totalLinhas} linha{totalLinhas !== 1 ? "s" : ""} no demonstrativo
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="dre-periodo-de" className={labelCls}>Período De</label>
            <DateInput id="dre-periodo-de"
              value={periodoDE}
              onChange={e => setPeriodoDE(e.target.value)}
              placeholder="dd/mm/aaaa"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="dre-ate" className={labelCls}>Até</label>
            <DateInput id="dre-ate"
              value={periodoATE}
              onChange={e => setPeriodoATE(e.target.value)}
              placeholder="dd/mm/aaaa"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Opção</label>
            <div className="flex gap-4 mt-1">
              {(["Geral", "Mensal"] as const).map(op => (
                <label key={op} className={checkLabelCls}>
                  <input
                    type="radio"
                    className={radioCls}
                    name="opcaoDre"
                    value={op}
                    checked={opcao === op}
                    onChange={() => setOpcao(op)}
                  />
                  {op}
                </label>
              ))}
            </div>
          </div>
          <button className={btnPrimaryCls} onClick={load} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin mr-1 inline" /> : null}
            Gerar DRE
          </button>
        </div>
      </div>

      {/* Receitas */}
      {erroCarga && !loading && (
        <div className={`${tableCardCls} mb-4`}>
          <ErroCarregamento oQue="o DRE" aoTentarDeNovo={() => load()} />
        </div>
      )}

      <div className={tableCardCls}>
        <div className="px-4 pt-3 pb-2 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-green-700 dark:text-green-400 uppercase tracking-wide">
            Receitas
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className={thCls}>Centro de Custo / Conta</th>
                <th className={thCls + " text-right"}>Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={2} />
              ) : data.receitas.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-8 text-center">
                    <div className="flex flex-col items-center gap-1 text-gray-400">
                      <FileText size={24} strokeWidth={1.5} />
                      <span className="text-xs">Nenhuma receita no período</span>
                    </div>
                  </td>
                </tr>
              ) : (
                data.receitas.map((r, idx) => (
                  <tr key={idx} className={trRowCls}>
                    <td className={tdCls}>{r.classificacao_id ?? "Sem classificação"}</td>
                    <td className={tdCls + " text-right font-medium text-green-600"}>
                      {fmtMoney(Number(r.total))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading && data.receitas.length > 0 && (
          <div className="px-4 py-2 border-t border-gray-100 dark:border-gray-700 flex justify-between">
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Total Receitas</span>
            <span className="text-sm font-bold text-green-600">{fmtMoney(data.totalReceitas)}</span>
          </div>
        )}
      </div>

      {/* Despesas */}
      <div className={tableCardCls}>
        <div className="px-4 pt-3 pb-2 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-red-700 dark:text-red-400 uppercase tracking-wide">
            Despesas
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className={thCls}>Centro de Custo / Conta</th>
                <th className={thCls + " text-right"}>Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={2} />
              ) : data.despesas.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-8 text-center">
                    <div className="flex flex-col items-center gap-1 text-gray-400">
                      <FileText size={24} strokeWidth={1.5} />
                      <span className="text-xs">Nenhuma despesa no período</span>
                    </div>
                  </td>
                </tr>
              ) : (
                data.despesas.map((d, idx) => (
                  <tr key={idx} className={trRowCls}>
                    <td className={tdCls}>{d.classificacao_id ?? "Sem classificação"}</td>
                    <td className={tdCls + " text-right font-medium text-red-600"}>
                      {fmtMoney(Number(d.total))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading && data.despesas.length > 0 && (
          <div className="px-4 py-2 border-t border-gray-100 dark:border-gray-700 flex justify-between">
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Total Despesas</span>
            <span className="text-sm font-bold text-red-600">{fmtMoney(data.totalDespesas)}</span>
          </div>
        )}
      </div>

      {/* Resultado */}
      {!loading && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-gray-800 dark:text-white">
              Resultado do Período
            </span>
            <span
              className={`text-xl font-bold ${data.resultado >= 0 ? "text-green-600" : "text-red-600"}`}
            >
              {fmtMoney(data.resultado)}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {data.resultado >= 0 ? "Lucro" : "Prejuízo"} = Receitas − Despesas
          </p>
        </div>
      )}
    </div>
  );
}
