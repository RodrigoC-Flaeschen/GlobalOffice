/*
 * Tarefas vinculadas. Duas telas do menu usam este componente, cada uma com o seu cadastro:
 *   - Tarefas Vinc. ao Processo (Processual): o texto procurado nos andamentos;
 *   - Tarefas Vinc. à Publicação (Diários): o texto procurado nas publicações.
 * Quando o texto aparece, as tarefas do fluxo escolhido são criadas no Administrativo.
 */
import { useCallback, useEffect, useState } from "react";
import { ListTodo, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  formAlertCls, iconBtnCls, labelCls, textareaCls, radioCls, searchInputCls, selectCls,
  modalBoxCls, modalFooterCls, modalHeaderCls, modalOverlayCls, modalTitleCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { IdBadge } from "../../../components/common/IdBadge";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { dados } from "../processos/processos";
import { FONTES_TAREFA, PESQUISAS, type FonteTarefa, type Pesquisa, type TarefaVinculada } from "./participantes";
import { usePermission } from "../../../hooks/usePermission";

type Origem = FonteTarefa;
const TEXTOS: Record<Origem, { titulo: string; url: string }> = {
  processo: { titulo: "Tarefas Vinculadas ao Processo", url: "/v1/juridico/tarefas-processo" },
  publicacao: { titulo: "Tarefas Vinculadas à Publicação", url: "/v1/juridico/diarios/tarefas" },
};
const rotuloFonte = (v: FonteTarefa) => FONTES_TAREFA.find((f) => f.valor === v)?.rotulo ?? v;

interface JanelaProps {
  url: string;
  /** Fonte já marcada numa regra nova (a da tela). */
  fontePadrao: FonteTarefa;
  item: TarefaVinculada | null;
  fluxos: { id: number; titulo: string | null }[];
  podeGravar: boolean;
  aoFechar: () => void;
  aoGravar: (msg: string) => void;
}

function JanelaTarefaVinculada({ url, fontePadrao, item, fluxos, podeGravar, aoFechar, aoGravar }: JanelaProps) {
  const [fonte, setFonte] = useState<FonteTarefa>(item?.origem ?? fontePadrao);
  const [texto, setTexto] = useState(item?.texto ?? "");
  const [fluxoId, setFluxoId] = useState(item ? String(item.fluxoId) : "");
  const [pesquisa, setPesquisa] = useState<Pesquisa>(item?.pesquisa ?? "parcial");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) { setErro("Informe o texto a procurar."); return; }
    if (!fluxoId) { setErro("Escolha o fluxo de tarefas."); return; }
    setGravando(true);
    setErro("");
    const corpo = { texto: texto.trim(), fluxoId: Number(fluxoId), pesquisa, origem: fonte };
    try {
      if (item) await api.put(`${url}/${item.id}`, corpo);
      else await api.post(url, corpo);
      aoGravar(item ? "Tarefa vinculada alterada." : "Tarefa vinculada incluída.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-2xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{item ? "Alterar tarefa vinculada" : "Nova tarefa vinculada"}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <fieldset>
              <legend className={labelCls}>Fonte</legend>
              <div className="flex flex-wrap gap-4 pt-1">
                {FONTES_TAREFA.map((f) => (
                  <label key={f.valor} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input type="radio" name="tarefa-vinculada-fonte" className={radioCls} checked={fonte === f.valor} onChange={() => setFonte(f.valor)} />
                    {f.rotulo}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="tarefa-vinculada-texto" className={labelCls}>Texto a procurar {fonte === "publicacao" ? "nas publicações dos Diários" : "nos andamentos dos processos"}</label>
              <textarea id="tarefa-vinculada-texto" rows={5} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} className={textareaCls} />
            </div>
            <div>
              <label htmlFor="tarefa-vinculada-fluxo" className={labelCls}>Fluxo de tarefas</label>
              <select id="tarefa-vinculada-fluxo" value={fluxoId} onChange={(e) => setFluxoId(e.target.value)} className={selectCls}>
                <option value="">— Selecione —</option>
                {fluxos.map((f) => <option key={f.id} value={f.id}>{f.titulo || `Fluxo ${f.id}`}</option>)}
              </select>
              {fluxos.length === 0 && <p className="text-xs text-gray-500 mt-1">Nenhum fluxo cadastrado. Cadastre em Administrativo → Controladoria → Fluxo de Tarefas.</p>}
            </div>
            <fieldset>
              <legend className={labelCls}>Opção de pesquisa</legend>
              <div className="space-y-1.5">
                {PESQUISAS.map((p) => (
                  <label key={p.valor} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input type="radio" name="tarefa-vinculada-pesquisa" className={`${radioCls} mt-0.5`} checked={pesquisa === p.valor} onChange={() => setPesquisa(p.valor)} />
                    <span><span className="font-medium">{p.rotulo}</span> <span className="text-gray-500 dark:text-gray-400">— {p.ajuda}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {podeGravar && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}

export default function TarefasVinculadasPage({ origem }: { origem: Origem }) {
  const t = TEXTOS[origem];
  const [itens, setItens] = useState<TarefaVinculada[] | null>(null);
  const [fluxos, setFluxos] = useState<{ id: number; titulo: string | null }[]>([]);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useState("");
  const [janela, setJanela] = useState<{ item: TarefaVinculada | null } | null>(null);
  const { toast, showToast } = useToast();
  const pode = usePermission(origem === "processo" ? "tarefas-processo" : "diarios-tarefas");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const carregar = useCallback(async () => {
    setErroCarga(false);
    try {
      setItens(dados<TarefaVinculada[]>(await api.get(t.url)));
    } catch {
      setErroCarga(true);
    }
  }, [t.url]);
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => {
    api.get(`${t.url}/fluxos`).then((r) => setFluxos(dados<{ id: number; titulo: string | null }[]>(r))).catch(() => {});
  }, [t.url]);

  const excluir = (i: TarefaVinculada) => askConfirm({
    title: "Excluir tarefa vinculada", message: `Excluir a tarefa vinculada ao texto "${i.texto}"?`, confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`${t.url}/${i.id}`);
        showToast("success", "Tarefa vinculada excluída.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });

  const termo = busca.trim().toLowerCase();
  const filtrados = (itens ?? []).filter((i) => !termo || i.texto.toLowerCase().includes(termo) || (i.fluxo ?? "").toLowerCase().includes(termo) || rotuloFonte(i.origem).toLowerCase().includes(termo));
  const ordem = useOrdenacao(filtrados);
  const rotuloPesquisa = (v: Pesquisa) => PESQUISAS.find((p) => p.valor === v)?.rotulo ?? v;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && <JanelaTarefaVinculada url={t.url} fontePadrao={origem} item={janela.item} fluxos={fluxos} podeGravar={janela.item ? pode.canEdit : pode.canCreate} aoFechar={() => setJanela(null)}
 aoGravar={(m) => { setJanela(null); showToast("success", m); carregar(); }} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{t.titulo}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Quando o texto aparece na fonte escolhida (publicações ou andamentos), as tarefas do fluxo são criadas no Administrativo.</p>
        </div>
        {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ item: null })}>Novo</Botao>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" aria-label="Pesquisar tarefas vinculadas" placeholder="Pesquisar por texto, fluxo ou fonte..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {!itens && !erroCarga ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="as tarefas vinculadas" aoTentarDeNovo={carregar} />
        ) : filtrados.length === 0 ? (
          termo ? <ListaVazia filtro={{ termo: busca, aoLimpar: () => setBusca("") }} /> : (
            <ListaVazia icone={<ListTodo size={36} strokeWidth={1.5} />} titulo="Nenhuma tarefa vinculada" acao={pode.canCreate ? { rotulo: "Vincular tarefa", aoClicar: () => setJanela({ item: null }) } : undefined} />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="texto" className={thCls}>Texto</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="fluxo" className={thCls}>Fluxo de tarefas</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="origem" className={thCls}>Fonte</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="pesquisa" className={thCls}>Opção de pesquisa</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {ordem.itens.map((i) => (
                  <tr key={i.id} className={trRowCls}>
                    <td className={`${tdCls} whitespace-normal font-medium text-gray-800 dark:text-white`}>{i.texto}</td>
                    <td className={tdCls}>{i.fluxo ?? "—"}</td>
                    <td className={tdCls}>{rotuloFonte(i.origem)}</td>
                    <td className={tdCls}>{rotuloPesquisa(i.pesquisa)}</td>
                    <td className={tdIdCls}><IdBadge id={i.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setJanela({ item: i })} className={iconBtnCls} title="Editar" aria-label={`Editar tarefa vinculada ${i.texto}`}><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => excluir(i)} className={iconBtnCls} title="Excluir" aria-label={`Excluir tarefa vinculada ${i.texto}`}><Trash2 size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
