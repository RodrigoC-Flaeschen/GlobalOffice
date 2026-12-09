import { useState, useRef } from "react";
import { Search, X, FileCode, Upload } from "lucide-react";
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

interface Importacao {
  id: number;
  data: string;
  arquivo: string;
  qtdeRegistros: number;
  status: "sucesso" | "erro";
}

const MOCK_IMPORTACOES: Importacao[] = [
  { id: 1, data: "2026-07-10", arquivo: "nfse_julho_01.xml", qtdeRegistros: 12, status: "sucesso" },
  { id: 2, data: "2026-07-18", arquivo: "nfse_julho_02.xml", qtdeRegistros: 8, status: "sucesso" },
  { id: 3, data: "2026-07-25", arquivo: "nfse_lote_erro.xml", qtdeRegistros: 0, status: "erro" },
];

const MOCK_PREVIEW = {
  numero: "000042",
  data: "2026-08-04",
  tomador: "Empresa Exemplo Ltda",
  valor: 2750.0,
  iss: 137.5,
};

const fmtDate = (d: string) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

const fmtMoney = (v: number | null | undefined) =>
  v != null
    ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
    : "—";

const statusBadge = (status: Importacao["status"]) => {
  if (status === "sucesso")
    return (
      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
        Sucesso
      </span>
    );
  return (
    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
      Erro
    </span>
  );
};

export default function ImportacaoXmlPage() {
  const { toast, showToast } = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0] ?? null;
    if (file && file.name.endsWith(".xml")) setSelectedFile(file);
  };

  const filtered = MOCK_IMPORTACOES.filter((i) => {
    const q = search.toLowerCase();
    return (
      i.arquivo.toLowerCase().includes(q) ||
      i.status.includes(q) ||
      fmtDate(i.data).includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">Importação de XML de NFS-e</h1>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-4">
        <div
          className="border-2 border-dashed border-gray-300 rounded-lg p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <FileCode size={48} className="text-gray-400" />
          <p className="text-gray-500 text-sm text-center">
            Arraste o XML aqui ou clique para selecionar
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            className={btnSecondaryCls}
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
          >
            <Upload size={16} />
            Escolher arquivo
          </button>
        </div>

        {selectedFile && (
          <div className="border border-gray-200 rounded-lg p-4 space-y-3 bg-gray-50">
            <div className="flex items-center gap-2 mb-2">
              <FileCode size={18} className="text-blue-500" />
              <span className="font-medium text-gray-700 text-sm">{selectedFile.name}</span>
            </div>
            <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
              <div>
                <span className={labelCls}>Número</span>
                <p className="font-medium">{MOCK_PREVIEW.numero}</p>
              </div>
              <div>
                <span className={labelCls}>Data</span>
                <p className="font-medium">{fmtDate(MOCK_PREVIEW.data)}</p>
              </div>
              <div>
                <span className={labelCls}>Tomador</span>
                <p className="font-medium">{MOCK_PREVIEW.tomador}</p>
              </div>
              <div>
                <span className={labelCls}>Valor do Serviço</span>
                <p className="font-medium">{fmtMoney(MOCK_PREVIEW.valor)}</p>
              </div>
              <div>
                <span className={labelCls}>ISS Retido</span>
                <p className="font-medium">{fmtMoney(MOCK_PREVIEW.iss)}</p>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                className={btnPrimaryCls}
                onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
              >
                Importar NFS-e
              </button>
            </div>
          </div>
        )}
      </div>

      <div className={tableCardCls}>
        <div className="p-3 border-b border-gray-200 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-gray-600">Importações Anteriores</span>
          <div className="relative w-64">
            <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className={`${inputCls} pl-8 pr-8`}
              placeholder="Buscar importações..."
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
                <th className={thCls}>Data</th>
                <th className={thCls}>Arquivo</th>
                <th className={thCls}>Qtde Registros</th>
                <th className={thCls}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((i) => (
                <tr key={i.id} className={trRowCls}>
                  <td className={tdCls}>{fmtDate(i.data)}</td>
                  <td className={tdCls}>{i.arquivo}</td>
                  <td className={tdCls}>{i.qtdeRegistros}</td>
                  <td className={tdCls}>{statusBadge(i.status)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-400">
                    Nenhuma importação encontrada.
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
