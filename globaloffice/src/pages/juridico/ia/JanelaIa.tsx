/*
 * Janela de pergunta à IA: escolhe a IA, escreve a pergunta (quando a tela permite),
 * envia e mostra a resposta com o botão Copiar. Usada na análise de publicação e na
 * situação do processo.
 */
import { useState } from "react";
import { Copy, Sparkles, X } from "lucide-react";
import {
  iconBtnCls, labelCls, modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  textareaCls, formAlertCls,
} from "../../../styles/form";
import { getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { EscolherIa } from "./EscolherIa";
import type { Ia } from "./ia";

interface Props {
  titulo: string;
  /** Linha abaixo do título (ex.: processo ou data da publicação). */
  descricao?: string;
  ias: Ia[];
  /** Texto inicial da pergunta; sem ele, a janela não mostra o campo de pergunta. */
  perguntaInicial?: string;
  enviar: (provedor: string, pergunta: string) => Promise<string>;
  aoFechar: () => void;
}

export function JanelaIa({ titulo, descricao, ias, perguntaInicial, enviar, aoFechar }: Props) {
  const [provedor, setProvedor] = useState(ias[0]?.provedor ?? "");
  const [pergunta, setPergunta] = useState(perguntaInicial ?? "");
  const [resposta, setResposta] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);

  const consultar = async () => {
    if (perguntaInicial !== undefined && !pergunta.trim()) { setErro("Escreva a pergunta."); return; }
    setEnviando(true);
    setErro("");
    setResposta(null);
    setCopiado(false);
    try {
      setResposta(await enviar(provedor, pergunta.trim()));
    } catch (e) {
      setErro(getErrorMessage(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-3xl`}>
        <div className={modalHeaderCls}>
          <div>
            <h2 className={modalTitleCls}>{titulo}</h2>
            {descricao && <p className="text-xs text-gray-500 dark:text-gray-400">{descricao}</p>}
          </div>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="p-6 space-y-4">
          <EscolherIa id="ia-provedor" ias={ias} valor={provedor} aoMudar={setProvedor} />
          {perguntaInicial !== undefined && (
            <div>
              <label htmlFor="ia-pergunta" className={labelCls}>Pergunta</label>
              <textarea id="ia-pergunta" rows={3} maxLength={2000} value={pergunta} onChange={(e) => setPergunta(e.target.value)} className={textareaCls} />
            </div>
          )}
          {enviando && <p className="py-4 text-center text-sm text-gray-500 dark:text-gray-400" aria-live="polite">A IA está analisando. Isso pode levar alguns minutos…</p>}
          {resposta !== null && (
            <section aria-labelledby="ia-resposta" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 id="ia-resposta" className="text-sm font-semibold text-gray-800 dark:text-white">Resposta da IA</h3>
                <Botao type="button" variante="secundario" icone={<Copy size={15} />} onClick={() => navigator.clipboard.writeText(resposta).then(() => setCopiado(true))}>
                  {copiado ? "Copiada" : "Copiar"}
                </Botao>
              </div>
              <div className="max-h-[45vh] overflow-y-auto rounded-xl bg-gray-50 dark:bg-gray-900/40 p-4 whitespace-pre-wrap text-sm leading-relaxed text-gray-800 dark:text-gray-100">{resposta}</div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Gerado por inteligência artificial: confira antes de usar.</p>
            </section>
          )}
          {erro && <p className={formAlertCls} role="alert">{erro}</p>}
        </div>
        <div className={modalFooterCls}>
          <Botao type="button" variante="discreto" onClick={aoFechar}>Fechar</Botao>
          <Botao type="button" icone={<Sparkles size={15} />} carregando={enviando} disabled={!ias.length} onClick={consultar}>Enviar</Botao>
        </div>
      </div>
    </Janela>
  );
}
