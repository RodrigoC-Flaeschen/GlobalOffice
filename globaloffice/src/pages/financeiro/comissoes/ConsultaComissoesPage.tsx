import { useState, useMemo } from "react";
import { Eye, Search, X } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  iconBtnCls,
  searchInputCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";

interface Comissao {
  id: number;
  colaborador: string;
  baseCalculo: number;
  percentual: number;
  valor: number;
  status: "pendente" | "pago";
}

const MOCK_COMISSOES: Comissao[] = [];

const fmtCurrency = (v: number) =>
  `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

function StatusBadge({ status }: { status: "pendente" | "pago" }) {
  if (status === "pago")
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
        Pago
      </span>
    );
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
      Pendente
    </span>
  );
}

export default function ConsultaComissoesPage() {
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [colaborador, setColaborador] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("todos");
  const [busca, setBusca] = useState("");

  const { toast, showToast } = useToast();

  const filtered = useMemo(() => {
    let data = MOCK_COMISSOES;
    if (statusFiltro !== "todos") data = data.filter((c) => c.status === statusFiltro);
    if (colaborador.trim()) {
      const q = colaborador.toLowerCase();
      data = data.filter((c) => c.colaborador.toLowerCase().includes(q));
    }
    if (busca.trim()) {
      const q = busca.toLowerCase();
      data = data.filter(
        (c) =>
          c.colaborador.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q) ||
          String(c.id).includes(q),
      );
    }
    return data;
  }, [statusFiltro, colaborador, busca]);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Consulta de Comissões</h1>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelCls}>Período — De</label>
            <DateInput
              className={inputCls}
              value={de}
              onChange={(e) => setDe(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Período — Até</label>
            <DateInput
              className={inputCls}
              value={ate}
              onChange={(e) => setAte(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Colaborador</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Nome do colaborador"
              value={colaborador}
              onChange={(e) => setColaborador(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select
              className={selectCls}
              value={statusFiltro}
              onChange={(e) => setStatusFiltro(e.target.value)}
            >
              <option value="todos">Todos</option>
              <option value="pendente">Pendente</option>
              <option value="pago">Pago</option>
            </select>
          </div>
        </div>
      </div>

      <div className={tableCardCls}>
        <div className="p-4 pb-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Buscar por colaborador, status..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className={searchInputCls}
            />
            {busca && (
              <button
                onClick={() => setBusca("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 dark:border-gray-700">
              <tr>
                <th className={thCls}>ID</th>
                <th className={thCls}>Colaborador</th>
                <th className={thCls}>Base de Cálculo</th>
                <th className={thCls}>% Comissão</th>
                <th className={thCls}>Valor</th>
                <th className={thCls}>Status</th>
                <th className={thCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-gray-400">
                    Nenhuma comissão encontrada.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={tdCls}>{c.id}</td>
                    <td className={tdCls}>{c.colaborador}</td>
                    <td className={tdCls}>{fmtCurrency(c.baseCalculo)}</td>
                    <td className={tdCls}>{c.percentual}%</td>
                    <td className={tdCls}>{fmtCurrency(c.valor)}</td>
                    <td className={tdCls}>
                      <StatusBadge status={c.status} />
                    </td>
                    <td className={tdCls}>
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
      </div>
    </div>
  );
}
