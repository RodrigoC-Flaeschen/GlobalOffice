import { useState } from "react";
import { Search, X, Plus, Eye, Pencil, Trash2 } from "lucide-react";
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
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

interface Unidade {
  id: string;
  nome: string;
  cpfCnpj: string;
  email: string;
  telefone: string;
  situacao: string;
}

const MOCK_UNIDADES: Unidade[] = [
  { id: "UN-001", nome: "Condomínio Residencial Parque Verde", cpfCnpj: "12.345.678/0001-90", email: "adm@parqueverde.com.br", telefone: "(11) 3456-7890", situacao: "ativo" },
  { id: "UN-002", nome: "Associação Comercial Centro", cpfCnpj: "98.765.432/0001-10", email: "contato@accentro.com.br", telefone: "(11) 2345-6789", situacao: "ativo" },
  { id: "UN-003", nome: "Maria da Silva Santos", cpfCnpj: "123.456.789-00", email: "maria.santos@email.com", telefone: "(11) 99876-5432", situacao: "ativo" },
];

export default function UnidadesCobrancaPage() {
  const [unidades] = useState<Unidade[]>(MOCK_UNIDADES);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ nome: "", cpfCnpj: "", email: "", telefone: "" });
  const { toast, showToast } = useToast();

  const filtered = unidades.filter((u) =>
    [u.nome, u.cpfCnpj, u.email, u.telefone].some((f) =>
      f.toLowerCase().includes(search.toLowerCase())
    )
  );

  const handleSave = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setModalOpen(false);
  };

  const handleCancel = () => {
    setForm({ nome: "", cpfCnpj: "", email: "", telefone: "" });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Unidades de Cobrança</h1>
        <button className={btnPrimaryCls} onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2 inline" />
          Nova Unidade
        </button>
      </div>

      <div className={tableCardCls}>
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Buscar por nome, CPF/CNPJ, email ou telefone..."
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
                <th className={thCls}>Nome</th>
                <th className={thCls}>CPF/CNPJ</th>
                <th className={thCls}>Email</th>
                <th className={thCls}>Telefone</th>
                <th className={thCls}>Situação</th>
                <th className={thCls}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-gray-400">
                    Nenhuma unidade encontrada.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className={trRowCls}>
                    <td className={tdCls}>{u.id}</td>
                    <td className={tdCls}>{u.nome}</td>
                    <td className={tdCls}>{u.cpfCnpj}</td>
                    <td className={tdCls}>{u.email}</td>
                    <td className={tdCls}>{u.telefone}</td>
                    <td className={tdCls}>
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        {u.situacao}
                      </span>
                    </td>
                    <td className={tdCls}>
                      <div className="flex gap-1">
                        <button
                          className={iconBtnCls}
                          title="Visualizar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          className={iconBtnCls}
                          title="Editar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          className={iconBtnDangerCls}
                          title="Excluir"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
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
              <h2 className={modalTitleCls}>Nova Unidade</h2>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className={labelCls}>Nome</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="Nome completo ou razão social"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>CPF/CNPJ</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="000.000.000-00 ou 00.000.000/0000-00"
                  value={form.cpfCnpj}
                  onChange={(e) => setForm({ ...form, cpfCnpj: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input
                  type="email"
                  className={inputCls}
                  placeholder="email@exemplo.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Telefone</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="(00) 00000-0000"
                  value={form.telefone}
                  onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={handleCancel}>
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
