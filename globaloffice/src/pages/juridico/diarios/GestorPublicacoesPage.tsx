/*
 * Publicações dos Diários. Duas telas do menu usam este componente:
 *   - Gestor de Publicações: filas Recentes → Analisadas → Conferidas → Baixadas (e Com prazo),
 *     marcação em bloco, incluir à mão, encaminhar, lançar prazo e ver a publicação;
 *   - Consulta Publicações: os mesmos filtros (pelo menos um), Totalização diária e Imprimir.
 * Filtros no endereço; lista paginada e ordenada pelo servidor. As exceções de órgãos e
 * varas já ficam de fora no servidor.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AlarmClock, BarChart3, Check, Eye, ListChecks, Mail, Newspaper, Plus, Printer, Search, Sparkles, Trash2, X } from "lucide-react";
import {
  labelCls, selectCls, inputCls, iconBtnCls, searchInputCls, checkboxCls,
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
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { NumeroProcesso } from "../../../components/juridico/NumeroProcesso";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { mensagemAviso } from "../../../components/juridico/aviso";
import { buscarPessoas, dados, useUsuarios, type Paginado } from "../processos/processos";
import { JanelaPrazo } from "../prazos/JanelaPrazo";
import { JanelaPublicacao } from "./JanelaPublicacao";
import { JanelaEncaminhar } from "./JanelaEncaminhar";
import { JanelaIa } from "../ia/JanelaIa";
import { JanelaPrazosIa } from "../ia/JanelaPrazosIa";
import { useIas, type PrazoSugerido } from "../ia/ia";
import { JanelaNovaPublicacao } from "./JanelaNovaPublicacao";
import { FILAS, PROXIMA, STATUS, useDestaques, type Publicacao, type StatusPublicacao } from "./diarios";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const POR_PAGINA = 25;
const FILTROS = ["processoId", "clienteId", "de", "ate", "diario", "orgao", "vara", "advogado", "destaque"] as const;
type Opcoes = { diarios: string[]; orgaos: string[]; varas: string[]; advogados: string[] };
type Total = { data: string; diario: string; total: number };

export default function GestorPublicacoesPage({ modo }: { modo: "gestor" | "consulta" }) {
  const consulta = modo === "consulta";
  const [params, setParams] = useSearchParams();
  const { processo, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<Publicacao> | null>(null);
  const [contagem, setContagem] = useState<Record<string, number> | null>(null);
  const [totais, setTotais] = useState<Total[] | null>(null);
  const [opcoes, setOpcoes] = useState<Opcoes>({ diarios: [], orgaos: [], varas: [], advogados: [] });
  const [cliente, setCliente] = useState<OpcaoBusca | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [marcadas, setMarcadas] = useState<number[]>([]);
  const [emBloco, setEmBloco] = useState<StatusPublicacao>("analisada");
  const [ver, setVer] = useState<number | null>(null);
  const [encaminhar, setEncaminhar] = useState<Publicacao | null>(null);
  const [prazo, setPrazo] = useState<{
    publicacaoId: number;
    processo: ProcessoEscolhido | null;
    texto: string;
    inicial?: { dataInicial: string; dias: number | null; prazoFatal: string };
  } | null>(null);
  /** Publicação aberta na janela de IA: análise livre ou prazos sugeridos. */
  const [ia, setIa] = useState<{ tipo: "analise" | "prazos"; publicacao: Publicacao } | null>(null);
  const ias = useIas();
  const [incluir, setIncluir] = useState(false);
  const usuarios = useUsuarios();
  const destaques = useDestaques();
  const { toast, showToast } = useToast();
  const pode = usePermission(["diarios-gestor", "diarios-publicacoes"]);
  const podePrazo = usePermission("prazos-cadastro").canCreate;
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const filtro = (k: string) => params.get(k) ?? "";
  const mudar = (k: string, v: string | number | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (v === null || v === "") n.delete(k); else n.set(k, String(v));
      n.delete("pagina");
      return n;
    }, { replace: true });
  const fila = filtro("fila") || (consulta ? "todas" : "recentes");

  useEffect(() => {
    api.get("/v1/juridico/publicacoes/opcoes").then((r) => setOpcoes(dados<Opcoes>(r))).catch(() => {});
  }, []);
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

  const temFiltro = FILTROS.some((k) => filtro(k)) || Boolean(buscaAplicada);
  // A Consulta só procura com pelo menos um filtro (o volume de publicações é grande).
  const podeCarregar = !consulta || temFiltro;
  const chave = FILTROS.map((k) => filtro(k)).join("|") + `|${fila}|${filtro("ordem")}|${filtro("direcao")}`;
  const carregar = useCallback(async () => {
    if (!podeCarregar) { setLista(null); setTotais(null); return; }
    setCarregando(true);
    setErroCarga(false);
    try {
      const f: Record<string, string> = {};
      for (const k of FILTROS) { const v = params.get(k); if (v) f[k] = v; }
      if (buscaAplicada) f.busca = buscaAplicada;
      const q: Record<string, string | number> = { ...f, page: pagina, limit: POR_PAGINA, fila };
      for (const k of ["ordem", "direcao"]) { const v = params.get(k); if (v) q[k] = v; }
      const [l, c] = await Promise.all([
        api.get("/v1/juridico/publicacoes", { params: q }),
        consulta ? null : api.get("/v1/juridico/publicacoes/filas", { params: f }),
      ]);
      setLista(dados<Paginado<Publicacao>>(l));
      if (c) setContagem(dados<Record<string, number>>(c));
      setMarcadas([]);
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, buscaAplicada, chave, podeCarregar]);
  useEffect(() => { carregar(); }, [carregar]);

  const verTotais = async () => {
    if (totais) { setTotais(null); return; }
    const f: Record<string, string> = {};
    for (const k of FILTROS) { const v = params.get(k); if (v) f[k] = v; }
    if (buscaAplicada) f.busca = buscaAplicada;
    try {
      setTotais(dados<Total[]>(await api.get("/v1/juridico/publicacoes/totais", { params: f })));
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };

  const limpar = () => {
    setCliente(null);
    setBusca("");
    setParams((p) => {
      const n = new URLSearchParams();
      for (const k of ["fila", "ordem", "direcao"]) { const v = p.get(k); if (v) n.set(k, v); }
      return n;
    }, { replace: true });
  };

  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "desc" ? "desc" : "asc";
  const publicacoes = lista?.data ?? [];
  const ordem: Ordenacao<Publicacao> = {
    itens: publicacoes,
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

  const mudarStatus = async (p: Publicacao, s: StatusPublicacao) => {
    try {
      await api.patch(`/v1/juridico/publicacoes/${p.id}/status`, { status: s });
      showToast("success", `Publicação ${STATUS[s].rotulo.toLowerCase()}.`);
      carregar();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };
  const marcarEmBloco = async () => {
    try {
      await api.post("/v1/juridico/publicacoes/status", { ids: marcadas, status: emBloco });
      showToast("success", `${marcadas.length} ${marcadas.length === 1 ? "publicação marcada" : "publicações marcadas"} como ${STATUS[emBloco].rotulo.toLowerCase()}.`);
      carregar();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };
  const excluir = (p: Publicacao) => askConfirm({
    title: "Excluir publicação",
    message: `Excluir a publicação de ${fmtDate(p.dataPublicacao)} incluída à mão?`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/publicacoes/${p.id}`);
        showToast("success", "Publicação excluída.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });
  const descricaoPublicacao = (p: Publicacao) => `Publicação de ${fmtDate(p.dataPublicacao)}${p.diario ? ` (${p.diario})` : ""}`;
  const lancarPrazo = (p: Publicacao, sugestao?: { prazo: PrazoSugerido; dataInicial: string }) => {
    setVer(null);
    setIa(null);
    setPrazo({
      publicacaoId: p.id,
      processo: p.processoId ? { id: p.processoId, pasta: p.pasta, numero: p.numero, cliente: p.cliente, adverso: p.adverso } : null,
      texto: sugestao
        ? [`${sugestao.prazo.descricao} (sugerido pela IA)`, sugestao.prazo.fundamento, descricaoPublicacao(p)].filter(Boolean).join(" - ")
        : descricaoPublicacao(p),
      inicial: sugestao && {
        dataInicial: sugestao.dataInicial,
        dias: sugestao.prazo.contagem === "uteis" ? sugestao.prazo.dias : null,
        prazoFatal: sugestao.prazo.prazoFatal,
      },
    });
  };
  const abrirIa = (tipo: "analise" | "prazos", p: Publicacao) => { setVer(null); setIa({ tipo, publicacao: p }); };

  const todasMarcadas = publicacoes.length > 0 && publicacoes.every((p) => marcadas.includes(p.id));
  const sugestoes = (id: string, valores: string[]) => (
    <datalist id={id}>{valores.map((v) => <option key={v} value={v} />)}</datalist>
  );
  const textoFiltro = (k: "diario" | "orgao" | "vara" | "advogado", rotulo: string, valores: string[]) => (
    <div>
      <label htmlFor={`publicacoes-${k}`} className={labelCls}>{rotulo}</label>
      <input id={`publicacoes-${k}`} list={`publicacoes-${k}-lista`} value={filtro(k)} onChange={(e) => mudar(k, e.target.value)} className={inputCls} />
      {sugestoes(`publicacoes-${k}-lista`, valores)}
    </div>
  );

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {ver !== null && <JanelaPublicacao id={ver} destaques={destaques} aoFechar={() => setVer(null)} aoMudar={carregar} aoLancarPrazo={podePrazo ? lancarPrazo : undefined}

        aoUsarIa={ias && !consulta ? abrirIa : undefined} />}
      {ia && ias && ia.tipo === "analise" && (
        <JanelaIa
          titulo="Análise com inteligência artificial"
          descricao={descricaoPublicacao(ia.publicacao)}
          ias={ias}
          perguntaInicial="Resuma esta publicação e diga o que o advogado precisa fazer."
          enviar={async (provedor, pergunta) =>
            dados<{ resposta: string }>(await api.post(`/v1/juridico/ia/publicacoes/${ia.publicacao.id}/consultar`, { provedor, pergunta })).resposta}
          aoFechar={() => setIa(null)}
        />
      )}
      {ia && ias && ia.tipo === "prazos" && (
        <JanelaPrazosIa
          publicacaoId={ia.publicacao.id}
          descricao={descricaoPublicacao(ia.publicacao)}
          ias={ias}
          aoLancar={(z, dataInicial) => lancarPrazo(ia.publicacao, { prazo: z, dataInicial })}
          aoFechar={() => setIa(null)}
        />
      )}
      {encaminhar && (
        <JanelaEncaminhar
          id={encaminhar.id}
          titulo={`Encaminhar publicação de ${fmtDate(encaminhar.dataPublicacao)}`}
          temProcesso={Boolean(encaminhar.processoId)}
          usuarios={usuarios}
          aoFechar={() => setEncaminhar(null)}
          aoEnviar={(r) => { setEncaminhar(null); const m = mensagemAviso(r); if (m) showToast(m.tipo, m.texto); }}
        />
      )}
      {prazo && (
        <JanelaPrazo
          processo={prazo.processo}
          prazo={null}
          usuarios={usuarios}
          publicacaoId={prazo.publicacaoId}
          detalhamentoInicial={prazo.texto}
          inicial={prazo.inicial}
          aoFechar={() => setPrazo(null)}
          aoGravar={(msg, aviso) => {
            setPrazo(null);
            showToast("success", msg);
            const m = mensagemAviso(aviso);
            if (m) setTimeout(() => showToast(m.tipo, m.texto), 1500);
            carregar();
          }}
        />
      )}
      {incluir && <JanelaNovaPublicacao aoFechar={() => setIncluir(false)} aoGravar={() => { setIncluir(false); showToast("success", "Publicação incluída."); carregar(); }} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{consulta ? "Consulta Publicações" : "Gestor de Publicações"}</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "publicação" : "publicações"}</p>}
        </div>
        <div className="flex gap-2 print:hidden">
          {consulta && <Botao variante="secundario" icone={<BarChart3 size={15} />} disabled={!podeCarregar} onClick={verTotais}>{totais ? "Esconder totalização" : "Totalização diária"}</Botao>}
          {consulta && <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>}
          {!consulta && pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setIncluir(true)}>Incluir</Botao>}
        </div>
      </div>

      {!consulta && (
        <div className="flex flex-wrap gap-2 print:hidden" role="tablist" aria-label="Filas">
          {FILAS.map((f) => (
            <button
              key={f.valor}
              type="button"
              role="tab"
              aria-selected={fila === f.valor}
              onClick={() => mudar("fila", f.valor === "recentes" ? null : f.valor)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium border transition-colors ${fila === f.valor ? "bg-brand-600 text-white border-brand-600" : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:border-brand-400"}`}
            >
              {f.rotulo}{contagem ? ` (${contagem[f.contador] ?? 0})` : ""}
            </button>
          ))}
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <EscolherProcesso id="publicacoes-processo" processo={processo} aoEscolher={escolher} mostrarPartes={false} />
          </div>
          <div className="sm:col-span-2">
            <CampoBusca
              id="publicacoes-cliente"
              rotulo="Cliente"
              valor={cliente ?? (filtro("clienteId") ? { id: Number(filtro("clienteId")), texto: `#${filtro("clienteId")}` } : null)}
              aoEscolher={(o) => { setCliente(o); mudar("clienteId", o ? o.id : null); }}
              buscar={buscarPessoas}
            />
          </div>
          <div>
            <label htmlFor="publicacoes-de" className={labelCls}>Publicação de</label>
            <DateInput id="publicacoes-de" value={filtro("de")} onChange={(e) => mudar("de", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="publicacoes-ate" className={labelCls}>até</label>
            <DateInput id="publicacoes-ate" value={filtro("ate")} onChange={(e) => mudar("ate", e.target.value)} className={inputCls} />
          </div>
          {textoFiltro("diario", "Diário", opcoes.diarios)}
          {textoFiltro("orgao", "Órgão", opcoes.orgaos)}
          {textoFiltro("vara", "Vara", opcoes.varas)}
          {textoFiltro("advogado", "Advogado", opcoes.advogados)}
          <div className="sm:col-span-2">
            <label htmlFor="publicacoes-destaque" className={labelCls}>Palavra destacada</label>
            <select id="publicacoes-destaque" value={filtro("destaque")} onChange={(e) => mudar("destaque", e.target.value)} className={selectCls}>
              <option value="">Todas</option>
              {destaques.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input type="text" aria-label="Pesquisar publicações" placeholder="Pesquisar no texto, número, pasta ou partes..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
          {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
        {!consulta && pode.canEdit && marcadas.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="publicacoes-bloco" className="text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">{marcadas.length} {marcadas.length === 1 ? "marcada" : "marcadas"}: marcar como</label>
            <select id="publicacoes-bloco" value={emBloco} onChange={(e) => setEmBloco(e.target.value as StatusPublicacao)} className={`${selectCls} w-auto`}>
              {(["analisada", "conferida", "baixada", "recente"] as const).map((s) => <option key={s} value={s}>{STATUS[s].rotulo}</option>)}
            </select>
            <Botao icone={<Check size={15} />} onClick={marcarEmBloco} className="whitespace-nowrap">Marcação em bloco</Botao>
          </div>
        )}
      </div>

      {totais && (
        <div className={tableCardCls} data-testid="totalizacao">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr><th className={thCls}>Data</th><th className={thCls}>Diário</th><th className={`${thCls} text-right`}>Publicações</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {totais.length === 0 && <tr><td colSpan={3} className={tdCls}>Nenhuma publicação.</td></tr>}
              {totais.map((t) => (
                <tr key={`${t.data}-${t.diario}`} className={trRowCls}>
                  <td className={tdCls}>{fmtDate(t.data)}</td>
                  <td className={tdCls}>{t.diario}</td>
                  <td className={`${tdCls} text-right font-medium`}>{t.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={tableCardCls}>
        {!podeCarregar ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo="Escolha pelo menos um filtro para consultar" />
        ) : carregando && !lista ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="as publicações" aoTentarDeNovo={carregar} />
        ) : publicacoes.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<Newspaper size={36} strokeWidth={1.5} />} titulo="Nenhuma publicação nesta fila" />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {!consulta && (
                    <th className={`${thCls} w-8 print:hidden`}>
                      <input type="checkbox" aria-label="Marcar todas" className={checkboxCls} checked={todasMarcadas} onChange={(e) => setMarcadas(e.target.checked ? publicacoes.map((p) => p.id) : [])} />
                    </th>
                  )}
                  <ThOrdenavel ordem={ordem} campo="dataPublicacao" className={thCls}>Publicação / Diário</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="orgao" className={thCls}>Órgão / Vara</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="processo" className={thCls}>Processo</ThOrdenavel>
                  <th className={thCls}>Trecho</th>
                  <th className={thCls}>Etapa</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {publicacoes.map((p) => {
                  const proxima = PROXIMA[p.status];
                  const negrito = p.lida ? "" : "font-semibold text-gray-900 dark:text-white";
                  return (
                    <tr key={p.id} className={trRowCls}>
                      {!consulta && (
                        <td className={`${tdCls} print:hidden`}>
                          <input type="checkbox" aria-label={`Marcar publicação ${p.id}`} className={checkboxCls} checked={marcadas.includes(p.id)} onChange={(e) => setMarcadas((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))} />
                        </td>
                      )}
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <div className={negrito}>{fmtDate(p.dataPublicacao)}</div>
                        {p.diario && <div className="text-xs text-gray-500 dark:text-gray-400">{p.diario}</div>}
                      </td>
                      <td className={`${tdCls} min-w-[10rem] whitespace-normal`}>
                        <div>{p.orgao ?? "—"}</div>
                        {p.vara && <div className="text-xs text-gray-500 dark:text-gray-400">{p.vara}</div>}
                        {p.advogado && <div className="text-xs text-gray-500 dark:text-gray-400">Adv.: {p.advogado}</div>}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        {p.processoId ? (
                          <>
                            <Link to={`/juridico/processos/cadastro/${p.processoId}`} className="font-medium hover:text-brand-600 hover:underline">{p.pasta ?? `#${p.processoId}`}</Link>
                            <div className="text-xs"><NumeroProcesso numero={p.numero} /></div>
                          </>
                        ) : (
                          <>
                            <div className="text-xs"><NumeroProcesso numero={p.numeroProcesso} /></div>
                            <div className="text-2xs text-amber-600">sem processo vinculado</div>
                          </>
                        )}
                      </td>
                      <td className={`${tdCls} min-w-[12rem] max-w-xs whitespace-normal`}>
                        <button type="button" onClick={() => setVer(p.id)} className={`text-left line-clamp-2 whitespace-normal hover:text-brand-600 ${negrito}`}>{p.trecho}</button>
                      </td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <EtiquetaStatus status={p.status} tom={STATUS[p.status].tom} rotulo={STATUS[p.status].rotulo} />
                        {p.comPrazo && <div className="text-2xs text-gray-500 mt-0.5">com prazo</div>}
                      </td>
                      <td className={tdIdCls}><IdBadge id={p.id} /></td>
                      <td className={`${tdAcoesCls} print:hidden`}>
                        <div className="grid grid-cols-3 gap-0.5 w-max mx-auto">
                          <button onClick={() => setVer(p.id)} className={iconBtnCls} title="Ver publicação" aria-label={`Ver publicação ${p.id}`}><Eye size={15} /></button>
                          {!consulta && proxima && pode.canEdit && <button onClick={() => mudarStatus(p, proxima)} className={iconBtnCls} title={STATUS[proxima].acao} aria-label={`${STATUS[proxima].acao}: publicação ${p.id}`}><Check size={15} /></button>}
                          {pode.canEdit && <button onClick={() => setEncaminhar(p)} className={iconBtnCls} title="Encaminhar por e-mail" aria-label={`Encaminhar publicação ${p.id}`}><Mail size={15} /></button>}
                          {!consulta && ias && <button onClick={() => abrirIa("analise", p)} className={iconBtnCls} title="Análise com inteligência artificial" aria-label={`Análise com IA da publicação ${p.id}`}><Sparkles size={15} /></button>}
                          {!consulta && podePrazo && <button onClick={() => lancarPrazo(p)}
 className={iconBtnCls} title="Lançar prazo" aria-label={`Lançar prazo da publicação ${p.id}`}><AlarmClock size={15} /></button>}
                          {p.processoId && <Link to={`/juridico/prazos/cadastro?processoId=${p.processoId}`} className={iconBtnCls} title="Prazos do processo" aria-label={`Prazos do processo da publicação ${p.id}`}><ListChecks size={15} /></Link>}
                          {!consulta && p.origem === "manual" && pode.canDelete && <button onClick={() => excluir(p)} className={iconBtnCls} title="Excluir publicação" aria-label={`Excluir publicação ${p.id}`}><Trash2 size={15} /></button>}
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
