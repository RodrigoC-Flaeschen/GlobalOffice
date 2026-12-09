import { useState, useMemo } from "react";
import { Search, X } from "lucide-react";
import {
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  btnPrimaryCls,
  searchInputCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

interface Comissao {
  id: number;
  colaborador: string;
  valor: number;
  vencimento: string;
  status: "pendente" | "pago";
}

const MOCK_COMISSOES: Comissao[] = [
  { id: 1, colaborador: "Ana Paula Souza", valor: 625.0, vencimento: "2026-08-10", status: "pendente" },
  { id: 2, colaborador: "Carlos Eduardo Lima", valor: 332.0, vencimento: "2026-08-10", status: "pendente" },
  { id: 3, colaborador: "Fernanda Oliveira", valor: 750.0, vencimento: "2026-08-15", status: "pendente" },
  { id: 4, colaborador: "Ricardo Mendes", valor: 480.0, vencimento: "2026-08-15", status: "pendente" },
];

const fmtCurrency = (v: number) =>
  `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

const fmtDate = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("pt-BR");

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

export default function ControleComissoesPage() {
  const [items, setItems] = useState<Comissao[]>(MOCK_COMISSOES);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busca, setBusca] = useState("");

  const { toast, showToast } = useToast();

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (c) =>
        c.colaborador.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q) ||
        String(c.id).includes(q),
    );
  }, [items, busca]);

  const totalPendente = useMemo(
    () => items.filter((c) => c.status === "pendente").reduce((acc, c) => acc + c.valor, 0),
    [items],
  );

  const totalPagoMes = useMemo(
    () => items.filter((c) => c.status === "pago").reduce((acc, c) => acc + c.valor, 0),
    [items],
  );

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    const pendentesIds = filtered
      .filter((c) => c.status === "pendente")
      .map((c) => c.id);
    if (pendentesIds.every((id) => selected.has(id))) {
      setSelected(new Set());
    } else {
      setSelected(new Set(pendentesIds));
    }
  };

  const handleMarcarPago = () => {
    setItems((prev) =>
      prev.map((c) => (selected.has(c.id) ? { ...c, status: "pago" } : c)),
    );
    setSelected(new Set());
    showToast("success", "Funcionalidade em desenvolvimento");
  };

  const hasSelected = selected.size > 0;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Controle de Comissões</h1>
        <button
          className={btnPrimaryCls}
          disabled={!hasSelected}
          onClick={handleMarcarPago}
        >
          Marcar como Pago
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-4">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
            Total Pendente
          </p>
          <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
            {fmtCurrency(totalPendente)}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-4">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
            Total Pago no Mês
          </p>
          <p className="text-2xl font-bold text-green-600 dark:text-green-400">
            {fmtCurrency(totalPagoMes)}
          </p>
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
                <th className={thCls} style={{ width: 40 }}>
                  <input
                    type="checkbox"
                    checked={
                      filtered.filter((c) => c.status === "pendente").length > 0 &&
                      filtered
                        .filter((c) => c.status === "pendente")
                        .every((c) => selected.has(c.id))
                    }
                    onChange={toggleAll}
                    className="cursor-pointer w-4 h-4"
                  />
                </th>
                <th className={thCls}>ID</th>
                <th className={thCls}>Colaborador</th>
                <th className={thCls}>Valor</th>
                <th className={thCls}>Vencimento</th>
                <th className={thCls}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400">
                    Nenhuma comissão encontrada.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={tdCls}>
                      <input
                        type="checkbox"
                        checked={selected.has(c.id)}
                        disabled={c.status === "pago"}
                        onChange={() => toggleSelect(c.id)}
                        className="cursor-pointer w-4 h-4 disabled:cursor-not-allowed disabled:opacity-40"
                      />
                    </td>
                    <td className={tdCls}>{c.id}</td>
                    <td className={tdCls}>{c.colaborador}</td>
                    <td className={tdCls}>{fmtCurrency(c.valor)}</td>
                    <td className={tdCls}>{fmtDate(c.vencimento)}</td>
                    <td className={tdCls}>
                      <StatusBadge status={c.status} />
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
