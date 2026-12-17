/*
 * Janela de inclusão/alteração de foro, usada no Cadastro e na Consulta de foros.
 * Fica no meio da tela (my-auto); se for mais alta que a tela, rola a partir do topo.
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  inputCls, labelCls, selectCls, iconBtnCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  formAlertCls, UF_ESTADOS,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { GRUPOS_FORO, type Foro } from "./foros";
import { usePermission } from "../../../hooks/usePermission";

type Form = Record<"descricao" | "sigla" | "grupo" | "grau" | "orgao" | "comarca" | "numero" | "uf" | "regiao" | "site", string>;

const paraForm = (f: Foro | null): Form => ({
  descricao: f?.descricao ?? "",
  sigla: f?.sigla ?? "",
  grupo: f?.grupo ?? "",
  grau: f?.grau ? String(f.grau) : "",
  orgao: f?.orgao ?? "",
  comarca: f?.comarca ?? "",
  numero: f?.numero ?? "",
  uf: f?.uf ?? "",
  regiao: f?.regiao ?? "",
  site: f?.site ?? "",
});

interface Props {
  foro: Foro | null;
  aoFechar: () => void;
  aoGravar: (mensagem: string) => void;
}

export function JanelaForo({ foro, aoFechar, aoGravar }: Props) {
  const pode = usePermission("foros-cadastro");
  const [form, setForm] = useState<Form>(() => paraForm(foro));
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();

  const texto = (campo: keyof Form) => ({
    value: form[campo] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [campo]: e.target.value })),
  });

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.descricao.trim()) {
      campos.marcar("descricao", "Informe a descrição do foro.");
      return;
    }
    setGravando(true);
    setErro("");
    const { grau, ...resto } = form;
    const payload = { ...resto, descricao: form.descricao.trim(), grau: grau ? Number(grau) : null };
    try {
      if (foro) await api.put(`/v1/juridico/foros/${foro.id}`, payload);
      else await api.post("/v1/juridico/foros", payload);
      aoGravar(foro ? "Foro alterado." : "Foro cadastrado.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{foro ? "Alterar foro" : "Novo foro"}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <div>
              <label htmlFor="janela-foro-descricao" className={labelCls}>Descrição</label>
              <input id="janela-foro-descricao" maxLength={200} {...texto("descricao")} {...campos.props("descricao")} className={campos.cls("descricao", inputCls)} />
              <MensagemCampo campos={campos} nome="descricao" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="janela-foro-grupo" className={labelCls}>Grupo</label>
                <select id="janela-foro-grupo" {...texto("grupo")} className={selectCls}>
                  <option value="">— Selecione —</option>
                  {GRUPOS_FORO.map((g) => <option key={g.valor} value={g.valor}>{g.rotulo}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="janela-foro-sigla" className={labelCls}>Sigla</label>
                <input id="janela-foro-sigla" maxLength={20} {...texto("sigla")} className={inputCls} />
              </div>
              <div>
                <label htmlFor="janela-foro-instancia" className={labelCls}>Instância</label>
                <select id="janela-foro-instancia" {...texto("grau")} className={selectCls}>
                  <option value="">— Selecione —</option>
                  <option value="1">1º grau</option>
                  <option value="2">2º grau</option>
                  <option value="3">3º grau</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="janela-foro-orgao" className={labelCls}>Órgão</label>
                <input id="janela-foro-orgao" maxLength={100} {...texto("orgao")} className={inputCls} />
              </div>
              <div>
                <label htmlFor="janela-foro-comarca" className={labelCls}>Comarca</label>
                <input id="janela-foro-comarca" maxLength={100} {...texto("comarca")} className={inputCls} />
              </div>
              <div>
                <label htmlFor="janela-foro-vara" className={labelCls}>Vara (número)</label>
                <input id="janela-foro-vara" maxLength={10} {...texto("numero")} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="janela-foro-uf" className={labelCls}>UF</label>
                <select id="janela-foro-uf" {...texto("uf")} className={selectCls}>
                  <option value="">—</option>
                  {UF_ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="janela-foro-regiao" className={labelCls}>Região</label>
                <input id="janela-foro-regiao" maxLength={100} {...texto("regiao")} className={inputCls} />
              </div>
            </div>
            <div>
              <label htmlFor="janela-foro-site" className={labelCls}>Site</label>
              <input id="janela-foro-site" type="url" maxLength={1000} placeholder="https://" {...texto("site")} className={inputCls} />
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(foro ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
