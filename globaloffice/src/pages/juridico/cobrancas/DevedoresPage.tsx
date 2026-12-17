/*
 * Cadastro de devedores (Jurídico › Cobranças/Execuções, módulo exclusivo).
 * Filtros no endereço; lista paginada e ordenada pelo servidor. Ações por linha: planilha
 * de cálculo (Atualização monetária com as parcelas), editar, ajuizamento, acordo da
 * dívida (extrajudicial quando ainda não há processo) e excluir.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Calculator, FileText, Gavel, Handshake, Pencil, Plus, Printer, Search, Trash2, Unlink, Users, X } from "lucide-react";
import {
  labelCls, inputCls, selectCls, iconBtnCls, searchInputCls, radioCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, fmtDate, UF_ESTADOS,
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
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { carregarProcessoEscolhido, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { buscarPessoas, dados, mascaraValor, valorParaServidor, type Paginado } from "../processos/processos";
import { dinheiro, useOpcoesAcordo } from "../financeiro/financeiro";
import { JanelaAcordo } from "../financeiro/JanelaAcordo";
import { JanelaDevedor } from "./JanelaDevedor";
import { JanelaAjuizamento } from "./JanelaAjuizamento";
import { BASE_DEVEDORES, type DetalheDevedor, type Devedor } from "./devedores";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const POR_PAGINA = 25;
const FILTROS = ["credorId", "cpf", "matricula", "uf", "grupoId", "vencimentoAte", "valorAte", "ajuizamento"] as const;

export default function DevedoresPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<Devedor> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [credor, setCredor] = useState<OpcaoBusca | null>(null);
  const [janela, setJanela] = useState<{ devedor: DetalheDevedor | null } | null>(null);
  const [ajuizar, setAjuizar] = useState<Devedor | null>(null);
  const [acordo, setAcordo] = useState<{ devedor: Devedor; processo: ProcessoEscolhido | null } | null>(null);
  const opcoes = useOpcoesAcordo();
  const { toast, showToast } = useToast();
  const pode = usePermission("devedores-cadastro");
  const podeAcordo = usePermission(["acordos-cadastro", "devedores-cadastro"]);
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
      setLista(dados<Paginado<Devedor>>(await api.get(BASE_DEVEDORES, { params: q })));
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
    setCredor(null);
    setBusca("");
    setParams((p) => {
      const n = new URLSearchParams();
      for (const k of ["ordem", "direcao"]) { const v = p.get(k); if (v) n.set(k, v); }
      return n;
    }, { replace: true });
  };

  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "desc" ? "desc" : "asc";
  const devedores = lista?.data ?? [];
  const ordem: Ordenacao<Devedor> = {
    itens: devedores,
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

  const abrir = async (d: Devedor | null) => {
    if (!d) { setJanela({ devedor: null }); return; }
    try {
      setJanela({ devedor: dados<DetalheDevedor>(await api.get(`${BASE_DEVEDORES}/${d.id}`)) });
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };
  const registrarAcordo = async (d: Devedor) => {
    try {
      setAcordo({ devedor: d, processo: d.processoId ? await carregarProcessoEscolhido(d.processoId) : null });
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };
  const planilha = (d: Devedor) => {
    if (!d.parcelas) { showToast("error", "Este devedor não tem parcelas da dívida."); return; }
    navigate(`/juridico/calculos/atualizacao-monetaria?devedor=${d.id}`);
  };
  const confirmar = (titulo: string, mensagem: string, rotulo: string, acao: () => Promise<unknown>, sucesso: string) =>
    askConfirm({
      title: titulo, message: mensagem, confirmLabel: rotulo, variant: "danger",
      onConfirm: async () => {
        try {
          await acao();
          showToast("success", sucesso);
          carregar();
        } catch (err) {
          showToast("error", getErrorMessage(err));
        } finally {
          closeDialog();
        }
      },
    });
  const excluir = (d: Devedor) => confirmar("Excluir devedor", `Excluir o devedor ${d.nome}? O processo e os acordos continuam cadastrados.`, "Excluir",
    () => api.delete(`${BASE_DEVEDORES}/${d.id}`), "Devedor excluído.");
  const desfazer = (d: Devedor) => confirmar("Desfazer ajuizamento", `Desligar o processo ${d.pasta ?? d.numero ?? ""} do devedor ${d.nome}? O processo continua cadastrado.`, "Desfazer",
    () => api.delete(`${BASE_DEVEDORES}/${d.id}/ajuizamento`), "Ajuizamento desfeito.");

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && <JanelaDevedor devedor={janela.devedor} aoFechar={(mudou) => { setJanela(null); if (mudou) carregar(); }} />}
      {ajuizar && <JanelaAjuizamento devedor={ajuizar} aoFechar={() => setAjuizar(null)} aoGravar={(msg) => { setAjuizar(null); showToast("success", msg); carregar(); }} />}
      {acordo && (
        <JanelaAcordo
          processo={acordo.processo}
          acordo={null}
          opcoes={opcoes}
          devedorInicial={{ id: acordo.devedor.pessoaId, texto: acordo.devedor.nome }}
          aoFechar={() => setAcordo(null)}
          aoGravar={(msg) => { setAcordo(null); showToast("success", msg); carregar(); }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Cadastro de Devedores</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "devedor" : "devedores"}</p>}
        </div>
        <div className="flex gap-2 print:hidden">
          <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>
          {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => abrir(null)}>Novo</Botao>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3 print:hidden">
        <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Ajuizamento</legend>
          {([["", "Todos"], ["nao", "Não ajuizados"], ["sim", "Ajuizados"]] as const).map(([v, r]) => (
            <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="devedores-ajuizamento" className={radioCls} checked={filtro("ajuizamento") === v} onChange={() => mudar("ajuizamento", v)} />
              {r}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="sm:col-span-2">
            <CampoBusca id="devedores-credor" rotulo="Credor (cliente)" valor={credor} aoEscolher={(v) => { setCredor(v); mudar("credorId", v ? Number(v.id) : null); }} buscar={buscarPessoas} />
          </div>
          <div>
            <label htmlFor="devedores-cpf" className={labelCls}>CPF</label>
            <input id="devedores-cpf" inputMode="numeric" value={filtro("cpf")} onChange={(e) => mudar("cpf", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="devedores-matricula" className={labelCls}>Matrícula</label>
            <input id="devedores-matricula" value={filtro("matricula")} onChange={(e) => mudar("matricula", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="devedores-uf" className={labelCls}>UF</label>
            <select id="devedores-uf" value={filtro("uf")} onChange={(e) => mudar("uf", e.target.value)} className={selectCls}>
              <option value="">Todas</option>
              {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div>
            <SelectTabela id="devedores-grupo" rotulo="Grupo" tipo="grupos-clientes" nomeItem="grupo" valor={filtro("grupoId") ? Number(filtro("grupoId")) : null} aoMudar={(v) => mudar("grupoId", v)} />
          </div>
          <div>
            <label htmlFor="devedores-vencimento" className={labelCls}>Vencimento até</label>
            <DateInput id="devedores-vencimento" value={filtro("vencimentoAte")} onChange={(e) => mudar("vencimentoAte", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="devedores-valor" className={labelCls}>Valor original até</label>
            <input id="devedores-valor" inputMode="decimal" defaultValue={filtro("valorAte").replace(".", ",")}
              onBlur={(e) => mudar("valorAte", valorParaServidor(mascaraValor(e.target.value)) ?? null)} className={inputCls} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input type="text" aria-label="Pesquisar devedores" placeholder="Pesquisar por nome, matrícula, credor ou processo..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
          {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={7} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os devedores" aoTentarDeNovo={carregar} />
        ) : devedores.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<Users size={36} strokeWidth={1.5} />} titulo="Nenhum devedor cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar devedor", aoClicar: () => abrir(null) } : undefined} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome do devedor</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="cpf" className={thCls}>CPF</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="matricula" className={thCls}>Matrícula</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="divida" className={`${thCls} text-right`}>Dívida original</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="ajuizamento" className={thCls}>Ajuizamento</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {devedores.map((d) => (
                  <tr key={d.id} className={trRowCls}>
                    <td className={tdCls}>
                      <div className="font-medium text-gray-800 dark:text-gray-100">{d.nome}</div>
                      {(d.credor || d.uf) && <div className="text-xs text-gray-500 dark:text-gray-400">{[d.credor, d.uf].filter(Boolean).join(" · ")}</div>}
                    </td>
                    <td className={`${tdCls} whitespace-nowrap`}>{d.cpf ?? "—"}</td>
                    <td className={tdCls}>{d.matricula ?? "—"}</td>
                    <td className={`${tdCls} text-right tabular-nums whitespace-nowrap`}>
                      {dinheiro(d.dividaOriginal)}
                      <div className="text-xs text-gray-500 dark:text-gray-400">{d.parcelas} {d.parcelas === 1 ? "parcela" : "parcelas"}</div>
                    </td>
                    <td className={`${tdCls} whitespace-nowrap`}>
                      {d.processoId ? (
                        <>
                          <Link to={`/juridico/processos/cadastro/${d.processoId}`} className="font-medium hover:text-brand-600 hover:underline">{d.pasta ?? d.numero ?? `#${d.processoId}`}</Link>
                          <div className="text-xs text-gray-500 dark:text-gray-400">{fmtDate(d.dataAjuizamento)}</div>
                        </>
                      ) : <span className="text-gray-400">Não ajuizado</span>}
                      {d.acordos > 0 && <div className="text-xs text-gray-500 dark:text-gray-400">{d.acordos} {d.acordos === 1 ? "acordo" : "acordos"}</div>}
                    </td>
                    <td className={tdIdCls}><IdBadge id={d.id} /></td>
                    <td className={`${tdAcoesCls} print:hidden`}>
                      <div className="flex justify-end gap-1">
                        <button onClick={() => planilha(d)} className={iconBtnCls} title="Planilha de cálculo" aria-label={`Planilha de cálculo de ${d.nome}`}><Calculator size={15} /></button>
                        <button onClick={() => abrir(d)} className={iconBtnCls} title="Editar devedor e dívida" aria-label={`Editar ${d.nome}`}><Pencil size={15} /></button>
                        {pode.canEdit && (d.processoId
                          ? <button onClick={() => desfazer(d)} className={iconBtnCls} title="Desfazer ajuizamento" aria-label={`Desfazer ajuizamento de ${d.nome}`}><Unlink size={15} /></button>
                          : <button onClick={() => setAjuizar(d)} className={iconBtnCls} title="Registrar ajuizamento do processo" aria-label={`Registrar ajuizamento de ${d.nome}`}><Gavel size={15} /></button>)}
                        {podeAcordo.canCreate && <button onClick={() => registrarAcordo(d)} className={iconBtnCls} title="Registrar acordo da dívida" aria-label={`Registrar acordo de ${d.nome}`}><Handshake size={15} /></button>}

                        <button onClick={() => navigate(`/juridico/cobrancas/peticao?devedor=${d.id}`)} className={iconBtnCls} title="Gerar petição" aria-label={`Gerar petição de ${d.nome}`}><FileText size={15} /></button>
                        {pode.canDelete && <button onClick={() => excluir(d)} className={iconBtnCls} title="Excluir devedor" aria-label={`Excluir ${d.nome}`}><Trash2 size={15} /></button>}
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
