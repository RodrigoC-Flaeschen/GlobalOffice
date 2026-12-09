/*
 * FluxoCaixaPage — Fluxo de Caixa financeiro.
 * Rota: /financeiro/fluxo-caixa
 * API: GET /v1/financeiro/fluxo-caixa
 */
import { useState, useEffect, useMemo, useCallback } from "react";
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
import { TrendingUp, Loader2 } from "lucide-react";

interface FluxoItem {
  nomeConta: string;
  tipo: string;
  valor: number;
}

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

type OpcaoFluxo = "Geral" | "Mensal" | "Resultado financeiro";

const OPCOES: OpcaoFluxo[] = ["Geral", "Mensal", "Resultado financeiro"];

function isEntrada(tipo: string): boolean {
  const t = (tipo ?? "").toLowerCase();
  return t === "receita" || t === "entrada";
}

export default function FluxoCaixaPage() {
  const [items, setItems] = useState<FluxoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [periodoDE, setPeriodoDE] = useState("");
  const [periodoATE, setPeriodoATE] = useState("");
  const [opcao, setOpcao] = useState<OpcaoFluxo>("Geral");
  const { toast, showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (periodoDE) params.set("periodo_de", periodoDE);
      if (periodoATE) params.set("periodo_ate", periodoATE);
      params.set("opcao", opcao);
      const res = await api.get(`/v1/financeiro/fluxo-caixa?${params.toString()}`);
      const raw = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setItems(raw as FluxoItem[]);
    } catch {
      showToast("error", "Erro ao carregar fluxo de caixa");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [periodoDE, periodoATE, opcao]);

  useEffect(() => {
    load();
  }, []);

  const totalEntradas = useMemo(
    () => items.filter(i => isEntrada(i.tipo)).reduce((s, i) => s + (i.valor ?? 0), 0),
    [items]
  );
  const totalSaidas = useMemo(
    () => items.filter(i => !isEntrada(i.tipo)).reduce((s, i) => s + (i.valor ?? 0), 0),
    [items]
  );
  const saldo = totalEntradas - totalSaidas;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Fluxo de Caixa</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {items.length} linha{items.length !== 1 ? "s" : ""} no fluxo
          </p>
        </div>
      </div>

      {/* Filter card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className={labelCls}>Período De</label>
            <DateInput
              value={periodoDE}
              onChange={e => setPeriodoDE(e.target.value)}
              placeholder="dd/mm/aaaa"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Até</label>
            <DateInput
              value={periodoATE}
              onChange={e => setPeriodoATE(e.target.value)}
              placeholder="dd/mm/aaaa"
              className={inputCls}
            />
          </div>
          {/* Opção radios */}
          <div>
            <label className={labelCls}>Opção</label>
            <div className="flex flex-wrap gap-4 mt-1">
              {OPCOES.map(op => (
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
          <button className={btnPrimaryCls} onClick={load} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : null}
            Gerar Fluxo
          </button>
        </div>
      </div>

      {/* Table + Totals */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className={thCls}>Nome da Conta</th>
                <th className={thCls}>Tipo</th>
                <th className={thCls + " text-right"}>Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-12 text-center">
                    <Loader2 size={24} className="animate-spin mx-auto text-gray-400" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <TrendingUp size={32} strokeWidth={1.5} />
                      <span className="text-sm">Nenhum dado para o período selecionado</span>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={idx} className={trRowCls}>
                    <td className={tdCls + " font-medium text-gray-700 dark:text-gray-200"}>
                      {item.nomeConta || "—"}
                    </td>
                    <td className={tdCls}>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                          isEntrada(item.tipo)
                            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        }`}
                      >
                        {item.tipo || "—"}
                      </span>
                    </td>
                    <td
                      className={
                        tdCls +
                        " text-right font-medium " +
                        (isEntrada(item.tipo) ? "text-green-600" : "text-red-600")
                      }
                    >
                      {fmtMoney(item.valor)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Totals section */}
        {!loading && items.length > 0 && (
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
