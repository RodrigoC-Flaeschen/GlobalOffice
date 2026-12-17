/* Andamentos do acordo: histórico com data e texto; incluir e excluir. */
import { useCallback, useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import {
  inputCls, labelCls, textareaCls, iconBtnCls, formAlertCls, fmtDate,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { dados, hojeIso } from "../processos/processos";
import type { Acordo, AndamentoAcordo } from "./financeiro";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

export function JanelaAndamentosAcordo({ acordo, aoFechar }: { acordo: Acordo; aoFechar: () => void }) {
  const [lista, setLista] = useState<AndamentoAcordo[] | null>(null);
  const [data, setData] = useState(hojeIso());
  const [texto, setTexto] = useState("");
  const [gravando, setGravando] = useState(false);
  const pode = usePermission("acordos-cadastro");
  const [erro, setErro] = useState("");
  const base = `/v1/juridico/acordos/${acordo.id}/andamentos`;

  const carregar = useCallback(async () => {
    try {
      setLista(dados<AndamentoAcordo[]>(await api.get(base)));
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  }, [base]);
  useEffect(() => { carregar(); }, [carregar]);

  const incluir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !texto.trim()) { setErro("Informe a data e o andamento."); return; }
    setGravando(true);
    setErro("");
    try {
      setLista(dados<AndamentoAcordo[]>(await api.post(base, { data, texto: texto.trim() })));
      setTexto("");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };
  const excluir = async (n: AndamentoAcordo) => {
    try {
      await api.delete(`${base}/${n.id}`);
      setLista((l) => (l ?? []).filter((x) => x.id !== n.id));
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Andamentos do acordo · {acordo.pasta || acordo.numero || `#${acordo.processoId}`}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="p-6 space-y-4">
          {pode.canEdit && <form onSubmit={incluir} className="grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-3" noValidate>
            <div>
              <label htmlFor="andamento-acordo-data" className={labelCls}>Data</label>
              <DateInput id="andamento-acordo-data" value={data} onChange={(e) => setData(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="andamento-acordo-texto" className={labelCls}>Andamento</label>
              <textarea id="andamento-acordo-texto" rows={2} maxLength={8000} value={texto} onChange={(e) => setTexto(e.target.value)} className={textareaCls} />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Botao type="submit" carregando={gravando}>Incluir andamento</Botao>
            </div>
          </form>}
          {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          {lista === null ? (
            <p className="text-sm text-gray-500">Carregando...</p>
          ) : lista.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">Nenhum andamento registrado.</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-700 rounded-xl border border-gray-100 dark:border-gray-700">
              {lista.map((n) => (
                <li key={n.id} className="flex items-start gap-3 p-3">
                  <div className="flex-1">
                    <p className="text-xs text-gray-500 dark:text-gray-400">{fmtDate(n.data)}{n.usuario ? ` · ${n.usuario}` : ""}</p>
                    <p className="text-sm text-gray-800 dark:text-gray-100 whitespace-pre-wrap">{n.texto}</p>
                  </div>
                  {pode.canEdit && <button type="button" onClick={() => excluir(n)} className={iconBtnCls} title="Excluir andamento" aria-label={`Excluir andamento de ${fmtDate(n.data)}`}><Trash2 size={15} /></button>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={modalFooterCls}>
          <Botao type="button" variante="secundario" onClick={aoFechar}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}
