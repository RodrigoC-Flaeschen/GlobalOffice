/*
 * Processos do Jurídico. Duas telas do menu usam este componente:
 *   - Cadastro de Processos: filtros rápidos, Novo e ações por processo (editar, excluir,
 *     encerrar/reabrir, marcar captura pelo robô);
 *   - Consulta Processos: todos os filtros do cadastro e Imprimir.
 * Novo e Editar abrem o cadastro numa janela por cima da lista. O endereço
 * /juridico/processos/cadastro/:id (links de outras telas) abre a lista já com a janela.
 * A lista vem paginada e ordenada pelo servidor.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { AlarmClock, Bot, CalendarClock, BotOff, Gavel, ListChecks, Lock, LockOpen, Pencil, Plus, Printer, Search, Sparkles, Trash2, X } from "lucide-react";
import {
  labelCls, selectCls, inputCls, iconBtnCls, searchInputCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, UF_ESTADOS,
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
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { JanelaIa } from "../ia/JanelaIa";
import { useIas } from "../ia/ia";
import { buscarAdvogados, buscarForos, buscarPessoas, dados, type LinhaProcesso, type Paginado } from "./processos";
import { usePermission } from "../../../hooks/usePermission";
import { JanelaProcesso } from "./JanelaProcesso";

const POR_PAGINA = 25;

/** Filtros guardados no endereço (?situacao=...&tipo=...). */
const FILTROS = [
  "busca", "situacao", "origem", "tipo", "captura", "grupoId", "foroId", "acaoId", "materiaId",
  "situacaoId", "classificacaoId", "areaId", "execucaoId", "advogadoId", "clienteId", "uf",
  "cidadeOrigem", "objeto",
] as const;

export default function ProcessosPage({ modo }: { modo: "cadastro" | "consulta" }) {
  const consulta = modo === "consulta";
  const navigate = useNavigate();
  const { id: idNoEndereco } = useParams();
  /** Processo aberto na janela de cadastro: null = novo; undefined = janela fechada. */
  const [janela, setJanela] = useState<number | null | undefined>(
    idNoEndereco ? (idNoEndereco === "novo" ? null : Number(idNoEndereco)) : undefined,
  );
  const [params, setParams] = useSearchParams();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<LinhaProcesso> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  // Nomes escolhidos nos campos de procura (o endereço guarda só o id).
  const [escolhidos, setEscolhidos] = useState<Record<string, OpcaoBusca | null>>({});
  /** Processo aberto na janela "Situação do processo pela IA". */
  const [situacao, setSituacao] = useState<LinhaProcesso | null>(null);
  const ias = useIas();
  const pode = usePermission("processos-cadastro");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const filtro = (k: string) => params.get(k) ?? "";
  /** Muda um filtro e volta para a primeira página, num passo só. */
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

  const chave = FILTROS.filter((k) => k !== "busca").map((k) => filtro(k)).join("|") + `|${filtro("ordem")}|${filtro("direcao")}`;
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const q: Record<string, string | number> = { page: pagina, limit: POR_PAGINA };
      for (const k of [...FILTROS, "ordem", "direcao"]) { const v = params.get(k); if (v) q[k] = v; }
      if (buscaAplicada) q.busca = buscaAplicada; else delete q.busca;
      setLista(dados<Paginado<LinhaProcesso>>(await api.get("/v1/juridico/processos", { params: q })));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, buscaAplicada, chave]);
  useEffect(() => { carregar(); }, [carregar]);

  const temFiltro = FILTROS.some((k) => k !== "busca" && filtro(k)) || Boolean(buscaAplicada);
  const limpar = () => {
    setEscolhidos({});
    setParams((p) => {
      const n = new URLSearchParams();
      for (const k of ["ordem", "direcao"]) { const v = p.get(k); if (v) n.set(k, v); }
      return n;
    }, { replace: true });
  };

  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "desc" ? "desc" : "asc";
  const processos = lista?.data ?? [];
  const ordem: Ordenacao<LinhaProcesso> = {
    itens: processos,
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
  const nome = (p: LinhaProcesso) => p.pasta || p.numero || `#${p.id}`;
  const excluir = (p: LinhaProcesso) => askConfirm({
    title: "Excluir processo", message: `Excluir o processo ${nome(p)}? Ele continua guardado e aparece no filtro "Excluídos".`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: acao("Processo excluído.", () => api.delete(`/v1/juridico/processos/${p.id}`)),
  });
  const encerrar = (p: LinhaProcesso) => {
    const encerrado = !p.dataEncerramento;
    askConfirm({
      title: encerrado ? "Encerrar processo" : "Reabrir processo",
      message: encerrado
        ? `Encerrar o processo ${nome(p)}? Ele sai da lista de ativos e fica no filtro "Encerrados".`
        : `Reabrir o processo ${nome(p)}?`,
      confirmLabel: encerrado ? "Encerrar" : "Reabrir",
      onConfirm: acao(encerrado ? "Processo encerrado." : "Processo reaberto.",
        () => api.patch(`/v1/juridico/processos/${p.id}/encerramento`, { encerrado })),
    });
  };
  const captura = (p: LinhaProcesso) =>
    acao(p.capturaRobo ? "Robô não vai mais atualizar este processo." : "Robô vai atualizar este processo.",
      () => api.patch(`/v1/juridico/processos/${p.id}/captura`, { capturaRobo: !p.capturaRobo }))();

  const radio = (k: string, rotulo: string, opcoes: [string, string][]) => (
    <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <legend className={`${labelCls} mb-1`}>{rotulo}</legend>
      {opcoes.map(([v, r]) => (
        <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
          <input type="radio" name={`processos-${k}`} className="w-3 h-3 text-brand-600" checked={filtro(k) === v} onChange={() => mudar(k, v)} />
          {r}
        </label>
      ))}
    </fieldset>
  );
  const procura = (k: string, rotulo: string, buscar: (t: string) => Promise<OpcaoBusca[]>) => (
    <CampoBusca
      id={`processos-${k}`}
      rotulo={rotulo}
      valor={escolhidos[k] ?? (filtro(k) ? { id: Number(filtro(k)), texto: `#${filtro(k)}` } : null)}
      aoEscolher={(o) => { setEscolhidos((e) => ({ ...e, [k]: o })); mudar(k, o ? o.id : null); }}
      buscar={buscar}
    />
  );
  const tabela = (k: string, rotulo: string, tipo: string) => (
    <SelectTabela id={`processos-${k}`} rotulo={rotulo} tipo={tipo} valor={filtro(k) ? Number(filtro(k)) : null} aoMudar={(v) => mudar(k, v)} />
  );

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {situacao && ias && (
        <JanelaIa
          titulo="Situação do processo pela IA"
          descricao={[nome(situacao), situacao.cliente && `${situacao.cliente}${situacao.adverso ? ` x ${situacao.adverso}` : ""}`].filter(Boolean).join(" · ")}
          ias={ias}
          enviar={async (provedor) =>
            dados<{ resposta: string }>(await api.post(`/v1/juridico/ia/processos/${situacao.id}/consultar`, { provedor })).resposta}
          aoFechar={() => setSituacao(null)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{consulta ? "Consulta Processos" : "Cadastro de Processos"}</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "processo" : "processos"}</p>}
        </div>
        <div className="flex gap-2 print:hidden">
          {consulta && <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>}
          {!consulta && pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela(null)}>Novo</Botao>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3 print:hidden">
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {radio("situacao", "Situação", [["", "Ativos"], ["encerrados", "Encerrados"], ["excluidos", "Excluídos"], ["todos", "Todos"]])}
          {radio("tipo", "Tipo de ação", [["", "Todas"], ["judicial", "Judicial"], ["administrativa", "Administrativa"]])}
          {radio("origem", "Origem", [["", "Todas"], ["interno", "Interno"], ["api", "API"]])}
          {radio("captura", "Captura pelo robô", [["", "Todos"], ["marcados", "Marcados"], ["desmarcados", "Desmarcados"]])}
        </div>
        {consulta && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {procura("clienteId", "Cliente", buscarPessoas)}
            {procura("foroId", "Foro", buscarForos)}
            {procura("advogadoId", "Advogado", buscarAdvogados)}
            {tabela("grupoId", "Grupo", "grupos-clientes")}
            {tabela("acaoId", "Ação", "tipos-acao")}
            {tabela("materiaId", "Matéria", "materias")}
            {tabela("situacaoId", "Situação do processo", "situacoes-processo")}
            {tabela("classificacaoId", "Classificação", "class-processos")}
            {tabela("areaId", "Área do direito", "areas")}
            {tabela("execucaoId", "Execução", "tipos-execucao")}
            <div>
              <label htmlFor="processos-uf" className={labelCls}>UF</label>
              <select id="processos-uf" value={filtro("uf")} onChange={(e) => mudar("uf", e.target.value)} className={selectCls}>
                <option value="">Todas</option>
                {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="processos-cidade-de-origem" className={labelCls}>Cidade de origem</label>
              <input id="processos-cidade-de-origem" defaultValue={filtro("cidadeOrigem")} onBlur={(e) => mudar("cidadeOrigem", e.target.value.trim())} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="processos-objeto-da-acao" className={labelCls}>Objeto da ação (contém)</label>
              <input id="processos-objeto-da-acao" defaultValue={filtro("objeto")} onBlur={(e) => mudar("objeto", e.target.value.trim())} className={inputCls} />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input type="text" aria-label="Pesquisar processos" placeholder="Pesquisar por pasta, número, cliente ou parte contrária..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
          {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os processos" aoTentarDeNovo={carregar} />
        ) : processos.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<Gavel size={36} strokeWidth={1.5} />} titulo="Nenhum processo cadastrado" acao={!consulta && pode.canCreate ? { rotulo: "Cadastrar processo", aoClicar: () => setJanela(null) } : undefined} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="pasta" className={thCls}>Pasta</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="numero" className={thCls}>Processo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="adverso" className={thCls}>Parte adversa</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="foro" className={thCls}>Foro</ThOrdenavel>
                  {!consulta && <th className={thCls}>Órgão</th>}
                  <th className={thCls}>Origem</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {processos.map((p) => (
                  <tr key={p.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white whitespace-nowrap`}>
                      {p.excluidoEm ? <span>{p.pasta ?? "—"}</span> : (
                        <Link to={`/juridico/processos/cadastro/${p.id}`} className="hover:text-brand-600 hover:underline">{p.pasta ?? "—"}</Link>
                      )}
                      {p.dataEncerramento && <EtiquetaStatus status="encerrado" tom="neutro" rotulo="Encerrado" className="ml-2" />}
                      {p.excluidoEm && <EtiquetaStatus status="excluido" tom="erro" rotulo="Excluído" className="ml-2" />}
                    </td>
                    <td className={`${tdCls} whitespace-nowrap`}><NumeroProcesso numero={p.numero} /></td>
                    <td className={tdCls}>{p.cliente ?? "—"}</td>
                    <td className={tdCls}>{p.adverso ?? "—"}</td>
                    <td className={tdCls}>{p.foro ?? "—"}</td>
                    {!consulta && <td className={tdCls}>{p.orgao ?? "—"}</td>}
                    <td className={tdCls}>{p.origem === "api" ? "API" : "Interno"}</td>
                    <td className={tdIdCls}><IdBadge id={p.id} /></td>
                    <td className={`${tdAcoesCls} print:hidden`}>
                      {!p.excluidoEm && (
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => setJanela(p.id)} className={iconBtnCls} title="Editar processo" aria-label={`Editar processo ${nome(p)}`}><Pencil size={15} /></button>
                          <button onClick={() => navigate(`/juridico/andamentos?processoId=${p.id}`)} className={iconBtnCls} title="Andamentos" aria-label={`Andamentos do processo ${nome(p)}`}><ListChecks size={15} /></button>
                          <button onClick={() => navigate(`/juridico/prazos/cadastro?processoId=${p.id}`)} className={iconBtnCls} title="Prazos do processo" aria-label={`Prazos do processo ${nome(p)}`}><AlarmClock size={15} /></button>
                          <button onClick={() => navigate(`/juridico/audiencias/registro?processoId=${p.id}&situacao=todas`)} className={iconBtnCls} title="Audiências do processo" aria-label={`Audiências do processo ${nome(p)}`}><CalendarClock size={15} /></button>
                          {ias && <button onClick={() => setSituacao(p)} className={iconBtnCls} title="Situação do processo pela IA" aria-label={`Situação do processo ${nome(p)} pela IA`}><Sparkles size={15} /></button>}
                          {!consulta && pode.canEdit && (
                            <>
                              <button onClick={() => captura(p)} className={iconBtnCls} title={p.capturaRobo ? "Desmarcar atualização pelo robô" : "Marcar atualização pelo robô"} aria-label={`${p.capturaRobo ? "Desmarcar" : "Marcar"} robô no processo ${nome(p)}`}>
                                {p.capturaRobo ? <Bot size={15} /> : <BotOff size={15} />}
                              </button>
                              <button onClick={() => encerrar(p)} className={iconBtnCls} title={p.dataEncerramento ? "Reabrir processo" : "Encerrar processo"} aria-label={`${p.dataEncerramento ? "Reabrir" : "Encerrar"} processo ${nome(p)}`}>
                                {p.dataEncerramento ? <LockOpen size={15} /> : <Lock size={15} />}
                              </button>
                            </>
                          )}
                          {!consulta && pode.canDelete && <button onClick={() => excluir(p)} className={iconBtnCls} title="Excluir processo" aria-label={`Excluir processo ${nome(p)}`}><Trash2 size={15} /></button>}

                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lista && <Pagination page={lista.pagination.page} totalPages={lista.pagination.totalPages} total={lista.pagination.total} pageSize={POR_PAGINA} onPageChange={setPagina} />}
          </div>
        )}
      </div>

      {janela !== undefined && (
        <JanelaProcesso
          id={janela}
          aoFechar={() => {
            setJanela(undefined);
            if (idNoEndereco) navigate("/juridico/processos/cadastro", { replace: true });
            carregar();
          }}
        />
      )}
    </div>
  );
}
