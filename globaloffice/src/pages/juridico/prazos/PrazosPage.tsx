/*
 * Prazos judiciais. Duas telas do menu usam este componente:
 *   - Cadastro de Prazos: Novo, editar, cumprir/reabrir, enviar por e-mail e excluir;
 *   - Consulta Prazos Judiciais: os mesmos filtros (com "Em dia") e Imprimir.
 * Filtros no endereço; lista paginada e ordenada pelo servidor (prazo fatal primeiro).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AlarmClock, CheckCircle2, Mail, Pencil, Plus, Printer, RotateCcw, Search, Trash2, X } from "lucide-react";
import {
  labelCls, selectCls, inputCls, textareaCls, iconBtnCls, searchInputCls, radioCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, UF_ESTADOS, fmtDate,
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
import { NumeroProcesso } from "../../../components/juridico/NumeroProcesso";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl } from "../../../components/juridico/processoEscolhido";
import { JanelaAviso } from "../../../components/juridico/AvisoEmail";
import { mensagemAviso, type ResultadoAviso } from "../../../components/juridico/aviso";
import { dados, hojeIso, useUsuarios, type Paginado } from "../processos/processos";
import { cn } from "../../../utils";
import { JanelaPrazo } from "./JanelaPrazo";
import { hexCorPrazo, situacaoPrazo, type Prazo } from "./prazos";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const POR_PAGINA = 25;
const FILTROS = ["processoId", "de", "ate", "uf", "executorId", "compromissoId", "situacao"] as const;

export default function PrazosPage({ modo }: { modo: "cadastro" | "consulta" }) {
  const consulta = modo === "consulta";
  const [params, setParams] = useSearchParams();
  const { processo, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<Prazo> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ prazo: Prazo | null } | null>(null);
  const [cumprir, setCumprir] = useState<Prazo | null>(null);
  const [enviar, setEnviar] = useState<Prazo | null>(null);
  const usuarios = useUsuarios();
  const { toast, showToast } = useToast();
  const pode = usePermission("prazos-cadastro");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const filtro = (k: string) => params.get(k) ?? "";
  const mudar = (k: string, v: string | number | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (v === null || v === "") n.delete(k); else n.set(k, String(v));
      n.delete("pagina");
      return n;
    }, { replace: true });

  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(busca.trim()), 300);
    return () => clearTimeout(t);
  }, [busca]);
  const buscaAntes = useRef(buscaAplicada);
  useEffect(() => {
    if (buscaAntes.current === buscaAplicada) return;
    buscaAntes.current = buscaAplicada;
    setPagina(1);
  }, [buscaAplicada, setPagina]);

  const chave = FILTROS.map((k) => filtro(k)).join("|") + `|${filtro("ordem")}|${filtro("direcao")}`;
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const q: Record<string, string | number> = { page: pagina, limit: POR_PAGINA };
      for (const k of [...FILTROS, "ordem", "direcao"]) { const v = params.get(k); if (v) q[k] = v; }
      if (buscaAplicada) q.busca = buscaAplicada;
      setLista(dados<Paginado<Prazo>>(await api.get("/v1/juridico/prazos", { params: q })));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, buscaAplicada, chave]);
  useEffect(() => { carregar(); }, [carregar]);

  const temFiltro = FILTROS.some((k) => filtro(k)) || Boolean(buscaAplicada);
  const limpar = () => {
    setParams((p) => {
      const n = new URLSearchParams();
      for (const k of ["ordem", "direcao"]) { const v = p.get(k); if (v) n.set(k, v); }
      return n;
    }, { replace: true });
  };

  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "desc" ? "desc" : "asc";
  const prazos = lista?.data ?? [];
  const ordem: Ordenacao<Prazo> = {
    itens: prazos,
    coluna: coluna || null,
    direcao,
    alternar: (c) => setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete("pagina");
      if (coluna !== c) { n.set("ordem", c); n.delete("direcao"); }
      else if (direcao === "asc") n.set("direcao", "desc");
      else { n.delete("ordem"); n.delete("direcao"); }
      return n;
    }, { replace: true }),
  };

  const avisou = (r?: ResultadoAviso) => {
    const m = mensagemAviso(r);
    if (m) setTimeout(() => showToast(m.tipo, m.texto), 1500);
  };
  const nome = (p: Prazo) => `de ${fmtDate(p.prazoFatal)} do processo ${p.pasta || p.numero || p.processoId}`;
  const acao = (msgOk: string, fazer: () => Promise<unknown>) => async () => {
    try {
      await fazer();
      showToast("success", msgOk);
      carregar();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      closeDialog();
    }
  };
  const excluir = (p: Prazo) => askConfirm({
    title: "Excluir prazo", message: `Excluir o prazo ${nome(p)}?`, confirmLabel: "Excluir", variant: "danger",
    onConfirm: acao("Prazo excluído.", () => api.delete(`/v1/juridico/prazos/${p.id}`)),
  });
  const reabrir = (p: Prazo) => askConfirm({
    title: "Reabrir prazo", message: `Voltar o prazo ${nome(p)} para em aberto?`, confirmLabel: "Reabrir",
    onConfirm: acao("Prazo reaberto.", () => api.patch(`/v1/juridico/prazos/${p.id}/cumprimento`, { cumprido: false })),
  });

  const situacoes: [string, string][] = consulta
    ? [["", "Em aberto"], ["atrasados", "Em atraso"], ["em-dia", "Em dia"], ["cumpridos", "Cumpridos"], ["todos", "Todos"]]
    : [["", "Em aberto"], ["atrasados", "Em atraso"], ["cumpridos", "Cumpridos"], ["todos", "Todos"]];

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && (
        <JanelaPrazo
          processo={processo}
          prazo={janela.prazo}
          usuarios={usuarios}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg, aviso) => { setJanela(null); showToast("success", msg); avisou(aviso); carregar(); }}
        />
      )}
      {cumprir && (
        <JanelaCumprimento prazo={cumprir} aoFechar={() => setCumprir(null)} aoGravar={() => { setCumprir(null); showToast("success", "Prazo cumprido."); carregar(); }} />
      )}
      {enviar && (
        <JanelaAviso
          titulo={`Enviar prazo de ${fmtDate(enviar.prazoFatal)} por e-mail`}
          url={`/v1/juridico/prazos/${enviar.id}/aviso`}
          extras={["executor"]}
          aoFechar={() => setEnviar(null)}
          aoEnviar={(r) => { setEnviar(null); const m = mensagemAviso(r); if (m) showToast(m.tipo, m.texto); }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{consulta ? "Consulta Prazos Judiciais" : "Cadastro de Prazos"}</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "prazo" : "prazos"}</p>}
        </div>
        <div className="flex gap-2 print:hidden">
          {consulta && <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>}
          {!consulta && pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ prazo: null })}>Novo</Botao>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3 print:hidden">
        <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Situação</legend>
          {situacoes.map(([v, r]) => (
            <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="prazos-situacao" className={radioCls} checked={filtro("situacao") === v} onChange={() => mudar("situacao", v)} />
              {r}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <EscolherProcesso id="prazos-processo" processo={processo} aoEscolher={escolher} mostrarPartes={false} />
          </div>
          <div>
            <label htmlFor="prazos-de" className={labelCls}>Prazo fatal de</label>
            <DateInput id="prazos-de" value={filtro("de")} onChange={(e) => mudar("de", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="prazos-ate" className={labelCls}>até</label>
            <DateInput id="prazos-ate" value={filtro("ate")} onChange={(e) => mudar("ate", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="prazos-executor" className={labelCls}>Executor</label>
            <select id="prazos-executor" value={filtro("executorId")} onChange={(e) => mudar("executorId", e.target.value)} className={selectCls}>
              <option value="">Todos</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="prazos-uf" className={labelCls}>UF</label>
            <select id="prazos-uf" value={filtro("uf")} onChange={(e) => mudar("uf", e.target.value)} className={selectCls}>
              <option value="">Todas</option>
              {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <SelectTabela id="prazos-compromisso" rotulo="Compromisso" tipo="compromissos-prazos" nomeItem="compromisso" valor={filtro("compromissoId") ? Number(filtro("compromissoId")) : null} aoMudar={(v) => mudar("compromissoId", v)} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input type="text" aria-label="Pesquisar prazos" placeholder="Pesquisar por pasta, número, partes, compromisso ou detalhamento..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
          {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os prazos" aoTentarDeNovo={carregar} />
        ) : prazos.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<AlarmClock size={36} strokeWidth={1.5} />} titulo="Nenhum prazo em aberto" acao={consulta ? undefined : { rotulo: "Cadastrar prazo", aoClicar: () => setJanela({ prazo: null }) }} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="prazoFatal" className={thCls}>Prazo fatal</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="prazoDesejado" className={thCls}>Prazo desejado</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="pasta" className={thCls}>Processo</ThOrdenavel>
                  <th className={thCls}>Partes</th>
                  <ThOrdenavel ordem={ordem} campo="compromisso" className={thCls}>Compromisso</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="executor" className={thCls}>Executor</ThOrdenavel>
                  <th className={thCls}>Situação</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {prazos.map((p) => {
                  const s = situacaoPrazo(p);
                  const cor = hexCorPrazo(p.cor);
                  return (
                    <tr key={p.id} className={trRowCls} style={cor ? { boxShadow: `inset 4px 0 0 ${cor}` } : undefined}>
                      <td className={`${tdCls} whitespace-nowrap font-medium ${p.atrasado ? "text-red-600 dark:text-red-400" : "text-gray-800 dark:text-white"}`}>
                        {fmtDate(p.prazoFatal)}{p.horarioFatal ? ` ${p.horarioFatal}` : ""}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap`}>{p.prazoDesejado ? `${fmtDate(p.prazoDesejado)}${p.horarioDesejado ? ` ${p.horarioDesejado}` : ""}` : "—"}</td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <Link to={`/juridico/processos/cadastro/${p.processoId}`} className="font-medium hover:text-brand-600 hover:underline">{p.pasta ?? `#${p.processoId}`}</Link>
                        <div className="text-xs"><NumeroProcesso numero={p.numero} /></div>
                      </td>
                      <td className={tdCls}>
                        <div>{p.cliente ?? "—"}</div>
                        {p.adverso && <div className="text-xs text-gray-500 dark:text-gray-400">x {p.adverso}</div>}
                      </td>
                      <td className={tdCls}>
                        {p.compromisso ?? "—"}
                        {p.detalhamento && <div className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{p.detalhamento}</div>}
                      </td>
                      <td className={tdCls}>{p.executor ?? "—"}</td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <EtiquetaStatus status={s.rotulo} tom={s.tom} rotulo={s.rotulo} />
                        {p.cumpridoEm && <div className="text-2xs text-gray-500 mt-0.5">em {fmtDate(p.cumpridoEm)}</div>}
                      </td>
                      <td className={tdIdCls}><IdBadge id={p.id} /></td>
                      <td className={`${tdAcoesCls} print:hidden`}>
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => setJanela({ prazo: p })} className={iconBtnCls} title="Editar prazo" aria-label={`Editar prazo ${nome(p)}`}><Pencil size={15} /></button>
                          {!consulta && (
                            <>
                              {pode.canEdit && (p.cumpridoEm ? (
                                <button onClick={() => reabrir(p)} className={iconBtnCls} title="Reabrir prazo" aria-label={`Reabrir prazo ${nome(p)}`}><RotateCcw size={15} /></button>
                              ) : (
                                <button onClick={() => setCumprir(p)} className={iconBtnCls} title="Marcar como cumprido" aria-label={`Cumprir prazo ${nome(p)}`}><CheckCircle2 size={15} /></button>
                              ))}
                              {pode.canEdit && <button onClick={() => setEnviar(p)} className={iconBtnCls} title="Enviar por e-mail" aria-label={`Enviar prazo ${nome(p)} por e-mail`}><Mail size={15} /></button>}
                              {pode.canDelete && <button onClick={() => excluir(p)} className={iconBtnCls} title="Excluir prazo" aria-label={`Excluir prazo ${nome(p)}`}><Trash2 size={15} /></button>}
                            </>
                          )}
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

/** Marca o prazo como cumprido, com a data e uma observação. */
function JanelaCumprimento({ prazo, aoFechar, aoGravar }: { prazo: Prazo; aoFechar: () => void; aoGravar: () => void }) {
  const [data, setData] = useState(hojeIso());
  const [observacao, setObservacao] = useState("");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGravando(true);
    setErro("");
    try {
      await api.patch(`/v1/juridico/prazos/${prazo.id}/cumprimento`, { cumprido: true, data, observacao: observacao.trim() || null });
      aoGravar();
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };
  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={cn(modalBoxCls, "my-auto max-w-lg")}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Cumprir prazo de {fmtDate(prazo.prazoFatal)}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-3">
            <div className="sm:w-1/2">
              <label htmlFor="cumprimento-data" className={labelCls}>Cumprido em</label>
              <DateInput id="cumprimento-data" max={hojeIso()} value={data} onChange={(e) => setData(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="cumprimento-observacao" className={labelCls}>Observação</label>
              <textarea id="cumprimento-observacao" rows={3} value={observacao} onChange={(e) => setObservacao(e.target.value)} className={textareaCls} />
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            <Botao type="submit" carregando={gravando}>Confirmar</Botao>
          </div>
        </form>
      </div>
    </Janela>
  );
}
