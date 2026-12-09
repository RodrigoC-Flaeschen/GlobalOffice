import { useState } from "react";
import { Search, X, Plus, Eye } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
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

type MovTipo = "entrada" | "saida";

interface Movimentacao {
  id: number;
  data: string;
  produto: string;
  tipo: MovTipo;
  qtde: number;
  valorUnit: number;
  documento: string;
}

const mockMovimentacoes: Movimentacao[] = [
  { id: 1, data: "2026-07-02", produto: "Papel A4 Resma 500fls", tipo: "entrada", qtde: 20, valorUnit: 28.9, documento: "NF-1234" },
  { id: 2, data: "2026-07-05", produto: "Toner HP LaserJet 85A", tipo: "saida", qtde: 2, valorUnit: 189.0, documento: "REQ-010" },
  { id: 3, data: "2026-07-12", produto: "Caneta BIC Azul cx/50", tipo: "entrada", qtde: 5, valorUnit: 32.5, documento: "NF-1298" },
  { id: 4, data: "2026-07-18", produto: "Pasta AZ Ofício", tipo: "saida", qtde: 3, valorUnit: 15.9, documento: "REQ-015" },
];

const tipoBadge: Record<MovTipo, string> = {
  entrada: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  saida: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
};

const tipoLabel: Record<MovTipo, string> = {
  entrada: "Entrada",
  saida: "Saída",
};

export default function MovimentacaoEstoquePage() {
  const [produto, setProduto] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);

  const [formProduto, setFormProduto] = useState("");
  const [formTipo, setFormTipo] = useState<MovTipo>("entrada");
  const [formQtde, setFormQtde] = useState("");
  const [formValorUnit, setFormValorUnit] = useState("");
  const [formDocumento, setFormDocumento] = useState("");
  const [formObs, setFormObs] = useState("");

  const { toast, showToast } = useToast();

  const filtered = mockMovimentacoes.filter((m) => {
    const term = search.toLowerCase();
    const matchesSearch =
      !term ||
      m.produto.toLowerCase().includes(term) ||
      m.documento.toLowerCase().includes(term) ||
      tipoLabel[m.tipo].toLowerCase().includes(term);
    const matchesTipo = tipo === "todos" || m.tipo === tipo;
    return matchesSearch && matchesTipo;
  });

  const handleAction = () => showToast("success", "Funcionalidade em desenvolvimento");

  const handleSave = () => {
    setShowModal(false);
    showToast("success", "Funcionalidade em desenvolvimento");
  };

  const closeModal = () => {
    setShowModal(false);
    setFormProduto("");
    setFormTipo("entrada");
    setFormQtde("");
    setFormValorUnit("");
    setFormDocumento("");
    setFormObs("");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Movimentação de Estoque
        </h1>
        <button className={btnPrimaryCls} onClick={() => setShowModal(true)}>
          <Plus className="w-4 h-4" />
          Nova Movimentação
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className={labelCls}>Produto</label>
            <input
              className={inputCls}
              placeholder="Nome do produto"
              value={produto}
              onChange={(e) => setProduto(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Tipo</label>
            <select
              className={selectCls}
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
            >
              <option value="todos">Todos</option>
              <option value="entrada">Entrada</option>
              <option value="saida">Saída</option>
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
          placeholder="Buscar por produto, documento ou tipo..."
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
              <th className={thCls}>Data</th>
              <th className={thCls}>Produto</th>
              <th className={thCls}>Tipo</th>
              <th className={thCls + " text-right"}>Qtde</th>
              <th className={thCls + " text-right"}>Valor Unit.</th>
              <th className={thCls + " text-right"}>Total</th>
              <th className={thCls}>Documento</th>
              <th className={thCls + " text-center"}>Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className={tdCls + " text-center py-8"}>
                  Nenhuma movimentação encontrada.
                </td>
              </tr>
            )}
            {filtered.map((m) => (
              <tr key={m.id} className={trRowCls}>
                <td className={tdCls}>{fmtDate(m.data)}</td>
                <td className={tdCls}>{m.produto}</td>
                <td className={tdCls}>
                  <span
                    className={
                      "inline-block px-2 py-0.5 rounded-full text-xs font-semibold " +
                      tipoBadge[m.tipo]
                    }
                  >
                    {tipoLabel[m.tipo]}
                  </span>
                </td>
                <td className={tdCls + " text-right"}>{m.qtde}</td>
                <td className={tdCls + " text-right"}>{fmtMoney(m.valorUnit)}</td>
                <td className={tdCls + " text-right font-medium text-gray-700 dark:text-gray-200"}>
                  {fmtMoney(m.qtde * m.valorUnit)}
                </td>
                <td className={tdCls}>{m.documento}</td>
                <td className={tdCls}>
                  <div className="flex items-center justify-center">
                    <button className={iconBtnCls} onClick={handleAction} title="Visualizar">
                      <Eye className="w-4 h-4" />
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
              <h2 className={modalTitleCls}>Nova Movimentação</h2>
              <button
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                onClick={closeModal}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Produto</label>
                  <input
                    className={inputCls}
                    placeholder="Nome do produto"
                    value={formProduto}
                    onChange={(e) => setFormProduto(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tipo</label>
                  <select
                    className={selectCls}
                    value={formTipo}
                    onChange={(e) => setFormTipo(e.target.value as MovTipo)}
                  >
                    <option value="entrada">Entrada</option>
                    <option value="saida">Saída</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Quantidade</label>
                  <input
                    className={inputCls}
                    type="number"
                    placeholder="0"
                    value={formQtde}
                    onChange={(e) => setFormQtde(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Valor Unitário (R$)</label>
                  <input
                    className={inputCls}
                    type="number"
                    placeholder="0,00"
                    value={formValorUnit}
                    onChange={(e) => setFormValorUnit(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Documento</label>
                <input
                  className={inputCls}
                  placeholder="Ex.: NF-1234 ou REQ-010"
                  value={formDocumento}
                  onChange={(e) => setFormDocumento(e.target.value)}
                />
              </div>

              <div>
                <label className={labelCls}>Observações</label>
                <textarea
                  className={textareaCls}
                  placeholder="Observações da movimentação..."
                  value={formObs}
                  onChange={(e) => setFormObs(e.target.value)}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={closeModal}>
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
