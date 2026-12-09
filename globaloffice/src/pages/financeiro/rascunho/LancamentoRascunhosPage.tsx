/*
 * LancamentoRascunhosPage — Lançamento e gestão de rascunhos financeiros.
 * Rota: /financeiro/rascunho/lancamento
 * API: GET/POST/PUT/DELETE /v1/financeiro/rascunhos
 */

import { useState, useEffect, useMemo, useCallback } from "react";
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
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
  textareaCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Loader2, Plus, Search, X, Eye, Pencil, Trash2 } from "lucide-react";

interface Rascunho {
  id: number;
  data: string | null;
  cliente: string | null;
  escritorio: string | null;
  formaPagamento: string | null;
  centroCustos: string | null;
  valor: number | null;
  situacao: string;
  observacoes: string | null;
}

const statusBadge = (s: string) => {
  const map: Record<string, string> = {
    aberto: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    quitado: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    cancelado: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    ativo: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    encerrado: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
    fechado: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[s] ?? "bg-gray-100 text-gray-800"}`}>
      {s}
    </span>
  );
};

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

const FORMAS_PAGAMENTO = [
  "Boleto BB",
  "Boleto Sicoob",
  "Pagamento a prazo",
  "Pagamento a vista",
  "PIX",
  "Transferência",
];

const empty = () => ({
  data: "",
  cliente: "",
  escritorio: "",
  formaPagamento: "",
  centroCustos: "",
  valor: "",
  situacao: "aberto",
  observacoes: "",
});

export default function LancamentoRascunhosPage() {
  const [items, setItems] = useState<Rascunho[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Rascunho | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useState("");
  const [detailItem, setDetailItem] = useState<Rascunho | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(() => {
    setLoading(true);
    api
      .get("/v1/financeiro/rascunhos")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (r) =>
        r.cliente?.toLowerCase().includes(q) ||
        r.escritorio?.toLowerCase().includes(q),
    );
  }, [items, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered);

  const openNew = () => {
    setEditing(null);
    setForm(empty());
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (r: Rascunho) => {
    setEditing(r);
    setForm({
      data: r.data ?? "",
      cliente: r.cliente ?? "",
      escritorio: r.escritorio ?? "",
      formaPagamento: r.formaPagamento ?? "",
      centroCustos: r.centroCustos ?? "",
      valor: r.valor != null ? String(r.valor) : "",
      situacao: r.situacao,
      observacoes: r.observacoes ?? "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const openDetail = (r: Rascunho) => {
    setDetailItem(r);
    setDetailOpen(true);
  };

  const handleSave = async () => {
    if (!form.data) {
      setFormError("Data é obrigatória.");
      return;
    }
    setFormError("");
    setSaving(true);
    const payload = {
      data: form.data,
      cliente: form.cliente || null,
      escritorio: form.escritorio || null,
      formaPagamento: form.formaPagamento || null,
      centroCustos: form.centroCustos || null,
      valor: parseFloat(form.valor) || 0,
      situacao: form.situacao,
      observacoes: form.observacoes || null,
    };
    try {
      if (editing) {
        await api.put(`/v1/financeiro/rascunhos/${editing.id}`, payload);
        showToast("success", "Rascunho atualizado com sucesso.");
      } else {
        await api.post("/v1/financeiro/rascunhos", payload);
        showToast("success", "Rascunho criado com sucesso.");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar rascunho.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (r: Rascunho) => {
    askConfirm({
      title: "Excluir Rascunho",
      message: `Deseja excluir o rascunho${r.cliente ? ` de "${r.cliente}"` : ""}?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(`/v1/financeiro/rascunhos/${r.id}`);
          showToast("success", "Rascunho excluído.");
          load();
        } catch {
          showToast("error", "Erro ao excluir rascunho.");
        }
      },
    });
  };

  const set = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={() => { dialog.onConfirm(); closeDialog(); }}
        onCancel={closeDialog}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Lançamento de Rascunhos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <button className={btnPrimaryCls} onClick={openNew}>
          <Plus size={15} />
          Novo Rascunho
        </button>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por cliente ou escritório..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button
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
                <th className={thCls}>Data</th>
                <th className={thCls}>Cliente</th>
                <th className={thCls}>Valor</th>
                <th className={thCls}>Centro de Custos</th>
                <th className={thCls}>Situação</th>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <Loader2 size={24} className="animate-spin text-gray-400 mx-auto" />
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <p className="text-sm text-gray-400">Nenhum rascunho encontrado</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((r) => (
                  <tr key={r.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(r.data)}</td>
                    <td className={tdCls}>{r.cliente || "—"}</td>
                    <td className={tdCls}>{fmtMoney(r.valor)}</td>
                    <td className={tdCls}>{r.centroCustos || "—"}</td>
                    <td className={tdCls}>{statusBadge(r.situacao)}</td>
                    <td className={tdIdCls}>
                      <IdBadge id={r.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button className={iconBtnCls} title="Ver detalhes" onClick={() => openDetail(r)}>
                          <Eye size={15} />
                        </button>
                        <button className={iconBtnCls} title="Editar" onClick={() => openEdit(r)}>
                          <Pencil size={15} />
                        </button>
                        <button className={iconBtnDangerCls} title="Excluir" onClick={() => handleDelete(r)}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {/* Form Modal */}
      {modalOpen && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Rascunho" : "Novo Rascunho"}</h2>
              <button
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

              {/* Row 1: Data | Situação */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Data *</label>
                  <DateInput value={form.data} onChange={(e) => set("data", e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Situação</label>
                  <select className={selectCls} value={form.situacao} onChange={(e) => set("situacao", e.target.value)}>
                    <option value="aberto">aberto</option>
                    <option value="fechado">fechado</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Cliente | Escritório */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Cliente</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={form.cliente}
                    onChange={(e) => set("cliente", e.target.value)}
                    placeholder="Nome do cliente"
                  />
                </div>
                <div>
                  <label className={labelCls}>Escritório</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={form.escritorio}
                    onChange={(e) => set("escritorio", e.target.value)}
                    placeholder="Nome do escritório"
                  />
                </div>
              </div>

              {/* Row 3: Forma de Pagamento | Centro de Custos */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Forma de Pagamento</label>
                  <select className={selectCls} value={form.formaPagamento} onChange={(e) => set("formaPagamento", e.target.value)}>
                    <option value="">Selecione...</option>
                    {FORMAS_PAGAMENTO.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Centro de Custos</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={form.centroCustos}
                    onChange={(e) => set("centroCustos", e.target.value)}
                    placeholder="Centro de custos"
                  />
                </div>
              </div>

              {/* Row 4: Valor Total */}
              <div>
                <label className={labelCls}>Valor Total *</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputCls + " text-right"}
                  value={form.valor}
                  onChange={(e) => set("valor", e.target.value)}
                  placeholder="0,00"
                />
              </div>

              {/* Row 5: Observações */}
              <div>
                <label className={labelCls}>Observações</label>
                <textarea
                  className={textareaCls}
                  value={form.observacoes}
                  onChange={(e) => set("observacoes", e.target.value)}
                  placeholder="Observações opcionais..."
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setModalOpen(false)} disabled={saving}>
                Cancelar
              </button>
              <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                {saving ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailOpen && detailItem && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes do Rascunho</h2>
              <button
                onClick={() => setDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              <div>
                <p className={labelCls}>Data</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtDate(detailItem.data)}</p>
              </div>
              <div>
                <p className={labelCls}>Situação</p>
                <div>{statusBadge(detailItem.situacao)}</div>
              </div>
              <div>
                <p className={labelCls}>Cliente</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.cliente || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Escritório</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.escritorio || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Forma de Pagamento</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.formaPagamento || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Centro de Custos</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.centroCustos || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Valor</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtMoney(detailItem.valor)}</p>
              </div>
              <div className="col-span-2">
                <p className={labelCls}>Observações</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.observacoes || "—"}</p>
              </div>
            </div>
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setDetailOpen(false)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
