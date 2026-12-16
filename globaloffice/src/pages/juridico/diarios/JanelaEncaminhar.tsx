/*
 * Encaminhar uma publicação por e-mail: advogados e gestor do processo, usuários do
 * escritório, um e-mail digitado e uma mensagem.
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  checkboxCls, checkLabelCls, formAlertCls, iconBtnCls, inputCls, labelCls, textareaCls,
  modalBoxCls, modalFooterCls, modalHeaderCls, modalOverlayCls, modalTitleCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import type { ResultadoAviso } from "../../../components/juridico/aviso";
import { dados, type Usuario } from "../processos/processos";

interface Props {
  id: number;
  titulo: string;
  temProcesso: boolean;
  usuarios: Usuario[];
  aoFechar: () => void;
  aoEnviar: (r: ResultadoAviso) => void;
}

export function JanelaEncaminhar({ id, titulo, temProcesso, usuarios, aoFechar, aoEnviar }: Props) {
  const [advogados, setAdvogados] = useState(temProcesso);
  const [gestor, setGestor] = useState(false);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const marcar = (uid: string, sim: boolean) =>
    setEscolhidos((l) => (sim ? [...l, uid] : l.filter((x) => x !== uid)));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advogados && !gestor && !escolhidos.length && !email.trim()) {
      setErro("Marque quem deve receber ou digite um e-mail.");
      return;
    }
    setEnviando(true);
    setErro("");
    try {
      const r = await api.post(`/v1/juridico/publicacoes/${id}/encaminhar`, {
        advogados, gestor, usuarios: escolhidos, email: email.trim() || null, mensagem: mensagem.trim() || null,
      });
      aoEnviar(dados<ResultadoAviso>(r));
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-lg`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{titulo}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={enviar} noValidate>
          <div className="p-6 space-y-3">
            {temProcesso && (
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <label htmlFor="encaminhar-advogados" className={checkLabelCls}>
                  <input id="encaminhar-advogados" type="checkbox" className={checkboxCls} checked={advogados} onChange={(e) => setAdvogados(e.target.checked)} />
                  Advogados do processo
                </label>
                <label htmlFor="encaminhar-gestor" className={checkLabelCls}>
                  <input id="encaminhar-gestor" type="checkbox" className={checkboxCls} checked={gestor} onChange={(e) => setGestor(e.target.checked)} />
                  Gestor do processo
                </label>
              </div>
            )}
            <fieldset className="rounded-xl border border-gray-100 dark:border-gray-700 p-3">
              <legend className={`${labelCls} px-1`}>Usuários</legend>
              <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1">
                {usuarios.map((u) => (
                  <label key={u.id} htmlFor={`encaminhar-u-${u.id}`} className={checkLabelCls}>
                    <input id={`encaminhar-u-${u.id}`} type="checkbox" className={checkboxCls} checked={escolhidos.includes(u.id)} onChange={(e) => marcar(u.id, e.target.checked)} />
                    {u.nome}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="encaminhar-email" className={labelCls}>Outro e-mail</label>
              <input id="encaminhar-email" type="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="encaminhar-mensagem" className={labelCls}>Mensagem</label>
              <textarea id="encaminhar-mensagem" rows={3} maxLength={2000} value={mensagem} onChange={(e) => setMensagem(e.target.value)} className={textareaCls} />
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            <Botao type="submit" carregando={enviando}>Encaminhar</Botao>
          </div>
        </form>
      </div>
    </Janela>
  );
}
