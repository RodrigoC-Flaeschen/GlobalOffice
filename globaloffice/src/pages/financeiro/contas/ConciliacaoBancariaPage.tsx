import { useState } from "react";
import { Search, X } from "lucide-react";
import {
  labelCls,
  selectCls,
  btnPrimaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  searchInputCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

interface Lancamento {
  data: string;
  descricao: string;
  valor: number;
}

const mockExtrato: Lancamento[] = [
  { data: "2026-07-01", descricao: "Depósito cliente João", valor: 1500.0 },
  { data: "2026-07-05", descricao: "Débito fornecedor XYZ", valor: -320.5 },
  { data: "2026-07-10", descricao: "TED recebida", valor: 800.0 },
];

const mockSistema: Lancamento[] = [
  { data: "2026-07-01", descricao: "Recebimento NF 1023", valor: 1500.0 },
  { data: "2026-07-05", descricao: "Pagamento fornecedor XYZ", valor: -320.5 },
  { data: "2026-07-10", descricao: "Recebimento contrato #42", valor: 800.0 },
];

export default function ConciliacaoBancariaPage() {
  const [conta, setConta] = useState("bb");
  const [de, setDe] = useState("2026-07-01");
  const [ate, setAte] = useState("2026-07-31");
  const [searchExtrato, setSearchExtrato] = useState("");
  const [searchSistema, setSearchSistema] = useState("");
  const { toast, showToast } = useToast();

  const filteredExtrato = mockExtrato.filter((r) =>
    r.descricao.toLowerCase().includes(searchExtrato.toLowerCase())
  );
  const filteredSistema = mockSistema.filter((r) =>
    r.descricao.toLowerCase().includes(searchSistema.toLowerCase())
  );

  const saldoExtrato = mockExtrato.reduce((acc, r) => acc + r.valor, 0);
  const saldoSistema = mockSistema.reduce((acc, r) => acc + r.valor, 0);
  const diferenca = saldoExtrato - saldoSistema;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Conciliação Bancária
        </h1>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="grid grid-cols-4 gap-4 items-end">
          <div>
            <label className={labelCls}>Conta Bancária</label>
            <select
              className={selectCls}
              value={conta}
              onChange={(e) => setConta(e.target.value)}
            >
              <option value="bb">Conta Corrente BB</option>
              <option value="itau">Conta Poupança Itaú</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>De</label>
            <DateInput value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Até</label>
            <DateInput value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
          <div>
            <button
              className={btnPrimaryCls}
              onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
            >
              Buscar
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            Extrato Bancário
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className={searchInputCls}
              placeholder="Buscar no extrato..."
              value={searchExtrato}
              onChange={(e) => setSearchExtrato(e.target.value)}
            />
            {searchExtrato && (
              <button
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                onClick={() => setSearchExtrato("")}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className={tableCardCls}>
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className={thCls}>Data</th>
                  <th className={thCls}>Descrição</th>
                  <th className={thCls + " text-right"}>Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredExtrato.map((r, i) => (
                  <tr key={i} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(r.data)}</td>
                    <td className={tdCls}>{r.descricao}</td>
                    <td
                      className={
                        tdCls +
                        " text-right " +
                        (r.valor < 0 ? "text-red-500" : "text-green-600")
                      }
                    >
                      {fmtMoney(r.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-100 dark:border-gray-700">
                <tr>
                  <td colSpan={2} className={tdCls + " font-semibold text-gray-700 dark:text-gray-200"}>
                    Saldo
                  </td>
                  <td className={tdCls + " text-right font-semibold text-gray-800 dark:text-white"}>
                    {fmtMoney(saldoExtrato)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            Lançamentos do Sistema
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className={searchInputCls}
              placeholder="Buscar nos lançamentos..."
              value={searchSistema}
              onChange={(e) => setSearchSistema(e.target.value)}
            />
            {searchSistema && (
              <button
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                onClick={() => setSearchSistema("")}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className={tableCardCls}>
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className={thCls}>Data</th>
                  <th className={thCls}>Descrição</th>
                  <th className={thCls + " text-right"}>Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredSistema.map((r, i) => (
                  <tr key={i} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(r.data)}</td>
                    <td className={tdCls}>{r.descricao}</td>
                    <td
                      className={
                        tdCls +
                        " text-right " +
                        (r.valor < 0 ? "text-red-500" : "text-green-600")
                      }
                    >
                      {fmtMoney(r.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-100 dark:border-gray-700">
                <tr>
                  <td colSpan={2} className={tdCls + " font-semibold text-gray-700 dark:text-gray-200"}>
                    Saldo
                  </td>
                  <td className={tdCls + " text-right font-semibold text-gray-800 dark:text-white"}>
                    {fmtMoney(saldoSistema)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-6 text-sm flex-wrap">
          <span className="text-gray-600 dark:text-gray-300">
            Saldo Extrato:{" "}
            <span className="font-semibold text-gray-800 dark:text-white">
              {fmtMoney(saldoExtrato)}
            </span>
          </span>
          <span className="text-gray-400">|</span>
          <span className="text-gray-600 dark:text-gray-300">
            Saldo Sistema:{" "}
            <span className="font-semibold text-gray-800 dark:text-white">
              {fmtMoney(saldoSistema)}
            </span>
          </span>
          <span className="text-gray-400">|</span>
          <span className="text-gray-600 dark:text-gray-300">
            Diferença:{" "}
            <span
              className={
                "font-semibold " +
                (diferenca === 0 ? "text-green-600" : "text-red-500")
              }
            >
              {fmtMoney(diferenca)}
            </span>
          </span>
        </div>
        <button
          className={btnPrimaryCls}
          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
        >
          Conciliar
        </button>
      </div>

      {toast && <Toast type={toast.type} msg={toast.msg} />}
    </div>
  );
}
