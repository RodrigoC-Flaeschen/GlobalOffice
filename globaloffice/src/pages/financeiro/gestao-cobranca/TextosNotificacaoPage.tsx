import { useState } from "react";
import { Search, X, Plus, Pencil, Trash2 } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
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

interface TextoNotificacao {
  id: string;
  nome: string;
  canal: string;
  momento: string;
}

const MOCK_TEXTOS: TextoNotificacao[] = [
  { id: "TXT-001", nome: "Lembrete de Vencimento", canal: "Email", momento: "3 dias antes" },
  { id: "TXT-002", nome: "Aviso no Dia do Vencimento", canal: "WhatsApp", momento: "No dia" },
  { id: "TXT-003", nome: "Cobrança Pós-Vencimento", canal: "SMS", momento: "5 dias após" },
];

const canalBadge = (canal: string) => {
  const map: Record<string, string> = {
    Email: "bg-blue-100 text-blue-800",
    WhatsApp: "bg-green-100 text-green-800",
    SMS: "bg-gray-100 text-gray-700",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[canal] ?? "bg-gray-100 text-gray-700"}`}>
      {canal}
    </span>
  );
};

interface FormState {
  nome: string;
  canal: string;
  dias: string;
  assunto: string;
  corpo: string;
}

const EMPTY_FORM: FormState = { nome: "", canal: "Email", dias: "", assunto: "", corpo: "" };

export default function TextosNotificacaoPage() {
  const [textos] = useState<TextoNotificacao[]>(MOCK_TEXTOS);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const { toast, showToast } = useToast();

  const filtered = textos.filter((t) =>
    [t.nome, t.canal, t.momento].some((f) =>
      f.toLowerCase().includes(search.toLowerCase())
    )
  );

  const handleSave = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setModalOpen(false);
  };

  const handleCancel = () => {
    setForm(EMPTY_FORM);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Textos de Notificação</h1>
        <button className={btnPrimaryCls} onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4 mr-2 inline" />
          Novo Texto
        </button>
      </div>

      <div className={tableCardCls}>
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Buscar por nome, canal ou momento..."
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
                <th className={thCls}>Nome</th>
                <th className={thCls}>Canal</th>
                <th className={thCls}>Momento</th>
                <th className={thCls}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-400">
                    Nenhum texto encontrado.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className={trRowCls}>
                    <td className={tdCls}>{t.nome}</td>
                    <td className={tdCls}>{canalBadge(t.canal)}</td>
                    <td className={tdCls}>{t.momento}</td>
                    <td className={tdCls}>
                      <div className="flex gap-1">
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
              <h2 className={modalTitleCls}>Novo Texto de Notificação</h2>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className={labelCls}>Nome</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="Ex: Lembrete de vencimento"
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Canal</label>
                <select
                  className={selectCls}
                  value={form.canal}
                  onChange={(e) => setForm({ ...form, canal: e.target.value })}
                >
                  <option value="Email">Email</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="SMS">SMS</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Momento de Envio</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="Ex: 3 dias antes"
                  value={form.dias}
                  onChange={(e) => setForm({ ...form, dias: e.target.value })}
                />
              </div>
              {form.canal === "Email" && (
                <div>
                  <label className={labelCls}>Assunto</label>
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="Assunto do email"
                    value={form.assunto}
                    onChange={(e) => setForm({ ...form, assunto: e.target.value })}
                  />
                </div>
              )}
              <div>
                <label className={labelCls}>Corpo da Mensagem</label>
                <textarea
                  className={textareaCls}
                  rows={5}
                  placeholder="Digite o conteúdo da mensagem..."
                  value={form.corpo}
                  onChange={(e) => setForm({ ...form, corpo: e.target.value })}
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
