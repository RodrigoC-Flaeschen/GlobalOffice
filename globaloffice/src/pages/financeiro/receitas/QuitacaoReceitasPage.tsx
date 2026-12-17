/*
 * QuitacaoReceitasPage — Quitação de receitas em aberto.
 * Rota: /financeiro/receitas/quitacao
 * Mostra receitas com status='aberto'. "Quitar" abre modal para registrar recebimento.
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
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Loader2, Search, X, CheckCircle } from "lucide-react";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";
import { usePermission } from "../../../hooks/usePermission";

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

export default function QuitacaoReceitasPage() {
  const pode = usePermission("receitas-lancamento");
  const [items, setItems] = useState<Receita[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [quitarItem, setQuitarItem] = useState<Receita | null>(null);
  const [quitarOpen, setQuitarOpen] = useState(false);
  const [quitarForm, setQuitarForm] = useState({
    dataRecebimento: "",
    valorRecebido: "",
    conta: "",
  });
  const [saving, setSaving] = useState(false);

  const { toast, showToast } = useToast();
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/financeiro/receitas")
      .then((res) => {
        const all: Receita[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setItems(all.filter((r) => r.status === "aberto"));
      })
      .catch(() => setErroCarga(true))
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
        item.numeroDocumento?.toLowerCase().includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openQuitar = (item: Receita) => {
    setQuitarItem(item);
    setQuitarForm({
      dataRecebimento: "",
      valorRecebido: item.totalLiquido != null ? String(item.totalLiquido) : "",
      conta: "",
    });
    campos.limparTodos();
    setQuitarOpen(true);
  };

  const handleQuitar = async () => {
    if (!quitarItem) return;
    if (!campos.validar({
      dataRecebimento: !quitarForm.dataRecebimento && "Informe a data do recebimento.",
      valorRecebido: !quitarForm.valorRecebido && "Informe o valor recebido.",
    })) return;
    setSaving(true);
    try {
      await api.put(`/v1/financeiro/receitas/${quitarItem.id}`, {
        status: "quitado",
        dataRecebimento: quitarForm.dataRecebimento,
        valorRecebido: parseFloat(quitarForm.valorRecebido),
        conta: quitarForm.conta || null,
      });
      showToast("success", "Receita quitada com sucesso!");
      setQuitarOpen(false);
      load();
    } catch {
      showToast("error", "Erro ao quitar receita");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Quitação de Receitas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} receita{total !== 1 ? "s" : ""} em aberto
          </p>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por cliente ou nº documento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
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
                <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Nº Doc</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="totalLiquido" className={cn(thCls, "text-right")}>Total Líquido</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={6} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={6} aoTentarDeNovo={() => load()} />
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12">
                    <CheckCircle size={32} className="text-green-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-400">Nenhuma receita em aberto</p>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(item.data)}</td>
                    <td className={tdCls}>{item.numeroDocumento || "—"}</td>
                    <td className={tdCls}>{item.cliente || "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtMoney(item.totalLiquido)}</td>
                    <td className={tdIdCls}>
                      <IdBadge id={item.id} />
                    </td>
                    <td className={tdAcoesCls}>
                      {pode.canEdit && <button
                        className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition"
                        title="Quitar receita"
                        onClick={() => openQuitar(item)}
                      >
                        <CheckCircle size={15} />
                      </button>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {/* Quitar Modal */}
      {quitarOpen && quitarItem && (
        <Janela aoFechar={() => setQuitarOpen(false)} className={modalOverlayCls}>
          <div className={`${modalBoxCls} max-w-md`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Quitar Receita</h2>
              <button aria-label="Fechar"
                onClick={() => setQuitarOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-3">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Registrar recebimento para:{" "}
                <span className="font-semibold text-gray-700 dark:text-gray-200">
                  {quitarItem.cliente || "—"}
                </span>
              </p>

              <div>
                <label htmlFor="quitacao-receitas-data-recebimento" className={labelCls}>Data Recebimento *</label>
                <DateInput id="quitacao-receitas-data-recebimento"
                  value={quitarForm.dataRecebimento}
                  {...campos.props("dataRecebimento")} className={campos.cls("dataRecebimento", inputCls)}
                  onChange={(e) =>
                    setQuitarForm((prev) => ({ ...prev, dataRecebimento: e.target.value }))
                  }
                />
                <MensagemCampo campos={campos} nome="dataRecebimento" />
              </div>

              <div>
                <label htmlFor="quitacao-receitas-valor-recebido" className={labelCls}>Valor Recebido *</label>
                <input id="quitacao-receitas-valor-recebido"
                  type="number"
                  step="0.01"
                  min="0"
                  {...campos.props("valorRecebido")} className={campos.cls("valorRecebido", inputCls + " text-right")}
                  value={quitarForm.valorRecebido}
                  onChange={(e) =>
                    setQuitarForm((prev) => ({ ...prev, valorRecebido: e.target.value }))
                  }
                  placeholder="0,00"
                />
                <MensagemCampo campos={campos} nome="valorRecebido" />
              </div>

              <div>
                <label htmlFor="quitacao-receitas-conta" className={labelCls}>Conta</label>
                <input id="quitacao-receitas-conta"
                  className={inputCls}
                  value={quitarForm.conta}
                  onChange={(e) =>
                    setQuitarForm((prev) => ({ ...prev, conta: e.target.value }))
                  }
                  placeholder="Ex: Conta corrente, Caixa"
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setQuitarOpen(false)} disabled={saving}>
                Cancelar
              </button>
              {pode.canEdit && <button
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white rounded-xl text-sm font-medium transition"
                onClick={handleQuitar}
                disabled={saving}
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />}
                {saving ? "Salvando..." : "Confirmar Quitação"}
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
