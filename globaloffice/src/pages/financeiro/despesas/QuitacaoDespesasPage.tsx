/*
 * QuitacaoDespesasPage — Quitação de despesas em aberto.
 * Rota: /financeiro/despesas/quitacao
 * Mostra despesas com status='aberto'. "Quitar" registra pagamento.
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  inputCls,
  labelCls,
  btnSecondaryCls,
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
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { CheckCircle, Loader2, Search, X } from "lucide-react";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";
import { usePermission } from "../../../hooks/usePermission";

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

const emptyQuitarForm = () => ({
  dataPagamento: "",
  valorPago: "",
  conta: "",
  formaPagamento: "",
});

export default function QuitacaoDespesasPage() {
  const pode = usePermission("despesas-lancamento");
  const [items, setItems] = useState<Despesa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [quitarItem, setQuitarItem] = useState<Despesa | null>(null);
  const [quitarOpen, setQuitarOpen] = useState(false);
  const [quitarForm, setQuitarForm] = useState(emptyQuitarForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();

  const { toast, showToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/financeiro/despesas");
      const all: Despesa[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      setItems(all.filter((d) => d.status === "aberto"));
    } catch {
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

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

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } =
    usePagination(ordem.itens, undefined, { naUrl: true });

  const openQuitar = (item: Despesa) => {
    setQuitarItem(item);
    setQuitarForm(emptyQuitarForm());
    setFormError("");
    campos.limparTodos();
    setQuitarOpen(true);
  };

  const handleQuitar = async () => {
    if (!campos.validar({
      dataPagamento: !quitarForm.dataPagamento && "Informe a data do pagamento.",
      valorPago: !quitarForm.valorPago && "Informe o valor pago.",
    })) return;
    if (!quitarItem) return;

    setFormError("");
    setSaving(true);
    try {
      await api.put(`/v1/financeiro/despesas/${quitarItem.id}`, {
        status: "quitado",
        dataPagamento: quitarForm.dataPagamento,
        valorPago: parseFloat(quitarForm.valorPago),
        conta: quitarForm.conta,
        formaPagamento: quitarForm.formaPagamento,
      });
      showToast("success", "Despesa quitada com sucesso.");
      setQuitarOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao quitar despesa.");
    } finally {
      setSaving(false);
    }
  };

  const setField = (k: keyof typeof quitarForm, v: string) =>
    setQuitarForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Quitação de Despesas
        </h1>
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
          <button aria-label="Limpar"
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
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                  <tr>
                    <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Vencimento</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Documento</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="fornecedor" className={thCls}>Fornecedor</ThOrdenavel>
                    <ThOrdenavel ordem={ordem} campo="totalCompra" className={cn(thCls, "text-right")}>Valor Total</ThOrdenavel>
                    <th className={thIdCls}>Id</th>
                    <th className={thAcoesCls}>Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                  {paginatedItems.length === 0 ? (
                    <ListaVazia comoLinha colunas={6} titulo="Nenhuma despesa em aberto" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
                  ) : (
                    paginatedItems.map((item) => (
                      <tr key={item.id} className={trRowCls}>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.data)}</td>
                        <td className={tdCls}>{item.numeroDocumento ?? "—"}</td>
                        <td className={tdCls}>{item.fornecedor ?? "—"}</td>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(item.totalCompra)}</td>
                        <td className={tdIdCls}>
                          <IdBadge id={item.id} />
                        </td>
                        <td className={tdAcoesCls}>
                          <div className="flex items-center justify-center gap-1">
                            {pode.canEdit && <button
                              onClick={() => openQuitar(item)}
                              className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition"
                              title="Quitar despesa"
                            >
                              <CheckCircle size={15} />
                            </button>}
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

      {/* Quitar modal */}
      {quitarOpen && quitarItem && (
        <Janela aoFechar={() => setQuitarOpen(false)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} max-w-md`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Quitar Despesa</h2>
              <button aria-label="Fechar"
                onClick={() => setQuitarOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-3">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                Despesa:{" "}
                <span className="font-semibold text-gray-700 dark:text-gray-200">
                  {quitarItem.fornecedor ?? "—"}
                </span>{" "}
                — {fmtMoney(quitarItem.totalCompra)}
              </p>

              {formError && (
                <p className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}

              <div>
                <label htmlFor="quitacao-despesas-data-de-pagamento" className={labelCls}>Data de Pagamento *</label>
                <DateInput id="quitacao-despesas-data-de-pagamento"
                  value={quitarForm.dataPagamento}
                  {...campos.props("dataPagamento")} className={campos.cls("dataPagamento", inputCls)}
                  onChange={e => setField("dataPagamento", e.target.value)}
                  placeholder="dd/mm/aaaa"
                />
                <MensagemCampo campos={campos} nome="dataPagamento" />
              </div>

              <div>
                <label htmlFor="quitacao-despesas-valor-pago" className={labelCls}>Valor Pago *</label>
                <input id="quitacao-despesas-valor-pago"
                  type="number"
                  min="0"
                  step="0.01"
                  value={quitarForm.valorPago}
                  onChange={(e) => setField("valorPago", e.target.value)}
                  {...campos.props("valorPago")} className={campos.cls("valorPago", inputCls + " text-right")}
                  placeholder="0,00"
                />
                <MensagemCampo campos={campos} nome="valorPago" />
              </div>

              <div>
                <label htmlFor="quitacao-despesas-conta" className={labelCls}>Conta</label>
                <input id="quitacao-despesas-conta"
                  type="text"
                  value={quitarForm.conta}
                  onChange={(e) => setField("conta", e.target.value)}
                  className={inputCls}
                  placeholder="Ex: Conta corrente"
                />
              </div>

              <div>
                <label htmlFor="quitacao-despesas-forma-de-pagamento" className={labelCls}>Forma de Pagamento</label>
                <input id="quitacao-despesas-forma-de-pagamento"
                  type="text"
                  value={quitarForm.formaPagamento}
                  onChange={(e) => setField("formaPagamento", e.target.value)}
                  className={inputCls}
                  placeholder="Ex: Transferência, Boleto..."
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button
                onClick={() => setQuitarOpen(false)}
                className={btnSecondaryCls}
                disabled={saving}
              >
                Cancelar
              </button>
              {pode.canEdit && <button
                onClick={handleQuitar}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white rounded-xl text-sm font-medium transition"
              >
                {saving && <Loader2 size={14} className="animate-spin" />}
                <CheckCircle size={14} />
                Confirmar Quitação
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
