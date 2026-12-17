/*
 * Janela de registro/alteração de audiência: processo, data e horário da audiência e do
 * AR, tipo, advogado e operador designados, preposto, testemunhas, providências, prazo
 * lançado na data da audiência e a confirmação (quem realizou e relatório).
 */
import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import {
  inputCls, labelCls, selectCls, textareaCls, iconBtnCls, checkboxCls, checkLabelCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, maskPhone,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { CamposAviso } from "../../../components/juridico/AvisoEmail";
import { AVISO_VAZIO, avisoParaServidor, type Aviso, type ExtraAviso, type ResultadoAviso } from "../../../components/juridico/aviso";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { carregarProcessoEscolhido, nomeProcesso, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { dados, hojeIso, type Usuario } from "../processos/processos";
import { CORES_PRAZO } from "../prazos/prazos";
import type { Audiencia, Opcao, Testemunha } from "./audiencias";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const EXTRAS_AVISO: ExtraAviso[] = ["advogadoDesignado", "cliente"];
const TESTEMUNHA_VAZIA: Testemunha = { nome: "", email: "", telefone: "" };

interface Props {
  /** Processo já escolhido na tela (para uma audiência nova). */
  processo: ProcessoEscolhido | null;
  audiencia: Audiencia | null;
  usuarios: Usuario[];
  advogados: Opcao[];
  prepostos: Opcao[];
  aoFechar: () => void;
  aoGravar: (mensagem: string, aviso?: ResultadoAviso) => void;
}

export function JanelaAudiencia({ processo: processoTela, audiencia: a, usuarios, advogados, prepostos, aoFechar, aoGravar }: Props) {
  const pode = usePermission("audiencias-registro");
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(
    a ? { id: a.processoId, pasta: a.pasta, numero: a.numero, cliente: a.cliente, adverso: a.adverso } : processoTela,
  );
  const [form, setForm] = useState({
    data: a?.data ?? "",
    horario: a?.horario ?? "",
    dataAr: a?.dataAr ?? "",
    horarioAr: a?.horarioAr ?? "",
    tipoId: a?.tipoId ?? null as number | null,
    advogadoId: a?.advogadoId ? String(a.advogadoId) : "",
    operadorId: a?.operadorId ?? "",
    prepostoId: a?.prepostoId ? String(a.prepostoId) : "",
    cor: a?.cor ?? "",
    providencias: a?.providencias ?? "",
    realizadaPorId: a?.realizadaPorId ?? "",
    relatorio: a?.relatorio ?? "",
  });
  const [testemunhas, setTestemunhas] = useState<Testemunha[]>(a?.testemunhas ?? []);
  const [lancarPrazo, setLancarPrazo] = useState(Boolean(a?.prazoId));
  const [aviso, setAviso] = useState<Aviso>(AVISO_VAZIO);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    campos.limpar(k);
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };
  const mudarTestemunha = (i: number, k: keyof Testemunha, v: string) =>
    setTestemunhas((l) => l.map((t, j) => (j === i ? { ...t, [k]: v } : t)));

  // A confirmação só vale a partir do dia da audiência.
  const podeConfirmar = Boolean(form.data) && form.data <= hojeIso();

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    let ok = true;
    if (!processo) { campos.marcar("processo", "Escolha o processo."); ok = false; }
    if (!form.data) { campos.marcar("data", "Informe a data da audiência."); ok = false; }
    if (!form.horario) { campos.marcar("horario", "Informe o horário."); ok = false; }
    if (!form.tipoId) { campos.marcar("tipoId", "Escolha o tipo de audiência."); ok = false; }
    if (form.dataAr && form.data && form.dataAr > form.data) {
      campos.marcar("dataAr", "A data do AR não pode ser depois da audiência."); ok = false;
    }
    if (!ok || !processo) return;
    setGravando(true);
    setErro("");
    const corpo = {
      data: form.data,
      horario: form.horario,
      dataAr: form.dataAr || null,
      horarioAr: form.horarioAr || null,
      tipoId: form.tipoId,
      advogadoId: form.advogadoId ? Number(form.advogadoId) : null,
      operadorId: form.operadorId || null,
      prepostoId: form.prepostoId ? Number(form.prepostoId) : null,
      cor: form.cor || null,
      providencias: form.providencias.trim() || null,
      realizadaPorId: podeConfirmar ? form.realizadaPorId || null : null,
      relatorio: form.relatorio.trim() || null,
      testemunhas: testemunhas
        .filter((t) => t.nome.trim())
        .map((t) => ({ nome: t.nome.trim(), email: t.email?.trim() || null, telefone: t.telefone?.trim() || null })),
      lancarPrazo,
      avisar: avisoParaServidor(aviso, EXTRAS_AVISO),
    };
    try {
      const r = a
        ? await api.put(`/v1/juridico/audiencias/${a.id}`, corpo)
        : await api.post("/v1/juridico/audiencias", { ...corpo, processoId: processo.id });
      const salva = dados<{ aviso?: ResultadoAviso }>(r);
      aoGravar(a ? "Audiência alterada." : "Audiência registrada.", salva.aviso);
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
          <h2 className={modalTitleCls}>{a ? "Alterar audiência" : "Nova audiência"}{processo ? ` · ${nomeProcesso(processo)}` : ""}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            {!a && (
              <div>
                <EscolherProcesso id="audiencia-processo" processo={processo} aoEscolher={(id) => {
                  campos.limpar("processo");
                  if (!id) { setProcesso(null); return; }
                  carregarProcessoEscolhido(id).then(setProcesso).catch(() => setProcesso(null));
                }} />
                <MensagemCampo campos={campos} nome="processo" />
              </div>
            )}
            <CamposAviso id="audiencia-aviso" aviso={aviso} aoMudar={setAviso} extras={EXTRAS_AVISO} />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="audiencia-data" className={labelCls}>Data da audiência</label>
                <DateInput id="audiencia-data" value={form.data} onChange={set("data")} {...campos.props("data")} className={campos.cls("data", inputCls)} />
                <MensagemCampo campos={campos} nome="data" />
              </div>
              <div>
                <label htmlFor="audiencia-horario" className={labelCls}>Horário</label>
                <input id="audiencia-horario" type="time" value={form.horario} onChange={set("horario")} {...campos.props("horario")} className={campos.cls("horario", inputCls)} />
                <MensagemCampo campos={campos} nome="horario" />
              </div>
              <div>
                <label htmlFor="audiencia-data-ar" className={labelCls}>Data do AR</label>
                <DateInput id="audiencia-data-ar" value={form.dataAr} onChange={set("dataAr")} {...campos.props("dataAr")} className={campos.cls("dataAr", inputCls)} />
                <MensagemCampo campos={campos} nome="dataAr" />
              </div>
              <div>
                <label htmlFor="audiencia-horario-ar" className={labelCls}>Horário do AR</label>
                <input id="audiencia-horario-ar" type="time" value={form.horarioAr} onChange={set("horarioAr")} className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <SelectTabela id="audiencia-tipo" rotulo="Tipo de audiência" tipo="tipos-audiencia" nomeItem="tipo de audiência" valor={form.tipoId} aoMudar={(v) => { campos.limpar("tipoId"); setForm((f) => ({ ...f, tipoId: v })); }} />
                <MensagemCampo campos={campos} nome="tipoId" />
              </div>
              <div>
                <label htmlFor="audiencia-cor" className={labelCls}>Cor de destaque</label>
                <select id="audiencia-cor" value={form.cor} onChange={set("cor")} className={selectCls}>
                  <option value="">Sem destaque</option>
                  {CORES_PRAZO.map((c) => <option key={c.valor} value={c.valor}>{c.rotulo}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="audiencia-advogado" className={labelCls}>Advogado designado</label>
                <select id="audiencia-advogado" value={form.advogadoId} onChange={set("advogadoId")} className={selectCls}>
                  <option value="">— Selecione —</option>
                  {advogados.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="audiencia-operador" className={labelCls}>Operador designado</label>
                <select id="audiencia-operador" value={form.operadorId} onChange={set("operadorId")} className={selectCls}>
                  <option value="">— Selecione —</option>
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="audiencia-preposto" className={labelCls}>Preposto</label>
                <select id="audiencia-preposto" value={form.prepostoId} onChange={set("prepostoId")} className={selectCls}>
                  <option value="">— Selecione —</option>
                  {prepostos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                </select>
              </div>
            </div>

            <fieldset className="rounded-xl border border-gray-100 dark:border-gray-700 p-3 space-y-2">
              <legend className={`${labelCls} px-1`}>Testemunhas</legend>
              {testemunhas.length === 0 && <p className="text-xs text-gray-500 dark:text-gray-400">Nenhuma testemunha.</p>}
              {testemunhas.map((t, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_10rem_auto] gap-2 items-center">
                  <input aria-label={`Nome da testemunha ${i + 1}`} placeholder="Nome" maxLength={150} value={t.nome} onChange={(e) => mudarTestemunha(i, "nome", e.target.value)} className={inputCls} />
                  <input aria-label={`E-mail da testemunha ${i + 1}`} placeholder="E-mail" type="email" maxLength={200} value={t.email ?? ""} onChange={(e) => mudarTestemunha(i, "email", e.target.value)} className={inputCls} />
                  <input aria-label={`Telefone da testemunha ${i + 1}`} placeholder="Telefone" inputMode="tel" value={t.telefone ?? ""} onChange={(e) => mudarTestemunha(i, "telefone", maskPhone(e.target.value))} className={inputCls} />
                  <button type="button" onClick={() => setTestemunhas((l) => l.filter((_, j) => j !== i))} className={iconBtnCls} aria-label={`Remover testemunha ${i + 1}`} title="Remover"><Trash2 size={15} /></button>
                </div>
              ))}
              <Botao type="button" variante="discreto" icone={<Plus size={15} />} onClick={() => setTestemunhas((l) => [...l, { ...TESTEMUNHA_VAZIA }])}>Adicionar testemunha</Botao>
            </fieldset>

            <div>
              <label htmlFor="audiencia-providencias" className={labelCls}>Providências</label>
              <textarea id="audiencia-providencias" rows={3} value={form.providencias} onChange={set("providencias")} className={textareaCls} />
            </div>

            <label htmlFor="audiencia-lancar-prazo" className={checkLabelCls}>
              <input id="audiencia-lancar-prazo" type="checkbox" className={checkboxCls} checked={lancarPrazo} onChange={(e) => setLancarPrazo(e.target.checked)} />
              Lançar prazo na data da audiência (aparece em Prazos e na Agenda)
            </label>

            <fieldset className="rounded-xl border border-gray-100 dark:border-gray-700 p-3 space-y-3">
              <legend className={`${labelCls} px-1`}>Confirmação</legend>
              {!podeConfirmar && <p className="text-xs text-gray-500 dark:text-gray-400">Disponível a partir do dia da audiência.</p>}
              <div className="sm:w-1/2">
                <label htmlFor="audiencia-realizada-por" className={labelCls}>Realizada por</label>
                <select id="audiencia-realizada-por" value={form.realizadaPorId} onChange={set("realizadaPorId")} disabled={!podeConfirmar} className={selectCls}>
                  <option value="">— Ainda não realizada —</option>
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="audiencia-relatorio" className={labelCls}>Relatório</label>
                <textarea id="audiencia-relatorio" rows={3} value={form.relatorio} onChange={set("relatorio")} className={textareaCls} />
              </div>
            </fieldset>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(a ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
