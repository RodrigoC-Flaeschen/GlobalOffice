/*
 * Cadastro de Andamentos: escolhe o processo e mostra os andamentos dele, do mais novo
 * para o mais antigo. Inclusão e alteração em janela; cada andamento pode ser enviado
 * por e-mail aos advogados e ao gestor do processo.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ListChecks, Mail, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  iconBtnCls, searchInputCls, thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { useProcessoDaUrl } from "../../../components/juridico/processoEscolhido";
import { JanelaAviso } from "../../../components/juridico/AvisoEmail";
import { mensagemAviso, type ResultadoAviso } from "../../../components/juridico/aviso";
import { dados, type Paginado } from "../processos/processos";
import { JanelaAndamento } from "./JanelaAndamento";
import { ORIGEM_ANDAMENTO, clsCorAndamento, type Andamento } from "./andamentos";
import { usePermission } from "../../../hooks/usePermission";
import { JanelaProcesso } from "../processos/JanelaProcesso";

const POR_PAGINA = 25;

export default function AndamentosPage() {
  const { id: processoId, processo, erro: processoInvalido, escolher } = useProcessoDaUrl();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [lista, setLista] = useState<Paginado<Andamento> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ andamento: Andamento | null } | null>(null);
  const [enviar, setEnviar] = useState<Andamento | null>(null);
  const { toast, showToast } = useToast();
  const pode = usePermission("andamentos");
  const podeProcesso = usePermission("processos-cadastro");
  /** Janela do cadastro de processo por cima desta tela: null = novo; undefined = fechada. */
  const [janelaProcesso, setJanelaProcesso] = useState<number | null | undefined>(undefined);
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  useEffect(() => {
    const termo = busca.trim();
    if (termo === buscaAplicada) return;
    const t = setTimeout(() => { setBuscaAplicada(termo); setPagina(1); }, 300);
    return () => clearTimeout(t);
  }, [busca, buscaAplicada, setPagina]);

  const carregar = useCallback(async () => {
    if (!processoId) { setLista(null); return; }
    setCarregando(true);
    setErroCarga(false);
    try {
      const params: Record<string, string | number> = { processoId, page: pagina, limit: POR_PAGINA };
      if (buscaAplicada) params.busca = buscaAplicada;
      setLista(dados<Paginado<Andamento>>(await api.get("/v1/juridico/andamentos", { params })));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [processoId, pagina, buscaAplicada]);
  useEffect(() => { carregar(); }, [carregar]);

  const avisou = (r?: ResultadoAviso) => {
    const m = mensagemAviso(r);
    if (m) setTimeout(() => showToast(m.tipo, m.texto), 1500);
  };
  const excluir = (a: Andamento) => askConfirm({
    title: "Excluir andamento",
    message: `Excluir o andamento de ${fmtDate(a.data)}?`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/andamentos/${a.id}`);
        showToast("success", "Andamento excluído.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });
  const novo = () => {
    if (!processo) { showToast("error", "Escolha um processo."); return; }
    setJanela({ andamento: null });
  };
  const andamentos = lista?.data ?? [];

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && processo && (
        <JanelaAndamento
          processo={processo}
          andamento={janela.andamento}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg, aviso) => { setJanela(null); showToast("success", msg); avisou(aviso); carregar(); }}
        />
      )}
      {janelaProcesso !== undefined && (
        <JanelaProcesso id={janelaProcesso} aoFechar={() => setJanelaProcesso(undefined)} aoCriar={(p) => escolher(p.id)} />
      )}
      {enviar && (
        <JanelaAviso
          titulo={`Enviar andamento de ${fmtDate(enviar.data)} por e-mail`}
          url={`/v1/juridico/andamentos/${enviar.id}/aviso`}
          aoFechar={() => setEnviar(null)}
          aoEnviar={(r) => { setEnviar(null); const m = mensagemAviso(r); if (m) showToast(m.tipo, m.texto); }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Cadastro de Andamentos</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "andamento" : "andamentos"}</p>}
        </div>
        {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={novo}>Novo</Botao>}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-2">
        <div className="max-w-2xl">
          <EscolherProcesso id="andamentos-processo" processo={processo} aoEscolher={escolher}
            aoCadastrar={podeProcesso.canCreate ? () => setJanelaProcesso(null) : undefined} />
        </div>
        {processo && (
          <p className="text-xs">
            <Link to={`/juridico/prazos/cadastro?processoId=${processo.id}`} className="text-brand-600 hover:underline">Ver os prazos deste processo</Link>
            <span className="mx-2 text-gray-300">|</span>
            <button type="button" onClick={() => setJanelaProcesso(processo.id)} className="text-brand-600 hover:underline">Abrir o cadastro do processo</button>
          </p>
        )}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" aria-label="Pesquisar andamentos" disabled={!processo}
          placeholder={processo ? "Pesquisar no andamento, despacho ou fonte..." : "Escolha um processo para pesquisar nos andamentos"}
          value={busca} onChange={(e) => setBusca(e.target.value)} className={`${searchInputCls} disabled:opacity-60`} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {!processoId ? (
          <ListaVazia icone={<ListChecks size={36} strokeWidth={1.5} />} titulo="Escolha um processo" descricao="Procure pela pasta, número, cliente ou parte contrária para ver os andamentos." />
        ) : processoInvalido ? (
          <ListaVazia titulo="Processo não encontrado" descricao="Ele pode ter sido excluído. Escolha outro processo." />
        ) : carregando && !lista ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os andamentos" aoTentarDeNovo={carregar} />
        ) : andamentos.length === 0 ? (
          buscaAplicada
            ? <ListaVazia filtro={{ termo: buscaAplicada, aoLimpar: () => setBusca("") }} />
            : <ListaVazia icone={<ListChecks size={36} strokeWidth={1.5} />} titulo="Nenhum andamento neste processo" acao={pode.canCreate ? { rotulo: "Incluir andamento", aoClicar: novo } : undefined} />
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className={thCls}>Data</th>
                  <th className={thCls}>Horário</th>
                  <th className={thCls}>Andamento</th>
                  <th className={thCls}>Despacho</th>
                  <th className={thCls}>Fonte</th>
                  <th className={thIdCls}>Id</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {andamentos.map((a) => (
                  <tr key={a.id} className={trRowCls}>
                    <td className={`${tdCls} whitespace-nowrap`}>{fmtDate(a.data)}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{a.horario?.slice(0, 5) ?? "—"}</td>
                    <td className={`${tdCls} ${clsCorAndamento(a.cor)} whitespace-pre-line`}>{a.andamento}</td>
                    <td className={`${tdCls} whitespace-pre-line`}>{a.despacho ?? "—"}</td>
                    <td className={tdCls}>{a.fonte ?? ORIGEM_ANDAMENTO[a.origem]}</td>
                    <td className={tdIdCls}><IdBadge id={a.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setJanela({ andamento: a })} className={iconBtnCls} title="Editar andamento" aria-label={`Editar andamento de ${fmtDate(a.data)}`}><Pencil size={15} /></button>
                        <button onClick={() => setEnviar(a)} className={iconBtnCls} title="Enviar por e-mail" aria-label={`Enviar andamento de ${fmtDate(a.data)} por e-mail`}><Mail size={15} /></button>
                        {pode.canDelete && <button onClick={() => excluir(a)} className={iconBtnCls} title="Excluir andamento" aria-label={`Excluir andamento de ${fmtDate(a.data)}`}><Trash2 size={15} /></button>}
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
