/*
 * Lista de uma tabela auxiliar (Ação, Matéria, Situação...) com o botão "+" para
 * cadastrar um item novo sem sair da tela (só se o perfil puder incluir na tela da
 * tabela). O item criado já fica escolhido.
 */
import { useCallback, useEffect, useState } from "react";
import { labelCls, selectCls } from "../../styles/form";
import { ComCadastroRapido } from "../common/CadastroRapidoTabela";
import { carregarTabela, type ItemTabela } from "../common/cadastroRapido";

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

export function SelectTabela({ id, rotulo, tipo, valor, aoMudar, nomeItem }: Props) {
  const [itens, setItens] = useState<ItemTabela[]>([]);

  // Depois do "+", o cache já traz o item novo.
  const atualizar = useCallback(() => {
    carregarTabela(tipo).then(setItens).catch(() => setItens([]));
  }, [tipo]);
  useEffect(() => { atualizar(); }, [atualizar]);

  return (
    <div>
      <label htmlFor={id} className={labelCls}>{rotulo}</label>
      <ComCadastroRapido tipo={tipo} nomeItem={nomeItem ?? rotulo.toLowerCase()} aoCriar={(item) => { atualizar(); aoMudar(item.id); }}>
        <select id={id} value={valor ?? ""} onChange={(e) => aoMudar(e.target.value ? Number(e.target.value) : null)} className={selectCls}>
          <option value="">— Selecione —</option>
          {itens.map((i) => <option key={i.id} value={i.id}>{i.descricao}</option>)}
        </select>
      </ComCadastroRapido>
    </div>
  );
}
