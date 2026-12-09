import { useState, useMemo } from "react";
import { Plus, Search, X, Pencil, Star, Trash2 } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  textareaCls,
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
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

interface ModeloNota {
  id: number;
  nome: string;
  tipo: "NF-e" | "NFS-e" | "Recibo";
  padrao: boolean;
}

const MOCK_MODELOS: ModeloNota[] = [
  { id: 1, nome: "Modelo padrão NF-e", tipo: "NF-e", padrao: true },
  { id: 2, nome: "Modelo padrão NFS-e", tipo: "NFS-e", padrao: false },
];

const emptyForm = () => ({
  nome: "",
  tipo: "NF-e" as "NF-e" | "NFS-e" | "Recibo",
  conteudo: "",
});

export default function ModelosNotasPage() {
  const [items, setItems] = useState<ModeloNota[]>(MOCK_MODELOS);
  const [busca, setBusca] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());

  const { toast, showToast } = useToast();

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (m) =>
        m.nome.toLowerCase().includes(q) ||
        m.tipo.toLowerCase().includes(q),
    );
  }, [items, busca]);

  const openNew = () => {
    setForm(emptyForm());
    setModalOpen(true);
  };

  const handleSave = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setModalOpen(false);
  };

  const handleSetPadrao = (id: number) => {
    setItems((prev) =>
      prev.map((m) => ({ ...m, padrao: m.id === id })),
    );
  };

  const handleDelete = (id: number) => {
    setItems((prev) => prev.filter((m) => m.id !== id));
  };

  const set = (field: keyof ReturnType<typeof emptyForm>, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Modelos de Notas</h1>
        <button className={btnPrimaryCls} onClick={openNew}>
          <Plus className="w-4 h-4" />
          Novo Modelo
        </button>
      </div>

      <div className={tableCardCls}>
        <div className="p-4 pb-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Buscar por nome, tipo..."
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
                <th className={thCls}>Nome</th>
                <th className={thCls}>Tipo</th>
                <th className={thCls}>Padrão</th>
                <th className={thCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-400">
                    Nenhum modelo encontrado.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m.id} className={trRowCls}>
                    <td className={tdCls}>{m.nome}</td>
                    <td className={tdCls}>{m.tipo}</td>
                    <td className={tdCls}>
                      {m.padrao ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400">
                          Padrão
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">—</span>
                      )}
                    </td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-1">
                        <button
                          className={iconBtnCls}
                          title="Editar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          className={iconBtnCls}
                          title="Definir como padrão"
                          onClick={() => handleSetPadrao(m.id)}
                        >
                          <Star className={`w-4 h-4 ${m.padrao ? "fill-yellow-400 text-yellow-400" : ""}`} />
                        </button>
                        <button
                          className={iconBtnDangerCls}
                          title="Excluir"
                          onClick={() => handleDelete(m.id)}
                        >
                          <Trash2 className="w-4 h-4" />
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

      {modalOpen && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Novo Modelo de Nota</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-4 space-y-4">
              <div>
                <label className={labelCls}>Nome</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="Nome do modelo"
                  value={form.nome}
                  onChange={(e) => set("nome", e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Tipo</label>
                <select
                  className={selectCls}
                  value={form.tipo}
                  onChange={(e) => set("tipo", e.target.value)}
                >
                  <option value="NF-e">NF-e</option>
                  <option value="NFS-e">NFS-e</option>
                  <option value="Recibo">Recibo</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Conteúdo</label>
                <textarea
                  className={textareaCls}
                  placeholder="Conteúdo do modelo de nota..."
                  value={form.conteudo}
                  onChange={(e) => set("conteudo", e.target.value)}
                  rows={8}
                  style={{ minHeight: 180 }}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setModalOpen(false)}>
                Cancelar
              </button>
              <button className={btnPrimaryCls} onClick={handleSave}>
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
