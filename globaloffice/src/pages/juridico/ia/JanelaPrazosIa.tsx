/*
 * Prazos sugeridos pela IA para uma publicação. A API devolve cada prazo com o prazo
 * fatal já calculado pelo calendário do escritório; "Lançar" abre a janela de prazo
 * preenchida, para a pessoa conferir e gravar.
 */
import { useState } from "react";
import { AlarmClock, Sparkles, X } from "lucide-react";
import {
  iconBtnCls, modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, formAlertCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { dados } from "../processos/processos";
import { EscolherIa } from "./EscolherIa";
import type { Ia, PrazoSugerido } from "./ia";

interface Props {
  publicacaoId: number;
  descricao: string;
  ias: Ia[];
  aoLancar: (prazo: PrazoSugerido, dataInicial: string) => void;
  aoFechar: () => void;
}

export function JanelaPrazosIa({ publicacaoId, descricao, ias, aoLancar, aoFechar }: Props) {
  const [provedor, setProvedor] = useState(ias[0]?.provedor ?? "");
  const [resultado, setResultado] = useState<{ dataInicial: string; prazos: PrazoSugerido[] } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const sugerir = async () => {
    setEnviando(true);
    setErro("");
    setResultado(null);
    try {
      setResultado(dados(await api.post(`/v1/juridico/ia/publicacoes/${publicacaoId}/prazos/consultar`, { provedor })));
    } catch (e) {
      setErro(getErrorMessage(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-2xl`}>
        <div className={modalHeaderCls}>
          <div>
            <h2 className={modalTitleCls}>Prazos sugeridos pela IA</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">{descricao}</p>
          </div>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="p-6 space-y-4">
          <EscolherIa id="prazos-ia-provedor" ias={ias} valor={provedor} aoMudar={setProvedor} />
          {enviando && <p className="py-4 text-center text-sm text-gray-500 dark:text-gray-400" aria-live="polite">A IA está lendo a publicação…</p>}
          {resultado && (resultado.prazos.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">A IA não encontrou prazos nesta publicação.</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-700 rounded-xl border border-gray-100 dark:border-gray-700" aria-label="Prazos sugeridos">
              {resultado.prazos.map((z, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                  <div>
                    <p className="font-medium text-gray-800 dark:text-gray-100">{z.descricao}</p>
                    <p className="text-gray-600 dark:text-gray-300">
                      {z.dias} {z.contagem === "uteis" ? "dias úteis" : "dias corridos"} · prazo fatal <strong>{fmtDate(z.prazoFatal)}</strong>
                    </p>
                    {z.fundamento && <p className="text-xs text-gray-500 dark:text-gray-400">{z.fundamento}</p>}
                  </div>
                  <Botao type="button" variante="secundario" icone={<AlarmClock size={15} />} onClick={() => aoLancar(z, resultado.dataInicial)}>Lançar prazo</Botao>
                </li>
              ))}
            </ul>
          ))}
          {resultado && <p className="text-xs text-gray-500 dark:text-gray-400">Sugestão da inteligência artificial, contada a partir da data da publicação: confira o prazo antes de gravar.</p>}
          {erro && <p className={formAlertCls} role="alert">{erro}</p>}
        </div>
        <div className={modalFooterCls}>
          <Botao type="button" variante="discreto" onClick={aoFechar}>Fechar</Botao>
          <Botao type="button" icone={<Sparkles size={15} />} carregando={enviando} disabled={!ias.length} onClick={sugerir}>Sugerir prazos</Botao>
        </div>
      </div>
    </Janela>
  );
}
