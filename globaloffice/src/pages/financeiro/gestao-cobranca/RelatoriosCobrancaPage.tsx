import { useState } from "react";
import {
  labelCls,
  btnPrimaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";

interface ResumoUnidade {
  unidade: string;
  totalCobrado: number;
  totalRecebido: number;
  emAtraso: number;
  inadimplencia: number;
}

const MOCK_RESUMO: ResumoUnidade[] = [
  { unidade: "Condomínio Residencial Parque Verde", totalCobrado: 6000.0, totalRecebido: 4500.0, emAtraso: 1500.0, inadimplencia: 25 },
  { unidade: "Associação Comercial Centro", totalCobrado: 5000.0, totalRecebido: 3500.0, emAtraso: 1500.0, inadimplencia: 30 },
  { unidade: "Maria da Silva Santos", totalCobrado: 4000.0, totalRecebido: 2500.0, emAtraso: 1500.0, inadimplencia: 37.5 },
];

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

interface SummaryCardProps {
  title: string;
  value: string;
  colorClass: string;
}

function SummaryCard({ title, value, colorClass }: SummaryCardProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border p-4">
      <p className={labelCls}>{title}</p>
      <p className={`text-2xl font-bold mt-1 ${colorClass}`}>{value}</p>
    </div>
  );
}

export default function RelatoriosCobrancaPage() {
  const [periodoDE, setPeriodoDe] = useState("");
  const [periodoAte, setPeriodoAte] = useState("");
  const { toast, showToast } = useToast();

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Relatórios de Cobrança</h1>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className={labelCls}>De</label>
            <DateInput value={periodoDE} onChange={(e) => setPeriodoDe(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Até</label>
            <DateInput value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
          </div>
          <button
            className={btnPrimaryCls}
            onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
          >
            Gerar Relatório
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          title="Total a Receber"
          value="R$ 15.000,00"
          colorClass="text-blue-600"
        />
        <SummaryCard
          title="Total Recebido"
          value="R$ 10.500,00"
          colorClass="text-green-600"
        />
        <SummaryCard
          title="Total em Atraso"
          value="R$ 4.500,00"
          colorClass="text-red-600"
        />
        <SummaryCard
          title="Taxa de Inadimplência"
          value="30%"
          colorClass="text-orange-500"
        />
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={thCls}>Unidade</th>
                <th className={thCls}>Total Cobrado</th>
                <th className={thCls}>Total Recebido</th>
                <th className={thCls}>Em Atraso</th>
                <th className={thCls}>% Inadimplência</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_RESUMO.map((r, i) => (
                <tr key={i} className={trRowCls}>
                  <td className={tdCls}>{r.unidade}</td>
                  <td className={tdCls}>{fmtMoney(r.totalCobrado)}</td>
                  <td className={tdCls}>{fmtMoney(r.totalRecebido)}</td>
                  <td className={tdCls}>
                    <span className="text-red-600 font-medium">{fmtMoney(r.emAtraso)}</span>
                  </td>
                  <td className={tdCls}>
                    <span className="text-orange-500 font-medium">{r.inadimplencia}%</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
