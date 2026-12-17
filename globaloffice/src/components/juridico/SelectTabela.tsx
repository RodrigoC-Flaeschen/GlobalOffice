/*
 * Lista de uma tabela auxiliar (Ação, Matéria, Situação...) com o botão "+" para
 * cadastrar um item novo sem sair da tela (só se o perfil puder incluir na tela da
 * tabela). O item criado já fica escolhido.
 */
import { useCallback, useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import {
  inputCls, labelCls, selectCls, iconBtnCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
} from "../../styles/form";
import { api, getErrorMessage } from "../../services/api";
import { Janela } from "../ui/Janela";
import { Botao } from "../ui/Botao";
import { usePermissionDaTabela } from "../../hooks/usePermission";

interface Item { id: number; descricao: string }

interface Props {
  id: string;
  rotulo: string;
  /** Tipo da tabela em /v1/tabelas/:tipo (ex.: "tipos-acao"). */
  tipo: string;
  valor: number | null;
  aoMudar: (id: number | null) => void;
  /** Texto do item, no singular, para o título da janela ("ação", "matéria"). */
  nomeItem?: string;
}

/** Itens já carregados por tipo: várias listas iguais na tela fazem uma só chamada. */
const cache = new Map<string, Promise<Item[]>>();
const carregar = (tipo: string, recarregar = false) => {
  if (recarregar || !cache.has(tipo)) {
    const p = api.get(`/v1/tabelas/${tipo}`).then((r) => {
      const d = r.data?.data ?? r.data;
      return (Array.isArray(d) ? d : []) as Item[];
    });
    p.catch(() => cache.delete(tipo));
    cache.set(tipo, p);
  }
  return cache.get(tipo)!;
};

export function SelectTabela({ id, rotulo, tipo, valor, aoMudar, nomeItem }: Props) {
  const [itens, setItens] = useState<Item[]>([]);
  const [novo, setNovo] = useState(false);
  const pode = usePermissionDaTabela(tipo);

  const atualizar = useCallback((recarregar = false) => {
    carregar(tipo, recarregar).then(setItens).catch(() => setItens([]));
  }, [tipo]);
  useEffect(() => { atualizar(); }, [atualizar]);

  return (
    <div>
      <label htmlFor={id} className={labelCls}>{rotulo}</label>
      <div className="flex gap-1">
        <select id={id} value={valor ?? ""} onChange={(e) => aoMudar(e.target.value ? Number(e.target.value) : null)} className={selectCls}>
          <option value="">— Selecione —</option>
          {itens.map((i) => <option key={i.id} value={i.id}>{i.descricao}</option>)}
        </select>
        {pode.canCreate && (
        <button type="button" className={iconBtnCls} title={`Cadastrar ${nomeItem ?? rotulo.toLowerCase()}`} aria-label={`Cadastrar ${nomeItem ?? rotulo.toLowerCase()}`} onClick={() => setNovo(true)}>
          <Plus size={16} />
        </button>
        )}
      </div>
      {novo && (
        <JanelaNovoItem
          tipo={tipo}
          titulo={`Cadastrar ${nomeItem ?? rotulo.toLowerCase()}`}
          aoFechar={() => setNovo(false)}
          aoCriar={(item) => { setNovo(false); atualizar(true); aoMudar(item.id); }}
        />
      )}
    </div>
  );
}

function JanelaNovoItem({ tipo, titulo, aoFechar, aoCriar }: { tipo: string; titulo: string; aoFechar: () => void; aoCriar: (i: Item) => void }) {
  const [descricao, setDescricao] = useState("");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campoId = `nova-${tipo}-descricao`;

  // Formulário próprio fora do formulário da tela (Enter aqui não grava o processo).
  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!descricao.trim()) { setErro("Informe a descrição."); return; }
    setGravando(true);
    try {
      const r = await api.post(`/v1/tabelas/${tipo}`, { descricao: descricao.trim() });
      aoCriar((r.data?.data ?? r.data) as Item);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} max-w-md my-auto`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{titulo}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar}>
          <div className="p-6 space-y-3">
            <div>
              <label htmlFor={campoId} className={labelCls}>Descrição</label>
              <input id={campoId} maxLength={300} value={descricao} onChange={(e) => setDescricao(e.target.value)} className={inputCls} />
            </div>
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
