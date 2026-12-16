/*
 * Bloco "Notificar por e-mail" das janelas de andamento, prazo e audiência, a janela para enviar
 * um registro já gravado e a mensagem que diz para quem o aviso foi.
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  checkboxCls, checkLabelCls, formAlertCls, iconBtnCls, inputCls, labelCls,
  modalBoxCls, modalFooterCls, modalHeaderCls, modalOverlayCls, modalTitleCls,
} from "../../styles/form";
import { api, getErrorMessage } from "../../services/api";
import { Janela } from "../ui/Janela";
import { Botao } from "../ui/Botao";
import { cn } from "../../utils";
import { AVISO_VAZIO, ROTULOS_EXTRA, avisoParaServidor, type Aviso, type ExtraAviso, type ResultadoAviso } from "./aviso";

interface CamposProps { id: string; aviso: Aviso; aoMudar: (a: Aviso) => void; extras?: readonly ExtraAviso[] }

export function CamposAviso({ id, aviso, aoMudar, extras = [] }: CamposProps) {
  const marca = (k: "advogados" | "gestor" | ExtraAviso, rotulo: string) => (
    <label key={k} htmlFor={`${id}-${k}`} className={checkLabelCls}>
      <input id={`${id}-${k}`} type="checkbox" className={checkboxCls} checked={aviso[k]} onChange={(e) => aoMudar({ ...aviso, [k]: e.target.checked })} />
      {rotulo}
    </label>
  );
  return (
    <fieldset className="rounded-xl border border-gray-100 dark:border-gray-700 p-3">
      <legend className={`${labelCls} px-1`}>Notificar por e-mail</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2 mb-2">
        {marca("advogados", "Advogados do processo")}
        {marca("gestor", "Gestor do processo")}
        {extras.map((k) => marca(k, ROTULOS_EXTRA[k]))}
      </div>
      <label htmlFor={`${id}-email`} className="sr-only">E-mail alternativo</label>
      <input id={`${id}-email`} type="email" maxLength={200} placeholder="E-mail alternativo (opcional)" value={aviso.email} onChange={(e) => aoMudar({ ...aviso, email: e.target.value })} className={inputCls} />
    </fieldset>
  );
}

interface JanelaProps {
  titulo: string;
  /** Endereço da API que envia (ex.: /v1/juridico/prazos/3/aviso). */
  url: string;
  extras?: readonly ExtraAviso[];
  aoFechar: () => void;
  aoEnviar: (r: ResultadoAviso) => void;
}

/** Envia de novo por e-mail um andamento, prazo ou audiência já gravado. */
export function JanelaAviso({ titulo, url, extras, aoFechar, aoEnviar }: JanelaProps) {
  const [aviso, setAviso] = useState<Aviso>({ ...AVISO_VAZIO, advogados: true });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const corpo = avisoParaServidor(aviso, extras);
    if (!corpo) { setErro("Marque quem deve receber ou digite um e-mail."); return; }
    setEnviando(true);
    setErro("");
    try {
      const r = await api.post(url, corpo);
      aoEnviar((r.data?.data ?? r.data) as ResultadoAviso);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setEnviando(false);
    }
  };
  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={cn(modalBoxCls, "my-auto max-w-lg")}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{titulo}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={enviar} noValidate>
          <div className="p-6 space-y-3">
            <CamposAviso id="janela-aviso" aviso={aviso} aoMudar={setAviso} extras={extras} />
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            <Botao type="submit" carregando={enviando}>Enviar</Botao>
          </div>
        </form>
      </div>
    </Janela>
  );
}
