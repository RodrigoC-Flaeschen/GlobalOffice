import { useState } from "react";
import { Search, X, Mail } from "lucide-react";
import {
  inputCls,
  labelCls,
  btnPrimaryCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";

interface Nfse {
  id: number;
  numero: string;
  data: string;
  tomador: string;
  valor: number;
  status: "emitida" | "cancelada";
}

const MOCK_NFSE: Nfse[] = [
  { id: 1, numero: "000001", data: "2026-07-05", tomador: "Empresa Alpha Ltda", valor: 1500.0, status: "emitida" },
  { id: 2, numero: "000002", data: "2026-07-12", tomador: "Beta Serviços S/A", valor: 3200.5, status: "emitida" },
  { id: 3, numero: "000003", data: "2026-07-20", tomador: "Gama Consultoria ME", valor: 800.0, status: "cancelada" },
  { id: 4, numero: "000004", data: "2026-08-01", tomador: "Delta Tech Eireli", valor: 5600.75, status: "emitida" },
];

const fmtDate = (d: string) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

const fmtMoney = (v: number | null | undefined) =>
  v != null
    ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
    : "—";

const statusBadge = (status: Nfse["status"]) => {
  if (status === "emitida")
    return (
      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
        Emitida
      </span>
    );
  return (
    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
      Cancelada
    </span>
  );
};

export default function EnviarXmlContadorPage() {
  const { toast, showToast } = useToast();
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [email, setEmail] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const filtered = MOCK_NFSE.filter((n) => {
    const q = search.toLowerCase();
    return (
      n.numero.includes(q) ||
      n.tomador.toLowerCase().includes(q) ||
      n.status.includes(q)
    );
  });

  const allSelected = filtered.length > 0 && filtered.every((n) => selected.has(n.id));

  const toggleAll = () => {
    if (allSelected) {
      const next = new Set(selected);
      filtered.forEach((n) => next.delete(n.id));
      setSelected(next);
    } else {
      const next = new Set(selected);
      filtered.forEach((n) => next.add(n.id));
      setSelected(next);
    }
  };

  const toggleOne = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">Enviar XML ao Contador</h1>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex flex-col gap-1">
            <label className={labelCls}>De</label>
            <DateInput value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <label className={labelCls}>Até</label>
            <DateInput value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
          <button
            className={btnSecondaryCls}
            onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
          >
            Buscar NFS-e
          </button>
        </div>

        <div className="flex flex-wrap gap-4 items-end border-t border-gray-100 pt-4">
          <div className="flex flex-col gap-1 flex-1 min-w-[240px]">
            <label className={labelCls}>E-mail do Contador</label>
            <input
              type="email"
              className={inputCls}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="contador@escritorio.com.br"
            />
          </div>
          <button
            className={btnPrimaryCls}
            onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
          >
            <Mail size={16} />
            Gerar XML e Enviar
          </button>
        </div>
      </div>

      <div className={tableCardCls}>
        <div className="p-3 border-b border-gray-200">
          <div className="relative w-full">
            <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className={`${inputCls} pl-8 pr-8`}
              placeholder="Buscar NFS-e..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                onClick={() => setSearch("")}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={thCls} style={{ width: 40 }}>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    className="rounded border-gray-300"
                  />
                </th>
                <th className={thCls}>Número</th>
                <th className={thCls}>Data</th>
                <th className={thCls}>Tomador</th>
                <th className={thCls}>Valor</th>
                <th className={thCls}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((n) => (
                <tr key={n.id} className={trRowCls}>
                  <td className={tdCls}>
                    <input
                      type="checkbox"
                      checked={selected.has(n.id)}
                      onChange={() => toggleOne(n.id)}
                      className="rounded border-gray-300"
                    />
                  </td>
                  <td className={tdCls}>{n.numero}</td>
                  <td className={tdCls}>{fmtDate(n.data)}</td>
                  <td className={tdCls}>{n.tomador}</td>
                  <td className={tdCls}>{fmtMoney(n.valor)}</td>
                  <td className={tdCls}>{statusBadge(n.status)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400">
                    Nenhuma NFS-e encontrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="p-3 border-t border-gray-200 flex justify-end">
          <button
            className={btnPrimaryCls}
            onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
          >
            <Mail size={16} />
            Gerar XML e Enviar ao Contador
          </button>
        </div>
      </div>
    </div>
  );
}
