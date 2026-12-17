/*
 * Parcelas do acordo (vêm da receita gerada no Financeiro): vencimento, valor e o
 * pagamento. Dá para registrar o pagamento de uma parcela e estornar.
 */
import { useCallback, useEffect, useState } from "react";
import { Check, Undo2, X } from "lucide-react";
import {
  inputCls, labelCls, iconBtnCls, formAlertCls, thCls, tdCls, trRowCls, fmtDate,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { dados, hojeIso, mascaraValor, valorParaServidor, valorParaTela } from "../processos/processos";
import { dinheiro, TOM_PARCELAMENTO, type Acordo, type ParcelaAcordo } from "./financeiro";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

interface Props {
  acordo: Acordo;
  aoFechar: (mudou: boolean) => void;
}

export function JanelaParcelasAcordo({ acordo, aoFechar }: Props) {
  const pode = usePermission("acordos-cadastro");
  const [parcelas, setParcelas] = useState<ParcelaAcordo[] | null>(null);
  const [situacao, setSituacao] = useState<Acordo["parcelamento"]>(acordo.parcelamento);
  const [pagando, setPagando] = useState<{ parcela: ParcelaAcordo; data: string; valor: string } | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [mudou, setMudou] = useState(false);
  const base = `/v1/juridico/acordos/${acordo.id}/parcelas`;

  const aplicar = (r: { parcelas: ParcelaAcordo[]; situacao: Acordo["parcelamento"] }) => {
    setParcelas(r.parcelas);
    setSituacao(r.situacao);
  };
  const carregar = useCallback(async () => {
    try {
      aplicar(dados(await api.get(base)));
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  }, [base]);
  useEffect(() => { carregar(); }, [carregar]);

  const executar = async (acao: () => Promise<{ data?: unknown }>) => {
    setOcupado(true);
    setErro("");
    try {
      aplicar(dados(await acao() as never));
      setMudou(true);
      setPagando(null);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setOcupado(false);
    }
  };
  const confirmarPagamento = () => {
    if (!pagando) return;
    const valor = valorParaServidor(pagando.valor);
    if (!pagando.data || !valor) { setErro("Informe a data e o valor pago."); return; }
    executar(() => api.post(`${base}/${pagando.parcela.id}/pagamento`, { dataRecebimento: pagando.data, valorRecebido: valor }));
  };

  const fechar = () => aoFechar(mudou);
  const total = (parcelas ?? []).reduce((s, p) => s + p.valor, 0);
  const pago = (parcelas ?? []).reduce((s, p) => s + (p.valorRecebido ?? 0), 0);

  return (
    <Janela aoFechar={fechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-3xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Parcelas do acordo · {acordo.pasta || acordo.numero || `#${acordo.processoId}`}</h2>
          <button type="button" aria-label="Fechar" onClick={fechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700 dark:text-gray-200">
            <EtiquetaStatus status={situacao} tom={TOM_PARCELAMENTO[situacao]} rotulo={situacao} />
            {parcelas && parcelas.length > 0 && <span>Total {dinheiro(total)} · pago {dinheiro(pago)}</span>}
          </div>
          {parcelas === null ? (
            <p className="text-sm text-gray-500">Carregando...</p>
          ) : parcelas.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">Este acordo não tem parcelas. Informe a entrada ou o parcelamento ao editar o acordo.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-700">
                  <tr>
                    <th className={thCls}>Parcela</th>
                    <th className={thCls}>Vencimento</th>
                    <th className={`${thCls} text-right`}>Valor</th>
                    <th className={thCls}>Pagamento</th>
                    <th className={`${thCls} text-right`}>Valor pago</th>
                    <th className={thCls}><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {parcelas.map((p) => (
                    <tr key={p.id} className={trRowCls}>
                      <td className={tdCls}>{p.numero}/{parcelas.length}</td>
                      <td className={`${tdCls} whitespace-nowrap ${p.atrasada ? "text-red-600 dark:text-red-400 font-medium" : ""}`}>{fmtDate(p.vencimento)}{p.atrasada && " (atrasada)"}</td>
                      <td className={`${tdCls} text-right tabular-nums`}>{dinheiro(p.valor)}</td>
                      <td className={`${tdCls} whitespace-nowrap`}>{p.paga ? fmtDate(p.dataRecebimento) : "—"}</td>
                      <td className={`${tdCls} text-right tabular-nums`}>{p.paga ? dinheiro(p.valorRecebido) : "—"}</td>
                      <td className={`${tdCls} text-right whitespace-nowrap`}>
                        {!pode.canEdit ? null : p.paga ? (

                          <Botao variante="discreto" icone={<Undo2 size={14} />} disabled={ocupado} onClick={() => executar(() => api.delete(`${base}/${p.id}/pagamento`))} aria-label={`Estornar o pagamento da parcela ${p.numero}`}>Estornar</Botao>
                        ) : (
                          <Botao variante="discreto" icone={<Check size={14} />} disabled={ocupado} onClick={() => { setErro(""); setPagando({ parcela: p, data: hojeIso(), valor: valorParaTela(p.valor) }); }} aria-label={`Registrar o pagamento da parcela ${p.numero}`}>Pagar</Botao>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pagando && (
            <div className="rounded-xl border border-brand-100 dark:border-brand-800 bg-brand-50/50 dark:bg-brand-900/20 p-3 space-y-2">
              <p className="text-sm font-medium text-gray-800 dark:text-white">Pagamento da parcela {pagando.parcela.numero} (vencimento {fmtDate(pagando.parcela.vencimento)})</p>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                <div>
                  <label htmlFor="parcela-data-pagamento" className={labelCls}>Data do pagamento</label>
                  <DateInput id="parcela-data-pagamento" value={pagando.data} onChange={(e) => setPagando({ ...pagando, data: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="parcela-valor-pago" className={labelCls}>Valor pago</label>
                  <input id="parcela-valor-pago" inputMode="numeric" value={pagando.valor} onChange={(e) => setPagando({ ...pagando, valor: mascaraValor(e.target.value) })} className={inputCls} />
                </div>
                <div className="flex gap-2">
                  <Botao variante="secundario" onClick={() => setPagando(null)}>Cancelar</Botao>
                  <Botao carregando={ocupado} onClick={confirmarPagamento}>Confirmar pagamento</Botao>
                </div>
              </div>
            </div>
          )}
          {erro && <p className={formAlertCls} role="alert">{erro}</p>}
        </div>
        <div className={modalFooterCls}>
          <Botao type="button" variante="secundario" onClick={fechar}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}
