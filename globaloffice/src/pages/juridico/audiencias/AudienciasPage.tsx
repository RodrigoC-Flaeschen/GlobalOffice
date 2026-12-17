/*
 * Audiências. Duas telas do menu usam este componente:
 *   - Registro de Audiências: Nova, editar, enviar por e-mail e excluir;
 *   - Consulta Audiências: os mesmos filtros, ver o detalhe e Imprimir.
 * Filtros no endereço; lista paginada e ordenada pelo servidor (data da audiência).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Eye, Gavel, Mail, Pencil, Plus, Printer, Search, Trash2, X } from "lucide-react";
import {
  labelCls, selectCls, inputCls, iconBtnCls, searchInputCls, radioCls,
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
import { NumeroProcesso } from "../../../components/juridico/NumeroProcesso";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl } from "../../../components/juridico/processoEscolhido";
import { JanelaAviso } from "../../../components/juridico/AvisoEmail";
import { mensagemAviso, type ResultadoAviso } from "../../../components/juridico/aviso";
import { dados, hojeIso, useUsuarios, type Paginado } from "../processos/processos";
import { hexCorPrazo } from "../prazos/prazos";
import { JanelaAudiencia } from "./JanelaAudiencia";
import { situacaoAudiencia, useListasAudiencia, type Audiencia } from "./audiencias";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const POR_PAGINA = 25;
const FILTROS = ["processoId", "de", "ate", "arDe", "arAte", "advogadoId", "prepostoId", "tipoId", "realizadaPorId", "situacao"] as const;

export default function AudienciasPage({ modo }: { modo: "registro" | "consulta" }) {
  const consulta = modo === "consulta";
  const [params, setParams] = useSearchParams();
  const { processo, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<Audiencia> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ audiencia: Audiencia | null } | null>(null);
  const [detalhe, setDetalhe] = useState<Audiencia | null>(null);
  const [enviar, setEnviar] = useState<Audiencia | null>(null);
  const usuarios = useUsuarios();
  const { advogados, prepostos } = useListasAudiencia();
  const { toast, showToast } = useToast();
  const pode = usePermission("audiencias-registro");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const hoje = hojeIso();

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
      const q: Record<string, string | number> = { page: pagina, limit: POR_PAGINA, situacao: "a-realizar" };
      for (const k of [...FILTROS, "ordem", "direcao"]) { const v = params.get(k); if (v) q[k] = v; }
      if (buscaAplicada) q.busca = buscaAplicada;
      setLista(dados<Paginado<Audiencia>>(await api.get("/v1/juridico/audiencias", { params: q })));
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
  const audiencias = lista?.data ?? [];
  const ordem: Ordenacao<Audiencia> = {
    itens: audiencias,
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

  /** Abre a audiência completa (com as testemunhas). */
  const abrir = async (a: Audiencia, onde: (x: Audiencia) => void) => {
    try {
      onde(dados<Audiencia>(await api.get(`/v1/juridico/audiencias/${a.id}`)));
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };
  const avisou = (r?: ResultadoAviso) => {
    const m = mensagemAviso(r);
    if (m) setTimeout(() => showToast(m.tipo, m.texto), 1500);
  };
  const nome = (a: Audiencia) => `de ${fmtDate(a.data)} do processo ${a.pasta || a.numero || a.processoId}`;
  const excluir = (a: Audiencia) => askConfirm({
    title: "Excluir audiência",
    message: `Excluir a audiência ${nome(a)}?${a.prazoId ? " O prazo lançado para ela também será excluído." : ""}`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/audiencias/${a.id}`);
        showToast("success", "Audiência excluída.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });

  const opcoes = (lista: { id: number | string; nome: string }[]) =>
    lista.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && (
        <JanelaAudiencia
          processo={processo}
          audiencia={janela.audiencia}
          usuarios={usuarios}
          advogados={advogados}
          prepostos={prepostos}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg, aviso) => { setJanela(null); showToast("success", msg); avisou(aviso); carregar(); }}
        />
      )}
      {detalhe && <DetalheAudiencia audiencia={detalhe} aoFechar={() => setDetalhe(null)} />}
      {enviar && (
        <JanelaAviso
          titulo={`Enviar audiência de ${fmtDate(enviar.data)} por e-mail`}
          url={`/v1/juridico/audiencias/${enviar.id}/aviso`}
          extras={["advogadoDesignado", "cliente"]}
          aoFechar={() => setEnviar(null)}
          aoEnviar={(r) => { setEnviar(null); const m = mensagemAviso(r); if (m) showToast(m.tipo, m.texto); }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{consulta ? "Consulta Audiências" : "Registro de Audiências"}</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "audiência" : "audiências"}</p>}
        </div>
        <div className="flex gap-2 print:hidden">
          {consulta && <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>}
          {!consulta && pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ audiencia: null })}>Nova</Botao>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3 print:hidden">
        <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Situação</legend>
          {([["", "A realizar"], ["realizadas", "Realizadas"], ["todas", "Todas"]] as const).map(([v, r]) => (
            <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="audiencias-situacao" className={radioCls} checked={filtro("situacao") === v} onChange={() => mudar("situacao", v)} />
              {r}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <EscolherProcesso id="audiencias-processo" processo={processo} aoEscolher={escolher} mostrarPartes={false} />
          </div>
          <div>
            <label htmlFor="audiencias-de" className={labelCls}>Audiência de</label>
            <DateInput id="audiencias-de" value={filtro("de")} onChange={(e) => mudar("de", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="audiencias-ate" className={labelCls}>até</label>
            <DateInput id="audiencias-ate" value={filtro("ate")} onChange={(e) => mudar("ate", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="audiencias-ar-de" className={labelCls}>AR de</label>
            <DateInput id="audiencias-ar-de" value={filtro("arDe")} onChange={(e) => mudar("arDe", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="audiencias-ar-ate" className={labelCls}>até</label>
            <DateInput id="audiencias-ar-ate" value={filtro("arAte")} onChange={(e) => mudar("arAte", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="audiencias-advogado" className={labelCls}>Advogado designado</label>
            <select id="audiencias-advogado" value={filtro("advogadoId")} onChange={(e) => mudar("advogadoId", e.target.value)} className={selectCls}>
              <option value="">Todos</option>
              {opcoes(advogados)}
            </select>
          </div>
          <div>
            <label htmlFor="audiencias-preposto" className={labelCls}>Preposto</label>
            <select id="audiencias-preposto" value={filtro("prepostoId")} onChange={(e) => mudar("prepostoId", e.target.value)} className={selectCls}>
              <option value="">Todos</option>
              {opcoes(prepostos)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <SelectTabela id="audiencias-tipo" rotulo="Tipo de audiência" tipo="tipos-audiencia" nomeItem="tipo de audiência" valor={filtro("tipoId") ? Number(filtro("tipoId")) : null} aoMudar={(v) => mudar("tipoId", v)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="audiencias-realizada-por" className={labelCls}>Realizada por</label>
            <select id="audiencias-realizada-por" value={filtro("realizadaPorId")} onChange={(e) => mudar("realizadaPorId", e.target.value)} className={selectCls}>
              <option value="">Todos</option>
              {opcoes(usuarios)}
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input type="text" aria-label="Pesquisar audiências" placeholder="Pesquisar por pasta, número, partes, providências ou relatório..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
          {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="as audiências" aoTentarDeNovo={carregar} />
        ) : audiencias.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<Gavel size={36} strokeWidth={1.5} />} titulo="Nenhuma audiência a realizar" acao={consulta ? undefined : { rotulo: "Registrar audiência", aoClicar: () => setJanela({ audiencia: null }) }} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="data" className={thCls}>Audiência</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="dataAr" className={thCls}>AR</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="pasta" className={thCls}>Processo</ThOrdenavel>
                  <th className={thCls}>Partes</th>
                  <ThOrdenavel ordem={ordem} campo="tipo" className={thCls}>Tipo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="advogado" className={thCls}>Advogado</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="preposto" className={thCls}>Preposto</ThOrdenavel>
                  <th className={thCls}>Situação</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {audiencias.map((a) => {
                  const s = situacaoAudiencia(a, hoje);
                  const cor = hexCorPrazo(a.cor);
                  return (
                    <tr key={a.id} className={trRowCls} style={cor ? { boxShadow: `inset 4px 0 0 ${cor}` } : undefined}>
                      <td className={`${tdCls} whitespace-nowrap font-medium text-gray-800 dark:text-white`}>{fmtDate(a.data)} {a.horario}</td>
                      <td className={`${tdCls} whitespace-nowrap`}>{a.dataAr ? `${fmtDate(a.dataAr)}${a.horarioAr ? ` ${a.horarioAr}` : ""}` : "—"}</td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <Link to={`/juridico/processos/cadastro/${a.processoId}`} className="font-medium hover:text-brand-600 hover:underline">{a.pasta ?? `#${a.processoId}`}</Link>
                        <div className="text-xs"><NumeroProcesso numero={a.numero} /></div>
                      </td>
                      <td className={tdCls}>
                        <div>{a.cliente ?? "—"}</div>
                        {a.adverso && <div className="text-xs text-gray-500 dark:text-gray-400">x {a.adverso}</div>}
                      </td>
                      <td className={tdCls}>{a.tipo ?? "—"}</td>
                      <td className={tdCls}>{a.advogado ?? "—"}</td>
                      <td className={tdCls}>{a.preposto ?? "—"}</td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <EtiquetaStatus status={s.rotulo} tom={s.tom} rotulo={s.rotulo} />
                        {a.realizadaPor && <div className="text-2xs text-gray-500 mt-0.5">por {a.realizadaPor}</div>}
                      </td>
                      <td className={tdIdCls}><IdBadge id={a.id} /></td>
                      <td className={`${tdAcoesCls} print:hidden`}>
                        <div className="flex items-center justify-center gap-1">
                          {consulta && <button onClick={() => abrir(a, setDetalhe)} className={iconBtnCls} title="Ver audiência" aria-label={`Ver audiência ${nome(a)}`}><Eye size={15} /></button>}
                          <button onClick={() => abrir(a, (x) => setJanela({ audiencia: x }))} className={iconBtnCls} title="Editar audiência" aria-label={`Editar audiência ${nome(a)}`}><Pencil size={15} /></button>
                          {!consulta && (
                            <>
                              {pode.canEdit && <button onClick={() => setEnviar(a)} className={iconBtnCls} title="Enviar por e-mail" aria-label={`Enviar audiência ${nome(a)} por e-mail`}><Mail size={15} /></button>}
                              {pode.canDelete && <button onClick={() => excluir(a)} className={iconBtnCls} title="Excluir audiência" aria-label={`Excluir audiência ${nome(a)}`}><Trash2 size={15} /></button>}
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

/** Tudo o que foi registrado na audiência, só para leitura (Consulta). */
function DetalheAudiencia({ audiencia: a, aoFechar }: { audiencia: Audiencia; aoFechar: () => void }) {
  const linhas: [string, string | null][] = [
    ["Processo", [a.pasta, a.numero].filter(Boolean).join(" · ") || null],
    ["Partes", a.cliente ? `${a.cliente}${a.adverso ? ` x ${a.adverso}` : ""}` : null],
    ["Data e horário", `${fmtDate(a.data)} às ${a.horario}`],
    ["AR", a.dataAr ? `${fmtDate(a.dataAr)}${a.horarioAr ? ` às ${a.horarioAr}` : ""}` : null],
    ["Tipo", a.tipo],
    ["Advogado designado", a.advogado],
    ["Operador designado", a.operador],
    ["Preposto", a.preposto],
    ["Testemunhas", (a.testemunhas ?? []).map((t) => [t.nome, t.email, t.telefone].filter(Boolean).join(" · ")).join("\n") || null],
    ["Providências", a.providencias],
    ["Realizada por", a.realizadaPor],
    ["Relatório", a.relatorio],
  ];
  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Audiência de {fmtDate(a.data)}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <dl className="p-6 grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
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
