/*
 * Janela de inclusão/alteração de prazo. Com a data inicial e os dias, o prazo fatal é
 * calculado em dias úteis pelo servidor (sem fins de semana, feriados do Registro de
 * Eventos e recesso forense de 20/12 a 20/01). A pessoa pode corrigir o prazo fatal.
 */
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import {
  inputCls, labelCls, selectCls, textareaCls, iconBtnCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, formAlertCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { CamposAviso } from "../../../components/juridico/AvisoEmail";
import { AVISO_VAZIO, avisoParaServidor, type Aviso, type ResultadoAviso } from "../../../components/juridico/aviso";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { carregarProcessoEscolhido, nomeProcesso, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { dados, hojeIso, type Usuario } from "../processos/processos";
import { CORES_PRAZO, type Prazo } from "./prazos";
import { usePermission } from "../../../hooks/usePermission";

interface Props {
  /** Processo já escolhido na tela (para um prazo novo). */
  processo: ProcessoEscolhido | null;
  prazo: Prazo | null;
  usuarios: Usuario[];
  /** Publicação que originou o prazo (Gestor de publicações). */
  publicacaoId?: number;
  /** Texto inicial do detalhamento (prazo novo). */
  detalhamentoInicial?: string;
  /** Datas iniciais de um prazo novo (ex.: prazo sugerido pela IA). Sem dias, o prazo fatal não é recalculado. */
  inicial?: { dataInicial: string; dias: number | null; prazoFatal: string };
  aoFechar: () => void;
  aoGravar: (mensagem: string, aviso?: ResultadoAviso) => void;
}

export function JanelaPrazo({ processo: processoTela, prazo, usuarios, publicacaoId, detalhamentoInicial, inicial, aoFechar, aoGravar }: Props) {
  const pode = usePermission("prazos-cadastro");
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(
    prazo ? { id: prazo.processoId, pasta: prazo.pasta, numero: prazo.numero, cliente: prazo.cliente, adverso: prazo.adverso } : processoTela,
  );
  const [form, setForm] = useState({
    dataInicial: prazo?.dataInicial ?? (prazo ? "" : inicial?.dataInicial ?? hojeIso()),
    dias: prazo?.dias !== null && prazo?.dias !== undefined ? String(prazo.dias) : inicial?.dias ? String(inicial.dias) : "",
    prazoFatal: prazo?.prazoFatal ?? inicial?.prazoFatal ?? "",
    horarioFatal: prazo?.horarioFatal ?? "",
    prazoDesejado: prazo?.prazoDesejado ?? "",
    horarioDesejado: prazo?.horarioDesejado ?? "",
    executorId: prazo?.executorId ?? "",
    compromissoId: prazo?.compromissoId ?? null as number | null,
    cor: prazo?.cor ?? "",
    detalhamento: prazo?.detalhamento ?? detalhamentoInicial ?? "",
  });
  const [calculando, setCalculando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(AVISO_VAZIO);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  // Data inicial ou dias mudaram: recalcula o prazo fatal (a pessoa ainda pode corrigir).
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) { primeira.current = false; if (prazo) return; }
    const dias = form.dias.trim();
    if (!form.dataInicial || dias === "" || !/^\d{1,3}$/.test(dias)) return;
    let vivo = true;
    setCalculando(true);
    const t = setTimeout(() => {
      api.get("/v1/juridico/prazos/calcular", { params: { dataInicial: form.dataInicial, dias } })
        .then((r) => { if (vivo) setForm((f) => ({ ...f, prazoFatal: dados<{ prazoFatal: string }>(r).prazoFatal })); })
        .catch(() => {})
        .finally(() => { if (vivo) setCalculando(false); });
    }, 300);
    return () => { vivo = false; clearTimeout(t); setCalculando(false); };
  }, [form.dataInicial, form.dias, prazo]);

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    let ok = true;
    if (!processo) { campos.marcar("processo", "Escolha o processo."); ok = false; }
    if (!form.prazoFatal) { campos.marcar("prazoFatal", "Informe o prazo fatal, ou a data inicial e os dias."); ok = false; }
    if (form.prazoDesejado && form.prazoFatal && form.prazoDesejado > form.prazoFatal) {
      campos.marcar("prazoDesejado", "O prazo desejado não pode ser depois do prazo fatal."); ok = false;
    }
    if (!ok || !processo) return;
    setGravando(true);
    setErro("");
    const corpo = {
      dataInicial: form.dataInicial || null,
      dias: form.dias.trim() === "" ? null : Number(form.dias),
      prazoFatal: form.prazoFatal,
      horarioFatal: form.horarioFatal || null,
      prazoDesejado: form.prazoDesejado || null,
      horarioDesejado: form.horarioDesejado || null,
      executorId: form.executorId || null,
      compromissoId: form.compromissoId,
      cor: form.cor || null,
      detalhamento: form.detalhamento.trim() || null,
      avisar: avisoParaServidor(aviso, ["executor"]),
      ...(publicacaoId ? { publicacaoId } : {}),
    };
    try {
      const r = prazo
        ? await api.put(`/v1/juridico/prazos/${prazo.id}`, corpo)
        : await api.post("/v1/juridico/prazos", { ...corpo, processoId: processo.id });
      const salvo = dados<{ aviso?: ResultadoAviso }>(r);
      aoGravar(prazo ? "Prazo alterado." : "Prazo incluído.", salvo.aviso);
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
          <h2 className={modalTitleCls}>{prazo ? "Alterar prazo" : "Novo prazo"}{processo ? ` · ${nomeProcesso(processo)}` : ""}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            {!prazo && (
              <div>
                <EscolherProcesso id="prazo-processo" processo={processo} aoEscolher={(id) => {
                  campos.limpar("processo");
                  if (!id) { setProcesso(null); return; }
                  carregarProcessoEscolhido(id).then(setProcesso).catch(() => setProcesso(null));
                }} />
                <MensagemCampo campos={campos} nome="processo" />
              </div>
            )}
            <CamposAviso id="prazo-aviso" aviso={aviso} aoMudar={setAviso} extras={["executor"]} />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="prazo-data-inicial" className={labelCls}>Data inicial</label>
                <input id="prazo-data-inicial" type="date" value={form.dataInicial} onChange={set("dataInicial")} className={inputCls} />
              </div>
              <div>
                <label htmlFor="prazo-dias" className={labelCls}>Prazo (dias úteis)</label>
                <input id="prazo-dias" inputMode="numeric" maxLength={3} value={form.dias} onChange={(e) => setForm((f) => ({ ...f, dias: e.target.value.replace(/\D/g, "") }))} className={inputCls} />
              </div>
              <div>
                <label htmlFor="prazo-fatal" className={labelCls}>Prazo fatal{calculando ? " (calculando...)" : ""}</label>
                <input id="prazo-fatal" type="date" value={form.prazoFatal} onChange={set("prazoFatal")} {...campos.props("prazoFatal")} className={campos.cls("prazoFatal", inputCls)} />
                <MensagemCampo campos={campos} nome="prazoFatal" />
              </div>
              <div>
                <label htmlFor="prazo-horario-fatal" className={labelCls}>Horário</label>
                <input id="prazo-horario-fatal" type="time" value={form.horarioFatal} onChange={set("horarioFatal")} className={inputCls} />
              </div>
            </div>
            <p className="text-2xs text-gray-500 dark:text-gray-400 -mt-2">
              Contagem em dias úteis: não contam sábados, domingos, os feriados do Registro de Eventos e o recesso forense (20/12 a 20/01).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="prazo-desejado" className={labelCls}>Prazo desejado</label>
                <input id="prazo-desejado" type="date" value={form.prazoDesejado} onChange={set("prazoDesejado")} {...campos.props("prazoDesejado")} className={campos.cls("prazoDesejado", inputCls)} />
                <MensagemCampo campos={campos} nome="prazoDesejado" />
              </div>
              <div>
                <label htmlFor="prazo-horario-desejado" className={labelCls}>Horário</label>
                <input id="prazo-horario-desejado" type="time" value={form.horarioDesejado} onChange={set("horarioDesejado")} className={inputCls} />
              </div>
              <div className="col-span-2">
                <label htmlFor="prazo-executor" className={labelCls}>Executor</label>
                <select id="prazo-executor" value={form.executorId} onChange={set("executorId")} className={selectCls}>
                  <option value="">— Selecione —</option>
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <SelectTabela id="prazo-compromisso" rotulo="Compromisso" tipo="compromissos-prazos" nomeItem="compromisso" valor={form.compromissoId} aoMudar={(v) => setForm((f) => ({ ...f, compromissoId: v }))} />
              </div>
              <div>
                <label htmlFor="prazo-cor" className={labelCls}>Cor de destaque</label>
                <select id="prazo-cor" value={form.cor} onChange={set("cor")} className={selectCls}>
                  <option value="">Sem destaque</option>
                  {CORES_PRAZO.map((c) => <option key={c.valor} value={c.valor}>{c.rotulo}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="prazo-detalhamento" className={labelCls}>Detalhamento</label>
              <textarea id="prazo-detalhamento" rows={3} value={form.detalhamento} onChange={set("detalhamento")} className={textareaCls} />
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(prazo ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
