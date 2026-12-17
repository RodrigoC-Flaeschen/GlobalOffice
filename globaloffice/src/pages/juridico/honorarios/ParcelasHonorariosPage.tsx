/*
 * Parcelas dos contratos de honorários, uma linha por parcela. Duas telas do menu:
 *   - Consulta Cont. Honorários: todos os filtros, ver o contrato e Imprimir;
 *   - Parcelas Cont. Honorários: editar valor/vencimento, excluir, gerar boleto,
 *     quitar e estornar.
 * Filtros no endereço; lista paginada e ordenada pelo servidor (vencimento).
 */
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Barcode, Check, Eye, ListChecks, Pencil, Printer, Trash2, Undo2, X } from "lucide-react";
import {
  labelCls, inputCls, selectCls, iconBtnCls, radioCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import type { Ordenacao } from "../../../hooks/useOrdenacao";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { CampoBusca } from "../../../components/juridico/CampoBusca";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl } from "../../../components/juridico/processoEscolhido";
import { buscarPessoas, dados, hojeIso, mascaraValor, valorParaServidor, valorParaTela, type Paginado } from "../processos/processos";
import { dinheiro } from "../financeiro/financeiro";
import {
  STATUS_CONTRATO, TIPOS_PARCELA, processoDaLinha, statusContrato, useOpcoesHonorarios,
  type ContratoHonorarios, type ParcelaHonorarios, type TipoParcela,
} from "./honorarios";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const POR_PAGINA = 25;
const BASE = "/v1/juridico/honorarios";
const FILTROS_PARCELAS = ["clienteId", "processoId", "contratoId", "situacao"] as const;
const FILTROS_CONSULTA = [...FILTROS_PARCELAS, "tipoContratoId", "tipo", "contratoDe", "contratoAte", "vencimentoDe", "vencimentoAte", "statusContrato"] as const;
const SITUACOES = [["", "Todas"], ["quitadas", "Quitadas"], ["atrasadas", "Atrasadas"], ["em-dia", "Em dia"]] as const;

type Pagina = Paginado<ParcelaHonorarios> & { totais: { valor: number; recebido: number } };
type Edicao = { parcela: ParcelaHonorarios; modo: "editar" | "quitar"; data: string; valor: string };

export default function ParcelasHonorariosPage({ modo }: { modo: "consulta" | "parcelas" }) {
  const consulta = modo === "consulta";
  const filtros: readonly string[] = consulta ? FILTROS_CONSULTA : FILTROS_PARCELAS;
  const [params, setParams] = useSearchParams();
  const { processo, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [lista, setLista] = useState<Pagina | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [detalhe, setDetalhe] = useState<ContratoHonorarios | null>(null);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const opcoes = useOpcoesHonorarios();
  const { toast, showToast } = useToast();
  const pode = usePermission(["contratos-honor-parcelas", "contratos-honor-cadastro"]);
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const filtro = (k: string) => params.get(k) ?? "";
  const mudar = (valores: Record<string, string | number | null>) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      for (const [k, v] of Object.entries(valores)) { if (v === null || v === "") n.delete(k); else n.set(k, String(v)); }
      n.delete("pagina");
      return n;
    }, { replace: true });

  const chave = filtros.map((k) => filtro(k)).join("|") + `|${filtro("ordem")}|${filtro("direcao")}`;
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const q: Record<string, string | number> = { page: pagina, limit: POR_PAGINA };
      for (const k of [...filtros, "ordem", "direcao"]) { const v = params.get(k); if (v) q[k] = v; }
      setLista(dados<Pagina>(await api.get(`${BASE}/parcelas`, { params: q })));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, chave]);
  useEffect(() => { carregar(); }, [carregar]);

  const temFiltro = filtros.some((k) => filtro(k));
  const limpar = () => {
    setParams((p) => {
      const n = new URLSearchParams();
      for (const k of ["ordem", "direcao"]) { const v = p.get(k); if (v) n.set(k, v); }
      return n;
    }, { replace: true });
  };

  // O servidor começa pelo vencimento mais antigo; clicar alterna asc/desc/padrão.
  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "desc" ? "desc" : "asc";
  const parcelas = lista?.data ?? [];
  const ordem: Ordenacao<ParcelaHonorarios> = {
    itens: parcelas,
    coluna: coluna || null,
    direcao: coluna ? direcao : "asc",
    alternar: (c) => setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete("pagina");
      if (coluna !== c) { n.set("ordem", c); n.set("direcao", "asc"); }
      else if (direcao === "asc") n.set("direcao", "desc");
      else { n.delete("ordem"); n.delete("direcao"); }
      return n;
    }, { replace: true }),
  };

  const nome = (p: ParcelaHonorarios) => `${p.numeroParcela} do contrato ${p.numero}`;
  const acao = async (p: ParcelaHonorarios, fazer: () => Promise<unknown>, msg: string) => {
    setOcupado(p.id);
    try {
      await fazer();
      showToast("success", msg);
      setEdicao(null);
      carregar();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setOcupado(null);
      closeDialog();
    }
  };
  const excluir = (p: ParcelaHonorarios) => askConfirm({
    title: "Excluir parcela",
    message: `Excluir a parcela ${nome(p)} (${fmtDate(p.vencimento)}, ${dinheiro(p.valor)})? Ela sai também do Financeiro${p.temBoleto ? ", com o boleto" : ""}, e "Gerar parcelas" não a recria.`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: () => acao(p, () => api.delete(`${BASE}/parcelas/${p.id}`), "Parcela excluída."),
  });
  const estornar = (p: ParcelaHonorarios) => askConfirm({
    title: "Estornar pagamento",
    message: `Estornar o pagamento da parcela ${nome(p)}? Ela volta a ficar em aberto.`,
    confirmLabel: "Estornar", variant: "warning",
    onConfirm: () => acao(p, () => api.delete(`${BASE}/parcelas/${p.id}/pagamento`), "Pagamento estornado."),
  });
  const verContrato = (p: ParcelaHonorarios) =>
    api.get(`${BASE}/${p.contratoId}`).then((r) => setDetalhe(dados<ContratoHonorarios>(r))).catch((err) => showToast("error", getErrorMessage(err)));
  const confirmarEdicao = () => {
    if (!edicao) return;
    const valor = valorParaServidor(edicao.valor);
    const p = edicao.parcela;
    if (edicao.modo === "editar")
      return acao(p, () => api.put(`${BASE}/parcelas/${p.id}`, { vencimento: edicao.data, valor }), "Parcela alterada.");
    return acao(p, () => api.post(`${BASE}/parcelas/${p.id}/pagamento`, { dataRecebimento: edicao.data, valorRecebido: valor }), "Parcela quitada.");
  };

  const data = (k: string, rotulo: string) => (
    <div>
      <label htmlFor={`parcelas-${k}`} className={labelCls}>{rotulo}</label>
      <DateInput id={`parcelas-${k}`} value={filtro(k)} onChange={(e) => mudar({ [k]: e.target.value })} className={inputCls} />
    </div>
  );
  const clienteEscolhido = filtro("clienteId") ? { id: Number(filtro("clienteId")), texto: filtro("cliente") } : null;
  const colunas = consulta ? 11 : 10;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {edicao && <JanelaEdicao edicao={edicao} mudar={setEdicao} ocupado={ocupado === edicao.parcela.id} aoConfirmar={confirmarEdicao} />}
      {detalhe && <DetalheContrato contrato={detalhe} aoFechar={() => setDetalhe(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{consulta ? "Consulta Contratos de Honorários" : "Parcelas dos Contratos de Honorários"}</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "parcela" : "parcelas"}</p>}
        </div>
        <div className="flex gap-2 print:hidden">
          {consulta && <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>}
          <Link to="/juridico/contratos-honorarios/cadastro" className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"><ListChecks size={15} />Contratos</Link>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3 print:hidden">
        <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Situação das parcelas</legend>
          {SITUACOES.map(([v, r]) => (
            <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="parcelas-situacao" className={radioCls} checked={filtro("situacao") === v} onChange={() => mudar({ situacao: v })} />
              {r}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <CampoBusca id="parcelas-cliente" rotulo="Cliente" valor={clienteEscolhido} buscar={buscarPessoas}
              aoEscolher={(o) => mudar({ clienteId: o ? Number(o.id) : null, cliente: o?.texto ?? null })} />
          </div>
          <div className="sm:col-span-2">
            <EscolherProcesso id="parcelas-processo" processo={processo} aoEscolher={escolher} mostrarPartes={false} />
          </div>
          {consulta && (
            <>
              <div className="sm:col-span-2">
                <SelectTabela id="parcelas-tipo-contrato" rotulo="Tipo de contrato" tipo="tipos-contrato" nomeItem="tipo de contrato" valor={filtro("tipoContratoId") ? Number(filtro("tipoContratoId")) : null} aoMudar={(v) => mudar({ tipoContratoId: v })} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="parcelas-tipo" className={labelCls}>Tipo de parcela</label>
                <select id="parcelas-tipo" value={filtro("tipo")} onChange={(e) => mudar({ tipo: e.target.value })} className={selectCls}>
                  <option value="">Todos</option>
                  {(Object.entries(TIPOS_PARCELA) as [TipoParcela, string][]).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </select>
              </div>
              {data("contratoDe", "Contrato de")}
              {data("contratoAte", "até")}
              {data("vencimentoDe", "Vencimento de")}
              {data("vencimentoAte", "até")}
              <div className="sm:col-span-2">
                <label htmlFor="parcelas-status-contrato" className={labelCls}>Situação do contrato</label>
                <select id="parcelas-status-contrato" value={filtro("statusContrato")} onChange={(e) => mudar({ statusContrato: e.target.value })} className={selectCls}>
                  <option value="">Todos</option>
                  {STATUS_CONTRATO.map((s) => <option key={s.valor} value={s.valor}>{s.plural}</option>)}
                </select>
              </div>
            </>
          )}
        </div>
        {filtro("contratoId") && (
          <p className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
            Só o contrato <strong>{filtro("contrato") || `#${filtro("contratoId")}`}</strong>
            <button onClick={() => mudar({ contratoId: null, contrato: null })} className={iconBtnCls} aria-label="Mostrar todos os contratos" title="Mostrar todos os contratos"><X size={14} /></button>
          </p>
        )}
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={colunas} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="as parcelas" aoTentarDeNovo={carregar} />
        ) : parcelas.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<ListChecks size={36} strokeWidth={1.5} />} titulo="Nenhuma parcela gerada" descricao='Gere as parcelas no cadastro de contratos de honorários.' />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="numero" className={thCls}>Contrato</ThOrdenavel>
                  {consulta && <th className={`${thCls} text-right`}>Valor do contrato</th>}
                  <ThOrdenavel ordem={ordem} campo="processo" className={thCls}>Processo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="tipo" className={thCls}>Tipo de parcela</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="vencimento" className={thCls}>Vencimento</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="valor" className={`${thCls} text-right`}>Valor</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="dataRecebimento" className={`${thCls} text-right`}>Recebido</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {parcelas.map((p) => {
                  const ativo = p.statusContrato === "ativo";
                  const btn = (titulo: string, icone: React.ReactNode, onClick: () => void, desabilitado = false) => (
                    <button onClick={onClick} disabled={desabilitado || ocupado === p.id} className={`${iconBtnCls} disabled:opacity-30`} title={titulo} aria-label={`${titulo}: parcela ${nome(p)}`}>{icone}</button>
                  );
                  return (
                    <tr key={p.id} className={trRowCls}>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <div className="font-medium">{p.numero}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {fmtDate(p.dataContrato)}
                          {!ativo && <> · <EtiquetaStatus status={p.statusContrato} tom={statusContrato(p.statusContrato).tom} rotulo={statusContrato(p.statusContrato).rotulo} /></>}
                        </div>
                      </td>
                      {consulta && <td className={`${tdCls} text-right tabular-nums whitespace-nowrap`}>{dinheiro(p.valorContrato)}</td>}
                      <td className={`${tdCls} whitespace-nowrap`}>{processoDaLinha(p) ?? "—"}</td>
                      <td className={tdCls}>{p.cliente}</td>
                      <td className={tdCls}>
                        <div>{TIPOS_PARCELA[p.tipo]}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">parcela {p.numeroParcela}</div>
                      </td>
                      <td className={`${tdCls} whitespace-nowrap ${p.atrasada ? "text-red-600 dark:text-red-400 font-medium" : ""}`}>{fmtDate(p.vencimento)}{p.atrasada && " (atrasada)"}</td>
                      <td className={`${tdCls} text-right tabular-nums whitespace-nowrap`}>{dinheiro(p.valor)}</td>
                      <td className={`${tdCls} text-right tabular-nums whitespace-nowrap`}>
                        {p.paga ? <><div>{dinheiro(p.valorRecebido)}</div><div className="text-xs text-gray-500 dark:text-gray-400">em {fmtDate(p.dataRecebimento)}</div></> : "—"}
                      </td>
                      <td className={tdIdCls}><IdBadge id={p.id} /></td>
                      <td className={`${tdAcoesCls} print:hidden`}>
                        <div className="flex items-center justify-center gap-0.5">
                          {consulta ? (
                            btn("Ver contrato", <Eye size={15} />, () => verContrato(p))
                          ) : pode.canEdit && (

                            <>
                              {btn("Editar parcela", <Pencil size={15} />, () => setEdicao({ parcela: p, modo: "editar", data: p.vencimento, valor: valorParaTela(p.valor) }), p.paga)}
                              {btn("Excluir parcela", <Trash2 size={15} />, () => excluir(p), p.paga)}
                              {btn(
                                !opcoes.financeiro ? "Gerar boleto (exige o módulo Financeiro)" : p.temBoleto ? "Boleto já gerado" : "Gerar boleto",
                                <Barcode size={15} />,
                                () => acao(p, () => api.post(`${BASE}/parcelas/${p.id}/boleto`), "Boleto gerado."),
                                !opcoes.financeiro || p.temBoleto || p.paga || !ativo,
                              )}
                              {p.paga
                                ? btn("Estornar pagamento", <Undo2 size={15} />, () => estornar(p))
                                : btn("Quitar parcela", <Check size={15} />, () => setEdicao({ parcela: p, modo: "quitar", data: hojeIso(), valor: valorParaTela(p.valor) }))}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {lista && (
                <tfoot className="bg-gray-50 dark:bg-gray-700/50 text-sm font-medium" aria-label="Totais das parcelas">
                  <tr>
                    <td className={tdCls} colSpan={consulta ? 6 : 5}>Total do filtro ({lista.pagination.total} {lista.pagination.total === 1 ? "parcela" : "parcelas"})</td>
                    <td className={`${tdCls} text-right tabular-nums whitespace-nowrap`}>{dinheiro(lista.totais.valor)}</td>
                    <td className={`${tdCls} text-right tabular-nums whitespace-nowrap`}>{dinheiro(lista.totais.recebido)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
            {lista && <Pagination page={lista.pagination.page} totalPages={lista.pagination.totalPages} total={lista.pagination.total} pageSize={POR_PAGINA} onPageChange={setPagina} />}
          </div>
        )}
      </div>
    </div>
  );
}

/** Edição (valor e vencimento) ou quitação (data e valor recebido) de uma parcela. */
function JanelaEdicao({ edicao: e, mudar, ocupado, aoConfirmar }: {
  edicao: Edicao; mudar: (e: Edicao | null) => void; ocupado: boolean; aoConfirmar: () => void;
}) {
  const [erro, setErro] = useState("");
  const editar = e.modo === "editar";
  const confirmar = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!e.data || !valorParaServidor(e.valor)) { setErro(editar ? "Informe o vencimento e o valor." : "Informe a data e o valor recebido."); return; }
    aoConfirmar();
  };
  const fechar = () => mudar(null);
  return (
    <Janela aoFechar={fechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-md`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{editar ? "Edição da parcela" : "Quitação da parcela"}</h2>
          <button type="button" aria-label="Fechar" onClick={fechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={confirmar} noValidate>
          <div className="p-6 space-y-3">
            <p className="text-sm text-gray-700 dark:text-gray-200">
              Contrato {e.parcela.numero} · {TIPOS_PARCELA[e.parcela.tipo]} · parcela {e.parcela.numeroParcela}
              {!editar && <> · vencimento {fmtDate(e.parcela.vencimento)}</>}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="parcela-data" className={labelCls}>{editar ? "Vencimento" : "Data do recebimento"}</label>
                <DateInput id="parcela-data" value={e.data} onChange={(x) => mudar({ ...e, data: x.target.value })} className={inputCls} />
              </div>
              <div>
                <label htmlFor="parcela-valor" className={labelCls}>{editar ? "Valor" : "Valor recebido"}</label>
                <input id="parcela-valor" inputMode="numeric" value={e.valor} onChange={(x) => mudar({ ...e, valor: mascaraValor(x.target.value) })} className={inputCls} />
              </div>
            </div>
            {editar && e.parcela.temBoleto && <p className="text-xs text-gray-500 dark:text-gray-400">O boleto desta parcela também será ajustado.</p>}
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={fechar}>Cancelar</Botao>
            <Botao type="submit" carregando={ocupado}>{editar ? "Gravar" : "Quitar parcela"}</Botao>
          </div>
        </form>
      </div>
    </Janela>
  );
}

/** Informações do contrato, só para leitura (Consulta). */
function DetalheContrato({ contrato: c, aoFechar }: { contrato: ContratoHonorarios; aoFechar: () => void }) {
  const cobranca = [
    c.exitoPercentual ? `Percentual no sucesso: ${String(c.exitoPercentual).replace(".", ",")}%` : null,
    c.entradaValor ? `Entrada: ${dinheiro(c.entradaValor)} em ${fmtDate(c.entradaVencimento)}` : null,
    c.fixoQtd ? `Cobrança fixa: ${c.fixoQtd} × ${dinheiro(c.fixoValor)} a partir de ${fmtDate(c.fixoPrimeiroVencimento)}` : null,
    c.recorrenteValor ? `Recorrente: ${dinheiro(c.recorrenteValor)} todo dia ${c.recorrenteDia}, de ${fmtDate(c.recorrenteDe)}${c.recorrenteAte ? ` até ${fmtDate(c.recorrenteAte)}` : " sem fim"}` : null,
  ].filter(Boolean).join("\n");
  const linhas: [string, string | null][] = [
    ["Número", c.numero],
    ["Data do contrato", fmtDate(c.dataContrato)],
    ["Situação", statusContrato(c.status).rotulo],
    ["Cliente", c.cliente],
    ["Processo", processoDaLinha(c)],
    ["Tipo de contrato", c.tipoContrato],
    ["Objeto", c.objeto ?? null],
    ["Opções de cobrança", cobranca || null],
    ["Valor", dinheiro(c.valor)],
    ["Parcelas", (c.parcelas ?? []).map((p) => `${p.numeroParcela}. ${TIPOS_PARCELA[p.tipo]} · ${fmtDate(p.vencimento)} · ${dinheiro(p.valor)}${p.paga ? ` · recebido em ${fmtDate(p.dataRecebimento)}` : ""}`).join("\n") || null],
    ["Observações", c.observacoes ?? null],
  ];
  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-2xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Informações do contrato {c.numero}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <dl className="p-6 grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1.5 text-sm">
          {linhas.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-gray-500 dark:text-gray-400">{k}</dt>
              <dd className="text-gray-800 dark:text-gray-100 whitespace-pre-wrap">{v || "—"}</dd>
            </div>
          ))}
        </dl>
        <div className={modalFooterCls}>
          <Botao type="button" variante="secundario" onClick={aoFechar}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}
