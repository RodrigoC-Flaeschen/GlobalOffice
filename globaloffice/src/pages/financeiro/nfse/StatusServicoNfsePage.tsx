import { useState } from "react";
import { Search, X, RefreshCw, Wifi, WifiOff } from "lucide-react";
import {
  btnPrimaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  inputCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

interface Municipio {
  id: number;
  nome: string;
  status: "online" | "offline";
  ambiente: "Produção" | "Homologação";
  ultimoCheckMin: number;
}

interface LogEntry {
  id: number;
  dataHora: string;
  municipio: string;
  status: "online" | "offline";
  tempoMs: number;
}

const INITIAL_MUNICIPIOS: Municipio[] = [
  { id: 1, nome: "São Paulo", status: "online", ambiente: "Produção", ultimoCheckMin: 2 },
  { id: 2, nome: "Rio de Janeiro", status: "online", ambiente: "Homologação", ultimoCheckMin: 5 },
  { id: 3, nome: "Curitiba", status: "offline", ambiente: "Produção", ultimoCheckMin: 8 },
  { id: 4, nome: "Belo Horizonte", status: "online", ambiente: "Produção", ultimoCheckMin: 3 },
];

const INITIAL_LOGS: LogEntry[] = [
  { id: 1, dataHora: "2026-08-05T10:42:00", municipio: "São Paulo", status: "online", tempoMs: 182 },
  { id: 2, dataHora: "2026-08-05T10:42:01", municipio: "Rio de Janeiro", status: "online", tempoMs: 245 },
  { id: 3, dataHora: "2026-08-05T10:42:02", municipio: "Curitiba", status: "offline", tempoMs: 0 },
  { id: 4, dataHora: "2026-08-05T10:42:03", municipio: "Belo Horizonte", status: "online", tempoMs: 198 },
  { id: 5, dataHora: "2026-08-05T10:37:00", municipio: "São Paulo", status: "online", tempoMs: 176 },
  { id: 6, dataHora: "2026-08-05T10:37:01", municipio: "Curitiba", status: "offline", tempoMs: 0 },
];

const fmtDateTime = (d: string) => {
  if (!d) return "—";
  const dt = new Date(d);
  return dt.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const onlineBadge = (
  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
    <Wifi size={12} /> Online
  </span>
);

const offlineBadge = (
  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
    <WifiOff size={12} /> Offline
  </span>
);

export default function StatusServicoNfsePage() {
  const { toast, showToast } = useToast();
  const [municipios, setMunicipios] = useState<Municipio[]>(INITIAL_MUNICIPIOS);
  const [logs] = useState<LogEntry[]>(INITIAL_LOGS);
  const [search, setSearch] = useState("");
  const [checking, setChecking] = useState(false);

  const handleVerificar = () => {
    setChecking(true);
    setTimeout(() => {
      setMunicipios((prev) => prev.map((m) => ({ ...m, ultimoCheckMin: 0 })));
      setChecking(false);
      showToast("success", "Funcionalidade em desenvolvimento");
    }, 600);
  };

  const filteredLogs = logs.filter((l) => {
    const q = search.toLowerCase();
    return (
      l.municipio.toLowerCase().includes(q) ||
      l.status.includes(q) ||
      fmtDateTime(l.dataHora).includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">Status do Serviço NFS-e</h1>
        <button
          className={btnPrimaryCls}
          onClick={handleVerificar}
          disabled={checking}
        >
          <RefreshCw size={16} className={checking ? "animate-spin" : ""} />
          Verificar Agora
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {municipios.map((m) => (
          <div
            key={m.id}
            className="bg-white rounded-lg border border-gray-200 p-4 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-800">{m.nome}</span>
              {m.status === "online" ? onlineBadge : offlineBadge}
            </div>
            <div className="text-sm text-gray-500">
              Ambiente:{" "}
              <span className="font-medium text-gray-700">{m.ambiente}</span>
            </div>
            <div className="text-xs text-gray-400">
              Último check:{" "}
              {m.ultimoCheckMin === 0
                ? "agora mesmo"
                : `${m.ultimoCheckMin} minuto${m.ultimoCheckMin > 1 ? "s" : ""} atrás`}
            </div>
          </div>
        ))}
      </div>

      <div className={tableCardCls}>
        <div className="p-3 border-b border-gray-200 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-gray-600">Log de Verificações</span>
          <div className="relative w-64">
            <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className={`${inputCls} pl-8 pr-8`}
              placeholder="Buscar log..."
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
                <th className={thCls}>Data/Hora</th>
                <th className={thCls}>Município</th>
                <th className={thCls}>Status</th>
                <th className={thCls}>Tempo de Resposta (ms)</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((l) => (
                <tr key={l.id} className={trRowCls}>
                  <td className={tdCls}>{fmtDateTime(l.dataHora)}</td>
                  <td className={tdCls}>{l.municipio}</td>
                  <td className={tdCls}>
                    {l.status === "online" ? onlineBadge : offlineBadge}
                  </td>
                  <td className={tdCls}>
                    {l.tempoMs > 0 ? l.tempoMs : <span className="text-gray-400">—</span>}
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-400">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
