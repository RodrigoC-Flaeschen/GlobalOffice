/*
 * Mensagem padrão de lista vazia, com a ação que resolve.
 *
 *   <ListaVazia
 *     titulo="Nenhum contrato cadastrado"
 *     acao={{ rotulo: "Cadastrar contrato", aoClicar: abrirNovo }}
 *   />
 *   <ListaVazia titulo="Nenhum resultado para a busca" acao={{ rotulo: "Limpar busca", aoClicar: limpar }} />
 *
 * Dentro de uma tabela, use `<ListaVazia comoLinha colunas={7} ... />`.
 */
import React from "react";
import { Inbox, Plus } from "lucide-react";

export interface ListaVaziaProps {
  titulo: string;
  descricao?: string;
  icone?: React.ReactNode;
  acao?: { rotulo: string; aoClicar: () => void; icone?: React.ReactNode };
  /** Renderiza como <tr><td colSpan> para ficar dentro do <tbody>. */
  comoLinha?: boolean;
  colunas?: number;
  /** Versão pequena, sem ícone, para listas dentro de formulários (itens, parcelas...). */
  compacto?: boolean;
}

export function ListaVazia({ titulo, descricao, icone, acao, comoLinha, colunas = 1, compacto }: ListaVaziaProps) {
  const conteudo = (
    <div className={`flex flex-col items-center justify-center text-center ${compacto ? "gap-1 px-4 py-5" : "gap-2 px-6 py-12"}`}>
      {!compacto && (
        <div className="text-gray-300 dark:text-gray-600" aria-hidden="true">
          {icone ?? <Inbox size={36} strokeWidth={1.5} />}
        </div>
      )}
      <p className={`font-medium text-gray-600 dark:text-gray-300 ${compacto ? "text-xs" : "text-sm"}`}>{titulo}</p>
      {descricao && <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm">{descricao}</p>}
      {acao && (
        <button
          type="button"
          onClick={acao.aoClicar}
          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10 transition"
        >
          {acao.icone ?? <Plus size={15} aria-hidden="true" />}
          {acao.rotulo}
        </button>
      )}
    </div>
  );

  if (comoLinha) {
    return (
      <tr>
        <td colSpan={colunas}>{conteudo}</td>
      </tr>
    );
  }
  return conteudo;
}

export default ListaVazia;
