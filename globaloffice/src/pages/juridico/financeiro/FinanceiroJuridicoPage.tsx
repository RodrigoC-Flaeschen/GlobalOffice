/*
 * Financeiro jurídico: débitos e créditos de um processo (custas, depósitos, alvarás),
 * com o valor previsto, o realizado e o saldo acumulado linha a linha.
 * O processo fica no endereço (?processoId=).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Printer, Search, Trash2, Wallet, X } from "lucide-react";
import {
  iconBtnCls, searchInputCls, thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { IdBadge } from "../../../components/common/IdBadge";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl } from "../../../components/juridico/processoEscolhido";
import { dados, useUsuarios } from "../processos/processos";
import { JanelaLancamento } from "./JanelaLancamento";
import { dinheiro, type Lancamento, type TotaisLancamentos } from "./financeiro";
import { usePermission } from "../../../hooks/usePermission";

const valorCls = `${tdCls} text-right whitespace-nowrap tabular-nums`;
const thValorCls = `${thCls} text-right`;

export default function FinanceiroJuridicoPage() {
  const { processo, escolher } = useProcessoDaUrl();
  const [linhas, setLinhas] = useState<Lancamento[] | null>(null);
  const [totais, setTotais] = useState<TotaisLancamentos | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ lancamento: Lancamento | null } | null>(null);
  const [busca, setBusca] = useState("");
  const usuarios = useUsuarios();
  const { toast, showToast } = useToast();
  const pode = usePermission("financeiro-juridico");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const processoId = processo?.id ?? null;

  const carregar = useCallback(async () => {
    if (!processoId) { setLinhas(null); setTotais(null); return; }
    setCarregando(true);
    setErroCarga(false);
    try {
      const r = dados<{ linhas: Lancamento[]; totais: TotaisLancamentos }>(
        await api.get("/v1/juridico/lancamentos", { params: { processoId } }),
      );
      setLinhas(r.linhas);
      setTotais(r.totais);
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [processoId]);
  useEffect(() => { carregar(); }, [carregar]);

  const nome = (l: Lancamento) => `de ${fmtDate(l.dataPrevista)} (${dinheiro(l.valorPrevisto)})`;
  const excluir = (l: Lancamento) => askConfirm({
    title: "Excluir lançamento",
    message: `Excluir o lançamento ${nome(l)}?`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/lancamentos/${l.id}`);
        showToast("success", "Lançamento excluído.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });

  const porTipo = (l: Lancamento, tipo: "D" | "C", v: number | null) => (l.tipo === tipo && v !== null ? dinheiro(v) : "");
  // Pesquisa na lista já carregada do processo (tipo do movimento, observação, datas e quem autorizou).
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return linhas ?? [];
    return (linhas ?? []).filter((l) =>
      [l.tipoMovimento, l.observacoes, l.autorizadoPorNome, fmtDate(l.dataPrevista), l.dataRealizado && fmtDate(l.dataRealizado)]
        .some((t) => t?.toLowerCase().includes(q)));
  }, [linhas, busca]);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && processo && (
        <JanelaLancamento
          processo={processo}
          lancamento={janela.lancamento}
          usuarios={usuarios}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg) => { setJanela(null); showToast("success", msg); carregar(); }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Financeiro Jurídico</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Débitos e créditos do processo, previstos e realizados.</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Botao variante="secundario" icone={<Printer size={15} />} disabled={!linhas?.length} onClick={() => window.print()}>Imprimir</Botao>
          {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => (processo ? setJanela({ lancamento: null }) : showToast("error", "Selecione um processo."))}>Novo</Botao>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="lg:w-2/3">
          <EscolherProcesso id="financeiro-processo" processo={processo} aoEscolher={escolher} />
        </div>
      </div>

      <div className="relative print:hidden">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" aria-label="Pesquisar lançamentos" disabled={!processo}
          placeholder={processo ? "Pesquisar por tipo do movimento, observação ou data..." : "Escolha um processo para pesquisar nos lançamentos"}
          value={busca} onChange={(e) => setBusca(e.target.value)} className={`${searchInputCls} disabled:opacity-60`} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {!processo ? (
          <ListaVazia icone={<Wallet size={36} strokeWidth={1.5} />} titulo="Escolha um processo" descricao="Os lançamentos aparecem depois de escolher o processo." />
        ) : carregando && !linhas ? (
          <EsqueletoTabela colunas={9} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os lançamentos" aoTentarDeNovo={carregar} />
        ) : linhas?.length && !visiveis.length ? (
          <ListaVazia filtro={{ termo: busca, aoLimpar: () => setBusca("") }} />
        ) : !linhas?.length ? (
          <ListaVazia icone={<Wallet size={36} strokeWidth={1.5} />} titulo="Nenhum lançamento neste processo" acao={pode.canCreate ? { rotulo: "Incluir lançamento", aoClicar: () => setJanela({ lancamento: null }) } : undefined} />
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className={thCls}>Lançamento</th>
                  <th className={thCls}>Tipo do movimento</th>
                  <th className={thValorCls}>Débito (prov.)</th>
                  <th className={thValorCls}>Crédito (prov.)</th>
                  <th className={thCls}>Realizado</th>
                  <th className={thValorCls}>Débito</th>
                  <th className={thValorCls}>Crédito</th>
                  <th className={thValorCls}>Saldo</th>
                  <th className={thIdCls}>Id</th>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {visiveis.map((l) => (
                  <tr key={l.id} className={trRowCls}>
                    <td className={`${tdCls} whitespace-nowrap font-medium text-gray-800 dark:text-white`}>
                      {fmtDate(l.dataPrevista)}
                      {l.observacoes && <div className="text-xs font-normal text-gray-500 dark:text-gray-400 max-w-xs truncate" title={l.observacoes}>{l.observacoes}</div>}
                    </td>
                    <td className={tdCls}>{l.tipoMovimento ?? "—"}</td>
                    <td className={valorCls}>{porTipo(l, "D", l.valorPrevisto)}</td>
                    <td className={valorCls}>{porTipo(l, "C", l.valorPrevisto)}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>
                      {l.dataRealizado ? fmtDate(l.dataRealizado) : <span className="text-gray-400">A realizar</span>}
                      {l.autorizadoPorNome && <div className="text-2xs text-gray-500">aut. {l.autorizadoPorNome}</div>}
                    </td>
                    <td className={`${valorCls} text-red-600 dark:text-red-400`}>{porTipo(l, "D", l.valorRealizado)}</td>
                    <td className={`${valorCls} text-green-700 dark:text-green-400`}>{porTipo(l, "C", l.valorRealizado)}</td>
                    <td className={`${valorCls} font-medium ${l.saldo < 0 ? "text-red-600 dark:text-red-400" : "text-gray-800 dark:text-white"}`}>{dinheiro(l.saldo)}</td>
                    <td className={tdIdCls}><IdBadge id={l.id} /></td>
                    <td className={`${tdAcoesCls} print:hidden`}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setJanela({ lancamento: l })} className={iconBtnCls} title="Editar lançamento" aria-label={`Editar lançamento ${nome(l)}`}><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => excluir(l)} className={iconBtnCls} title="Excluir lançamento" aria-label={`Excluir lançamento ${nome(l)}`}><Trash2 size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              {totais && (
                <tfoot className="bg-gray-50 dark:bg-gray-700 font-semibold text-gray-800 dark:text-white">
                  <tr>
                    <td className={tdCls} colSpan={2}>Totais</td>
                    <td className={valorCls}>{dinheiro(totais.debitoPrevisto)}</td>
                    <td className={valorCls}>{dinheiro(totais.creditoPrevisto)}</td>
                    <td className={tdCls} />
                    <td className={valorCls}>{dinheiro(totais.debitoRealizado)}</td>
                    <td className={valorCls}>{dinheiro(totais.creditoRealizado)}</td>
                    <td className={valorCls} aria-label="Saldo realizado">{dinheiro(totais.saldo)}</td>
                    <td className={tdCls} colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
