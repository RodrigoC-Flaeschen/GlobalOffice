/*
 * Janela de inclusão/alteração de acordo judicial, em três blocos:
 *   Registro      processo, devedor, data, valores inicial e limite, fase, situação;
 *   Homologação   data, valores e a sentença (arquivo);
 *   Pagamento     item de venda, forma, boleto, escritório, entrada e até 3 parcelamentos.
 * Ao gravar, as parcelas vão para o Financeiro (receita e, se for boleto, os boletos).
 */
import { useMemo, useState } from "react";
import { FileText, Trash2, X } from "lucide-react";
import {
  inputCls, labelCls, selectCls, textareaCls, iconBtnCls, checkboxCls, checkLabelCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { carregarProcessoEscolhido, nomeProcesso, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { abrirArquivoDaApi } from "../../../utils/arquivoProtegido";
import { buscarPessoas, hojeIso, mascaraValor, valorParaServidor, valorParaTela } from "../processos/processos";
import { dinheiro, type Acordo, type OpcoesAcordo } from "./financeiro";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

interface Props {
  processo: ProcessoEscolhido | null;
  /** Acordo aberto (GET /acordos/:id) ou null para um novo. */
  acordo: Acordo | null;
  opcoes: OpcoesAcordo;
  /** Devedor já escolhido (Cadastro de devedores). Sem processo, o acordo nasce extrajudicial. */
  devedorInicial?: OpcaoBusca | null;
  aoFechar: () => void;
  aoGravar: (mensagem: string) => void;
}

type LinhaParcelamento = { qtd: string; valor: string; primeiroVencimento: string };
const PARCELAMENTO_VAZIO: LinhaParcelamento = { qtd: "", valor: "", primeiroVencimento: "" };

/** Soma meses (mesma regra do servidor): dia 31 em fevereiro vira o último dia. */
const somarMeses = (iso: string, n: number) => {
  const [a, m, d] = iso.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10);
};

export function JanelaAcordo({ processo: processoTela, acordo: a, opcoes, devedorInicial, aoFechar, aoGravar }: Props) {
  const pode = usePermission("acordos-cadastro");
  const podeIncluir = usePermission(["acordos-cadastro", "devedores-cadastro"]).canCreate;
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(
    a ? (a.processoId ? { id: a.processoId, pasta: a.pasta, numero: a.numero, cliente: a.cliente, adverso: null } : null) : processoTela,
  );
  /** Acordo sem processo, só com o devedor. */
  const [extrajudicial, setExtrajudicial] = useState(a ? !a.processoId : Boolean(devedorInicial && !processoTela));
  const [devedor, setDevedor] = useState<OpcaoBusca | null>(a?.devedorId ? { id: a.devedorId, texto: a.devedor ?? "" } : devedorInicial ?? null);
  const [form, setForm] = useState({
    dataRegistro: a?.dataRegistro ?? hojeIso(),
    valorInicial: valorParaTela(a?.valorInicial),
    valorLimite: valorParaTela(a?.valorLimite),
    faseId: a?.faseId ?? null as number | null,
    situacaoId: a?.situacaoId ?? null as number | null,
    observacoes: a?.observacoes ?? "",
    dataHomologacao: a?.dataHomologacao ?? "",
    valorHomologado: valorParaTela(a?.valorHomologado),
    valorIndenizacao: valorParaTela(a?.valorIndenizacao),
    valorSucumbencia: valorParaTela(a?.valorSucumbencia),
    servicoId: a?.servicoId ? String(a.servicoId) : "",
    formaPagamentoId: a?.formaPagamentoId ?? null as number | null,
    modeloBoletoId: a?.modeloBoletoId ? String(a.modeloBoletoId) : "",
    escritorioId: a?.escritorioId ? String(a.escritorioId) : "",
    enviaEmail: a?.enviaEmail ?? false,
    enviaWhatsapp: a?.enviaWhatsapp ?? false,
    entradaData: a?.entradaData ?? "",
    entradaValor: valorParaTela(a?.entradaValor),
  });
  const [parcelamentos, setParcelamentos] = useState<LinhaParcelamento[]>(() => {
    const atuais = (a?.parcelamentos ?? []).map((p) => ({ qtd: String(p.qtd), valor: valorParaTela(p.valor), primeiroVencimento: p.primeiroVencimento }));
    return [0, 1, 2].map((i) => atuais[i] ?? { ...PARCELAMENTO_VAZIO });
  });
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [temSentenca, setTemSentenca] = useState(Boolean(a?.temSentenca));
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();
  const set = (k: keyof typeof form, v: string | number | boolean | null) => {
    campos.limpar(k);
    setForm((f) => ({ ...f, [k]: v }));
  };
  const mudarParcelamento = (i: number, k: keyof LinhaParcelamento, v: string) => {
    campos.limpar(`parcelamento${i}`);
    setParcelamentos((l) => l.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  };
  const temParcelaPaga = (a?.parcelas ?? []).some((p) => p.paga);

  /** Resumo das parcelas que serão geradas (mesma regra do servidor). */
  const resumo = useMemo(() => {
    const ps: { vencimento: string; valor: number }[] = [];
    const entrada = valorParaServidor(form.entradaValor);
    if (entrada && form.entradaData) ps.push({ vencimento: form.entradaData, valor: entrada });
    for (const p of parcelamentos) {
      const qtd = Number(p.qtd);
      const valor = valorParaServidor(p.valor);
      if (!(qtd > 0) || !valor || !p.primeiroVencimento) continue;
      for (let i = 0; i < Math.min(qtd, 360); i++) ps.push({ vencimento: somarMeses(p.primeiroVencimento, i), valor });
    }
    ps.sort((x, y) => x.vencimento.localeCompare(y.vencimento));
    return { qtd: ps.length, total: ps.reduce((s, p) => s + p.valor, 0), ultimo: ps[ps.length - 1]?.vencimento };
  }, [form.entradaData, form.entradaValor, parcelamentos]);

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    let ok = true;
    if (!extrajudicial && !processo) { campos.marcar("processo", "Escolha o processo ou marque acordo extrajudicial."); ok = false; }
    if (extrajudicial && !devedor) { campos.marcar("devedor", "No acordo extrajudicial, escolha o devedor."); ok = false; }
    if (!form.dataRegistro) { campos.marcar("dataRegistro", "Informe a data do registro."); ok = false; }
    const entrada = valorParaServidor(form.entradaValor);
    if (entrada && !form.entradaData) { campos.marcar("entradaData", "Informe o vencimento da entrada."); ok = false; }
    parcelamentos.forEach((p, i) => {
      const algum = p.qtd || p.valor || p.primeiroVencimento;
      const completo = Number(p.qtd) > 0 && valorParaServidor(p.valor) && p.primeiroVencimento;
      if (algum && !completo) { campos.marcar(`parcelamento${i}`, "Preencha a quantidade, o valor e o 1º vencimento."); ok = false; }
    });
    if (!ok) return;
    setGravando(true);
    setErro("");
    const corpo = {
      devedorId: devedor ? Number(devedor.id) : null,
      dataRegistro: form.dataRegistro,
      valorInicial: valorParaServidor(form.valorInicial),
      valorLimite: valorParaServidor(form.valorLimite),
      faseId: form.faseId,
      situacaoId: form.situacaoId,
      observacoes: form.observacoes.trim() || null,
      dataHomologacao: form.dataHomologacao || null,
      valorHomologado: valorParaServidor(form.valorHomologado),
      valorIndenizacao: valorParaServidor(form.valorIndenizacao),
      valorSucumbencia: valorParaServidor(form.valorSucumbencia),
      servicoId: form.servicoId ? Number(form.servicoId) : null,
      formaPagamentoId: form.formaPagamentoId,
      modeloBoletoId: form.modeloBoletoId ? Number(form.modeloBoletoId) : null,
      escritorioId: form.escritorioId ? Number(form.escritorioId) : null,
      enviaEmail: form.enviaEmail,
      enviaWhatsapp: form.enviaWhatsapp,
      entradaData: entrada ? form.entradaData : null,
      entradaValor: entrada,
      parcelamentos: parcelamentos
        .filter((p) => Number(p.qtd) > 0)
        .map((p) => ({ qtd: Number(p.qtd), valor: valorParaServidor(p.valor), primeiroVencimento: p.primeiroVencimento })),
    };
    try {
      const r = a
        ? await api.put(`/v1/juridico/acordos/${a.id}`, corpo)
        : await api.post("/v1/juridico/acordos", { ...corpo, processoId: extrajudicial ? null : processo?.id ?? null });
      const id = a?.id ?? (r.data?.data ?? r.data).id;
      if (arquivo) {
        const fd = new FormData();
        fd.append("arquivo", arquivo);
        try {
          await api.post(`/v1/juridico/acordos/${id}/sentenca`, fd, { headers: { "Content-Type": "multipart/form-data" } });
        } catch (err) {
          aoGravar(`Acordo gravado, mas a sentença não foi anexada: ${getErrorMessage(err)}`);
          return;
        }
      }
      aoGravar(a ? "Acordo alterado." : "Acordo registrado.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const removerSentenca = async () => {
    if (!a) return;
    try {
      await api.delete(`/v1/juridico/acordos/${a.id}/sentenca`);
      setTemSentenca(false);
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };

  const valor = (k: "valorInicial" | "valorLimite" | "valorHomologado" | "valorIndenizacao" | "valorSucumbencia" | "entradaValor", rotulo: string, desabilitado = false) => (
    <div>
      <label htmlFor={`acordo-${k}`} className={labelCls}>{rotulo}</label>
      <input id={`acordo-${k}`} inputMode="numeric" placeholder="0,00" disabled={desabilitado} value={form[k]} onChange={(e) => set(k, mascaraValor(e.target.value))} className={inputCls} />
    </div>
  );
  const bloco = "rounded-xl border border-gray-100 dark:border-gray-700 p-3 space-y-3";

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-4xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{a ? "Alterar acordo" : "Novo acordo"}{extrajudicial ? " extrajudicial" : processo ? ` · ${nomeProcesso(processo)}` : ""}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <fieldset className={bloco}>
              <legend className={`${labelCls} px-1`}>Registro</legend>
              {!a && (
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
                  <input type="checkbox" className="w-4 h-4 text-brand-600 rounded" checked={extrajudicial} onChange={(e) => { setExtrajudicial(e.target.checked); campos.limpar("processo"); }} />
                  Acordo extrajudicial (sem processo, só com o devedor)
                </label>
              )}
              {!a && !extrajudicial && (
                <div>
                  <EscolherProcesso id="acordo-processo" processo={processo} aoEscolher={(id) => {
                    campos.limpar("processo");
                    if (!id) { setProcesso(null); return; }
                    carregarProcessoEscolhido(id).then(setProcesso).catch(() => setProcesso(null));
                  }} />
                  <MensagemCampo campos={campos} nome="processo" />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <CampoBusca id="acordo-devedor" rotulo="Cliente / Devedor" valor={devedor} aoEscolher={(v) => { campos.limpar("devedor"); setDevedor(v); }} buscar={buscarPessoas} />
                  <MensagemCampo campos={campos} nome="devedor" />
                </div>
                <div>
                  <label htmlFor="acordo-data-registro" className={labelCls}>Data do registro</label>
                  <DateInput id="acordo-data-registro" value={form.dataRegistro} onChange={(e) => set("dataRegistro", e.target.value)} {...campos.props("dataRegistro")} className={campos.cls("dataRegistro", inputCls)} />
                  <MensagemCampo campos={campos} nome="dataRegistro" />
                </div>
                <div />
                {valor("valorInicial", "Valor inicial")}
                {valor("valorLimite", "Valor limite")}
                <SelectTabela id="acordo-fase" rotulo="Fase" tipo="fases-acordo" nomeItem="fase do acordo" valor={form.faseId} aoMudar={(v) => set("faseId", v)} />
                <SelectTabela id="acordo-situacao" rotulo="Situação" tipo="situacoes-acordo" nomeItem="situação do acordo" valor={form.situacaoId} aoMudar={(v) => set("situacaoId", v)} />
              </div>
              <div>
                <label htmlFor="acordo-observacoes" className={labelCls}>Observações</label>
                <textarea id="acordo-observacoes" rows={2} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} className={textareaCls} />
              </div>
            </fieldset>

            <fieldset className={bloco}>
              <legend className={`${labelCls} px-1`}>Homologação</legend>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="acordo-data-homologacao" className={labelCls}>Data</label>
                  <DateInput id="acordo-data-homologacao" value={form.dataHomologacao} onChange={(e) => set("dataHomologacao", e.target.value)} className={inputCls} />
                </div>
                {valor("valorHomologado", "Valor homologado")}
                {valor("valorIndenizacao", "Valor da indenização")}
                {valor("valorSucumbencia", "Valor da sucumbência")}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {temSentenca && a && !arquivo ? (
                  <>
                    <Botao type="button" variante="discreto" icone={<FileText size={15} />} onClick={() => abrirArquivoDaApi(`/v1/juridico/acordos/${a.id}/sentenca`, a.sentencaNome ?? undefined, "abrir").catch((err) => setErro(getErrorMessage(err)))}>
                      {a.sentencaNome ?? "Sentença"}
                    </Botao>
                    <button type="button" onClick={removerSentenca} className={iconBtnCls} title="Remover a sentença" aria-label="Remover a sentença"><Trash2 size={15} /></button>
                  </>
                ) : null}
                <div className="flex-1 min-w-[16rem]">
                  <label htmlFor="acordo-sentenca" className={labelCls}>{temSentenca ? "Trocar a sentença" : "Arquivo da sentença"}</label>
                  <input id="acordo-sentenca" type="file" accept=".pdf,.doc,.docx,.odt,.png,.jpg,.jpeg" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} className="block w-full text-sm text-gray-600 dark:text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-brand-700" />
                </div>
              </div>
            </fieldset>

            <fieldset className={bloco}>
              <legend className={`${labelCls} px-1`}>Pagamento (gera as parcelas no Financeiro)</legend>
              {temParcelaPaga && (
                <p className="text-xs text-amber-700 dark:text-amber-400">Este acordo já tem parcelas pagas: a entrada e o parcelamento não podem mudar.</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="acordo-servico" className={labelCls}>Item de venda</label>
                  <select id="acordo-servico" value={form.servicoId} onChange={(e) => set("servicoId", e.target.value)} className={selectCls}>
                    <option value="">— Selecione —</option>
                    {opcoes.servicos.map((x) => <option key={x.id} value={x.id}>{x.descricao}</option>)}
                  </select>
                </div>
                <SelectTabela id="acordo-forma" rotulo="Forma de pagamento" tipo="opcoes-pagamento" nomeItem="forma de pagamento" valor={form.formaPagamentoId} aoMudar={(v) => set("formaPagamentoId", v)} />
                <div>
                  <label htmlFor="acordo-boleto" className={labelCls}>Modelo de boleto</label>
                  <select id="acordo-boleto" value={form.modeloBoletoId} onChange={(e) => set("modeloBoletoId", e.target.value)} className={selectCls}>
                    <option value="">— Selecione —</option>
                    {opcoes.modelosBoleto.map((x) => <option key={x.id} value={x.id}>{x.descricao || `Modelo ${x.id}`}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="acordo-escritorio" className={labelCls}>Escritório</label>
                  <select id="acordo-escritorio" value={form.escritorioId} onChange={(e) => set("escritorioId", e.target.value)} className={selectCls}>
                    <option value="">— Selecione —</option>
                    {opcoes.escritorios.map((x) => <option key={x.id} value={x.id}>{x.descricao}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-4">
                <label htmlFor="acordo-envia-email" className={checkLabelCls}>
                  <input id="acordo-envia-email" type="checkbox" className={checkboxCls} checked={form.enviaEmail} onChange={(e) => set("enviaEmail", e.target.checked)} />
                  Enviar boletos por e-mail
                </label>
                <label htmlFor="acordo-envia-whatsapp" className={checkLabelCls}>
                  <input id="acordo-envia-whatsapp" type="checkbox" className={checkboxCls} checked={form.enviaWhatsapp} onChange={(e) => set("enviaWhatsapp", e.target.checked)} />
                  Enviar boletos por WhatsApp
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="acordo-entrada-data" className={labelCls}>Vencimento da entrada</label>
                  <DateInput id="acordo-entrada-data" disabled={temParcelaPaga} value={form.entradaData} onChange={(e) => set("entradaData", e.target.value)} {...campos.props("entradaData")} className={campos.cls("entradaData", inputCls)} />
                  <MensagemCampo campos={campos} nome="entradaData" />
                </div>
                {valor("entradaValor", "Valor da entrada", temParcelaPaga)}
              </div>
              {parcelamentos.map((p, i) => (
                <div key={i}>
                  <div className="grid grid-cols-[7rem_1fr_1fr_1fr] gap-3 items-end">
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-300 pb-2.5">Parcelamento {i + 1}</span>
                    <div>
                      <label htmlFor={`acordo-parc-${i}-qtd`} className={labelCls}>Qtd. de parcelas</label>
                      <input id={`acordo-parc-${i}-qtd`} inputMode="numeric" disabled={temParcelaPaga} value={p.qtd} onChange={(e) => mudarParcelamento(i, "qtd", e.target.value.replace(/\D/g, "").slice(0, 3))} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor={`acordo-parc-${i}-valor`} className={labelCls}>Valor da parcela</label>
                      <input id={`acordo-parc-${i}-valor`} inputMode="numeric" placeholder="0,00" disabled={temParcelaPaga} value={p.valor} onChange={(e) => mudarParcelamento(i, "valor", mascaraValor(e.target.value))} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor={`acordo-parc-${i}-venc`} className={labelCls}>1º vencimento</label>
                      <DateInput id={`acordo-parc-${i}-venc`} disabled={temParcelaPaga} value={p.primeiroVencimento} onChange={(e) => mudarParcelamento(i, "primeiroVencimento", e.target.value)} className={inputCls} />
                    </div>
                  </div>
                  <MensagemCampo campos={campos} nome={`parcelamento${i}`} />
                </div>
              ))}
              <p className="text-sm text-gray-700 dark:text-gray-200" aria-live="polite">
                {resumo.qtd
                  ? `Serão ${resumo.qtd} ${resumo.qtd === 1 ? "parcela" : "parcelas"}, total de ${dinheiro(resumo.total)}, até ${fmtDate(resumo.ultimo)}.`
                  : "Sem entrada nem parcelamento: nenhuma parcela será gerada."}
              </p>
            </fieldset>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(a ? pode.canEdit : podeIncluir) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}

          </div>
        </form>
      </div>
    </Janela>
  );
}
