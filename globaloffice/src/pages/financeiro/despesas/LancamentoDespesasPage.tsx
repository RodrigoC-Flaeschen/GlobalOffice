/*
 * LancamentoDespesasPage — Lançamento e gestão de despesas.
 * Rota: /financeiro/despesas/lancamento
 * API: GET/POST/PUT/DELETE /v1/financeiro/despesas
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
import { Plus, Pencil, Trash2, Loader2, Search, X, Eye } from "lucide-react";

interface Despesa {
  id: number;
  data: string | null;
  numeroDocumento: string | null;
  fornecedor: string | null;
  escritorio: string | null;
  totalCompra: number | null;
  centroCusto: string | null;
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
    <span
      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
        map[s] ?? "bg-gray-100 text-gray-800"
      }`}
    >
      {s}
    </span>
  );
};

const fmtMoney = (v: number | null | undefined) =>
  v != null
    ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
    : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

const PARCELAS_OPTIONS = Array.from({ length: 12 }, (_, i) => String(i + 1));

const empty = () => ({
  data: "",
  numeroDocumento: "",
  fornecedor: "",
  escritorio: "",
  totalCompra: "",
  centroCusto: "",
  observacoes: "",
  status: "aberto",
  numeroParcelas: "1",
  primeiroVencimento: "",
});

export default function LancamentoDespesasPage() {
  const [items, setItems] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Despesa | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useState("");
  const [detailItem, setDetailItem] = useState<Despesa | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/v1/financeiro/despesas");
      setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
    } catch {
      showToast("error", "Erro ao carregar despesas.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    if (!q) return items;
    return items.filter(
      (d) =>
        d.fornecedor?.toLowerCase().includes(q) ||
        d.numeroDocumento?.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } =
    usePagination(filtered);

  const openNew = () => {
    setEditing(null);
    setForm(empty());
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: Despesa) => {
    setEditing(item);
    setForm({
      data: item.data ?? "",
      numeroDocumento: item.numeroDocumento ?? "",
      fornecedor: item.fornecedor ?? "",
      escritorio: item.escritorio ?? "",
      totalCompra: item.totalCompra != null ? String(item.totalCompra) : "",
      centroCusto: item.centroCusto ?? "",
      observacoes: item.observacoes ?? "",
      status: item.status ?? "aberto",
      numeroParcelas: "1",
      primeiroVencimento: "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const openDetail = (item: Despesa) => {
    setDetailItem(item);
    setDetailOpen(true);
  };

  const handleSave = async () => {
    if (!form.data) {
      setFormError("A data da compra é obrigatória.");
      return;
    }
    if (!form.fornecedor.trim()) {
      setFormError("O fornecedor é obrigatório.");
      return;
    }
    if (!form.totalCompra) {
      setFormError("O total da compra é obrigatório.");
      return;
    }
    setFormError("");
    setSaving(true);

    const payload = {
      data: form.data,
      numeroDocumento: form.numeroDocumento,
      fornecedor: form.fornecedor,
      escritorio: form.escritorio,
      totalCompra: parseFloat(form.totalCompra) || 0,
      centroCusto: form.centroCusto,
      observacoes: form.observacoes,
      status: form.status,
      numeroParcelas: parseInt(form.numeroParcelas),
      primeiroVencimento: form.primeiroVencimento,
    };

    try {
      if (editing) {
        await api.put(`/v1/financeiro/despesas/${editing.id}`, payload);
        showToast("success", "Despesa atualizada com sucesso.");
      } else {
        await api.post("/v1/financeiro/despesas", payload);
        showToast("success", "Despesa lançada com sucesso.");
      }
      setModalOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao salvar despesa.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: Despesa) => {
    askConfirm({
      title: "Excluir despesa",
      message: `Excluir a despesa de "${item.fornecedor ?? "fornecedor"}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        closeDialog();
        try {
          await api.delete(`/v1/financeiro/despesas/${item.id}`);
          showToast("success", "Despesa excluída.");
          load();
        } catch {
          showToast("error", "Erro ao excluir despesa.");
        }
      },
    });
  };

  const set = (k: keyof typeof form, v: string) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog {...dialog} onCancel={closeDialog} />

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Lançamento de Despesas
        </h1>
        <button onClick={openNew} className={btnPrimaryCls}>
          <Plus size={16} />
          Nova Despesa
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
        />
        <input
          type="text"
          placeholder="Buscar por fornecedor ou documento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-400">
            <Loader2 size={28} className="animate-spin" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <th className={thCls}>Data</th>
                    <th className={thCls}>Nº Doc</th>
                    <th className={thCls}>Fornecedor</th>
                    <th className={thCls}>Valor Total</th>
                    <th className={thCls}>Status</th>
                    <th className={thIdCls}>Id</th>
                    <th className={thAcoesCls}>Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                  {paginatedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-400 text-sm">
                        Nenhuma despesa encontrada.
                      </td>
                    </tr>
                  ) : (
                    paginatedItems.map((item) => (
                      <tr key={item.id} className={trRowCls}>
                        <td className={tdCls}>{fmtDate(item.data)}</td>
                        <td className={tdCls}>{item.numeroDocumento ?? "—"}</td>
                        <td className={tdCls}>{item.fornecedor ?? "—"}</td>
                        <td className={tdCls}>{fmtMoney(item.totalCompra)}</td>
                        <td className={tdCls}>{statusBadge(item.status)}</td>
                        <td className={tdIdCls}>
                          <IdBadge id={item.id} />
                        </td>
                        <td className={tdAcoesCls}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => openDetail(item)}
                              className={iconBtnCls}
                              title="Ver detalhes"
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              onClick={() => openEdit(item)}
                              className={iconBtnCls}
                              title="Editar"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              onClick={() => handleDelete(item)}
                              className={iconBtnDangerCls}
                              title="Excluir"
                            >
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
            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Form modal */}
      {modalOpen && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>
                {editing ? "Editar Despesa" : "Nova Despesa"}
              </h2>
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Data da Compra *</label>
                  <DateInput
                    value={form.data}
                    onChange={e => set("data", e.target.value)}
                    placeholder="dd/mm/aaaa"
                  />
                </div>
                <div>
                  <label className={labelCls}>Nº Documento</label>
                  <input
                    type="text"
                    value={form.numeroDocumento}
                    onChange={(e) => set("numeroDocumento", e.target.value)}
                    className={inputCls}
                    placeholder="Ex: NF-001"
                  />
                </div>
                <div>
                  <label className={labelCls}>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => set("status", e.target.value)}
                    className={selectCls}
                  >
                    <option value="aberto">Aberto</option>
                    <option value="quitado">Quitado</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Fornecedor | Escritório */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Fornecedor *</label>
                  <input
                    type="text"
                    value={form.fornecedor}
                    onChange={(e) => set("fornecedor", e.target.value)}
                    className={inputCls}
                    placeholder="Nome do fornecedor"
                  />
                </div>
                <div>
                  <label className={labelCls}>Escritório</label>
                  <input
                    type="text"
                    value={form.escritorio}
                    onChange={(e) => set("escritorio", e.target.value)}
                    className={inputCls}
                    placeholder="Escritório"
                  />
                </div>
              </div>

              {/* Row 3: Total da Compra | Centro de Custo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Total da Compra *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.totalCompra}
                    onChange={(e) => set("totalCompra", e.target.value)}
                    className={inputCls + " text-right"}
                    placeholder="0,00"
                  />
                </div>
                <div>
                  <label className={labelCls}>Centro de Custo</label>
                  <input
                    type="text"
                    value={form.centroCusto}
                    onChange={(e) => set("centroCusto", e.target.value)}
                    className={inputCls}
                    placeholder="Centro de custo"
                  />
                </div>
              </div>

              {/* Row 4: Observações */}
              <div>
                <label className={labelCls}>Observações</label>
                <textarea
                  value={form.observacoes}
                  onChange={(e) => set("observacoes", e.target.value)}
                  className={textareaCls}
                  placeholder="Observações adicionais..."
                />
              </div>

              {/* Parcelas section */}
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mt-4">
                Parcelas
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Número de Parcelas</label>
                  <select
                    value={form.numeroParcelas}
                    onChange={(e) => set("numeroParcelas", e.target.value)}
                    className={selectCls}
                  >
                    {PARCELAS_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n}x
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Primeiro Vencimento</label>
                  <DateInput
                    value={form.primeiroVencimento}
                    onChange={e => set("primeiroVencimento", e.target.value)}
                    placeholder="dd/mm/aaaa"
                  />
                </div>
              </div>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                As parcelas serão geradas automaticamente pelo sistema.
              </p>
            </div>

            <div className={modalFooterCls}>
              <button
                onClick={() => setModalOpen(false)}
                className={btnSecondaryCls}
                disabled={saving}
              >
                Cancelar
              </button>
              <button onClick={handleSave} className={btnPrimaryCls} disabled={saving}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                {editing ? "Salvar alterações" : "Lançar despesa"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {detailOpen && detailItem && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Detalhes da Despesa</h2>
              <button
                onClick={() => setDetailOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                <div>
                  <dt className={labelCls}>Data</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {fmtDate(detailItem.data)}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Nº Documento</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {detailItem.numeroDocumento ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Fornecedor</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {detailItem.fornecedor ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Escritório</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {detailItem.escritorio ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Total da Compra</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {fmtMoney(detailItem.totalCompra)}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Centro de Custo</dt>
                  <dd className="text-sm text-gray-800 dark:text-white">
                    {detailItem.centroCusto ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className={labelCls}>Status</dt>
                  <dd className="text-sm">{statusBadge(detailItem.status)}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className={labelCls}>Observações</dt>
                  <dd className="text-sm text-gray-800 dark:text-white whitespace-pre-wrap">
                    {detailItem.observacoes ?? "—"}
                  </dd>
                </div>
              </dl>
            </div>
            <div className={modalFooterCls}>
              <button onClick={() => setDetailOpen(false)} className={btnSecondaryCls}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
