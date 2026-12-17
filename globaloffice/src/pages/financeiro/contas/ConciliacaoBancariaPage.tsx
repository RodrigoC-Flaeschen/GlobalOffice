import { useState, useEffect, useCallback } from "react";
import { Search, X, Upload, Loader2, Eraser } from "lucide-react";
import {
  labelCls,
  selectCls,
  btnPrimaryCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  searchInputCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { FileDropZone } from "../../../components/ui/FileDropZone";
import { formatarData as fmtDate, formatarMoeda as fmtMoney } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { usePermission } from "../../../hooks/usePermission";

interface ContaFinanceira {
  id: number;
  descricao: string;
}

interface ExtratoLinha {
  id: number;
  data: string;
  descricao: string;
  valor: number;
  conciliado: boolean;
  numeroDocumento: string | null;
}

interface LancamentoSistema {
  data: string;
  descricao: string;
  valor: number;
}

type ConciliacaoFiltro = "nao" | "sim" | "todos";

function DetailField({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <span className={labelCls}>{label}</span>
      <p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{value || "—"}</p>
    </div>
  );
}

export default function ConciliacaoBancariaPage() {
  const pode = usePermission("conciliacao");
  const [contas, setContas] = useState<ContaFinanceira[]>([]);
  const [contaId, setContaId] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [importando, setImportando] = useState(false);
  const [ofxInfo, setOfxInfo] = useState<{ banco: string | null; agencia: string | null; conta: string | null } | null>(null);
  const [conciliacaoFiltro, setConciliacaoFiltro] = useState<ConciliacaoFiltro>("todos");

  const [extrato, setExtrato] = useState<ExtratoLinha[]>([]);
  const [loadingExtrato, setLoadingExtrato] = useState(false);
  const [sistema, setSistema] = useState<LancamentoSistema[]>([]);
  const [loadingSistema, setLoadingSistema] = useState(false);

  const [searchExtrato, setSearchExtrato] = useState("");
  const [searchSistema, setSearchSistema] = useState("");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const [conciliando, setConciliando] = useState(false);
  const [pendentesModal, setPendentesModal] = useState<{ open: boolean; conciliados: number; pendentes: ExtratoLinha[] }>({ open: false, conciliados: 0, pendentes: [] });
  const [registrandoId, setRegistrandoId] = useState<number | null>(null);

  useEffect(() => {
    api.get("/v1/cadastros/contas-financeiras").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setContas(lista.map((c: any) => ({ id: c.id, descricao: c.descricao })));
    }).catch(() => setContas([]));
  }, []);

  const loadExtrato = useCallback(async () => {
    setLoadingExtrato(true);
    try {
      const params: Record<string, string> = {};
      if (conciliacaoFiltro !== "todos") params.conciliado = conciliacaoFiltro === "sim" ? "true" : "false";
      const res = await api.get("/v1/financeiro/conciliacao/extrato", { params });
      setExtrato(Array.isArray(res.data) ? res.data : (res.data?.data ?? []));
    } catch {
      setExtrato([]);
    } finally {
      setLoadingExtrato(false);
    }
  }, [conciliacaoFiltro]);

  useEffect(() => { loadExtrato(); }, [loadExtrato]);

  const loadSistema = useCallback(async () => {
    if (!contaId) { setSistema([]); return; }
    setLoadingSistema(true);
    try {
      const res = await api.get("/v1/financeiro/conciliacao/lancamentos", { params: { contaId } });
      setSistema(Array.isArray(res.data) ? res.data : (res.data?.data ?? []));
    } catch {
      setSistema([]);
    } finally {
      setLoadingSistema(false);
    }
  }, [contaId]);

  useEffect(() => { loadSistema(); }, [loadSistema]);

  const handleApagarCampos = () => {
    askConfirm({
      message: "Isso vai apagar todos os lançamentos do extrato importado, além de limpar os campos da tela. Deseja continuar?",
      confirmLabel: "Apagar",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete("/v1/financeiro/conciliacao/extrato");
            setContaId("");
            setArquivo(null);
            setOfxInfo(null);
            setConciliacaoFiltro("todos");
            setExtrato([]);
            showToast("success", "Campos e lançamentos do extrato apagados.");
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleImportar = async () => {
    if (!arquivo) { showToast("error", "Selecione o arquivo OFX"); return; }
    setImportando(true);
    try {
      const fd = new FormData();
      if (contaId) fd.append("contaId", contaId);
      fd.append("arquivo", arquivo);
      const res = await api.post("/v1/financeiro/conciliacao/importar-ofx", fd, { headers: { "Content-Type": "multipart/form-data" } });
      const resultado = res.data?.data ?? res.data;
      setOfxInfo({ banco: resultado.banco, agencia: resultado.agencia, conta: resultado.conta });
      if (resultado.contaId) setContaId(String(resultado.contaId));
      showToast("success", `${resultado.totalImportado} lançamento(s) importado(s) do extrato.`);
      loadExtrato();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setImportando(false);
    }
  };

  const handleConciliar = async () => {
    if (!contaId) { showToast("error", "Selecione a conta bancária"); return; }
    setConciliando(true);
    try {
      const res = await api.post("/v1/financeiro/conciliacao/conciliar", { contaId });
      const resultado = res.data?.data ?? res.data;
      setPendentesModal({ open: true, conciliados: resultado.conciliados, pendentes: resultado.pendentes ?? [] });
      loadExtrato();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setConciliando(false);
    }
  };

  const handleRegistrar = async (extratoId: number) => {
    setRegistrandoId(extratoId);
    try {
      await api.post(`/v1/financeiro/conciliacao/extrato/${extratoId}/registrar`, { contaId });
      setPendentesModal((prev) => ({ ...prev, pendentes: prev.pendentes.filter((p) => p.id !== extratoId) }));
      showToast("success", "Lançamento registrado no sistema.");
      loadExtrato();
      loadSistema();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setRegistrandoId(null);
    }
  };

  const filteredExtrato = extrato.filter((r) =>
    (r.descricao ?? "").toLowerCase().includes(searchExtrato.toLowerCase())
  );
  const filteredSistema = sistema.filter((r) =>
    (r.descricao ?? "").toLowerCase().includes(searchSistema.toLowerCase())
  );

  const saldoExtrato = extrato.reduce((acc, r) => acc + Number(r.valor), 0);
  const saldoSistema = sistema.reduce((acc, r) => acc + Number(r.valor), 0);
  const diferenca = saldoExtrato - saldoSistema;

  return (
    <div className="space-y-4">
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Conciliação Bancária
        </h1>
        <button className={btnSecondaryCls} onClick={handleApagarCampos}>
          <Eraser size={15} /> Apagar Campos
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        <div className="w-1/2">
          <label htmlFor="conciliacao-bancaria-conta-bancaria" className={labelCls}>Conta Bancária</label>
          <select id="conciliacao-bancaria-conta-bancaria"
            className={selectCls}
            value={contaId}
            onChange={(e) => { setContaId(e.target.value); setOfxInfo(null); }}
          >
            <option value="">— Selecione —</option>
            {contas.map((c) => (
              <option key={c.id} value={String(c.id)}>{c.descricao}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-4 items-end">
          <div className="w-1/2">
            <label className={labelCls}>Arquivo (tipo OFX)</label>
            <FileDropZone file={arquivo} onChange={setArquivo} accept=".ofx,.OFX" maxSizeMB={10} />
          </div>
          {ofxInfo && (
            <div className="space-y-2">
              <DetailField label="Banco" value={ofxInfo.banco} />
              <div className="flex gap-4">
                <DetailField label="Agência" value={ofxInfo.agencia} />
                <DetailField label="Conta" value={ofxInfo.conta} />
              </div>
            </div>
          )}
          <div>
            {pode.canEdit && <button className={btnPrimaryCls} onClick={handleImportar} disabled={importando}>
              {importando ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              Importar
            </button>}
          </div>
        </div>

        <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
          <label className={labelCls}>Conciliação</label>
          <div className="flex flex-wrap gap-3 mt-2">
            {([
              { value: "nao", label: "Não conciliados" },
              { value: "sim", label: "Já conciliados" },
              { value: "todos", label: "Todos" },
            ] as { value: ConciliacaoFiltro; label: string }[]).map((o) => (
              <label key={o.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                <input
                  type="radio"
                  name="conciliacaoFiltro"
                  value={o.value}
                  checked={conciliacaoFiltro === o.value}
                  onChange={() => setConciliacaoFiltro(o.value)}
                  className="accent-blue-600"
                />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            Extrato Bancário
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className={searchInputCls}
              placeholder="Buscar no extrato..."
              value={searchExtrato}
              onChange={(e) => setSearchExtrato(e.target.value)}
            />
            {searchExtrato && (
              <button aria-label="Limpar"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                onClick={() => setSearchExtrato("")}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className={tableCardCls}>
            <div className="overflow-auto" style={{ maxHeight: 530 }}>
            <table className="w-full table-fixed">
              <thead className="bg-gray-50 dark:bg-gray-700/50 sticky top-0 z-10">
                <tr>
                  <th className={thCls + " w-24"}>Data</th>
                  <th className={thCls}>Descrição</th>
                  <th className={thCls + " w-24"}>Tipo</th>
                  <th className={thCls + " w-32"}>Nº DOC</th>
                  <th className={thCls + " w-28 text-right"}>Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {loadingExtrato ? (
                  <tr><td colSpan={5} className="text-center py-8"><Loader2 className="animate-spin text-gray-400 mx-auto" size={22} /></td></tr>
                ) : filteredExtrato.length === 0 ? (
                  <ListaVazia comoLinha colunas={5} titulo="Nenhum lançamento encontrado" />
                ) : (
                  filteredExtrato.map((r) => (
                    <tr key={r.id} className={trRowCls}>
                      <td className={tdCls}>{fmtDate(r.data)}</td>
                      <td className={tdCls + " truncate"} title={r.descricao}>{r.descricao}</td>
                      <td className={tdCls}>
                        <span className={"inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium " + (r.valor < 0 ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" : "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400")}>
                          {r.valor < 0 ? "Saída" : "Entrada"}
                        </span>
                      </td>
                      <td className={tdCls + " truncate"} title={r.numeroDocumento || undefined}>{r.numeroDocumento || "—"}</td>
                      <td className={tdCls + " text-right " + (r.valor < 0 ? "text-red-500" : "text-green-600")}>
                        {fmtMoney(r.valor)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-100 dark:border-gray-700">
                <tr>
                  <td colSpan={4} className={tdCls + " font-semibold text-gray-700 dark:text-gray-200"}>
                    Saldo
                  </td>
                  <td className={tdCls + " text-right font-semibold text-gray-800 dark:text-white"}>
                    {fmtMoney(saldoExtrato)}
                  </td>
                </tr>
              </tfoot>
            </table>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            Lançamentos do Sistema
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className={searchInputCls}
              placeholder="Buscar nos lançamentos..."
              value={searchSistema}
              onChange={(e) => setSearchSistema(e.target.value)}
            />
            {searchSistema && (
              <button aria-label="Limpar"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                onClick={() => setSearchSistema("")}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className={tableCardCls}>
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className={thCls}>Data</th>
                  <th className={thCls}>Descrição</th>
                  <th className={thCls + " text-right"}>Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {!contaId ? (
                  <tr><td colSpan={3} className="text-center py-8 text-gray-400 text-sm">Selecione uma conta bancária</td></tr>
                ) : loadingSistema ? (
                  <tr><td colSpan={3} className="text-center py-8"><Loader2 className="animate-spin text-gray-400 mx-auto" size={22} /></td></tr>
                ) : filteredSistema.length === 0 ? (
                  <ListaVazia comoLinha colunas={3} titulo="Nenhum lançamento encontrado" />
                ) : (
                  filteredSistema.map((r, i) => (
                    <tr key={i} className={trRowCls}>
                      <td className={tdCls}>{fmtDate(r.data)}</td>
                      <td className={tdCls}>{r.descricao}</td>
                      <td className={tdCls + " text-right " + (r.valor < 0 ? "text-red-500" : "text-green-600")}>
                        {fmtMoney(r.valor)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-100 dark:border-gray-700">
                <tr>
                  <td colSpan={2} className={tdCls + " font-semibold text-gray-700 dark:text-gray-200"}>
                    Saldo
                  </td>
                  <td className={tdCls + " text-right font-semibold text-gray-800 dark:text-white"}>
                    {fmtMoney(saldoSistema)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-6 text-sm flex-wrap">
          <span className="text-gray-600 dark:text-gray-300">
            Saldo Extrato:{" "}
            <span className="font-semibold text-gray-800 dark:text-white">
              {fmtMoney(saldoExtrato)}
            </span>
          </span>
          <span className="text-gray-400">|</span>
          <span className="text-gray-600 dark:text-gray-300">
            Saldo Sistema:{" "}
            <span className="font-semibold text-gray-800 dark:text-white">
              {fmtMoney(saldoSistema)}
            </span>
          </span>
          <span className="text-gray-400">|</span>
          <span className="text-gray-600 dark:text-gray-300">
            Diferença:{" "}
            <span
              className={
                "font-semibold " +
                (diferenca === 0 ? "text-green-600" : "text-red-500")
              }
            >
              {fmtMoney(diferenca)}
            </span>
          </span>
        </div>
        {pode.canEdit && <button
          className={btnPrimaryCls}
          onClick={handleConciliar}
          disabled={conciliando || !contaId}
          title={!contaId ? "Selecione a conta bancária para conciliar" : undefined}
        >
          {conciliando ? <Loader2 size={15} className="animate-spin" /> : null}
          Conciliar
        </button>}
      </div>

      {pendentesModal.open && (
        <Janela aoFechar={() => setPendentesModal({ open: false, conciliados: 0, pendentes: [] })} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div>
                <h2 className="text-base font-semibold text-gray-800 dark:text-white">Resultado da Conciliação</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {pendentesModal.conciliados} lançamento(s) conciliado(s) automaticamente
                  {pendentesModal.pendentes.length > 0 && ` · ${pendentesModal.pendentes.length} sem correspondência no sistema`}
                </p>
              </div>
              <button aria-label="Fechar" onClick={() => setPendentesModal({ open: false, conciliados: 0, pendentes: [] })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {pendentesModal.pendentes.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
                  Todos os lançamentos do extrato foram encontrados no sistema.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                    Estes lançamentos do extrato não foram encontrados no sistema. Você pode registrá-los agora:
                  </p>
                  {pendentesModal.pendentes.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 dark:border-gray-700">
                      <div className="min-w-0">
                        <p className="text-sm text-gray-800 dark:text-white truncate">{p.descricao}</p>
                        <p className="text-xs text-gray-400">{fmtDate(p.data)}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className={"text-sm font-medium " + (p.valor < 0 ? "text-red-500" : "text-green-600")}>
                          {fmtMoney(p.valor)}
                        </span>
                        {pode.canEdit && <button
                          className={btnSecondaryCls}
                          onClick={() => handleRegistrar(p.id)}
                          disabled={registrandoId === p.id}
                        >
                          {registrandoId === p.id ? <Loader2 size={14} className="animate-spin" /> : null}
                          Registrar
                        </button>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end px-6 py-4 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <button onClick={() => setPendentesModal({ open: false, conciliados: 0, pendentes: [] })} className={btnSecondaryCls}>
                Fechar
              </button>
            </div>
          </div>
        </Janela>
      )}

      {toast && <Toast type={toast.type} msg={toast.msg} />}
    </div>
  );
}
