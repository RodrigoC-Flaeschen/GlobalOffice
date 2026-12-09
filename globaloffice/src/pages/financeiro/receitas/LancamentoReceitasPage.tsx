/*
 * LancamentoReceitasPage — Lançamento e gestão de receitas.
 * Rota: /financeiro/receitas/lancamento
 * API: GET/POST/PUT/DELETE /v1/financeiro/receitas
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
import { Plus, Pencil, Trash2, Loader2, Search, X, Eye } from "lucide-react";

interface Receita {
  id: number;
  data: string | null;
  numeroDocumento: string | null;
  cliente: string | null;
  escritorio: string | null;
  totalLiquido: number | null;
  centroCusto: string | null;
  formaPagamento: string | null;
  observacoes: string | null;
  status: string;
}

const statusBadge = (s: string) => {
  const map: Record<string, string> = {
    aberto: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    quitado: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    cancelado: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    ativo: "bg-green-100 text-green-800",
    encerrado: "bg-gray-100 text-gray-800",
    fechado: "bg-blue-100 text-blue-800",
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

const empty = () => ({
  data: "",
  numeroDocumento: "",
  cliente: "",
  escritorio: "",
  totalLiquido: "",
  centroCusto: "",
  formaPagamento: "",
  observacoes: "",
  status: "aberto",
  numeroParcelas: "1",
  primeiroVencimento: "",
});

export default function LancamentoReceitasPage() {
  const [items, setItems] = useState<Receita[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Receita | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useState("");
  const [detailItem, setDetailItem] = useState<Receita | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(() => {
    setLoading(true);
    api
      .get("/v1/financeiro/receitas")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => showToast("error", "Erro ao carregar receitas"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(
      (item) =>
        item.cliente?.toLowerCase().includes(q) ||
        item.numeroDocumento?.toLowerCase().includes(q) ||
        item.status?.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered);

  const openNew = () => {
    setEditing(null);
    setForm(empty());
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: Receita) => {
    setEditing(item);
    setForm({
      data: item.data ?? "",
      numeroDocumento: item.numeroDocumento ?? "",
      cliente: item.cliente ?? "",
      escritorio: item.escritorio ?? "",
      totalLiquido: item.totalLiquido != null ? String(item.totalLiquido) : "",
      centroCusto: item.centroCusto ?? "",
      formaPagamento: item.formaPagamento ?? "",
      observacoes: item.observacoes ?? "",
      status: item.status ?? "aberto",
      numeroParcelas: "1",
      primeiroVencimento: "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const openDetail = (item: Receita) => {
    setDetailItem(item);
    setDetailOpen(true);
  };

  const setField = (key: keyof ReturnType<typeof empty>, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    if (!form.data) { setFormError("A data é obrigatória."); return; }
    if (!form.totalLiquido) { setFormError("O total líquido é obrigatório."); return; }
    setFormError("");
    setSaving(true);
    const payload = {
      data: form.data || null,
      numeroDocumento: form.numeroDocumento || null,
      cliente: form.cliente || null,
      escritorio: form.escritorio || null,
      totalLiquido: parseFloat(form.totalLiquido) || 0,
      centroCusto: form.centroCusto || null,
      formaPagamento: form.formaPagamento || null,
      observacoes: form.observacoes || null,
      status: form.status,
      numeroParcelas: parseInt(form.numeroParcelas) || 1,
      primeiroVencimento: form.primeiroVencimento || null,
    };
    try {
      if (editing) {
        await api.put(`/v1/financeiro/receitas/${editing.id}`, payload);
        showToast("success", "Receita atualizada com sucesso!");
      } else {
        await api.post("/v1/financeiro/receitas", payload);
        showToast("success", "Receita lançada com sucesso!");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar receita");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: Receita) => {
    askConfirm({
      title: "Excluir Receita",
      message: `Excluir a receita de ${item.cliente || "cliente"}? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(`/v1/financeiro/receitas/${item.id}`);
          showToast("success", "Receita excluída!");
          load();
        } catch {
          showToast("error", "Erro ao excluir receita");
        }
      },
    });
  };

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
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Lançamento de Receitas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <button className={btnPrimaryCls} onClick={openNew}>
          <Plus size={15} /> Nova Receita
        </button>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar receitas..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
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
                <th className={thCls}>Nº Doc</th>
                <th className={thCls}>Cliente</th>
                <th className={thCls}>Total Líquido</th>
                <th className={thCls}>Status</th>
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
                    <p className="text-sm text-gray-400">Nenhuma receita encontrada</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(item.data)}</td>
                    <td className={tdCls}>{item.numeroDocumento || "—"}</td>
                    <td className={tdCls}>{item.cliente || "—"}</td>
                    <td className={tdCls}>{fmtMoney(item.totalLiquido)}</td>
                    <td className={tdCls}>{statusBadge(item.status)}</td>
                    <td className={tdIdCls}>
                      <IdBadge id={item.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        <button className={iconBtnCls} title="Ver detalhes" onClick={() => openDetail(item)}>
                          <Eye size={15} />
                        </button>
                        <button className={iconBtnCls} title="Editar" onClick={() => openEdit(item)}>
                          <Pencil size={15} />
                        </button>
                        <button className={iconBtnDangerCls} title="Excluir" onClick={() => handleDelete(item)}>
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
              <h2 className={modalTitleCls}>{editing ? "Editar Receita" : "Nova Receita"}</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-3">
              {formError && (
                <p className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}

              {/* Row 1: Data | Nº Documento | Status */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Data *</label>
                  <DateInput value={form.data} onChange={(e) => setField("data", e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Nº Documento</label>
                  <input
                    className={inputCls}
                    value={form.numeroDocumento}
                    onChange={(e) => setField("numeroDocumento", e.target.value)}
                    placeholder="Ex: 001/2025"
                  />
                </div>
                <div>
                  <label className={labelCls}>Status</label>
                  <select
                    className={selectCls}
                    value={form.status}
                    onChange={(e) => setField("status", e.target.value)}
                  >
                    <option value="aberto">Aberto</option>
                    <option value="quitado">Quitado</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Cliente | Escritório */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Cliente</label>
                  <input
                    className={inputCls}
                    value={form.cliente}
                    onChange={(e) => setField("cliente", e.target.value)}
                    placeholder="Nome do cliente"
                  />
                </div>
                <div>
                  <label className={labelCls}>Escritório</label>
                  <input
                    className={inputCls}
                    value={form.escritorio}
                    onChange={(e) => setField("escritorio", e.target.value)}
                    placeholder="Nome do escritório"
                  />
                </div>
              </div>

              {/* Row 3: Total Líquido | Centro de Custo | Forma de Pagamento */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Total Líquido *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className={inputCls + " text-right"}
                    value={form.totalLiquido}
                    onChange={(e) => setField("totalLiquido", e.target.value)}
                    placeholder="0,00"
                  />
                </div>
                <div>
                  <label className={labelCls}>Centro de Custo</label>
                  <input
                    className={inputCls}
                    value={form.centroCusto}
                    onChange={(e) => setField("centroCusto", e.target.value)}
                    placeholder="Centro de custo"
                  />
                </div>
                <div>
                  <label className={labelCls}>Forma de Pagamento</label>
                  <input
                    className={inputCls}
                    value={form.formaPagamento}
                    onChange={(e) => setField("formaPagamento", e.target.value)}
                    placeholder="Ex: Boleto, Pix"
                  />
                </div>
              </div>

              {/* Row 4: Observações */}
              <div>
                <label className={labelCls}>Observações</label>
                <textarea
                  className={textareaCls}
                  value={form.observacoes}
                  onChange={(e) => setField("observacoes", e.target.value)}
                  placeholder="Observações adicionais..."
                />
              </div>

              {/* Parcelas Section */}
              <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                  Parcelas
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Número de Parcelas</label>
                    <select
                      className={selectCls}
                      value={form.numeroParcelas}
                      onChange={(e) => setField("numeroParcelas", e.target.value)}
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={String(n)}>
                          {n}x
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Primeiro Vencimento</label>
                    <DateInput
                      value={form.primeiroVencimento}
                      onChange={(e) => setField("primeiroVencimento", e.target.value)}
                    />
                  </div>
                </div>
                <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-2">
                  As parcelas serão geradas automaticamente pelo sistema.
                </p>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setModalOpen(false)} disabled={saving}>
                Cancelar
              </button>
              <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 size={15} className="animate-spin" /> : null}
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
              <h2 className={modalTitleCls}>Detalhes da Receita</h2>
              <button
                onClick={() => setDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              <div>
                <p className={labelCls}>Data da Venda</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtDate(detailItem.data)}</p>
              </div>
              <div>
                <p className={labelCls}>Nº Documento</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.numeroDocumento || "—"}</p>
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
                <p className={labelCls}>Total Líquido</p>
                <p className="text-sm text-gray-800 dark:text-white">{fmtMoney(detailItem.totalLiquido)}</p>
              </div>
              <div>
                <p className={labelCls}>Centro de Custo</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.centroCusto || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Forma de Pagamento</p>
                <p className="text-sm text-gray-800 dark:text-white">{detailItem.formaPagamento || "—"}</p>
              </div>
              <div>
                <p className={labelCls}>Status</p>
                <div>{statusBadge(detailItem.status)}</div>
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
