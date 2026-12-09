import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";
import {
  labelCls,
  selectCls,
  btnPrimaryCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

interface PreviewRow {
  nome: string;
  cpfCnpj: string;
  email: string;
  valor: number;
  vencimento: string;
}

const MOCK_PREVIEW: PreviewRow[] = [
  { nome: "Condomínio Residencial Parque Verde", cpfCnpj: "12.345.678/0001-90", email: "adm@parqueverde.com.br", valor: 1500.0, vencimento: "2026-08-10" },
  { nome: "Associação Comercial Centro", cpfCnpj: "98.765.432/0001-10", email: "contato@accentro.com.br", valor: 3200.5, vencimento: "2026-08-15" },
  { nome: "Maria da Silva Santos", cpfCnpj: "123.456.789-00", email: "maria.santos@email.com", valor: 870.0, vencimento: "2026-08-20" },
  { nome: "Empresa Delta Ltda", cpfCnpj: "45.678.901/0001-23", email: "financeiro@delta.com.br", valor: 4500.0, vencimento: "2026-08-25" },
  { nome: "João Carlos Pereira", cpfCnpj: "987.654.321-00", email: "joao.pereira@email.com", valor: 620.0, vencimento: "2026-08-31" },
];

const FILE_COLUMNS = ["Coluna A", "Coluna B", "Coluna C", "Coluna D", "Coluna E"];
const SYSTEM_FIELDS = ["Nome", "CPF/CNPJ", "Email", "Valor", "Vencimento"];

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

export default function ImportacaoExcelPage() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [mapping, setMapping] = useState({ nome: "Coluna A", cpfCnpj: "Coluna B", valor: "Coluna D" });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast, showToast } = useToast();

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) setFileName(file.name);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setFileName(file.name);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Importação de Excel/CSV</h1>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border p-6 space-y-4">
        <div
          className="border-dashed border-2 border-gray-300 rounded-xl flex flex-col items-center justify-center py-12 gap-3 text-gray-400 hover:border-blue-400 hover:text-blue-400 transition-colors cursor-pointer"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleFileDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="w-12 h-12" />
          <p className="text-base font-medium">Arraste um arquivo Excel ou CSV aqui</p>
          <p className="text-sm">ou clique para escolher</p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="flex items-center gap-3">
          <button
            className={btnSecondaryCls}
            onClick={() => fileInputRef.current?.click()}
          >
            Escolher arquivo
          </button>
          {fileName && (
            <span className="text-sm text-gray-600 font-medium">
              Arquivo selecionado: <span className="text-blue-600">{fileName}</span>
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border p-6 space-y-3">
        <h2 className="text-base font-semibold text-gray-700">Mapeamento de Colunas</h2>
        <p className="text-sm text-gray-500">Associe as colunas do arquivo aos campos do sistema.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Nome</label>
            <select
              className={selectCls}
              value={mapping.nome}
              onChange={(e) => setMapping({ ...mapping, nome: e.target.value })}
            >
              {FILE_COLUMNS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>CPF/CNPJ</label>
            <select
              className={selectCls}
              value={mapping.cpfCnpj}
              onChange={(e) => setMapping({ ...mapping, cpfCnpj: e.target.value })}
            >
              {FILE_COLUMNS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Valor</label>
            <select
              className={selectCls}
              value={mapping.valor}
              onChange={(e) => setMapping({ ...mapping, valor: e.target.value })}
            >
              {FILE_COLUMNS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className={tableCardCls}>
        <h2 className="text-base font-semibold text-gray-700 mb-3">Preview dos Dados</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {SYSTEM_FIELDS.map((f) => (
                  <th key={f} className={thCls}>{f}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MOCK_PREVIEW.map((row, i) => (
                <tr key={i} className={trRowCls}>
                  <td className={tdCls}>{row.nome}</td>
                  <td className={tdCls}>{row.cpfCnpj}</td>
                  <td className={tdCls}>{row.email}</td>
                  <td className={tdCls}>{fmtMoney(row.valor)}</td>
                  <td className={tdCls}>{fmtDate(row.vencimento)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          className={btnPrimaryCls}
          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
        >
          Importar Dados
        </button>
      </div>
    </div>
  );
}
