/*
 * RPV / Precatórios: requisitórios de pagamento dos processos do escritório.
 * Contadores no topo (também filtram), filtros no endereço, lista paginada e ordenada
 * pelo servidor, baixa em lote dos marcados e, por linha: detalhes e gestão, alvará,
 * e-mail ao executor, dar baixa e excluir.
 */
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Check, FileCheck2, Landmark, Mail, Pencil, Plus, Search, Trash2, Undo2, X } from "lucide-react";
import {
  labelCls, inputCls, selectCls, searchInputCls, textareaCls, iconBtnCls, checkboxCls, formAlertCls,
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
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl } from "../../../components/juridico/processoEscolhido";
import { mensagemAviso, type ResultadoAviso } from "../../../components/juridico/aviso";
import { dados, hojeIso, mascaraValor, valorParaServidor, valorParaTela, type Paginado } from "../processos/processos";
import { dinheiro } from "../financeiro/financeiro";
import { JanelaPublicacao } from "../diarios/JanelaPublicacao";
import { JanelaRequisitorio } from "./JanelaRequisitorio";
import {
  GRUPOS, SITUACOES, TIPOS, processoDoRequisitorio,
  type DetalheRequisitorio, type GrupoRequisitorio, type Requisitorio, type SituacaoRequisitorio, type TipoRequisitorio,
} from "./requisitorios";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

/** Cor de cada contador (balão), para destacar a situação. */
const COR_GRUPO: Record<GrupoRequisitorio, { balao: string; numero: string; anel: string }> = {
  "em-aberto": { balao: "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-200", numero: "bg-brand-600 text-white", anel: "ring-brand-500" },
  disponivel: { balao: "border-green-200 bg-green-50 text-green-800 dark:border-green-500/40 dark:bg-green-500/10 dark:text-green-200", numero: "bg-green-600 text-white", anel: "ring-green-500" },
  "sem-noticias": { balao: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200", numero: "bg-amber-500 text-white", anel: "ring-amber-500" },
  baixados: { balao: "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-500/40 dark:bg-teal-500/10 dark:text-teal-200", numero: "bg-teal-600 text-white", anel: "ring-teal-500" },
  cancelados: { balao: "border-red-200 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200", numero: "bg-red-600 text-white", anel: "ring-red-500" },
  todos: { balao: "border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-600 dark:bg-gray-700/40 dark:text-gray-200", numero: "bg-gray-600 text-white", anel: "ring-gray-500" },
};

const POR_PAGINA = 25;
const BASE = "/v1/juridico/requisitorios";
const FILTROS = ["tipo", "situacao", "desde", "ate", "processoId", "busca"] as const;
const COLUNAS = 10;

/** Baixa de um requisitório (com valor levantado) ou dos marcados. */
type Baixa = { alvo: Requisitorio | number[]; data: string; valor: string; observacao: string };

export default function RequisitoriosPage() {
  const [params, setParams] = useSearchParams();
  const { processo, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [lista, setLista] = useState<Paginado<Requisitorio> | null>(null);
  const [totais, setTotais] = useState<Record<GrupoRequisitorio, number> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [marcados, setMarcados] = useState<number[]>([]);
  const [janela, setJanela] = useState<{ requisitorio: DetalheRequisitorio | null } | null>(null);
  const [alvara, setAlvara] = useState<number | null>(null);
  const [baixa, setBaixa] = useState<Baixa | null>(null);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [baixando, setBaixando] = useState(false);
  const { toast, showToast } = useToast();
  const pode = usePermission("rpv-precatorios");
  const [busca, setBusca] = useState(() => params.get("busca") ?? "");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const filtro = (k: string) => params.get(k) ?? "";
  const grupo = (filtro("grupo") || "em-aberto") as GrupoRequisitorio;
  const mudar = (valores: Record<string, string | number | null>) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      for (const [k, v] of Object.entries(valores)) { if (v === null || v === "") n.delete(k); else n.set(k, String(v)); }
      n.delete("pagina");
      return n;
    }, { replace: true });

  // A pesquisa vai ao servidor só quando a pessoa para de digitar.
  useEffect(() => {
    const termo = busca.trim();
    if (termo === filtro("busca")) return;
    const t = setTimeout(() => mudar({ busca: termo }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);
  useEffect(() => { setBusca(params.get("busca") ?? ""); }, [params]);

  // Os contadores seguem os filtros, mas não o grupo escolhido.
  const chaveFiltros = FILTROS.map((k) => filtro(k)).join("|");
  const chave = `${chaveFiltros}|${grupo}|${filtro("ordem")}|${filtro("direcao")}`;
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const f: Record<string, string> = {};
      for (const k of FILTROS) { const v = params.get(k); if (v) f[k] = v; }
      const q: Record<string, string | number> = { ...f, grupo, page: pagina, limit: POR_PAGINA };
      for (const k of ["ordem", "direcao"]) { const v = params.get(k); if (v) q[k] = v; }
      const [l, t] = await Promise.all([api.get(BASE, { params: q }), api.get(`${BASE}/totais`, { params: f })]);
      setLista(dados<Paginado<Requisitorio>>(l));
      setTotais(dados<Record<GrupoRequisitorio, number>>(t));
      setMarcados([]);
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, chave]);
  useEffect(() => { carregar(); }, [carregar]);

  const temFiltro = FILTROS.some((k) => filtro(k));
  const limpar = () => setParams((p) => {
    const n = new URLSearchParams();
    for (const k of ["grupo", "ordem", "direcao"]) { const v = p.get(k); if (v) n.set(k, v); }
    return n;
  }, { replace: true });

  // O servidor começa pela situação mais recente; clicar alterna asc/desc/padrão.
  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "asc" ? "asc" : "desc";
  const itens = lista?.data ?? [];
  const ordem: Ordenacao<Requisitorio> = {
    itens,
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

  const executar = async (id: number | null, fazer: () => Promise<unknown>, msg?: string) => {
    setOcupado(id);
    try {
      await fazer();
      if (msg) showToast("success", msg);
      carregar();
      return true;
    } catch (err) {
      showToast("error", getErrorMessage(err));
      return false;
    } finally {
      setOcupado(null);
      closeDialog();
    }
  };

  const abrir = (r: Requisitorio) =>
    api.get(`${BASE}/${r.id}`).then((x) => setJanela({ requisitorio: dados<DetalheRequisitorio>(x) })).catch((err) => showToast("error", getErrorMessage(err)));
  const excluir = (r: Requisitorio) => askConfirm({
    title: "Excluir requisitório",
    message: `Excluir o ${TIPOS[r.tipo]} do processo ${processoDoRequisitorio(r)}${r.cliente ? ` (${r.cliente})` : ""}? O histórico dele também sai da lista.`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: () => executar(r.id, () => api.delete(`${BASE}/${r.id}`), "Requisitório excluído."),
  });
  const desfazerBaixa = (r: Requisitorio) => askConfirm({
    title: "Desfazer a baixa",
    message: `Desfazer a baixa do ${TIPOS[r.tipo]} do processo ${processoDoRequisitorio(r)}? Ele volta a ficar em aberto.`,
    confirmLabel: "Desfazer", variant: "warning",
    onConfirm: () => executar(r.id, () => api.delete(`${BASE}/${r.id}/baixa`), "Baixa desfeita."),
  });
  const avisarExecutor = async (r: Requisitorio) => {
    setOcupado(r.id);
    try {
      const m = mensagemAviso(dados<ResultadoAviso>(await api.post(`${BASE}/${r.id}/email-executor`)));
      if (m) showToast(m.tipo, m.tipo === "success" ? `E-mail enviado ao executor ${r.executor}.` : m.texto);
      carregar();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setOcupado(null);
    }
  };
  const confirmarBaixa = async () => {
    if (!baixa) return;
    const lote = Array.isArray(baixa.alvo);
    const observacao = baixa.observacao.trim() || null;
    setBaixando(true);
    const ok = await executar(lote ? null : (baixa.alvo as Requisitorio).id, async () => {
      if (Array.isArray(baixa.alvo)) {
        const r = dados<{ baixados: number }>(await api.post(`${BASE}/baixa-em-lote`, { ids: baixa.alvo, data: baixa.data, observacao }));
        showToast("success", `${r.baixados} ${r.baixados === 1 ? "requisitório baixado" : "requisitórios baixados"}.`);
      } else {
        await api.post(`${BASE}/${baixa.alvo.id}/baixa`, { data: baixa.data, valorLevantado: valorParaServidor(baixa.valor), observacao });
        showToast("success", "Baixa registrada.");
      }
    });
    setBaixando(false);
    if (ok) setBaixa(null);
  };

  const abertos = itens.filter((r) => !r.dataBaixa);
  const todosMarcados = abertos.length > 0 && abertos.every((r) => marcados.includes(r.id));
  const marcar = (id: number, sim: boolean) => setMarcados((m) => (sim ? [...m, id] : m.filter((x) => x !== id)));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && (
        <JanelaRequisitorio
          requisitorio={janela.requisitorio}
          processoInicial={processo?.id ?? null}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg) => { setJanela(null); showToast("success", msg); carregar(); }}
        />
      )}
      {alvara && <JanelaPublicacao id={alvara} destaques={[]} aoFechar={() => setAlvara(null)} aoMudar={() => {}} />}
      {baixa && <JanelaBaixa baixa={baixa} mudar={setBaixa} ocupado={baixando} aoConfirmar={confirmarBaixa} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">RPV / Precatórios</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Requisitórios de pagamento dos processos do escritório</p>
        </div>
        <div className="flex gap-2">
          {pode.canEdit && (
            <Botao variante="secundario" icone={<Check size={15} />} disabled={!marcados.length}
              onClick={() => setBaixa({ alvo: marcados, data: hojeIso(), valor: "", observacao: "" })}>
              Baixar marcados{marcados.length ? ` (${marcados.length})` : ""}
            </Botao>
          )}

          {pode.canCreate && <Botao icone={<Plus size={15} />} onClick={() => setJanela({ requisitorio: null })}>Novo</Botao>}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2" role="group" aria-label="Contadores">
        {GRUPOS.map((g) => {
          const ativo = g.valor === grupo;
          return (
            <button key={g.valor} type="button" title={g.dica} aria-pressed={ativo} onClick={() => mudar({ grupo: g.valor === "em-aberto" ? null : g.valor })}
              className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left transition ${COR_GRUPO[g.valor].balao} ${ativo ? `ring-2 ${COR_GRUPO[g.valor].anel}` : "hover:brightness-95"}`}>
              <span className="text-xs font-medium">{g.rotulo}</span>
              <span className={`rounded-full px-2 py-0.5 text-sm font-semibold tabular-nums ${COR_GRUPO[g.valor].numero}`}>
                {totais ? totais[g.valor].toLocaleString("pt-BR") : "…"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <EscolherProcesso id="requisitorios-processo" processo={processo} aoEscolher={escolher} mostrarPartes={false} />
          </div>
          <div>
            <label htmlFor="requisitorios-tipo" className={labelCls}>Tipo</label>
            <select id="requisitorios-tipo" value={filtro("tipo")} onChange={(e) => mudar({ tipo: e.target.value })} className={selectCls}>
              <option value="">Todos</option>
              {(Object.entries(TIPOS) as [TipoRequisitorio, string][]).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="requisitorios-situacao" className={labelCls}>Situação</label>
            <select id="requisitorios-situacao" value={filtro("situacao")} onChange={(e) => mudar({ situacao: e.target.value })} className={selectCls}>
              <option value="">Todas</option>
              {(Object.entries(SITUACOES) as [SituacaoRequisitorio, { rotulo: string }][]).map(([v, s]) => <option key={v} value={v}>{s.rotulo}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="requisitorios-desde" className={labelCls}>Data inicial (desde)</label>
            <DateInput id="requisitorios-desde" value={filtro("desde")} onChange={(e) => mudar({ desde: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label htmlFor="requisitorios-ate" className={labelCls}>Data final (até)</label>
            <DateInput id="requisitorios-ate" value={filtro("ate")} onChange={(e) => mudar({ ate: e.target.value })} className={inputCls} />
          </div>
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" aria-label="Pesquisar requisitórios" placeholder="Pesquisar por pasta, nº do processo, cliente ou nº da requisição..."
          value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={COLUNAS} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os requisitórios" aoTentarDeNovo={carregar} />
        ) : itens.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<Landmark size={36} strokeWidth={1.5} />} titulo="Nenhum requisitório aqui" descricao='Registre um RPV ou precatório em "Novo", ou escolha outro contador acima.' />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="w-8 px-3">
                    <input type="checkbox" className={checkboxCls} aria-label="Marcar todos desta página" checked={todosMarcados} disabled={!abertos.length}
                      onChange={(e) => setMarcados(e.target.checked ? abertos.map((r) => r.id) : [])} />
                  </th>
                  <ThOrdenavel ordem={ordem} campo="pasta" className={thCls}>Processo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="tipo" className={thCls}>Tipo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="situacao" className={thCls}>Situação</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="dataSituacao" className={thCls}>Desde</ThOrdenavel>
                  <th className={thCls}>Tribunal</th>
                  <ThOrdenavel ordem={ordem} campo="executor" className={thCls}>Executor</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {itens.map((r) => {
                  const nome = `${TIPOS[r.tipo]} do processo ${processoDoRequisitorio(r)}`;
                  const s = SITUACOES[r.situacao];
                  const btn = (titulo: string, icone: React.ReactNode, onClick: () => void, desabilitado = false) => (
                    <button onClick={onClick} disabled={desabilitado || ocupado === r.id} className={`${iconBtnCls} disabled:opacity-30`} title={titulo} aria-label={`${titulo}: ${nome}`}>{icone}</button>
                  );
                  return (
                    <tr key={r.id} className={trRowCls}>
                      <td className="px-3">
                        <input type="checkbox" className={checkboxCls} aria-label={`Marcar ${nome}`} disabled={!!r.dataBaixa}
                          checked={marcados.includes(r.id)} onChange={(e) => marcar(r.id, e.target.checked)} />
                      </td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <div className="font-medium">{r.pasta ?? "—"}</div>
                        {r.numero && <div className="text-xs text-gray-500 dark:text-gray-400">{r.numero}</div>}
                      </td>
                      <td className={tdCls}>{r.cliente ?? "—"}</td>
                      <td className={tdCls}>
                        <div>{TIPOS[r.tipo]}</div>
                        {r.valor !== null && <div className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">{dinheiro(r.valor)}</div>}
                      </td>
                      <td className={tdCls}>
                        <div className="flex flex-wrap items-center gap-1">
                          {r.dataBaixa
                            ? <EtiquetaStatus status="baixado" tom="sucesso" rotulo="Baixado" />
                            : <EtiquetaStatus status={r.situacao} tom={s.tom} rotulo={s.rotulo} />}
                          {r.indicio && !r.dataBaixa && (
                            <span className="rounded-full border border-warning-300 px-1.5 text-2xs text-warning-700 dark:text-warning-300" title="Situação vinda de um indício numa publicação, ainda não conferida">Indício</span>
                          )}
                        </div>
                        {r.dataBaixa && <div className="text-xs text-gray-500 dark:text-gray-400">{r.valorLevantado !== null ? `${dinheiro(r.valorLevantado)} levantado` : `era ${s.rotulo.toLowerCase()}`}</div>}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap tabular-nums`}>{fmtDate(r.dataBaixa ?? r.dataSituacao)}</td>
                      <td className={tdCls}>{r.tribunal ?? "—"}</td>
                      <td className={tdCls}>{r.executor ?? "—"}</td>
                      <td className={tdIdCls}><IdBadge id={r.id} /></td>
                      <td className={tdAcoesCls}>
                        <div className="flex items-center justify-center gap-0.5">
                          {btn("Detalhes e gestão", <Pencil size={15} />, () => abrir(r))}
                          {btn(r.alvaraPublicacaoId ? "Abrir o alvará" : "Sem alvará publicado", <FileCheck2 size={15} />, () => setAlvara(r.alvaraPublicacaoId), !r.alvaraPublicacaoId)}
                          {pode.canEdit && btn(
                            r.executorId ? `Enviar e-mail ao executor${r.dataUltimoEmail ? ` (último em ${fmtDate(r.dataUltimoEmail.slice(0, 10))})` : ""}` : "Enviar e-mail ao executor (escolha o executor nos detalhes)",
                            <Mail size={15} />, () => avisarExecutor(r), !r.executorId,
                          )}
                          {pode.canEdit && (r.dataBaixa
                            ? btn("Desfazer a baixa", <Undo2 size={15} />, () => desfazerBaixa(r))
                            : btn("Dar baixa: valor levantado", <Check size={15} />, () => setBaixa({ alvo: r, data: hojeIso(), valor: valorParaTela(r.valor), observacao: "" })))}
                          {pode.canDelete && btn("Excluir", <Trash2 size={15} />, () => excluir(r))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {lista && <Pagination page={lista.pagination.page} totalPages={lista.pagination.totalPages} total={lista.pagination.total} pageSize={POR_PAGINA} onPageChange={setPagina} />}
          </div>
        )}
      </div>
    </div>
  );
}

/** Baixa de um requisitório (data e valor levantado) ou dos marcados (só a data). */
function JanelaBaixa({ baixa: b, mudar, ocupado, aoConfirmar }: {
  baixa: Baixa; mudar: (b: Baixa | null) => void; ocupado: boolean; aoConfirmar: () => void;
}) {
  const [erro, setErro] = useState("");
  const lote = Array.isArray(b.alvo);
  const confirmar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!b.data) { setErro("Informe a data da baixa."); return; }
    aoConfirmar();
  };
  const fechar = () => mudar(null);
  const titulo = Array.isArray(b.alvo)
    ? `Baixar ${b.alvo.length} ${b.alvo.length === 1 ? "requisitório marcado" : "requisitórios marcados"}`
    : `${TIPOS[b.alvo.tipo]} do processo ${processoDoRequisitorio(b.alvo)}${b.alvo.cliente ? ` · ${b.alvo.cliente}` : ""}`;
  return (
    <Janela aoFechar={fechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-md`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Dar baixa: valor levantado</h2>
          <button type="button" aria-label="Fechar" onClick={fechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={confirmar} noValidate>
          <div className="p-6 space-y-3">
            <p className="text-sm text-gray-700 dark:text-gray-200">{titulo}</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="baixa-data" className={labelCls}>Data da baixa</label>
                <DateInput id="baixa-data" value={b.data} onChange={(e) => mudar({ ...b, data: e.target.value })} className={inputCls} />
              </div>
              {!lote && (
                <div>
                  <label htmlFor="baixa-valor" className={labelCls}>Valor levantado</label>
                  <input id="baixa-valor" inputMode="numeric" value={b.valor} onChange={(e) => mudar({ ...b, valor: mascaraValor(e.target.value) })} className={inputCls} />
                </div>
              )}
            </div>
            <div>
              <label htmlFor="baixa-observacao" className={labelCls}>Observação</label>
              <textarea id="baixa-observacao" value={b.observacao} maxLength={500} rows={2} onChange={(e) => mudar({ ...b, observacao: e.target.value })} className={textareaCls} />
            </div>
            {lote && <p className="text-xs text-gray-500 dark:text-gray-400">Na baixa em lote o valor levantado não é informado. Para registrar o valor, dê baixa em um de cada vez.</p>}
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={fechar}>Cancelar</Botao>
            <Botao type="submit" carregando={ocupado}>Dar baixa</Botao>
          </div>
        </form>
      </div>
    </Janela>
  );
}
