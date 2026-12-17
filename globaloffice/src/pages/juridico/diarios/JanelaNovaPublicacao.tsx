/*
 * Inclusão manual de publicação (quando ela não veio pelos robôs). Se o número do
 * processo bater com um processo cadastrado, o servidor faz o vínculo sozinho.
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  formAlertCls, iconBtnCls, inputCls, labelCls, selectCls, textareaCls, UF_ESTADOS,
  modalBoxCls, modalFooterCls, modalHeaderCls, modalOverlayCls, modalTitleCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { hojeIso } from "../processos/processos";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const CAMPOS = ["dataPublicacao", "dataDivulgacao", "diario", "edicao", "paginaInicial", "paginaFinal", "numeroProcesso", "orgao", "vara", "cidade", "uf", "advogado", "oab", "conteudo"] as const;
type Form = Record<(typeof CAMPOS)[number], string>;

interface Props {
  aoFechar: () => void;
  aoGravar: () => void;
}

export function JanelaNovaPublicacao({ aoFechar, aoGravar }: Props) {
  const pode = usePermission("diarios-gestor");
  const [form, setForm] = useState<Form>(() => ({ ...(Object.fromEntries(CAMPOS.map((k) => [k, ""])) as Form), dataPublicacao: hojeIso() }));
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();
  const campo = (k: keyof Form) => ({
    id: `nova-publicacao-${k}`,
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      campos.limpar(k);
      setForm((f) => ({ ...f, [k]: e.target.value }));
    },
  });

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    let ok = true;
    if (!form.dataPublicacao) { campos.marcar("dataPublicacao", "Informe a data da publicação."); ok = false; }
    if (!form.conteudo.trim()) { campos.marcar("conteudo", "Cole o texto da publicação."); ok = false; }
    if (!ok) return;
    setGravando(true);
    setErro("");
    try {
      await api.post("/v1/juridico/publicacoes", Object.fromEntries(CAMPOS.map((k) => [k, form[k].trim() || null])));
      aoGravar();
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const texto = (k: keyof Form, rotulo: string, max: number, cls = "") => (
    <div className={cls}>
      <label htmlFor={`nova-publicacao-${k}`} className={labelCls}>{rotulo}</label>
      <input maxLength={max} {...campo(k)} className={inputCls} />
    </div>
  );

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-3xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Incluir publicação</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="nova-publicacao-dataPublicacao" className={labelCls}>Data da publicação</label>
                <DateInput {...campo("dataPublicacao")} {...campos.props("dataPublicacao")} className={campos.cls("dataPublicacao", inputCls)} />
                <MensagemCampo campos={campos} nome="dataPublicacao" />
              </div>
              <div>
                <label htmlFor="nova-publicacao-dataDivulgacao" className={labelCls}>Data da divulgação</label>
                <DateInput {...campo("dataDivulgacao")} className={inputCls} />
              </div>
              {texto("numeroProcesso", "Nº do processo", 40, "col-span-2")}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {texto("diario", "Diário", 200, "col-span-2")}
              {texto("edicao", "Edição", 50)}
              <div className="grid grid-cols-2 gap-2">
                {texto("paginaInicial", "Pág. inicial", 20)}
                {texto("paginaFinal", "Pág. final", 20)}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {texto("orgao", "Órgão", 200, "col-span-2")}
              {texto("vara", "Vara", 200, "col-span-2")}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {texto("cidade", "Cidade", 200)}
              <div>
                <label htmlFor="nova-publicacao-uf" className={labelCls}>UF</label>
                <select {...campo("uf")} className={selectCls}>
                  <option value="">—</option>
                  {UF_ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </div>
              {texto("advogado", "Advogado", 500)}
              {texto("oab", "OAB", 30)}
            </div>
            <div>
              <label htmlFor="nova-publicacao-conteudo" className={labelCls}>Texto da publicação</label>
              <textarea rows={8} {...campo("conteudo")} {...campos.props("conteudo")} className={campos.cls("conteudo", textareaCls)} />
              <MensagemCampo campos={campos} nome="conteudo" />
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {pode.canCreate && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
