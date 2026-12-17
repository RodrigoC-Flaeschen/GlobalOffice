/*
 * Acordos judiciais. Duas telas do menu usam este componente:
 *   - Cadastro de Acordos: Novo, editar, andamentos, parcelas, sentença e excluir;
 *   - Consulta Acordos: os mesmos filtros, ver o detalhe e Imprimir.
 * Filtros no endereço; lista paginada e ordenada pelo servidor (registro mais recente).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Eye, FileText, Handshake, ListChecks, MessageSquareText, Pencil, Plus, Printer, Search, Trash2, X } from "lucide-react";
import {
  labelCls, inputCls, iconBtnCls, searchInputCls, radioCls,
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
import { abrirArquivoDaApi } from "../../../utils/arquivoProtegido";
import { dados, type Paginado } from "../processos/processos";
import { JanelaAcordo } from "./JanelaAcordo";
import { JanelaParcelasAcordo } from "./JanelaParcelasAcordo";
import { JanelaAndamentosAcordo } from "./JanelaAndamentosAcordo";
import { dinheiro, TOM_PARCELAMENTO, useOpcoesAcordo, type Acordo } from "./financeiro";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const POR_PAGINA = 25;
const FILTROS = ["processoId", "registroDe", "registroAte", "homologadoDe", "homologadoAte", "faseId", "situacaoId", "homologacao"] as const;

export default function AcordosPage({ modo }: { modo: "cadastro" | "consulta" }) {
  const consulta = modo === "consulta";
  const [params, setParams] = useSearchParams();
  const { processo, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<Acordo> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ acordo: Acordo | null } | null>(null);
  const [detalhe, setDetalhe] = useState<Acordo | null>(null);
  const [parcelas, setParcelas] = useState<Acordo | null>(null);
  const [andamentos, setAndamentos] = useState<Acordo | null>(null);
  const opcoes = useOpcoesAcordo();
  const { toast, showToast } = useToast();
  const pode = usePermission("acordos-cadastro");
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
      setLista(dados<Paginado<Acordo>>(await api.get("/v1/juridico/acordos", { params: q })));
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

  // O servidor começa pelo registro mais recente; clicar alterna asc/desc/padrão.
  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "asc" ? "asc" : "desc";
  const acordos = lista?.data ?? [];
  const ordem: Ordenacao<Acordo> = {
    itens: acordos,
    coluna: coluna || null,
    direcao: coluna ? direcao : "desc",
    alternar: (c) => setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete("pagina");
      if (coluna !== c) { n.set("ordem", c); n.set("direcao", "asc"); }
      else if (direcao === "asc") n.set("direcao", "desc");
      else { n.delete("ordem"); n.delete("direcao"); }
      return n;
    }, { replace: true }),
  };

  /** Abre o acordo completo (parcelas, andamentos, condições de pagamento). */
  const abrir = async (a: Acordo, onde: (x: Acordo) => void) => {
    try {
      onde(dados<Acordo>(await api.get(`/v1/juridico/acordos/${a.id}`)));
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };
  const nome = (a: Acordo) => `de ${fmtDate(a.dataRegistro)} ${a.processoId ? `do processo ${a.pasta || a.numero || a.processoId}` : `extrajudicial de ${a.devedor ?? "devedor"}`}`;
  const excluir = (a: Acordo) => askConfirm({
    title: "Excluir acordo",
    message: `Excluir o acordo ${nome(a)}? As parcelas e os boletos gerados no Financeiro também serão excluídos.`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/acordos/${a.id}`);
        showToast("success", "Acordo excluído.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });
  const sentenca = (a: Acordo) =>
    abrirArquivoDaApi(`/v1/juridico/acordos/${a.id}/sentenca`, undefined, "abrir").catch((err) => showToast("error", getErrorMessage(err)));

  const data = (k: string, rotulo: string) => (
    <div>
      <label htmlFor={`acordos-${k}`} className={labelCls}>{rotulo}</label>
      <DateInput id={`acordos-${k}`} value={filtro(k)} onChange={(e) => mudar(k, e.target.value)} className={inputCls} />
    </div>
  );

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && (
        <JanelaAcordo
          processo={processo}
          acordo={janela.acordo}
          opcoes={opcoes}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg) => { setJanela(null); showToast("success", msg); carregar(); }}
        />
      )}
      {detalhe && <DetalheAcordo acordo={detalhe} aoFechar={() => setDetalhe(null)} />}
      {parcelas && <JanelaParcelasAcordo acordo={parcelas} aoFechar={(mudou) => { setParcelas(null); if (mudou) carregar(); }} />}
      {andamentos && <JanelaAndamentosAcordo acordo={andamentos} aoFechar={() => setAndamentos(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{consulta ? "Consulta Acordos" : "Cadastro de Acordos"}</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "acordo" : "acordos"}</p>}
        </div>
        <div className="flex gap-2 print:hidden">
          {consulta && <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>}
          {!consulta && pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ acordo: null })}>Novo</Botao>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3 print:hidden">
        <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Homologação</legend>
          {([["", "Todos"], ["homologados", "Acordo homologado"], ["em-andamento", "Em andamento"]] as const).map(([v, r]) => (
            <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="acordos-homologacao" className={radioCls} checked={filtro("homologacao") === v} onChange={() => mudar("homologacao", v)} />
              {r}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <EscolherProcesso id="acordos-processo" processo={processo} aoEscolher={escolher} mostrarPartes={false} />
          </div>
          {data("registroDe", "Registrado de")}
          {data("registroAte", "até")}
          {data("homologadoDe", "Homologado de")}
          {data("homologadoAte", "até")}
          <div className="sm:col-span-2">
            <SelectTabela id="acordos-fase" rotulo="Fase" tipo="fases-acordo" nomeItem="fase do acordo" valor={filtro("faseId") ? Number(filtro("faseId")) : null} aoMudar={(v) => mudar("faseId", v)} />
          </div>
          <div className="sm:col-span-2">
            <SelectTabela id="acordos-situacao" rotulo="Situação" tipo="situacoes-acordo" nomeItem="situação do acordo" valor={filtro("situacaoId") ? Number(filtro("situacaoId")) : null} aoMudar={(v) => mudar("situacaoId", v)} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input type="text" aria-label="Pesquisar acordos" placeholder="Pesquisar por pasta, número, devedor ou observações..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
          {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={9} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os acordos" aoTentarDeNovo={carregar} />
        ) : acordos.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<Handshake size={36} strokeWidth={1.5} />} titulo="Nenhum acordo registrado" acao={consulta ? undefined : { rotulo: "Registrar acordo", aoClicar: () => setJanela({ acordo: null }) }} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="pasta" className={thCls}>Processo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="devedor" className={thCls}>Devedor</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="dataRegistro" className={thCls}>Registro</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="valorInicial" className={`${thCls} text-right`}>Valor inicial</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="situacao" className={thCls}>Situação / Fase</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="dataHomologacao" className={thCls}>Homologação</ThOrdenavel>
                  <th className={thCls}>Parcelamento</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {acordos.map((a) => (
                  <tr key={a.id} className={trRowCls}>
                    <td className={`${tdCls} whitespace-nowrap`}>
                      {a.processoId ? (
                        <>
                          <Link to={`/juridico/processos/cadastro/${a.processoId}`} className="font-medium hover:text-brand-600 hover:underline">{a.pasta ?? `#${a.processoId}`}</Link>
                          <div className="text-xs"><NumeroProcesso numero={a.numero} /></div>
                        </>
                      ) : <span className="text-gray-600 dark:text-gray-300">Extrajudicial</span>}
                    </td>
                    <td className={tdCls}>{a.devedor ?? "—"}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{fmtDate(a.dataRegistro)}</td>
                    <td className={`${tdCls} text-right whitespace-nowrap tabular-nums`}>{dinheiro(a.valorInicial)}</td>
                    <td className={tdCls}>
                      <div>{a.situacao ?? "—"}</div>
                      {a.fase && <div className="text-xs text-gray-500 dark:text-gray-400">{a.fase}</div>}
                    </td>
                    <td className={`${tdCls} whitespace-nowrap`}>
                      {a.dataHomologacao ? fmtDate(a.dataHomologacao) : "—"}
                      {a.valorHomologado !== null && <div className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">{dinheiro(a.valorHomologado)}</div>}
                    </td>
                    <td className={tdCls}><EtiquetaStatus status={a.parcelamento} tom={TOM_PARCELAMENTO[a.parcelamento]} rotulo={a.parcelamento} /></td>
                    <td className={tdIdCls}><IdBadge id={a.id} /></td>
                    <td className={`${tdAcoesCls} print:hidden`}>
                      <div className={consulta ? "flex items-center justify-center gap-1" : "grid grid-cols-3 gap-0.5 w-max mx-auto"}>
                        {consulta ? (
                          <button onClick={() => abrir(a, setDetalhe)} className={iconBtnCls} title="Ver acordo" aria-label={`Ver acordo ${nome(a)}`}><Eye size={15} /></button>
                        ) : (
                          <>
                            <button onClick={() => abrir(a, (x) => setJanela({ acordo: x }))} className={iconBtnCls} title="Editar acordo" aria-label={`Editar acordo ${nome(a)}`}><Pencil size={15} /></button>
                            <button onClick={() => setParcelas(a)} className={iconBtnCls} title="Parcelas do acordo" aria-label={`Parcelas do acordo ${nome(a)}`}><ListChecks size={15} /></button>
                            <button onClick={() => setAndamentos(a)} className={iconBtnCls} title="Andamentos do acordo" aria-label={`Andamentos do acordo ${nome(a)}`}><MessageSquareText size={15} /></button>
                            <button onClick={() => sentenca(a)} disabled={!a.temSentenca} className={`${iconBtnCls} disabled:opacity-30`} title={a.temSentenca ? "Sentença de homologação" : "Documento inexistente"} aria-label={`Sentença do acordo ${nome(a)}`}><FileText size={15} /></button>
                            {pode.canDelete && <button onClick={() => excluir(a)} className={iconBtnCls} title="Excluir acordo" aria-label={`Excluir acordo ${nome(a)}`}><Trash2 size={15} /></button>}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lista && <Pagination page={lista.pagination.page} totalPages={lista.pagination.totalPages} total={lista.pagination.total} pageSize={POR_PAGINA} onPageChange={setPagina} />}
          </div>
        )}
      </div>
    </div>
  );
}

/** Tudo o que foi registrado no acordo, só para leitura (Consulta). */
function DetalheAcordo({ acordo: a, aoFechar }: { acordo: Acordo; aoFechar: () => void }) {
  const blocos: [string, [string, string | null][]][] = [
    ["Registro", [
      ["Processo", a.processoId ? [a.pasta, a.numero].filter(Boolean).join(" · ") || null : "Acordo extrajudicial (sem processo)"],
      ["Devedor", a.devedor],
      ["Data do registro", fmtDate(a.dataRegistro)],
      ["Valor inicial", a.valorInicial !== null ? dinheiro(a.valorInicial) : null],
      ["Valor limite", a.valorLimite !== null ? dinheiro(a.valorLimite) : null],
      ["Homologação", a.dataHomologacao ? fmtDate(a.dataHomologacao) : null],
      ["Valor homologado", a.valorHomologado !== null ? dinheiro(a.valorHomologado) : null],
      ["Valor da indenização", a.valorIndenizacao != null ? dinheiro(a.valorIndenizacao) : null],
      ["Valor da sucumbência", a.valorSucumbencia != null ? dinheiro(a.valorSucumbencia) : null],
      ["Observações", a.observacoes ?? null],
    ]],
    ["Financeiro", [
      ["Parcelamento", a.parcelamento],
      ["Parcelas", (a.parcelas ?? []).map((p) => `${p.numero}. ${fmtDate(p.vencimento)} · ${dinheiro(p.valor)}${p.paga ? ` · pago em ${fmtDate(p.dataRecebimento)}` : ""}`).join("\n") || null],
      ["Boletos gerados", a.boletos ? String(a.boletos) : null],
    ]],
    ["Acompanhamento", [
      ["Situação", a.situacao],
      ["Fase", a.fase],
      ["Andamentos", (a.andamentos ?? []).map((n) => `${fmtDate(n.data)} · ${n.texto}`).join("\n") || null],
    ]],
  ];
  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-2xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Acordo de {fmtDate(a.dataRegistro)}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="p-6 space-y-4">
          {blocos.map(([titulo, linhas]) => (
            <section key={titulo}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2">{titulo}</h3>
              <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-1.5 text-sm">
                {linhas.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-gray-500 dark:text-gray-400">{k}</dt>
                    <dd className="text-gray-800 dark:text-gray-100 whitespace-pre-wrap">{v || "—"}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <div className={modalFooterCls}>
          <Botao type="button" variante="secundario" onClick={aoFechar}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}
