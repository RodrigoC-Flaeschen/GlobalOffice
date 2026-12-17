/*
 * Janela de inclusão/alteração de lançamento do Financeiro jurídico: débito ou crédito,
 * o valor previsto (provisionamento) e o realizado, com quem autorizou.
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  inputCls, labelCls, selectCls, textareaCls, iconBtnCls, radioCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { nomeProcesso, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { hojeIso, mascaraValor, valorParaServidor, valorParaTela, type Usuario } from "../processos/processos";
import type { Lancamento } from "./financeiro";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

interface Props {
  processo: ProcessoEscolhido;
  lancamento: Lancamento | null;
  usuarios: Usuario[];
  aoFechar: () => void;
  aoGravar: (mensagem: string) => void;
}

export function JanelaLancamento({ processo, lancamento: l, usuarios, aoFechar, aoGravar }: Props) {
  const pode = usePermission("financeiro-juridico");
  const [form, setForm] = useState({
    tipo: l?.tipo ?? "D",
    dataPrevista: l?.dataPrevista ?? hojeIso(),
    valorPrevisto: valorParaTela(l?.valorPrevisto),
    tipoMovimentoId: l?.tipoMovimentoId ?? null as number | null,
    observacoes: l?.observacoes ?? "",
    dataRealizado: l?.dataRealizado ?? "",
    valorRealizado: valorParaTela(l?.valorRealizado),
    dataAutorizacao: l?.dataAutorizacao ?? "",
    autorizadoPor: l?.autorizadoPor ?? "",
  });
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();
  const set = (k: keyof typeof form, v: string | number | null) => {
    campos.limpar(k);
    setForm((f) => ({ ...f, [k]: v }));
  };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    let ok = true;
    if (!form.dataPrevista) { campos.marcar("dataPrevista", "Informe a data."); ok = false; }
    if (valorParaServidor(form.valorPrevisto) === null) { campos.marcar("valorPrevisto", "Informe o valor previsto."); ok = false; }
    const temData = Boolean(form.dataRealizado);
    const temValor = valorParaServidor(form.valorRealizado) !== null;
    if (temData && !temValor) { campos.marcar("valorRealizado", "Informe o valor realizado."); ok = false; }
    if (temValor && !temData) { campos.marcar("dataRealizado", "Informe a data do realizado."); ok = false; }
    if (!ok) return;
    setGravando(true);
    setErro("");
    const corpo = {
      tipo: form.tipo,
      dataPrevista: form.dataPrevista,
      valorPrevisto: valorParaServidor(form.valorPrevisto),
      tipoMovimentoId: form.tipoMovimentoId,
      observacoes: form.observacoes.trim() || null,
      dataRealizado: form.dataRealizado || null,
      valorRealizado: valorParaServidor(form.valorRealizado),
      dataAutorizacao: form.dataAutorizacao || null,
      autorizadoPor: form.autorizadoPor || null,
    };
    try {
      if (l) await api.put(`/v1/juridico/lancamentos/${l.id}`, corpo);
      else await api.post("/v1/juridico/lancamentos", { ...corpo, processoId: processo.id });
      aoGravar(l ? "Lançamento alterado." : "Lançamento incluído.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const valor = (k: "valorPrevisto" | "valorRealizado", id: string, rotulo: string) => (
    <div>
      <label htmlFor={id} className={labelCls}>{rotulo}</label>
      <input id={id} inputMode="numeric" placeholder="0,00" value={form[k]} onChange={(e) => set(k, mascaraValor(e.target.value))} {...campos.props(k)} className={campos.cls(k, inputCls)} />
      <MensagemCampo campos={campos} nome={k} />
    </div>
  );

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{l ? "Alterar lançamento" : "Novo lançamento"} · {nomeProcesso(processo)}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <fieldset className="flex items-center gap-4">
              <legend className={`${labelCls} mb-1`}>Tipo</legend>
              {([["D", "Débito"], ["C", "Crédito"]] as const).map(([v, r]) => (
                <label key={v} className="flex items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input type="radio" name="lancamento-tipo" className={radioCls} checked={form.tipo === v} onChange={() => set("tipo", v)} />
                  {r}
                </label>
              ))}
            </fieldset>

            <fieldset className="rounded-xl border border-gray-100 dark:border-gray-700 p-3 space-y-3">
              <legend className={`${labelCls} px-1`}>Provisionamento</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="lancamento-data-prevista" className={labelCls}>Data</label>
                  <DateInput id="lancamento-data-prevista" value={form.dataPrevista} onChange={(e) => set("dataPrevista", e.target.value)} {...campos.props("dataPrevista")} className={campos.cls("dataPrevista", inputCls)} />
                  <MensagemCampo campos={campos} nome="dataPrevista" />
                </div>
                {valor("valorPrevisto", "lancamento-valor-previsto", "Valor previsto")}
                <div>
                  <SelectTabela id="lancamento-tipo-movimento" rotulo="Tipo de movimento" tipo="tipos-movimento" nomeItem="tipo de movimento" valor={form.tipoMovimentoId} aoMudar={(v) => set("tipoMovimentoId", v)} />
                </div>
              </div>
              <div>
                <label htmlFor="lancamento-observacoes" className={labelCls}>Observações</label>
                <textarea id="lancamento-observacoes" rows={2} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} className={textareaCls} />
              </div>
            </fieldset>

            <fieldset className="rounded-xl border border-gray-100 dark:border-gray-700 p-3 space-y-3">
              <legend className={`${labelCls} px-1`}>Realizado</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="lancamento-data-realizado" className={labelCls}>Data</label>
                  <DateInput id="lancamento-data-realizado" value={form.dataRealizado} onChange={(e) => set("dataRealizado", e.target.value)} {...campos.props("dataRealizado")} className={campos.cls("dataRealizado", inputCls)} />
                  <MensagemCampo campos={campos} nome="dataRealizado" />
                </div>
                {valor("valorRealizado", "lancamento-valor-realizado", "Valor realizado")}
                <div>
                  <label htmlFor="lancamento-data-autorizacao" className={labelCls}>Data da autorização</label>
                  <DateInput id="lancamento-data-autorizacao" value={form.dataAutorizacao} onChange={(e) => set("dataAutorizacao", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="lancamento-autorizado-por" className={labelCls}>Autorizado por</label>
                  <select id="lancamento-autorizado-por" value={form.autorizadoPor} onChange={(e) => set("autorizadoPor", e.target.value)} className={selectCls}>
                    <option value="">— Selecione —</option>
                    {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>
              </div>
            </fieldset>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(l ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
