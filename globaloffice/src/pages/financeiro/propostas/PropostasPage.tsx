import { useState } from "react";
import { Search, X, Plus, Eye, Pencil, Copy, Trash2 } from "lucide-react";
import {
  inputCls,
  labelCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  iconBtnDangerCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
  textareaCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { DateInput } from "../../../components/ui/DateInput";

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

type PropostaStatus = "rascunho" | "enviada" | "aprovada" | "rejeitada";

interface Proposta {
  id: number;
  cliente: string;
  valorTotal: number;
  data: string;
  validade: string;
  status: PropostaStatus;
}

const mockPropostas: Proposta[] = [
  { id: 301, cliente: "Alpha Tecnologia Ltda", valorTotal: 8500.0, data: "2026-07-01", validade: "2026-08-01", status: "aprovada" },
  { id: 302, cliente: "Beta Soluções S/A", valorTotal: 3200.0, data: "2026-07-10", validade: "2026-08-10", status: "enviada" },
  { id: 303, cliente: "Gamma Sistemas ME", valorTotal: 1500.0, data: "2026-07-18", validade: "2026-08-18", status: "rascunho" },
  { id: 304, cliente: "Delta Consultoria Ltda", valorTotal: 6700.0, data: "2026-07-20", validade: "2026-08-20", status: "rejeitada" },
];

const statusBadge: Record<PropostaStatus, string> = {
  rascunho: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
  enviada: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  aprovada: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  rejeitada: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
};

const statusLabel: Record<PropostaStatus, string> = {
  rascunho: "Rascunho",
  enviada: "Enviada",
  aprovada: "Aprovada",
  rejeitada: "Rejeitada",
};

const mockItens = [
  { descricao: "Consultoria técnica (40h)", valor: 6000.0 },
  { descricao: "Licença de software anual", valor: 2500.0 },
];

export default function PropostasPage() {
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [cliente, setCliente] = useState("");
  const [validade, setValidade] = useState("");
  const [desconto, setDesconto] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const { toast, showToast } = useToast();

  const filtered = mockPropostas.filter((p) => {
    const term = search.toLowerCase();
    return (
      !term ||
      p.cliente.toLowerCase().includes(term) ||
      String(p.id).includes(term) ||
      statusLabel[p.status].toLowerCase().includes(term)
    );
  });

  const totalItens = mockItens.reduce((acc, i) => acc + i.valor, 0);
  const descontoVal = parseFloat(desconto) || 0;
  const totalFinal = totalItens - descontoVal;

  const handleAction = () => showToast("success", "Funcionalidade em desenvolvimento");

  const handleSave = () => {
    setShowModal(false);
    showToast("success", "Funcionalidade em desenvolvimento");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Propostas</h1>
        <button className={btnPrimaryCls} onClick={() => setShowModal(true)}>
          <Plus className="w-4 h-4" />
          Nova Proposta
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className={searchInputCls}
          placeholder="Buscar por ID, cliente ou status..."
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
              <th className={thCls}>Cliente</th>
              <th className={thCls + " text-right"}>Valor Total</th>
              <th className={thCls}>Data</th>
              <th className={thCls}>Validade</th>
              <th className={thCls}>Status</th>
              <th className={thCls + " text-center"}>Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className={tdCls + " text-center py-8"}>
                  Nenhuma proposta encontrada.
                </td>
              </tr>
            )}
            {filtered.map((p) => (
              <tr key={p.id} className={trRowCls}>
                <td className={tdCls + " font-medium text-gray-700 dark:text-gray-200"}>
                  #{p.id}
                </td>
                <td className={tdCls}>{p.cliente}</td>
                <td className={tdCls + " text-right font-medium text-gray-700 dark:text-gray-200"}>
                  {fmtMoney(p.valorTotal)}
                </td>
                <td className={tdCls}>{fmtDate(p.data)}</td>
                <td className={tdCls}>{fmtDate(p.validade)}</td>
                <td className={tdCls}>
                  <span
                    className={
                      "inline-block px-2 py-0.5 rounded-full text-xs font-semibold " +
                      statusBadge[p.status]
                    }
                  >
                    {statusLabel[p.status]}
                  </span>
                </td>
                <td className={tdCls}>
                  <div className="flex items-center justify-center gap-1">
                    <button className={iconBtnCls} onClick={handleAction} title="Visualizar">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button className={iconBtnCls} onClick={handleAction} title="Editar">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button className={iconBtnCls} onClick={handleAction} title="Duplicar">
                      <Copy className="w-4 h-4" />
                    </button>
                    <button className={iconBtnDangerCls} onClick={handleAction} title="Excluir">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Nova Proposta</h2>
              <button
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                onClick={() => setShowModal(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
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
                  <label className={labelCls}>Data de Validade</label>
                  <DateInput value={validade} onChange={(e) => setValidade(e.target.value)} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                    Itens
                  </p>
                  <button
                    className={btnSecondaryCls + " text-xs py-1 px-2"}
                    onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar Item
                  </button>
                </div>
                <div className={tableCardCls}>
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        <th className={thCls}>Descrição</th>
                        <th className={thCls + " text-right"}>Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {mockItens.map((item, i) => (
                        <tr key={i} className={trRowCls}>
                          <td className={tdCls}>{item.descricao}</td>
                          <td className={tdCls + " text-right"}>{fmtMoney(item.valor)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 items-end">
                <div>
                  <label className={labelCls}>Desconto (R$)</label>
                  <input
                    className={inputCls}
                    type="number"
                    placeholder="0,00"
                    value={desconto}
                    onChange={(e) => setDesconto(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-end gap-2 text-sm">
                  <span className="text-gray-500 dark:text-gray-400">Total:</span>
                  <span className="text-lg font-bold text-gray-800 dark:text-white">
                    {fmtMoney(totalFinal)}
                  </span>
                </div>
              </div>

              <div>
                <label className={labelCls}>Observações</label>
                <textarea
                  className={textareaCls}
                  placeholder="Observações da proposta..."
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setShowModal(false)}>
                Cancelar
              </button>
              <button className={btnPrimaryCls} onClick={handleSave}>
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast type={toast.type} msg={toast.msg} />}
    </div>
  );
}
