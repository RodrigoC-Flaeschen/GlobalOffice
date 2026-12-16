/*
 * Pré-participantes: partes que os robôs encontram nas publicações e que ainda não estão
 * cadastradas. Cada uma pode virar cliente, parte contrária, advogado ou advogado
 * contrário (cadastro novo ou vínculo com um que já existe), entrando no processo da
 * publicação; ou ser descartada. Lista paginada e ordenada pelo servidor.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Ban, Eye, Search, UserPlus, Users, X } from "lucide-react";
import {
  formAlertCls, iconBtnCls, labelCls, radioCls, searchInputCls, fmtDate,
  modalBoxCls, modalFooterCls, modalHeaderCls, modalOverlayCls, modalTitleCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls,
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
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl } from "../../../components/juridico/processoEscolhido";
import { buscarAdvogados, buscarAdvogadosContrarios, buscarPessoas, dados, type Paginado } from "../processos/processos";
import { JanelaPublicacao } from "../diarios/JanelaPublicacao";
import { DESTINOS, type Destino, type PreParticipante, type Situacao } from "./participantes";
import { usePermission } from "../../../hooks/usePermission";

const POR_PAGINA = 25;
const SITUACOES: [Situacao | "todos", string][] = [["pendente", "Pendentes"], ["cadastrado", "Cadastrados"], ["descartado", "Descartados"], ["todos", "Todos"]];
const TOM: Record<Situacao, "aviso" | "sucesso" | "neutro"> = { pendente: "aviso", cadastrado: "sucesso", descartado: "neutro" };
const BUSCA: Record<Destino, (t: string) => Promise<OpcaoBusca[]>> = {
  cliente: buscarPessoas,
  adverso: buscarPessoas,
  advogado: buscarAdvogados,
  "advogado-contrario": buscarAdvogadosContrarios,
};

function JanelaCadastrar({ p, aoFechar, aoGravar }: { p: PreParticipante; aoFechar: () => void; aoGravar: (msg: string) => void }) {
  const [destino, setDestino] = useState<Destino>("cliente");
  const [modo, setModo] = useState<"novo" | "existente">("novo");
  const [existente, setExistente] = useState<OpcaoBusca | null>(null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const rotulo = DESTINOS.find((d) => d.valor === destino)!.rotulo;

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modo === "existente" && !existente) { setErro(`Escolha o ${rotulo.toLowerCase()} já cadastrado.`); return; }
    setGravando(true);
    setErro("");
    try {
      await api.post(`/v1/juridico/pre-participantes/${p.id}/resolver`, { destino, ...(modo === "existente" ? { id: Number(existente!.id) } : {}) });
      aoGravar(`${p.nome} ${modo === "novo" ? "cadastrado" : "vinculado"} como ${rotulo.toLowerCase()}.`);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-lg`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Cadastrar {p.nome}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            {p.processoId && <p className="text-sm text-gray-600 dark:text-gray-300">Ele também entra no processo {p.pasta ?? p.numero}.</p>}
            <fieldset>
              <legend className={labelCls}>Cadastrar como</legend>
              <div className="grid grid-cols-2 gap-2">
                {DESTINOS.map((d) => (
                  <label key={d.valor} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input type="radio" name="cadastrar-destino" className={radioCls} checked={destino === d.valor} onChange={() => { setDestino(d.valor); setExistente(null); }} />
                    {d.rotulo}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className={labelCls}>Cadastro</legend>
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input type="radio" name="cadastrar-modo" className={radioCls} checked={modo === "novo"} onChange={() => setModo("novo")} />
                  Criar cadastro novo com este nome
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input type="radio" name="cadastrar-modo" className={radioCls} checked={modo === "existente"} onChange={() => setModo("existente")} />
                  Vincular a um cadastro que já existe
                </label>
              </div>
            </fieldset>
            {modo === "existente" && (
              <CampoBusca key={destino} id="cadastrar-existente" rotulo={`${rotulo} já cadastrado`} valor={existente} aoEscolher={setExistente} buscar={BUSCA[destino]} />
            )}
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            <Botao type="submit" carregando={gravando}>Gravar</Botao>
          </div>
        </form>
      </div>
    </Janela>
  );
}

export default function PreParticipantesPage() {
  const [params, setParams] = useSearchParams();
  const { processo, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<PreParticipante> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [cadastrar, setCadastrar] = useState<PreParticipante | null>(null);
  const [ver, setVer] = useState<number | null>(null);
  const { toast, showToast } = useToast();
  const pode = usePermission("pre-participantes");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const filtro = (k: string) => params.get(k) ?? "";
  const situacao = filtro("situacao") || "pendente";
  const mudar = (k: string, v: string | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (!v) n.delete(k); else n.set(k, v);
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

  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "desc" ? "desc" : "asc";
  const processoId = filtro("processoId");
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const q: Record<string, string | number> = { page: pagina, limit: POR_PAGINA, situacao };
      if (buscaAplicada) q.busca = buscaAplicada;
      if (processoId) q.processoId = processoId;
      if (coluna) { q.ordem = coluna; q.direcao = direcao; }
      setLista(dados<Paginado<PreParticipante>>(await api.get("/v1/juridico/pre-participantes", { params: q })));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [pagina, buscaAplicada, situacao, processoId, coluna, direcao]);
  useEffect(() => { carregar(); }, [carregar]);

  const itens = lista?.data ?? [];
  const ordem: Ordenacao<PreParticipante> = {
    itens,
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

  const descartar = (p: PreParticipante) => askConfirm({
    title: "Descartar participante", message: `Descartar ${p.nome}? Ele sai da lista de pendentes.`, confirmLabel: "Descartar", variant: "danger",
    onConfirm: async () => {
      try {
        await api.patch(`/v1/juridico/pre-participantes/${p.id}/descartar`);
        showToast("success", "Participante descartado.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });
  const temFiltro = Boolean(buscaAplicada || processoId);
  const destino = (d: Destino | null) => DESTINOS.find((x) => x.valor === d)?.rotulo;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {cadastrar && <JanelaCadastrar p={cadastrar} aoFechar={() => setCadastrar(null)} aoGravar={(m) => { setCadastrar(null); showToast("success", m); carregar(); }} />}
      {ver !== null && <JanelaPublicacao id={ver} destaques={[]} aoFechar={() => setVer(null)} aoMudar={() => {}} />}

      <div>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Pré-participantes</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Partes encontradas nas publicações que ainda não estão cadastradas.
          {lista && ` ${lista.pagination.total} ${lista.pagination.total === 1 ? "participante" : "participantes"}.`}
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
        <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Situação</legend>
          {SITUACOES.map(([v, r]) => (
            <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="participantes-situacao" className={radioCls} checked={situacao === v} onChange={() => mudar("situacao", v === "pendente" ? null : v)} />
              {r}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <EscolherProcesso id="participantes-processo" processo={processo} aoEscolher={escolher} mostrarPartes={false} />
          <div className="self-end relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input type="text" aria-label="Pesquisar participantes" placeholder="Pesquisar por nome, documento, tipo ou processo..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
            {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
          </div>
        </div>
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os pré-participantes" aoTentarDeNovo={carregar} />
        ) : itens.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: () => { setBusca(""); escolher(null); } }} />
          ) : (
            <ListaVazia icone={<Users size={36} strokeWidth={1.5} />} titulo={situacao === "pendente" ? "Nenhum participante pendente" : "Nenhum participante"} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="tipo" className={thCls}>Tipo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="processo" className={thCls}>Processo</ThOrdenavel>
                  <th className={thCls}>Publicação</th>
                  <th className={thCls}>Situação</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {itens.map((p) => (
                  <tr key={p.id} className={trRowCls}>
                    <td className={`${tdCls} whitespace-normal`}>
                      <div className="font-medium text-gray-800 dark:text-white">{p.nome}</div>
                      {p.documento && <div className="text-xs text-gray-500 dark:text-gray-400">{p.documento}</div>}
                    </td>
                    <td className={tdCls}>{p.tipo ?? "—"}</td>
                    <td className={tdCls}>
                      {p.processoId ? (
                        <>
                          <Link to={`/juridico/processos/cadastro/${p.processoId}`} className="font-medium hover:text-brand-600 hover:underline">{p.pasta ?? `#${p.processoId}`}</Link>
                          <div className="text-xs"><NumeroProcesso numero={p.numero} /></div>
                        </>
                      ) : "—"}
                    </td>
                    <td className={tdCls}>{p.dataPublicacao ? fmtDate(p.dataPublicacao) : "—"}</td>
                    <td className={tdCls}>
                      <EtiquetaStatus status={p.situacao} tom={TOM[p.situacao]} rotulo={p.situacao === "cadastrado" ? `Cadastrado: ${destino(p.destino)?.toLowerCase()}` : p.situacao === "pendente" ? "Pendente" : "Descartado"} />
                    </td>
                    <td className={tdIdCls}><IdBadge id={p.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        {p.publicacaoId && <button onClick={() => setVer(p.publicacaoId)} className={iconBtnCls} title="Ver a publicação" aria-label={`Ver a publicação de ${p.nome}`}><Eye size={15} /></button>}
                        {p.situacao === "pendente" && pode.canEdit && (

                          <>
                            <button onClick={() => setCadastrar(p)} className={iconBtnCls} title="Cadastrar ou vincular" aria-label={`Cadastrar ${p.nome}`}><UserPlus size={15} /></button>
                            <button onClick={() => descartar(p)} className={iconBtnCls} title="Descartar" aria-label={`Descartar ${p.nome}`}><Ban size={15} /></button>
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
