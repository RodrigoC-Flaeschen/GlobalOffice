/*
 * Janela de inclusão/alteração do contrato de honorários:
 *   Contrato             número (automático se vazio), data, escritório, processo, cliente,
 *                        tipo, item de venda, objeto e observações;
 *   Opções de cobrança   podem ser combinadas: percentual no sucesso, cobrança fixa
 *                        (entrada + parcelas) e cobrança recorrente (mensal);
 *   Boleto e documento   modelo de boleto, envio por e-mail e o arquivo do contrato.
 * As parcelas vão para o Financeiro ao "Gerar parcelas" (pode ser já ao gravar).
 */
import { useEffect, useMemo, useState } from "react";
import { FileText, Info, Trash2, X } from "lucide-react";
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
import { carregarProcessoEscolhido, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { abrirArquivoDaApi } from "../../../utils/arquivoProtegido";
import { buscarPessoas, hojeIso, mascaraValor, valorParaServidor, valorParaTela } from "../processos/processos";
import { dinheiro } from "../financeiro/financeiro";
import { dadosDoProcesso, type ContratoHonorarios, type OpcoesHonorarios } from "./honorarios";
import { usePermission } from "../../../hooks/usePermission";

interface Props {
  /** Processo escolhido no filtro da tela: já vem preenchido no contrato novo. */
  processoInicial?: ProcessoEscolhido | null;
  /** Contrato aberto (GET /honorarios/:id) ou null para um novo. */
  contrato: ContratoHonorarios | null;
  opcoes: OpcoesHonorarios;
  aoFechar: () => void;
  aoGravar: (mensagem: string) => void;
}

type Valores = { valorLiquidacao: number | null; valorCausa: number | null; transitoJulgado: string | null };

const percentualParaTela = (v: number | null | undefined) =>
  v === null || v === undefined ? "" : String(v).replace(".", ",");
const percentualParaServidor = (v: string) => {
  const n = Number(v.replace(",", "."));
  return v.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

export function JanelaContrato({ processoInicial, contrato: c, opcoes, aoFechar, aoGravar }: Props) {
  const pode = usePermission("contratos-honor-cadastro");
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(
    c?.processoId ? { id: c.processoId, pasta: c.pasta, numero: c.processoNumero, cliente: c.cliente, adverso: null } : null,
  );
  const [valores, setValores] = useState<Valores | null>(c?.processo ?? null);
  const [cliente, setCliente] = useState<OpcaoBusca | null>(c ? { id: c.clienteId, texto: c.cliente } : null);
  const [form, setForm] = useState({
    numero: c?.numero ?? "",
    dataContrato: c?.dataContrato ?? hojeIso(),
    escritorioId: c?.escritorioId ? String(c.escritorioId) : "",
    tipoContratoId: c?.tipoContratoId ?? null as number | null,
    servicoId: c?.servicoId ? String(c.servicoId) : "",
    objeto: c?.objeto ?? "",
    observacoes: c?.observacoes ?? "",
    exitoPercentual: percentualParaTela(c?.exitoPercentual),
    exitoPrevisao: c?.exitoPrevisao ?? "",
    entradaValor: valorParaTela(c?.entradaValor),
    entradaVencimento: c?.entradaVencimento ?? "",
    fixoQtd: c?.fixoQtd ? String(c.fixoQtd) : "",
    fixoValor: valorParaTela(c?.fixoValor),
    fixoPrimeiroVencimento: c?.fixoPrimeiroVencimento ?? "",
    recorrenteDia: c?.recorrenteDia ? String(c.recorrenteDia) : "",
    recorrenteValor: valorParaTela(c?.recorrenteValor),
    recorrenteDe: c?.recorrenteDe ?? "",
    recorrenteAte: c?.recorrenteAte ?? "",
    modeloBoletoId: c?.modeloBoletoId ? String(c.modeloBoletoId) : "",
    enviaEmail: c?.enviaEmail ?? false,
  });
  const [gerarAgora, setGerarAgora] = useState(!c);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [temDocumento, setTemDocumento] = useState(Boolean(c?.temDocumento));
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();
  const set = (k: keyof typeof form, v: string | number | boolean | null) => {
    campos.limpar(k);
    setForm((f) => ({ ...f, [k]: v }));
  };
  const jaGerou = (c?.parcelas ?? []).length > 0;

  const escolherProcesso = (id: number | null) => {
    if (!id) { setProcesso(null); setValores(null); return; }
    carregarProcessoEscolhido(id).then(setProcesso).catch(() => setProcesso(null));
    dadosDoProcesso(id).then((d) => {
      setValores(d);
      // O cliente do contrato costuma ser o cliente principal do processo.
      if (!cliente && d.cliente) { setCliente(d.cliente); campos.limpar("cliente"); }
    }).catch(() => setValores(null));
  };

  useEffect(() => {
    if (!c && processoInicial) escolherProcesso(processoInicial.id);
    // Só ao abrir a janela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exito = useMemo(() => {
    const pct = percentualParaServidor(form.exitoPercentual);
    if (!pct || !valores?.valorLiquidacao) return null;
    return Math.round(valores.valorLiquidacao * pct) / 100;
  }, [form.exitoPercentual, valores?.valorLiquidacao]);

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    let ok = true;
    const marcar = (k: string, msg: string) => { campos.marcar(k, msg); ok = false; };
    if (!cliente) marcar("cliente", "Escolha o cliente.");
    if (!form.dataContrato) marcar("dataContrato", "Informe a data do contrato.");
    const pct = percentualParaServidor(form.exitoPercentual);
    if (form.exitoPercentual.trim() && (!pct || pct > 100)) marcar("exitoPercentual", "Percentual entre 0 e 100.");
    const entrada = valorParaServidor(form.entradaValor);
    if (entrada && !form.entradaVencimento) marcar("entradaVencimento", "Informe o vencimento da entrada.");
    const qtd = Number(form.fixoQtd) || null;
    const fixo = valorParaServidor(form.fixoValor);
    if ((qtd || fixo || form.fixoPrimeiroVencimento) && !(qtd && fixo && form.fixoPrimeiroVencimento))
      marcar("fixo", "Preencha o nº de parcelas, o valor e o 1º vencimento.");
    const dia = Number(form.recorrenteDia) || null;
    const recorrente = valorParaServidor(form.recorrenteValor);
    if ((dia || recorrente || form.recorrenteDe) && !(dia && dia <= 31 && recorrente && form.recorrenteDe))
      marcar("recorrente", "Preencha o dia (1 a 31), o valor e o início da vigência.");
    if (form.recorrenteDe && form.recorrenteAte && form.recorrenteAte < form.recorrenteDe)
      marcar("recorrente", "O fim da vigência não pode ser antes do início.");
    if (!ok || !cliente) return;
    setGravando(true);
    setErro("");
    const corpo = {
      numero: form.numero.trim() || null,
      dataContrato: form.dataContrato,
      escritorioId: form.escritorioId ? Number(form.escritorioId) : null,
      processoId: processo?.id ?? null,
      clienteId: Number(cliente.id),
      tipoContratoId: form.tipoContratoId,
      servicoId: form.servicoId ? Number(form.servicoId) : null,
      objeto: form.objeto.trim() || null,
      observacoes: form.observacoes.trim() || null,
      exitoPercentual: pct,
      exitoPrevisao: form.exitoPrevisao || null,
      entradaValor: entrada,
      entradaVencimento: entrada ? form.entradaVencimento : null,
      fixoQtd: qtd,
      fixoValor: fixo,
      fixoPrimeiroVencimento: qtd ? form.fixoPrimeiroVencimento : null,
      recorrenteDia: dia,
      recorrenteValor: recorrente,
      recorrenteDe: dia ? form.recorrenteDe : null,
      recorrenteAte: dia ? form.recorrenteAte || null : null,
      modeloBoletoId: form.modeloBoletoId ? Number(form.modeloBoletoId) : null,
      enviaEmail: form.enviaEmail,
    };
    try {
      const r = c ? await api.put(`/v1/juridico/honorarios/${c.id}`, corpo) : await api.post("/v1/juridico/honorarios", corpo);
      const salvo = (r.data?.data ?? r.data) as ContratoHonorarios;
      const avisos: string[] = [];
      if (arquivo) {
        const fd = new FormData();
        fd.append("arquivo", arquivo);
        await api.post(`/v1/juridico/honorarios/${salvo.id}/documento`, fd, { headers: { "Content-Type": "multipart/form-data" } })
          .catch((err) => avisos.push(`o documento não foi anexado (${getErrorMessage(err)})`));
      }
      let geradas = 0;
      if (gerarAgora && salvo.status === "ativo") {
        await api.post(`/v1/juridico/honorarios/${salvo.id}/parcelas`)
          .then((g) => { geradas = (g.data?.data ?? g.data).criadas as number; })
          .catch((err) => avisos.push(`as parcelas não foram geradas (${getErrorMessage(err)})`));
      }
      const base = c ? `Contrato ${salvo.numero} alterado` : `Contrato ${salvo.numero} registrado`;
      const parcelas = geradas ? `, ${geradas} ${geradas === 1 ? "parcela gerada" : "parcelas geradas"}` : "";
      aoGravar(avisos.length ? `${base}, mas ${avisos.join(" e ")}.` : `${base}${parcelas}.`);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const removerDocumento = async () => {
    if (!c) return;
    try {
      await api.delete(`/v1/juridico/honorarios/${c.id}/documento`);
      setTemDocumento(false);
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };

  type CampoTexto = Exclude<keyof typeof form, "tipoContratoId" | "enviaEmail">;
  const campo = (k: CampoTexto, rotulo: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, erroEm?: string, transformar = (v: string) => v) => (
    <div>
      <label htmlFor={`contrato-${k}`} className={labelCls}>{rotulo}</label>
      <input
        id={`contrato-${k}`}
        value={form[k]}
        onChange={(e) => set(k, transformar(e.target.value))}
        {...extra}
        {...(erroEm ? campos.props(erroEm) : {})}
        className={erroEm ? campos.cls(erroEm, inputCls) : inputCls}
      />
    </div>
  );
  const dinheiroCampo = (k: CampoTexto, rotulo: string, erroEm?: string) => campo(k, rotulo, { inputMode: "numeric", placeholder: "0,00" }, erroEm, mascaraValor);
  const dataCampo = (k: CampoTexto, rotulo: string, erroEm?: string) => campo(k, rotulo, { type: "date" }, erroEm);
  const bloco = "rounded-xl border border-gray-100 dark:border-gray-700 p-3 space-y-3";
  const select = (k: "escritorioId" | "servicoId" | "modeloBoletoId", rotulo: string, itens: { id: number; descricao: string }[]) => (
    <div>
      <label htmlFor={`contrato-${k}`} className={labelCls}>{rotulo}</label>
      <select id={`contrato-${k}`} value={form[k]} onChange={(e) => set(k, e.target.value)} className={selectCls}>
        <option value="">— Selecione —</option>
        {itens.map((x) => <option key={x.id} value={x.id}>{x.descricao || `Modelo ${x.id}`}</option>)}
      </select>
    </div>
  );

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-4xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{c ? `Alterar contrato ${c.numero}` : "Novo contrato de honorários"}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <fieldset className={bloco}>
              <legend className={`${labelCls} px-1`}>Contrato</legend>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {campo("numero", "Número do contrato", { placeholder: "Automático", maxLength: 30 })}
                <div>
                  {dataCampo("dataContrato", "Data do contrato", "dataContrato")}
                  <MensagemCampo campos={campos} nome="dataContrato" />
                </div>
                <div className="sm:col-span-2">{select("escritorioId", "Escritório", opcoes.escritorios)}</div>
                <div className="sm:col-span-2">
                  <EscolherProcesso id="contrato-processo" processo={processo} aoEscolher={escolherProcesso} mostrarPartes={false} />
                  {valores && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Trânsito em julgado: {valores.transitoJulgado ? fmtDate(valores.transitoJulgado) : "—"}
                      <span className="mx-2">·</span>Valor da causa: {dinheiro(valores.valorCausa)}
                      <span className="mx-2">·</span>Liquidação: {dinheiro(valores.valorLiquidacao)}
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <CampoBusca id="contrato-cliente" rotulo="Cliente" valor={cliente} aoEscolher={(o) => { campos.limpar("cliente"); setCliente(o); }} buscar={buscarPessoas} inputProps={campos.props("cliente")} />
                  <MensagemCampo campos={campos} nome="cliente" />
                </div>
                <div className="sm:col-span-2">
                  <SelectTabela id="contrato-tipo" rotulo="Tipo de contrato" tipo="tipos-contrato" nomeItem="tipo de contrato" valor={form.tipoContratoId} aoMudar={(v) => set("tipoContratoId", v)} />
                </div>
                <div className="sm:col-span-2">{select("servicoId", "Item de venda (para a fatura)", opcoes.servicos)}</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="contrato-objeto" className={labelCls}>Objeto do contrato</label>
                  <textarea id="contrato-objeto" rows={2} value={form.objeto} onChange={(e) => set("objeto", e.target.value)} className={textareaCls} />
                </div>
                <div>
                  <label htmlFor="contrato-observacoes" className={labelCls}>Observações</label>
                  <textarea id="contrato-observacoes" rows={2} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} className={textareaCls} />
                </div>
              </div>
            </fieldset>

            <fieldset className={bloco}>
              <legend className={`${labelCls} px-1`}>Percentual no sucesso (cobrado na liquidação)</legend>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-start">
                <div>
                  {campo("exitoPercentual", "Percentual (%)", { inputMode: "decimal", placeholder: "Ex.: 20" }, "exitoPercentual", (v) => v.replace(/[^\d,]/g, ""))}
                  <MensagemCampo campos={campos} nome="exitoPercentual" />
                </div>
                {dataCampo("exitoPrevisao", "Previsão de recebimento")}
                <p className="sm:col-span-2 text-xs text-gray-600 dark:text-gray-300 sm:pt-6" aria-live="polite">
                  {exito !== null
                    ? `Parcela de êxito: ${dinheiro(exito)} (sobre a liquidação de ${dinheiro(valores?.valorLiquidacao)}).`
                    : "A parcela de êxito é gerada quando o processo tiver o valor da liquidação."}
                </p>
              </div>
            </fieldset>

            <fieldset className={bloco}>
              <legend className={`${labelCls} px-1`}>Cobrança fixa</legend>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {dinheiroCampo("entradaValor", "Valor da entrada")}
                <div>
                  {dataCampo("entradaVencimento", "Vencimento da entrada", "entradaVencimento")}
                  <MensagemCampo campos={campos} nome="entradaVencimento" />
                </div>
                {campo("fixoQtd", "Nº de parcelas", { inputMode: "numeric", maxLength: 3 }, "fixo", (v) => v.replace(/\D/g, ""))}
                {dinheiroCampo("fixoValor", "Valor da parcela", "fixo")}
                {dataCampo("fixoPrimeiroVencimento", "1º vencimento", "fixo")}
              </div>
              <MensagemCampo campos={campos} nome="fixo" />
            </fieldset>

            <fieldset className={bloco}>
              <legend className={`${labelCls} px-1`}>Cobrança recorrente (mensal)</legend>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {campo("recorrenteDia", "Dia do vencimento", { inputMode: "numeric", maxLength: 2 }, "recorrente", (v) => v.replace(/\D/g, ""))}
                {dinheiroCampo("recorrenteValor", "Valor mensal", "recorrente")}
                {dataCampo("recorrenteDe", "Vigência de", "recorrente")}
                {dataCampo("recorrenteAte", "até (vazio = sem fim)")}
              </div>
              <MensagemCampo campos={campos} nome="recorrente" />
            </fieldset>

            <fieldset className={bloco}>
              <legend className={`${labelCls} px-1`}>Boleto e documento</legend>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div className="sm:col-span-2">{select("modeloBoletoId", "Modelo de boleto", opcoes.modelosBoleto)}</div>
                <label htmlFor="contrato-envia-email" className={`${checkLabelCls} sm:col-span-2 pb-2`}>
                  <input id="contrato-envia-email" type="checkbox" className={checkboxCls} checked={form.enviaEmail} onChange={(e) => set("enviaEmail", e.target.checked)} />
                  Enviar boletos por e-mail
                </label>
              </div>
              {!opcoes.financeiro && (
                <p className="text-xs text-gray-500 dark:text-gray-400">Sem o módulo Financeiro contratado, as parcelas ficam só registradas: não há boletos.</p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                {temDocumento && c && !arquivo && (
                  <>
                    <Botao type="button" variante="discreto" icone={<FileText size={15} />} onClick={() => abrirArquivoDaApi(`/v1/juridico/honorarios/${c.id}/documento`, c.documentoNome ?? undefined, "abrir").catch((err) => setErro(getErrorMessage(err)))}>
                      {c.documentoNome ?? "Documento"}
                    </Botao>
                    <button type="button" onClick={removerDocumento} className={iconBtnCls} title="Remover o documento" aria-label="Remover o documento"><Trash2 size={15} /></button>
                  </>
                )}
                <div className="flex-1 min-w-[16rem]">
                  <label htmlFor="contrato-documento" className={labelCls}>{temDocumento ? "Trocar o documento" : "Documento do contrato"}</label>
                  <input id="contrato-documento" type="file" accept=".pdf,.doc,.docx,.odt,.png,.jpg,.jpeg" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} className="block w-full text-sm text-gray-600 dark:text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-brand-700" />
                </div>
              </div>
            </fieldset>

            <div className="flex gap-2 rounded-xl bg-gray-50 dark:bg-gray-700/40 p-3 text-xs text-gray-600 dark:text-gray-300">
              <Info size={15} className="shrink-0 mt-0.5" />
              <p>
                <strong>Regras para gerar as parcelas:</strong> "Gerar parcelas" só acrescenta as que ainda não existem; as já geradas
                não mudam (ajuste-as na tela Parcelas). A parcela de êxito usa o valor da liquidação do processo; se ainda não houver,
                ela é gerada sozinha quando o processo receber esse valor.
              </p>
            </div>
            {(!c || c.status === "ativo") && (
              <label htmlFor="contrato-gerar" className={checkLabelCls}>
                <input id="contrato-gerar" type="checkbox" className={checkboxCls} checked={gerarAgora} onChange={(e) => setGerarAgora(e.target.checked)} />
                {jaGerou ? "Gerar as parcelas que faltam ao gravar" : "Gerar as parcelas ao gravar"}
              </label>
            )}
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(c ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
