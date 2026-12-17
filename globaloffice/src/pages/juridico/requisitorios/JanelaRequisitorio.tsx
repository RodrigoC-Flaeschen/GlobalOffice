/*
 * Janela "Requisitório - detalhes e gestão": cadastro e alteração de um RPV/precatório,
 * com o documento vinculado e o histórico de eventos (mudanças de situação, baixa,
 * e-mails). O robô de publicações atualiza o mesmo registro pela API.
 */
import { useEffect, useState } from "react";
import { FileText, Info, Trash2, X } from "lucide-react";
import {
  labelCls, inputCls, selectCls, textareaCls, iconBtnCls, checkLabelCls, checkboxCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { carregarProcessoEscolhido, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { abrirArquivoDaApi } from "../../../utils/arquivoProtegido";
import { buscarPessoas, hojeIso, mascaraValor, useUsuarios, valorParaServidor, valorParaTela } from "../processos/processos";
import { dinheiro } from "../financeiro/financeiro";
import { SITUACOES, TIPOS, type DetalheRequisitorio, type SituacaoRequisitorio, type TipoRequisitorio } from "./requisitorios";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const BASE = "/v1/juridico/requisitorios";

const NOMES_EVENTO: Record<string, string> = { baixa: "Baixa", "baixa-desfeita": "Baixa desfeita", email: "E-mail ao executor" };
const nomeEvento = (e: string) => SITUACOES[e as SituacaoRequisitorio]?.rotulo ?? NOMES_EVENTO[e] ?? e;

interface Props {
  /** null: novo requisitório. */
  requisitorio: DetalheRequisitorio | null;
  /** Processo já escolhido no filtro da tela (só para um novo). */
  processoInicial?: number | null;
  aoFechar: () => void;
  aoGravar: (mensagem: string) => void;
}

export function JanelaRequisitorio({ requisitorio: r, processoInicial, aoFechar, aoGravar }: Props) {
  const pode = usePermission("rpv-precatorios");
  const usuarios = useUsuarios();
  const campos = useErrosCampos();
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(null);
  const [cliente, setCliente] = useState<OpcaoBusca | null>(r?.clienteId ? { id: r.clienteId, texto: r.cliente ?? "" } : null);
  const [form, setForm] = useState({
    tipo: (r?.tipo ?? "") as TipoRequisitorio | "",
    situacao: (r?.situacao ?? "expedicao-determinada") as SituacaoRequisitorio,
    dataSituacao: r?.dataSituacao ?? hojeIso(),
    dataExpedicao: r?.dataExpedicao ?? "",
    executorId: r?.executorId ?? "",
    valor: valorParaTela(r?.valor ?? null),
    numeroRequisicao: r?.numeroRequisicao ?? "",
    observacao: r?.observacao ?? "",
    indicio: r?.indicio ?? false,
  });
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [temDocumento, setTemDocumento] = useState(!!r?.temDocumento);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const mudar = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  // Num novo, já vem o processo escolhido no filtro da tela.
  useEffect(() => {
    if (!r && processoInicial) carregarProcessoEscolhido(processoInicial).then(setProcesso).catch(() => {});
  }, [r, processoInicial]);

  // Ao trocar a situação de um requisitório existente, a data padrão passa a ser hoje.
  const mudarSituacao = (s: SituacaoRequisitorio) =>
    setForm((f) => ({ ...f, situacao: s, dataSituacao: r && s !== r.situacao ? hojeIso() : r?.dataSituacao ?? f.dataSituacao }));

  const escolherProcesso = async (id: number | null) => {
    campos.limpar("processo");
    if (!id) { setProcesso(null); return; }
    setProcesso(await carregarProcessoEscolhido(id).catch(() => null));
  };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    let ok = true;
    const marcar = (k: string, msg: string) => { campos.marcar(k, msg); ok = false; };
    campos.limparTodos();
    if (!r && !processo) marcar("processo", "Escolha o processo.");
    if (!form.tipo) marcar("tipo", "Escolha o tipo.");
    if (!form.dataSituacao) marcar("dataSituacao", "Informe desde quando vale a situação.");
    if (!ok) return;
    setGravando(true);
    setErro("");
    const corpo = {
      ...(r ? {} : { processoId: processo?.id }),
      clienteId: cliente ? Number(cliente.id) : null,
      tipo: form.tipo,
      situacao: form.situacao,
      dataSituacao: form.dataSituacao,
      dataExpedicao: form.dataExpedicao || null,
      executorId: form.executorId || null,
      valor: valorParaServidor(form.valor),
      numeroRequisicao: form.numeroRequisicao.trim() || null,
      observacao: form.observacao.trim() || null,
      indicio: form.indicio,
    };
    try {
      const resp = r ? await api.put(`${BASE}/${r.id}`, corpo) : await api.post(BASE, corpo);
      const salvo = (resp.data?.data ?? resp.data) as DetalheRequisitorio;
      let aviso = "";
      if (arquivo) {
        const fd = new FormData();
        fd.append("arquivo", arquivo);
        await api.post(`${BASE}/${salvo.id}/documento`, fd, { headers: { "Content-Type": "multipart/form-data" } })
          .catch((err) => { aviso = `, mas o documento não foi anexado (${getErrorMessage(err)})`; });
      }
      aoGravar(`Requisitório ${r ? "alterado" : "registrado"}${aviso}.`);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const removerDocumento = async () => {
    if (!r) return;
    try {
      await api.delete(`${BASE}/${r.id}/documento`);
      setTemDocumento(false);
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };

  const texto = (k: "numeroRequisicao", rotulo: string, max: number) => (
    <div>
      <label htmlFor={`requisitorio-${k}`} className={labelCls}>{rotulo}</label>
      <input id={`requisitorio-${k}`} value={form[k]} maxLength={max} onChange={(e) => mudar(k, e.target.value)} className={inputCls} />
    </div>
  );

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-3xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{r ? "Requisitório - detalhes e gestão" : "Novo requisitório"}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <p className="flex gap-2 rounded-xl bg-brand-50 dark:bg-brand-500/10 p-3 text-xs text-brand-800 dark:text-brand-200">
              <Info size={15} className="shrink-0 mt-0.5" />
              Informe o processo e o tipo. A situação pode ser ajustada depois, e o robô de publicações continua atualizando este registro.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                {r ? (
                  // O processo não muda depois de registrado: o histórico é dele.
                  <p className="text-sm text-gray-700 dark:text-gray-200">
                    <span className={labelCls}>Processo</span>
                    {[r.pasta, r.numero].filter(Boolean).join(" · ") || `#${r.processoId}`}
                    {r.tribunal && <span className="text-gray-500 dark:text-gray-400"> · {r.tribunal}</span>}
                  </p>
                ) : (
                  <>
                    <EscolherProcesso id="requisitorio-processo" processo={processo} aoEscolher={escolherProcesso} />
                    <MensagemCampo campos={campos} nome="processo" />
                  </>
                )}
              </div>
              <div>
                <label htmlFor="requisitorio-tipo" className={labelCls}>Tipo</label>
                <select id="requisitorio-tipo" value={form.tipo} onChange={(e) => { campos.limpar("tipo"); mudar("tipo", e.target.value as TipoRequisitorio); }} {...campos.props("tipo")} className={campos.cls("tipo", selectCls)}>
                  <option value="">Escolha...</option>
                  {(Object.entries(TIPOS) as [TipoRequisitorio, string][]).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
                <MensagemCampo campos={campos} nome="tipo" />
              </div>
              <div>
                <CampoBusca id="requisitorio-cliente" rotulo="Cliente" valor={cliente} aoEscolher={setCliente} buscar={buscarPessoas} placeholder="Em branco: o cliente principal do processo" />
              </div>
              <div>
                <label htmlFor="requisitorio-situacao" className={labelCls}>{r ? "Situação" : "Situação inicial"}</label>
                <select id="requisitorio-situacao" value={form.situacao} onChange={(e) => mudarSituacao(e.target.value as SituacaoRequisitorio)} className={selectCls}>
                  {(Object.entries(SITUACOES) as [SituacaoRequisitorio, { rotulo: string }][]).map(([v, s]) => <option key={v} value={v}>{s.rotulo}</option>)}
                </select>
              </div>
              {/* Num novo, a situação vale desde hoje e a expedição fica para depois. */}
              {r && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="requisitorio-dataSituacao" className={labelCls}>Desde</label>
                  <DateInput id="requisitorio-dataSituacao" value={form.dataSituacao} onChange={(e) => { campos.limpar("dataSituacao"); mudar("dataSituacao", e.target.value); }} {...campos.props("dataSituacao")} className={campos.cls("dataSituacao", inputCls)} />
                  <MensagemCampo campos={campos} nome="dataSituacao" />
                </div>
                <div>
                  <label htmlFor="requisitorio-dataExpedicao" className={labelCls}>Expedição</label>
                  <DateInput id="requisitorio-dataExpedicao" value={form.dataExpedicao} onChange={(e) => mudar("dataExpedicao", e.target.value)} className={inputCls} />
                </div>
              </div>
              )}
              <div>
                <label htmlFor="requisitorio-executor" className={labelCls}>Executor (quem vai levantar o valor)</label>
                <select id="requisitorio-executor" value={form.executorId} onChange={(e) => mudar("executorId", e.target.value)} className={selectCls}>
                  <option value="">Ninguém</option>
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  {r?.executorId && !usuarios.some((u) => u.id === r.executorId) && <option value={r.executorId}>{r.executor}</option>}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="requisitorio-valor" className={labelCls}>Valor (R$)</label>
                  <input id="requisitorio-valor" inputMode="numeric" value={form.valor} onChange={(e) => mudar("valor", mascaraValor(e.target.value))} className={inputCls} />
                </div>
                {texto("numeroRequisicao", "Nº da requisição", 60)}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="requisitorio-observacao" className={labelCls}>Observação</label>
                <textarea id="requisitorio-observacao" value={form.observacao} maxLength={2000} onChange={(e) => mudar("observacao", e.target.value)} className={textareaCls} rows={2} />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-end gap-4">
                {r && temDocumento ? (
                  <div className="flex items-center gap-1">
                    <Botao type="button" variante="discreto" icone={<FileText size={15} />} onClick={() => abrirArquivoDaApi(`${BASE}/${r.id}/documento`, r.documentoNome ?? undefined, "abrir").catch((err) => setErro(getErrorMessage(err)))}>
                      {r.documentoNome ?? "Documento"}
                    </Botao>
                    <button type="button" onClick={removerDocumento} className={iconBtnCls} title="Remover o documento" aria-label="Remover o documento"><Trash2 size={15} /></button>
                  </div>
                ) : null}
                <div className="flex-1 min-w-[16rem]">
                  <label htmlFor="requisitorio-documento" className={labelCls}>{temDocumento ? "Trocar o documento vinculado" : "Documento vinculado"}</label>
                  <input id="requisitorio-documento" type="file" accept=".pdf,.doc,.docx,.odt,.png,.jpg,.jpeg" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} className="block w-full text-sm text-gray-600 dark:text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-brand-700" />
                </div>
                {(r?.indicio || form.indicio) && (
                  <label className={checkLabelCls} title="A situação veio de um indício numa publicação e ainda não foi conferida">
                    <input type="checkbox" className={checkboxCls} checked={form.indicio} onChange={(e) => mudar("indicio", e.target.checked)} />
                    Situação por indício (não conferida)
                  </label>
                )}
              </div>
            </div>

            {r?.dataBaixa && (
              <p className="rounded-xl bg-success-50 dark:bg-success-500/10 p-3 text-sm text-success-800 dark:text-success-200">
                Baixado em {fmtDate(r.dataBaixa)}{r.valorLevantado !== null && <>, valor levantado {dinheiro(r.valorLevantado)}</>}
                {r.baixaPor && <> por {r.baixaPor}</>}{r.observacaoBaixa && <>. {r.observacaoBaixa}</>}
              </p>
            )}

            {r && r.eventos.length > 0 && (
              <section aria-label="Histórico do requisitório">
                <h3 className={`${labelCls} mb-1`}>Histórico</h3>
                <ul className="max-h-48 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700 rounded-xl border border-gray-100 dark:border-gray-700 text-sm">
                  {r.eventos.map((e) => (
                    <li key={e.id} className="flex flex-wrap gap-x-3 px-3 py-1.5">
                      <span className="tabular-nums text-gray-500 dark:text-gray-400">{fmtDate(e.data)}</span>
                      <span className="font-medium text-gray-800 dark:text-gray-100">{nomeEvento(e.evento)}</span>
                      {e.descricao && <span className="text-gray-600 dark:text-gray-300">{e.descricao}</span>}
                      <span className="ml-auto text-xs text-gray-400">{e.fonte === "manual" ? e.usuario ?? "" : `pelo ${e.fonte}`}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Fechar</Botao>
            {(r ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
