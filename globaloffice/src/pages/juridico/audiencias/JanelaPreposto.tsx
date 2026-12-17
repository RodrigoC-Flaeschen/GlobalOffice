/*
 * Janela de inclusão/alteração de preposto (quem representa o cliente na audiência).
 * O CPF é conferido aqui e no servidor; o CEP preenche o endereço.
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  inputCls, labelCls, selectCls, textareaCls, iconBtnCls, formAlertCls, UF_ESTADOS,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  maskCpf, maskCep, maskPhone, validarCpf, buscarCep,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import type { Preposto } from "./audiencias";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const CAMPOS = ["nome", "cpf", "rg", "endereco", "numero", "bairro", "cidade", "uf", "cep", "fone", "celular", "email", "dataNascimento", "observacao"] as const;
type Form = Record<(typeof CAMPOS)[number], string>;

const paraForm = (p: Preposto | null): Form => ({
  ...(Object.fromEntries(CAMPOS.map((k) => [k, p?.[k] ?? ""])) as Form),
  cpf: maskCpf(p?.cpf ?? ""),
  cep: maskCep(p?.cep ?? ""),
});

interface Props {
  preposto: Preposto | null;
  aoFechar: () => void;
  aoGravar: (mensagem: string) => void;
}

export function JanelaPreposto({ preposto, aoFechar, aoGravar }: Props) {
  const pode = usePermission("prepostos");
  const [form, setForm] = useState<Form>(() => paraForm(preposto));
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();
  const campo = (k: keyof Form, mascara?: (v: string) => string) => ({
    id: `preposto-${k}`,
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      campos.limpar(k);
      setForm((f) => ({ ...f, [k]: mascara ? mascara(e.target.value) : e.target.value }));
    },
  });

  const aoSairDoCep = () =>
    buscarCep(form.cep, setBuscandoCep, (d) =>
      setForm((f) => ({ ...f, endereco: f.endereco || d.logradouro, bairro: f.bairro || d.bairro, cidade: d.localidade, uf: d.uf })),
    );

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    let ok = true;
    if (!form.nome.trim()) { campos.marcar("nome", "Informe o nome do preposto."); ok = false; }
    if (form.cpf && !validarCpf(form.cpf)) { campos.marcar("cpf", "CPF inválido. Confira os números."); ok = false; }
    if (!ok) return;
    setGravando(true);
    setErro("");
    const corpo = Object.fromEntries(CAMPOS.map((k) => [k, form[k].trim() || null]));
    try {
      if (preposto) await api.put(`/v1/juridico/prepostos/${preposto.id}`, corpo);
      else await api.post("/v1/juridico/prepostos", corpo);
      aoGravar(preposto ? "Preposto alterado." : "Preposto cadastrado.");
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
          <h2 className={modalTitleCls}>{preposto ? "Alterar preposto" : "Novo preposto"}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="preposto-nome" className={labelCls}>Nome</label>
                <input maxLength={150} {...campo("nome")} {...campos.props("nome")} className={campos.cls("nome", inputCls)} />
                <MensagemCampo campos={campos} nome="nome" />
              </div>
              <div>
                <label htmlFor="preposto-cpf" className={labelCls}>CPF</label>
                <input inputMode="numeric" {...campo("cpf", maskCpf)} {...campos.props("cpf")} className={campos.cls("cpf", inputCls)} />
                <MensagemCampo campos={campos} nome="cpf" />
              </div>
              <div>
                <label htmlFor="preposto-rg" className={labelCls}>RG</label>
                <input maxLength={20} {...campo("rg")} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="preposto-cep" className={labelCls}>CEP{buscandoCep ? " (buscando...)" : ""}</label>
                <input inputMode="numeric" {...campo("cep", maskCep)} onBlur={aoSairDoCep} className={inputCls} />
              </div>
              <div className="col-span-2">
                <label htmlFor="preposto-endereco" className={labelCls}>Endereço</label>
                <input maxLength={200} {...campo("endereco")} className={inputCls} />
              </div>
              <div>
                <label htmlFor="preposto-numero" className={labelCls}>Número</label>
                <input maxLength={20} {...campo("numero")} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="preposto-bairro" className={labelCls}>Bairro</label>
                <input maxLength={100} {...campo("bairro")} className={inputCls} />
              </div>
              <div className="col-span-2">
                <label htmlFor="preposto-cidade" className={labelCls}>Cidade</label>
                <input maxLength={100} {...campo("cidade")} className={inputCls} />
              </div>
              <div>
                <label htmlFor="preposto-uf" className={labelCls}>UF</label>
                <select {...campo("uf")} className={selectCls}>
                  <option value="">—</option>
                  {UF_ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="preposto-fone" className={labelCls}>Telefone</label>
                <input inputMode="tel" {...campo("fone", maskPhone)} className={inputCls} />
              </div>
              <div>
                <label htmlFor="preposto-celular" className={labelCls}>Celular</label>
                <input inputMode="tel" {...campo("celular", maskPhone)} className={inputCls} />
              </div>
              <div className="col-span-2">
                <label htmlFor="preposto-email" className={labelCls}>E-mail</label>
                <input type="email" maxLength={200} {...campo("email")} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="preposto-dataNascimento" className={labelCls}>Data de nascimento</label>
                <DateInput {...campo("dataNascimento")} className={inputCls} />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="preposto-observacao" className={labelCls}>Observação</label>
                <textarea rows={2} {...campo("observacao")} className={textareaCls} />
              </div>
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(preposto ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
