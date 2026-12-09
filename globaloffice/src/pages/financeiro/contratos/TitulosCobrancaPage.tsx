import { useState } from "react";
import { Search, X, Eye, Download, CheckCircle } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  iconBtnCls,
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

type TituloStatus = "aberto" | "vencido" | "pago";

interface Titulo {
  id: number;
  contrato: string;
  cliente: string;
  valor: number;
  vencimento: string;
  status: TituloStatus;
}

const mockTitulos: Titulo[] = [];

const statusBadge: Record<TituloStatus, string> = {
  aberto: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  vencido: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  pago: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
};

const statusLabel: Record<TituloStatus, string> = {
  aberto: "Aberto",
  vencido: "Vencido",
  pago: "Pago",
};

export default function TitulosCobrancaPage() {
  const [contrato, setContrato] = useState("");
  const [cliente, setCliente] = useState("");
  const [status, setStatus] = useState("todos");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [search, setSearch] = useState("");
  const { toast, showToast } = useToast();

  const filtered = mockTitulos.filter((t) => {
    const term = search.toLowerCase();
    const matchesSearch =
      !term ||
      t.contrato.toLowerCase().includes(term) ||
      t.cliente.toLowerCase().includes(term) ||
      String(t.id).includes(term);
    const matchesStatus = status === "todos" || t.status === status;
    return matchesSearch && matchesStatus;
  });

  const handleAction = () => showToast("success", "Funcionalidade em desenvolvimento");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Títulos de Cobrança
        </h1>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-end">
          <div>
            <label className={labelCls}>Contrato</label>
            <input
              className={inputCls}
              placeholder="Ex.: CT-0042"
              value={contrato}
              onChange={(e) => setContrato(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Cliente</label>
            <input
              className={inputCls}
              placeholder="Nome do cliente"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select
              className={selectCls}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="todos">Todos</option>
              <option value="aberto">Aberto</option>
              <option value="vencido">Vencido</option>
              <option value="pago">Pago</option>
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
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className={searchInputCls}
          placeholder="Buscar por ID, contrato ou cliente..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            onClick={() => setSearch("")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th className={thCls}>ID</th>
              <th className={thCls}>Contrato</th>
              <th className={thCls}>Cliente</th>
              <th className={thCls + " text-right"}>Valor</th>
              <th className={thCls}>Vencimento</th>
              <th className={thCls}>Status</th>
              <th className={thCls + " text-center"}>Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className={tdCls + " text-center py-8"}>
                  Nenhum título encontrado.
                </td>
              </tr>
            )}
            {filtered.map((t) => (
              <tr key={t.id} className={trRowCls}>
                <td className={tdCls + " font-medium text-gray-700 dark:text-gray-200"}>
                  #{t.id}
                </td>
                <td className={tdCls}>{t.contrato}</td>
                <td className={tdCls}>{t.cliente}</td>
                <td className={tdCls + " text-right font-medium text-gray-700 dark:text-gray-200"}>
                  {fmtMoney(t.valor)}
                </td>
                <td className={tdCls}>{fmtDate(t.vencimento)}</td>
                <td className={tdCls}>
                  <span
                    className={
                      "inline-block px-2 py-0.5 rounded-full text-xs font-semibold " +
                      statusBadge[t.status]
                    }
                  >
                    {statusLabel[t.status]}
                  </span>
                </td>
                <td className={tdCls}>
                  <div className="flex items-center justify-center gap-1">
                    <button className={iconBtnCls} onClick={handleAction} title="Visualizar">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button className={iconBtnCls} onClick={handleAction} title="Download">
                      <Download className="w-4 h-4" />
                    </button>
                    <button className={iconBtnCls} onClick={handleAction} title="Registrar pagamento">
                      <CheckCircle className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {toast && <Toast type={toast.type} msg={toast.msg} />}
    </div>
  );
}
