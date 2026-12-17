/*
 * Cadastro de contratos de honorários: lista com filtros (situação, tipo de contrato,
 * processo e pesquisa), Novo/Editar, gerar parcelas e boletos, documento, mudar a
 * situação (suspender, encerrar, cancelar, reativar) e excluir.
 * Filtros no endereço; lista paginada e ordenada pelo servidor (contrato mais recente).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Ban, Barcode, CalendarPlus, CheckCircle2, FileSignature, FileText, ListChecks, PauseCircle, Pencil, PlayCircle, Plus, Search, Trash2, X,
} from "lucide-react";
import {
  labelCls, iconBtnCls, searchInputCls, radioCls,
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
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl } from "../../../components/juridico/processoEscolhido";
import { abrirArquivoDaApi } from "../../../utils/arquivoProtegido";
import { dados, type Paginado } from "../processos/processos";
import { dinheiro, TOM_PARCELAMENTO } from "../financeiro/financeiro";
import { JanelaContrato } from "./JanelaContrato";
import {
  STATUS_CONTRATO, statusContrato, useOpcoesHonorarios,
  type ContratoHonorarios, type StatusContrato,
} from "./honorarios";
import { usePermission } from "../../../hooks/usePermission";

const POR_PAGINA = 25;
const FILTROS = ["status", "tipoContratoId", "processoId"] as const;
const BASE = "/v1/juridico/honorarios";

export default function ContratosHonorariosPage() {
  const [params, setParams] = useSearchParams();
  const { processo, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<ContratoHonorarios> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ contrato: ContratoHonorarios | null } | null>(null);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const opcoes = useOpcoesHonorarios();
  const { toast, showToast } = useToast();
  const pode = usePermission("contratos-honor-cadastro");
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
      setLista(dados<Paginado<ContratoHonorarios>>(await api.get(BASE, { params: q })));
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
  const direcao = filtro("direcao") === "asc" ? "asc" : "desc";
  const contratos = lista?.data ?? [];
  const ordem: Ordenacao<ContratoHonorarios> = {
    itens: contratos,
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

  /** Executa uma ação do contrato, mostra a mensagem e recarrega a lista. */
  const acao = async (c: ContratoHonorarios, fazer: () => Promise<string>) => {
    setOcupado(c.id);
    try {
      showToast("success", await fazer());
      carregar();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setOcupado(null);
      closeDialog();
    }
  };
  const editar = (c: ContratoHonorarios) =>
    api.get(`${BASE}/${c.id}`).then((r) => setJanela({ contrato: dados<ContratoHonorarios>(r) })).catch((err) => showToast("error", getErrorMessage(err)));
  const gerarParcelas = (c: ContratoHonorarios) => acao(c, async () => {
    const { criadas } = dados<{ criadas: number }>(await api.post(`${BASE}/${c.id}/parcelas`));
    return criadas
      ? `${criadas} ${criadas === 1 ? "parcela gerada" : "parcelas geradas"} no contrato ${c.numero}.`
      : `O contrato ${c.numero} já tem todas as parcelas.`;
  });
  const gerarBoletos = (c: ContratoHonorarios) => acao(c, async () => {
    const { criados } = dados<{ criados: number }>(await api.post(`${BASE}/${c.id}/boletos`));
    return criados
      ? `${criados} ${criados === 1 ? "boleto gerado" : "boletos gerados"} no contrato ${c.numero}.`
      : `Nenhuma parcela em aberto sem boleto no contrato ${c.numero}.`;
  });
  const mudarStatus = (c: ContratoHonorarios, status: StatusContrato, verbo: string, aviso: string) => {
    const fazer = () => acao(c, async () => {
      await api.patch(`${BASE}/${c.id}/status`, { status });
      return `Contrato ${c.numero} ${statusContrato(status).rotulo.toLowerCase()}.`;
    });
    if (status === "ativo") return fazer();
    askConfirm({
      title: `${verbo} contrato`,
      message: `${verbo} o contrato ${c.numero} de ${c.cliente}? ${aviso}`,
      confirmLabel: verbo, variant: status === "cancelado" ? "danger" : "warning",
      onConfirm: fazer,
    });
  };
  const excluir = (c: ContratoHonorarios) => askConfirm({
    title: "Excluir contrato",
    message: `Excluir o contrato ${c.numero} de ${c.cliente}? As parcelas e os boletos gerados no Financeiro também serão excluídos.`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: () => acao(c, async () => {
      await api.delete(`${BASE}/${c.id}`);
      return `Contrato ${c.numero} excluído.`;
    }),
  });
  const documento = (c: ContratoHonorarios) =>
    abrirArquivoDaApi(`${BASE}/${c.id}/documento`, undefined, "abrir").catch((err) => showToast("error", getErrorMessage(err)));

  const SEM_GERAR = "Contratos parados não geram parcelas nem boletos.";
  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && (
        <JanelaContrato
          processoInicial={processo}
          contrato={janela.contrato}
          opcoes={opcoes}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg) => { setJanela(null); showToast("success", msg); carregar(); }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Cadastro de Contratos de Honorários</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "contrato" : "contratos"}</p>}
        </div>
        {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ contrato: null })}>Novo</Botao>}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
        <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Situação</legend>
          {[{ valor: "", plural: "Todos" }, ...STATUS_CONTRATO].map((s) => (
            <label key={s.valor} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="contratos-status" className={radioCls} checked={filtro("status") === s.valor} onChange={() => mudar("status", s.valor)} />
              {s.plural}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <EscolherProcesso id="contratos-processo" processo={processo} aoEscolher={escolher} mostrarPartes={false} />
          <SelectTabela id="contratos-tipo" rotulo="Tipo de contrato" tipo="tipos-contrato" nomeItem="tipo de contrato" valor={filtro("tipoContratoId") ? Number(filtro("tipoContratoId")) : null} aoMudar={(v) => mudar("tipoContratoId", v)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input type="text" aria-label="Pesquisar contratos" placeholder="Pesquisar por número, cliente, processo ou objeto..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
          {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={9} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os contratos" aoTentarDeNovo={carregar} />
        ) : contratos.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<FileSignature size={36} strokeWidth={1.5} />} titulo="Nenhum contrato de honorários" acao={pode.canCreate ? { rotulo: "Registrar contrato", aoClicar: () => setJanela({ contrato: null }) } : undefined} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="numero" className={thCls}>Número</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="dataContrato" className={thCls}>Data</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="processo" className={thCls}>Processo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="valor" className={`${thCls} text-right`}>Valor</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Situação</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="tipoContrato" className={thCls}>Tipo de contrato</ThOrdenavel>
                  <th className={thCls}>Parcelas</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {contratos.map((c) => {
                  const s = statusContrato(c.status);
                  const ativo = c.status === "ativo";
                  const nome = `${c.numero} de ${c.cliente}`;
                  const btn = (titulo: string, icone: React.ReactNode, onClick: () => void, desabilitado = false) => (
                    <button onClick={onClick} disabled={desabilitado || ocupado === c.id} className={`${iconBtnCls} disabled:opacity-30`} title={titulo} aria-label={`${titulo}: contrato ${nome}`}>{icone}</button>
                  );
                  return (
                    <tr key={c.id} className={trRowCls}>
                      <td className={`${tdCls} font-medium whitespace-nowrap`}>{c.numero}</td>
                      <td className={`${tdCls} whitespace-nowrap`}>{fmtDate(c.dataContrato)}</td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        {c.processoId ? <Link to={`/juridico/processos/cadastro/${c.processoId}`} className="hover:text-brand-600 hover:underline">{c.pasta || c.processoNumero || `#${c.processoId}`}</Link> : "—"}
                      </td>
                      <td className={tdCls}>{c.cliente}</td>
                      <td className={`${tdCls} text-right whitespace-nowrap tabular-nums`}>{dinheiro(c.valor)}</td>
                      <td className={tdCls}><EtiquetaStatus status={c.status} tom={s.tom} rotulo={s.rotulo} /></td>
                      <td className={tdCls}>{c.tipoContrato ?? "—"}</td>
                      <td className={tdCls}><EtiquetaStatus status={c.parcelamento} tom={TOM_PARCELAMENTO[c.parcelamento]} rotulo={c.parcelamento} /></td>
                      <td className={tdIdCls}><IdBadge id={c.id} /></td>
                      <td className={tdAcoesCls}>
                        <div className="grid grid-cols-5 gap-0.5 w-max mx-auto">
                          {btn("Editar contrato", <Pencil size={15} />, () => editar(c))}
                          {pode.canEdit && btn(ativo ? "Gerar parcelas" : SEM_GERAR, <CalendarPlus size={15} />, () => gerarParcelas(c), !ativo)}
                          {pode.canEdit && btn(!opcoes.financeiro ? "Gerar boletos (exige o módulo Financeiro)" : ativo ? "Gerar boletos" : SEM_GERAR, <Barcode size={15} />, () => gerarBoletos(c), !ativo || !opcoes.financeiro)}
                          <Link to={`/juridico/contratos-honorarios/parcelas?contratoId=${c.id}&contrato=${encodeURIComponent(c.numero)}`} className={iconBtnCls} title="Ver parcelas" aria-label={`Ver parcelas: contrato ${nome}`}><ListChecks size={15} /></Link>
                          {btn(c.temDocumento ? "Ver documento" : "Documento inexistente", <FileText size={15} />, () => documento(c), !c.temDocumento)}
                          {pode.canEdit && (ativo
                            ? btn("Suspender contrato", <PauseCircle size={15} />, () => mudarStatus(c, "suspenso", "Suspender", "Enquanto suspenso, não gera parcelas nem boletos."))
                            : btn("Reativar contrato", <PlayCircle size={15} />, () => mudarStatus(c, "ativo", "Reativar", "")))}
                          {pode.canEdit && btn("Encerrar contrato", <CheckCircle2 size={15} />, () => mudarStatus(c, "encerrado", "Encerrar", "As parcelas já geradas continuam no Financeiro."), c.status === "encerrado" || c.status === "cancelado")}
                          {pode.canEdit && btn("Cancelar contrato", <Ban size={15} />, () => mudarStatus(c, "cancelado", "Cancelar", "As parcelas já geradas continuam no Financeiro; exclua as que não serão cobradas."), c.status === "cancelado")}
                          {pode.canDelete && btn("Excluir contrato", <Trash2 size={15} />, () => excluir(c))}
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
