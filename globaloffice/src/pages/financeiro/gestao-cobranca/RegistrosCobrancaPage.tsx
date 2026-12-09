import { useState } from "react";
import { Search, X, Bell, Download } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  iconBtnCls,
  iconBtnDangerCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  searchInputCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";

interface Registro {
  id: string;
  unidade: string;
  valor: number;
  vencimento: string;
  status: string;
  ultimaNotificacao: string | null;
}

const MOCK_REGISTROS: Registro[] = [
  { id: "RCB-001", unidade: "Condomínio Residencial Parque Verde", valor: 1500.0, vencimento: "2026-08-10", status: "em dia", ultimaNotificacao: "2026-08-01" },
  { id: "RCB-002", unidade: "Associação Comercial Centro", valor: 3200.5, vencimento: "2026-07-30", status: "vencido", ultimaNotificacao: "2026-08-03" },
  { id: "RCB-003", unidade: "Maria da Silva Santos", valor: 870.0, vencimento: "2026-07-15", status: "pago", ultimaNotificacao: null },
  { id: "RCB-004", unidade: "Empresa Delta Ltda", valor: 4500.0, vencimento: "2026-07-20", status: "vencido", ultimaNotificacao: "2026-08-04" },
];

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    "em dia": "bg-green-100 text-green-800",
    "vencido": "bg-red-100 text-red-800",
    "pago": "bg-blue-100 text-blue-800",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[status] ?? "bg-gray-100 text-gray-700"}`}>
      {status}
    </span>
  );
};

export default function RegistrosCobrancaPage() {
  const [registros] = useState<Registro[]>(MOCK_REGISTROS);
  const [search, setSearch] = useState("");
  const [filtroUnidade, setFiltroUnidade] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroDe, setFiltroDe] = useState("");
  const [filtroAte, setFiltroAte] = useState("");
  const { toast, showToast } = useToast();

  const filtered = registros.filter((r) => {
    const matchSearch = [r.id, r.unidade].some((f) =>
      f.toLowerCase().includes(search.toLowerCase())
    );
    const matchUnidade = filtroUnidade
      ? r.unidade.toLowerCase().includes(filtroUnidade.toLowerCase())
      : true;
    const matchStatus = filtroStatus === "todos" || r.status === filtroStatus;
    return matchSearch && matchUnidade && matchStatus;
  });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Registros de Cobrança</h1>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelCls}>Unidade</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Filtrar por unidade..."
              value={filtroUnidade}
              onChange={(e) => setFiltroUnidade(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select
              className={selectCls}
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
            >
              <option value="todos">Todos</option>
              <option value="em dia">Em dia</option>
              <option value="vencido">Vencido</option>
              <option value="pago">Pago</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>De</label>
            <DateInput value={filtroDe} onChange={(e) => setFiltroDe(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Até</label>
            <DateInput value={filtroAte} onChange={(e) => setFiltroAte(e.target.value)} />
          </div>
        </div>
      </div>

      <div className={tableCardCls}>
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Buscar por ID ou unidade..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={searchInputCls}
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={thCls}>ID</th>
                <th className={thCls}>Unidade</th>
                <th className={thCls}>Valor</th>
                <th className={thCls}>Vencimento</th>
                <th className={thCls}>Status</th>
                <th className={thCls}>Última Notificação</th>
                <th className={thCls}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-gray-400">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className={trRowCls}>
                    <td className={tdCls}>{r.id}</td>
                    <td className={tdCls}>{r.unidade}</td>
                    <td className={tdCls}>{fmtMoney(r.valor)}</td>
                    <td className={tdCls}>{fmtDate(r.vencimento)}</td>
                    <td className={tdCls}>{statusBadge(r.status)}</td>
                    <td className={tdCls}>{fmtDate(r.ultimaNotificacao)}</td>
                    <td className={tdCls}>
                      <div className="flex gap-1">
                        <button
                          className={iconBtnCls}
                          title="Notificar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Bell className="w-4 h-4" />
                        </button>
                        <button
                          className={iconBtnCls}
                          title="Baixar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          className={iconBtnDangerCls}
                          title="Cancelar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <X className="w-4 h-4" />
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
    </div>
  );
}
