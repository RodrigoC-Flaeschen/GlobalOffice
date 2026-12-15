/*
 * ArquivoRemessaPage — Geração de arquivo de remessa bancária para boletos.
 * Rota: /financeiro/boletos/remessa
 */

import { useState, useMemo } from "react";
import { Search, X, FileDown, FileText } from "lucide-react";
import {
  iconBtnCls,
  btnPrimaryCls,
  btnSecondaryCls,
  labelCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  searchInputCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  fmtDate,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { Janela } from "../../../components/ui/Janela";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";

interface RemessaArquivo {
  id: string;
  data: string;
  arquivo: string;
}

const MOCK_REMESSA: RemessaArquivo[] = [];

interface GerarRemessaForm {
  geradoDe: string;
  geradoAte: string;
  vencimentoDe: string;
  vencimentoAte: string;
  segundaVia: boolean;
}

const FORM_VAZIO: GerarRemessaForm = {
  geradoDe: "",
  geradoAte: "",
  vencimentoDe: "",
  vencimentoAte: "",
  segundaVia: false,
};

export default function ArquivoRemessaPage() {
  const [itens] = useState<RemessaArquivo[]>(MOCK_REMESSA);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [modalAberto, setModalAberto] = useState(false);
  const [form, setForm] = useState<GerarRemessaForm>(FORM_VAZIO);
  const { toast, showToast } = useToast();

  const handleGerarRemessa = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setModalAberto(false);
    setForm(FORM_VAZIO);
  };

  const handleCancelar = () => {
    setModalAberto(false);
    setForm(FORM_VAZIO);
  };

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    if (!q) return itens;
    return itens.filter((r) => {
      const campos = [r.id, r.arquivo, fmtDate(r.data)].join(" ").toLowerCase();
      return campos.includes(q);
    });
  }, [itens, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Arquivo de Remessa</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          className={btnPrimaryCls}
          onClick={() => setModalAberto(true)}
        >
          Gerar Remessa
        </button>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar arquivos..."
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
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 dark:border-white/10">
              <tr>
                <ThOrdenavel ordem={ordem} campo="data" className={cn(thCls, "text-right")}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="arquivo" className={thCls}>Arquivo</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <FileText size={32} strokeWidth={1.5} />
                      <span className="text-sm">Nenhum registro encontrado</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((r) => (
                  <tr key={r.id} className={trRowCls}>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(r.data)}</td>
                    <td className={tdCls}>{r.arquivo}</td>
                    <td className={tdIdCls}><IdBadge id={r.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex gap-1 justify-end">
                        <button
                          className={iconBtnCls}
                          title="Baixar arquivo"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <FileDown size={14} />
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

      {/* Modal Gerar Remessa */}
      {modalAberto && (
        <Janela aoFechar={handleCancelar} className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-md`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Gerar Remessa</h2>
              <button aria-label="Fechar"
                onClick={handleCancelar}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label className={`${labelCls} block mb-2`}>Boletos gerados entre</label>
                <div className="flex items-center gap-3">
                  <DateInput
                    value={form.geradoDe}
                    onChange={(e) => setForm({ ...form, geradoDe: e.target.value })}
                  />
                  <span className="text-sm text-gray-500 dark:text-gray-400">e</span>
                  <DateInput
                    value={form.geradoAte}
                    onChange={(e) => setForm({ ...form, geradoAte: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className={`${labelCls} block mb-2`}>Boletos com vencimentos entre</label>
                <div className="flex items-center gap-3">
                  <DateInput
                    value={form.vencimentoDe}
                    onChange={(e) => setForm({ ...form, vencimentoDe: e.target.value })}
                  />
                  <span className="text-sm text-gray-500 dark:text-gray-400">e</span>
                  <DateInput
                    value={form.vencimentoAte}
                    onChange={(e) => setForm({ ...form, vencimentoAte: e.target.value })}
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.segundaVia}
                  onChange={(e) => setForm({ ...form, segundaVia: e.target.checked })}
                  className="w-4 h-4 rounded accent-blue-600"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Segunda Via</span>
              </label>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={handleCancelar}>
                Cancelar
              </button>
              <button className={btnPrimaryCls} onClick={handleGerarRemessa}>
                Gerar
              </button>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
