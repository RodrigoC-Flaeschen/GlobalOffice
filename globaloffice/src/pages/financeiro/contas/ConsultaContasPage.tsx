/*
 * ConsultaContasPage — Visão consolidada de saldos por conta financeira.
 * Rota: /financeiro/contas/consulta
 * API: GET /v1/financeiro/fluxo-caixa
 * Mostra tabela de resumo: Conta | Saldo | Entradas | Saídas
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
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";
import { BarChart2, Loader2 } from "lucide-react";

interface ContaSaldo {
  conta: string;
  saldo: number;
  entradas: number;
  saidas: number;
}

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

export default function ConsultaContasPage() {
  const [items, setItems] = useState<ContaSaldo[]>([]);
  const [loading, setLoading] = useState(false);
  const [periodoDE, setPeriodoDE] = useState("");
  const [periodoATE, setPeriodoATE] = useState("");
  const { toast, showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (periodoDE) params.set("periodo_de", periodoDE);
      if (periodoATE) params.set("periodo_ate", periodoATE);
      const qs = params.toString();
      const res = await api.get(`/v1/financeiro/fluxo-caixa${qs ? "?" + qs : ""}`);
      const raw = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setItems(raw as ContaSaldo[]);
    } catch {
      showToast("error", "Erro ao carregar dados de contas");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [periodoDE, periodoATE]);

  useEffect(() => {
    load();
  }, []);

  const totalSaldo = useMemo(() => items.reduce((s, i) => s + (i.saldo ?? 0), 0), [items]);
  const totalEntradas = useMemo(() => items.reduce((s, i) => s + (i.entradas ?? 0), 0), [items]);
  const totalSaidas = useMemo(() => items.reduce((s, i) => s + (i.saidas ?? 0), 0), [items]);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Contas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {items.length} conta{items.length !== 1 ? "s" : ""} encontrada{items.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Filter card */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-3">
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
          <button className={btnPrimaryCls} onClick={load} disabled={loading}>
            {loading ? <Loader2 size={15} className="animate-spin" /> : null}
            Consultar
          </button>
        </div>
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className={thCls}>Conta</th>
                <th className={thCls + " text-right"}>Entradas</th>
                <th className={thCls + " text-right"}>Saídas</th>
                <th className={thCls + " text-right"}>Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center">
                    <Loader2 size={24} className="animate-spin mx-auto text-gray-400" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <BarChart2 size={32} strokeWidth={1.5} />
                      <span className="text-sm">Nenhum dado encontrado para o período</span>
                    </div>
                  </td>
                </tr>
              ) : (
                <>
                  {items.map((item, idx) => (
                    <tr key={idx} className={trRowCls}>
                      <td className={tdCls + " font-medium text-gray-700 dark:text-gray-200"}>
                        {item.conta || "—"}
                      </td>
                      <td className={tdCls + " text-right text-green-600 font-medium"}>
                        {fmtMoney(item.entradas)}
                      </td>
                      <td className={tdCls + " text-right text-red-600 font-medium"}>
                        {fmtMoney(item.saidas)}
                      </td>
                      <td className={tdCls + " text-right font-semibold " + (item.saldo >= 0 ? "text-green-700" : "text-red-700")}>
                        {fmtMoney(item.saldo)}
                      </td>
                    </tr>
                  ))}
                  {/* Totals row */}
                  <tr className="bg-gray-50 dark:bg-gray-700/60 border-t-2 border-gray-200 dark:border-gray-600">
                    <td className={tdCls + " font-bold text-gray-800 dark:text-white"}>Total</td>
                    <td className={tdCls + " text-right font-bold text-green-700 dark:text-green-400"}>
                      {fmtMoney(totalEntradas)}
                    </td>
                    <td className={tdCls + " text-right font-bold text-red-700 dark:text-red-400"}>
                      {fmtMoney(totalSaidas)}
                    </td>
                    <td className={tdCls + " text-right font-bold " + (totalSaldo >= 0 ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400")}>
                      {fmtMoney(totalSaldo)}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
