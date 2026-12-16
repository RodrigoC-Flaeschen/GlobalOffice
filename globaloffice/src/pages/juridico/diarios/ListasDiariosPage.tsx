/*
 * Listas simples dos Diários. Três telas do menu usam este componente:
 *   - Destaques nas Publicações: palavras marcadas em amarelo no texto;
 *   - Exceções - Órgãos: órgãos cujas publicações não aparecem no Gestor nem na Consulta;
 *   - Exceções - Varas: o mesmo para varas, valendo para todos ou só para um advogado.
 */
import { useCallback, useEffect, useState } from "react";
import { Ban, Highlighter, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  formAlertCls, iconBtnCls, inputCls, labelCls, searchInputCls,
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
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { dados } from "../processos/processos";
import type { ItemLista } from "./diarios";
import { usePermission } from "../../../hooks/usePermission";

type Tipo = "destaque" | "excecao-orgao" | "excecao-vara";
const TEXTOS: Record<Tipo, { titulo: string; campo: string; item: string; ajuda: string; vazio: string }> = {
  destaque: {
    titulo: "Destaques nas Publicações", campo: "Palavra ou expressão", item: "destaque",
    ajuda: "As palavras desta lista aparecem marcadas em amarelo no texto das publicações e podem ser usadas como filtro.",
    vazio: "Nenhuma palavra destacada",
  },
  "excecao-orgao": {
    titulo: "Exceções - Órgãos", campo: "Órgão", item: "órgão",
    ajuda: "Publicações de órgãos que contenham estes textos não aparecem no Gestor nem na Consulta.",
    vazio: "Nenhum órgão nas exceções",
  },
  "excecao-vara": {
    titulo: "Exceções - Varas", campo: "Vara", item: "vara",
    ajuda: "Publicações de varas que contenham estes textos não aparecem. Informe o advogado para esconder só as publicações dele.",
    vazio: "Nenhuma vara nas exceções",
  },
};

export default function ListasDiariosPage({ tipo }: { tipo: Tipo }) {
  const t = TEXTOS[tipo];
  const comAdvogado = tipo === "excecao-vara";
  const [itens, setItens] = useState<ItemLista[] | null>(null);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<ItemLista | null>(null);
  const [texto, setTexto] = useState("");
  const [advogado, setAdvogado] = useState("");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const { toast, showToast } = useToast();
  const pode = usePermission(["diarios-destaques", "diarios-excecoes-orgaos", "diarios-excecoes-varas"]);
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const url = `/v1/juridico/diarios/listas/${tipo}`;

  const carregar = useCallback(async () => {
    setErroCarga(false);
    try {
      setItens(dados<ItemLista[]>(await api.get(url)));
    } catch {
      setErroCarga(true);
    }
  }, [url]);
  useEffect(() => { carregar(); }, [carregar]);

  const limparForm = () => { setEditando(null); setTexto(""); setAdvogado(""); setErro(""); };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) { setErro(`Preencha ${t.campo.toLowerCase()}.`); return; }
    setGravando(true);
    setErro("");
    const corpo = { texto: texto.trim(), ...(comAdvogado ? { advogado: advogado.trim() || null } : {}) };
    try {
      if (editando) await api.put(`${url}/${editando.id}`, corpo);
      else await api.post(url, corpo);
      showToast("success", editando ? "Item alterado." : "Item incluído.");
      limparForm();
      carregar();
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };
  const editar = (i: ItemLista) => { setEditando(i); setTexto(i.texto); setAdvogado(i.advogado ?? ""); setErro(""); };
  const excluir = (i: ItemLista) => askConfirm({
    title: `Excluir ${t.item}`, message: `Tirar "${i.texto}" da lista?`, confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`${url}/${i.id}`);
        showToast("success", "Item excluído.");
        if (editando?.id === i.id) limparForm();
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });

  const termo = busca.trim().toLowerCase();
  const filtrados = (itens ?? []).filter((i) => !termo || i.texto.toLowerCase().includes(termo) || (i.advogado ?? "").toLowerCase().includes(termo));
  const ordem = useOrdenacao(filtrados);
  const Icone = tipo === "destaque" ? Highlighter : Ban;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">{t.titulo}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{t.ajuda}</p>
      </div>

      <form onSubmit={gravar} noValidate className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[14rem]">
            <label htmlFor="lista-texto" className={labelCls}>{t.campo}</label>
            <input id="lista-texto" maxLength={200} value={texto} onChange={(e) => { setTexto(e.target.value); setErro(""); }} className={inputCls} />
          </div>
          {comAdvogado && (
            <div className="flex-1 min-w-[14rem]">
              <label htmlFor="lista-advogado" className={labelCls}>Só para o advogado (opcional)</label>
              <input id="lista-advogado" maxLength={200} value={advogado} onChange={(e) => setAdvogado(e.target.value)} className={inputCls} />
            </div>
          )}
          {(editando ? pode.canEdit : pode.canCreate) && <Botao type="submit" icone={editando ? undefined : <Plus size={16} />} carregando={gravando}>{editando ? "Gravar alteração" : "Incluir"}</Botao>}
          {editando && <Botao type="button" variante="secundario" onClick={limparForm}>Cancelar</Botao>}
        </div>
        {erro && <p className={`${formAlertCls} mt-3`} role="alert">{erro}</p>}
      </form>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" aria-label="Pesquisar na lista" placeholder="Pesquisar..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {!itens && !erroCarga ? (
          <EsqueletoTabela colunas={comAdvogado ? 4 : 3} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="a lista" aoTentarDeNovo={carregar} />
        ) : filtrados.length === 0 ? (
          termo ? <ListaVazia filtro={{ termo: busca, aoLimpar: () => setBusca("") }} /> : <ListaVazia icone={<Icone size={36} strokeWidth={1.5} />} titulo={t.vazio} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="texto" className={thCls}>{t.campo}</ThOrdenavel>
                  {comAdvogado && <ThOrdenavel ordem={ordem} campo="advogado" className={thCls}>Advogado</ThOrdenavel>}
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {ordem.itens.map((i) => (
                  <tr key={i.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{i.texto}</td>
                    {comAdvogado && <td className={tdCls}>{i.advogado ?? "Todos"}</td>}
                    <td className={tdIdCls}><IdBadge id={i.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        {pode.canEdit && <button onClick={() => editar(i)} className={iconBtnCls} title="Editar" aria-label={`Editar ${i.texto}`}><Pencil size={15} /></button>}

                        {pode.canDelete && <button onClick={() => excluir(i)} className={iconBtnCls} title="Excluir" aria-label={`Excluir ${i.texto}`}><Trash2 size={15} /></button>}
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
