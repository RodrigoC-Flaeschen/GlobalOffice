/*
 * Janela de inclusão/alteração de andamento. Pode avisar por e-mail os advogados e o
 * gestor do processo (e mais um e-mail digitado).
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  inputCls, labelCls, textareaCls, iconBtnCls, radioCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, formAlertCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { CamposAviso } from "../../../components/juridico/AvisoEmail";
import { AVISO_VAZIO, avisoParaServidor, type Aviso, type ResultadoAviso } from "../../../components/juridico/aviso";
import { nomeProcesso, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { hojeIso } from "../processos/processos";
import { CORES_ANDAMENTO, type Andamento, type CorAndamento } from "./andamentos";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

interface Props {
  processo: ProcessoEscolhido;
  andamento: Andamento | null;
  aoFechar: () => void;
  aoGravar: (mensagem: string, aviso?: ResultadoAviso) => void;
}

export function JanelaAndamento({ processo, andamento, aoFechar, aoGravar }: Props) {
  const pode = usePermission("andamentos");
  const [form, setForm] = useState({
    data: andamento?.data ?? hojeIso(),
    horario: andamento?.horario?.slice(0, 5) ?? "",
    fonte: andamento?.fonte ?? "",
    andamento: andamento?.andamento ?? "",
    detalhamento: andamento?.detalhamento ?? "",
    despacho: andamento?.despacho ?? "",
    cor: (andamento?.cor ?? "preto") as CorAndamento,
  });
  const [aviso, setAviso] = useState<Aviso>(AVISO_VAZIO);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    let ok = true;
    if (!form.data) { campos.marcar("data", "Informe a data."); ok = false; }
    if (!form.andamento.trim()) { campos.marcar("andamento", "Escreva o andamento."); ok = false; }
    if (!ok) return;
    setGravando(true);
    setErro("");
    const corpo = {
      data: form.data,
      horario: form.horario || null,
      fonte: form.fonte.trim() || null,
      andamento: form.andamento.trim(),
      detalhamento: form.detalhamento.trim() || null,
      despacho: form.despacho.trim() || null,
      cor: form.cor,
      avisar: avisoParaServidor(aviso),
    };
    try {
      const r = andamento
        ? await api.put(`/v1/juridico/andamentos/${andamento.id}`, corpo)
        : await api.post("/v1/juridico/andamentos", { ...corpo, processoId: processo.id });
      const salvo = (r.data?.data ?? r.data) as { aviso?: ResultadoAviso; tarefas?: number };
      // Tarefas vinculadas: o texto do andamento pode ter criado tarefas no Administrativo.
      const tarefas = salvo.tarefas ? ` ${salvo.tarefas} ${salvo.tarefas === 1 ? "tarefa criada" : "tarefas criadas"}.` : "";
      aoGravar((andamento ? "Andamento alterado." : "Andamento incluído.") + tarefas, salvo.aviso);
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
          <h2 className={modalTitleCls}>{andamento ? "Alterar andamento" : "Novo andamento"} · {nomeProcesso(processo)}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <CamposAviso id="andamento-aviso" aviso={aviso} aoMudar={setAviso} />
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="andamento-data" className={labelCls}>Data</label>
                <DateInput id="andamento-data" value={form.data} onChange={set("data")} {...campos.props("data")} className={campos.cls("data", inputCls)} />
                <MensagemCampo campos={campos} nome="data" />
              </div>
              <div>
                <label htmlFor="andamento-horario" className={labelCls}>Horário</label>
                <input id="andamento-horario" type="time" value={form.horario} onChange={set("horario")} className={inputCls} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="andamento-fonte" className={labelCls}>Fonte</label>
                <input id="andamento-fonte" maxLength={200} placeholder="Tribunal, diário ou sistema" value={form.fonte} onChange={set("fonte")} className={inputCls} />
              </div>
            </div>
            <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <legend className={`${labelCls} mb-1`}>Cor na lista</legend>
              {CORES_ANDAMENTO.map((c) => (
                <label key={c.valor} className={`flex items-center gap-1.5 text-sm cursor-pointer ${c.cls}`}>
                  <input type="radio" name="andamento-cor" className={radioCls} checked={form.cor === c.valor} onChange={() => setForm((f) => ({ ...f, cor: c.valor }))} />
                  {c.rotulo}
                </label>
              ))}
            </fieldset>
            <div>
              <label htmlFor="andamento-texto" className={labelCls}>Andamento</label>
              <textarea id="andamento-texto" rows={3} value={form.andamento} onChange={set("andamento")} {...campos.props("andamento")} className={campos.cls("andamento", textareaCls)} />
              <MensagemCampo campos={campos} nome="andamento" />
            </div>
            <div>
              <label htmlFor="andamento-detalhamento" className={labelCls}>Detalhamento</label>
              <textarea id="andamento-detalhamento" rows={2} value={form.detalhamento} onChange={set("detalhamento")} className={textareaCls} />
            </div>
            <div>
              <label htmlFor="andamento-despacho" className={labelCls}>Despacho</label>
              <textarea id="andamento-despacho" rows={2} value={form.despacho} onChange={set("despacho")} className={textareaCls} />
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(andamento ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
