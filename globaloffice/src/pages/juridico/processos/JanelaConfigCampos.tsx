/*
 * "Configurar campos": o administrador do cliente troca o nome dos campos do cadastro
 * de processos e esconde os que o escritório não usa. Vale para todos os usuários.
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  inputCls, iconBtnCls, checkboxCls, formAlertCls, thCls, tdCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { dados, type CampoConfig } from "./processos";

export function JanelaConfigCampos({ campos, aoFechar, aoGravar }: { campos: CampoConfig[]; aoFechar: () => void; aoGravar: (c: CampoConfig[]) => void }) {
  const [lista, setLista] = useState(campos);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const mudar = (campo: string, m: Partial<CampoConfig>) => setLista((l) => l.map((c) => (c.campo === campo ? { ...c, ...m } : c)));

  const gravar = async () => {
    setGravando(true);
    setErro("");
    try {
      const r = await api.put("/v1/juridico/processos/config-campos", {
        campos: lista.map(({ campo, rotulo, visivel }) => ({ campo, rotulo: rotulo.trim() || null, visivel })),
      });
      aoGravar(dados<CampoConfig[]>(r));
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} max-w-xl my-auto`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Configurar campos do processo</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="p-6 space-y-3">
          <p className="text-xs text-gray-500 dark:text-gray-400">Troque o nome que aparece na tela ou esconda o campo. Pasta, número e tipo de ação sempre aparecem.</p>
          <div className="max-h-[55vh] overflow-y-auto border border-gray-100 dark:border-gray-700 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0">
                <tr><th className={thCls}>Campo</th><th className={thCls}>Nome na tela</th><th className={`${thCls} text-center`}>Mostrar</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {lista.map((c) => (
                  <tr key={c.campo}>
                    <td className={`${tdCls} text-gray-500`}>{c.rotuloPadrao}</td>
                    <td className={tdCls}>
                      <input aria-label={`Nome do campo ${c.rotuloPadrao}`} maxLength={40} value={c.rotulo} onChange={(e) => mudar(c.campo, { rotulo: e.target.value })} className={inputCls} />
                    </td>
                    <td className={`${tdCls} text-center`}>
                      <input type="checkbox" aria-label={`Mostrar ${c.rotuloPadrao}`} className={checkboxCls} checked={c.visivel} disabled={c.sempreVisivel} onChange={(e) => mudar(c.campo, { visivel: e.target.checked })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {erro && <p className={formAlertCls} role="alert">{erro}</p>}
        </div>
        <div className={modalFooterCls}>
          <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          <Botao carregando={gravando} onClick={gravar}>Gravar</Botao>
        </div>
      </div>
    </Janela>
  );
}
