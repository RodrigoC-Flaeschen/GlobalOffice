/*
 * PadraoReceitasPage — Configuração de padrões de receitas.
 * Rota: /financeiro/config/padrao-receitas
 * Sem endpoint dedicado — UI placeholder com estado local e toast informativo.
 */

import { useState, useMemo } from "react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnPrimaryCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thAcoesCls,
  tdAcoesCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { Plus, Search, X, Info, Settings } from "lucide-react";
import { Janela } from "../../../components/ui/Janela";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";

interface PadraoReceita {
  id: number;
  titulo: string;
  empresa: string;
  formaPagamento: string;
  situacao: "Ativo" | "Inativo";
}

const FORMAS_PAGAMENTO = [
  "Boleto BB",
  "Boleto Sicoob",
  "Pagamento a prazo",
  "Pagamento a vista",
  "PIX",
  "Transferência",
];

const emptyForm = () => ({
  titulo: "",
  empresa: "",
  formaPagamento: "",
  situacao: "Ativo" as "Ativo" | "Inativo",
});

export default function PadraoReceitasPage() {
  const [items] = useState<PadraoReceita[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useState("");

  const { toast, showToast } = useToast();

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (p) =>
        p.titulo.toLowerCase().includes(q) ||
        p.empresa.toLowerCase().includes(q) ||
        p.formaPagamento.toLowerCase().includes(q),
    );
  }, [items, busca]);
  const ordem = useOrdenacao(filtered);

  const openNew = () => {
    setForm(emptyForm());
    setFormError("");
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!form.titulo) {
      setFormError("Título é obrigatório.");
      return;
    }
    showToast("success", "Funcionalidade em breve. Os padrões de receita serão integrados ao sistema.");
    setModalOpen(false);
  };

  const set = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Padrão de Receitas</h1>
        </div>
        <button className={btnPrimaryCls} onClick={openNew}>
          <Plus size={15} />
          Novo Padrão
        </button>
      </div>

      {/* Info notice */}
      <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
        <Info size={18} className="text-amber-500 mt-0.5 flex-shrink-0" />
        <p className="text-sm text-amber-700 dark:text-amber-300">
          A configuração de padrões de receitas está em desenvolvimento. As configurações serão salvas em breve.
        </p>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por título, empresa ou forma de pagamento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button aria-label="Limpar"
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="titulo" className={thCls}>Título</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="empresa" className={thCls}>Empresa</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="formaPagamento" className={thCls}>Forma de Pagamento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="situacao" className={thCls}>Situação</ThOrdenavel>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-16">
                    <Settings size={32} className="text-gray-300 mx-auto mb-3" />
                    <p className="text-sm text-gray-400">Nenhum padrão cadastrado</p>
                  </td>
                </tr>
              ) : (
                ordem.itens.map((p) => (
                  <tr key={p.id} className={trRowCls}>
                    <td className={tdCls}>{p.titulo || "—"}</td>
                    <td className={tdCls}>{p.empresa || "—"}</td>
                    <td className={tdCls}>{p.formaPagamento || "—"}</td>
                    <td className={tdCls}>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          p.situacao === "Ativo"
                            ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                            : "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"
                        }`}
                      >
                        {p.situacao}
                      </span>
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        {/* placeholder — no actions while feature is in development */}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Modal */}
      {modalOpen && (
        <Janela aoFechar={() => setModalOpen(false)} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Novo Padrão de Receita</h2>
              <button aria-label="Fechar"
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">
                  {formError}
                </div>
              )}

              {/* Row 1: Título | Empresa */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="padrao-receitas-titulo" className={labelCls}>Título *</label>
                  <input id="padrao-receitas-titulo"
                    type="text"
                    className={inputCls}
                    value={form.titulo}
                    onChange={(e) => set("titulo", e.target.value)}
                    placeholder="Título do padrão"
                  />
                </div>
                <div>
                  <label htmlFor="padrao-receitas-empresa" className={labelCls}>Empresa</label>
                  <input id="padrao-receitas-empresa"
                    type="text"
                    className={inputCls}
                    value={form.empresa}
                    onChange={(e) => set("empresa", e.target.value)}
                    placeholder="Nome da empresa"
                  />
                </div>
              </div>

              {/* Row 2: Forma de Pagamento */}
              <div>
                <label htmlFor="padrao-receitas-forma-de-pagamento" className={labelCls}>Forma de Pagamento</label>
                <select id="padrao-receitas-forma-de-pagamento"
                  className={selectCls}
                  value={form.formaPagamento}
                  onChange={(e) => set("formaPagamento", e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {FORMAS_PAGAMENTO.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>

              {/* Row 3: Situação radios */}
              <div>
                <label className={labelCls}>Situação</label>
                <div className="flex gap-4 mt-1">
                  {(["Ativo", "Inativo"] as const).map((s) => (
                    <label
                      key={s}
                      className="flex items-center gap-1.5 text-xs cursor-pointer text-gray-700 dark:text-gray-300"
                    >
                      <input
                        type="radio"
                        name="situacaoForm"
                        value={s}
                        checked={form.situacao === s}
                        onChange={() => setForm((prev) => ({ ...prev, situacao: s }))}
                        className="w-3 h-3 text-brand-600"
                      />
                      {s}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setModalOpen(false)}>
                Cancelar
              </button>
              <button className={btnPrimaryCls} onClick={handleSave}>
                Gravar
              </button>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
