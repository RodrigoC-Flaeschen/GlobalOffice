/*
 * Bloco padrão para quando uma lista ou tela não conseguiu carregar.
 * Fica no lugar da tabela, para o usuário não achar que "não tem dados".
 *
 *   {erroCarga ? <ErroCarregamento oQue="as receitas" aoTentarDeNovo={carregar} /> : ...}
 *
 * Dentro de uma tabela, use `comoLinha colunas={N}`.
 */
import { AlertTriangle, RotateCw } from "lucide-react";
import { Botao } from "./Botao";

export interface ErroCarregamentoProps {
  /** Complemento da frase "Não foi possível carregar ...". Ex.: "as receitas". */
  oQue?: string;
  aoTentarDeNovo: () => void;
  comoLinha?: boolean;
  colunas?: number;
  compacto?: boolean;
}

export function ErroCarregamento({ oQue, aoTentarDeNovo, comoLinha, colunas = 1, compacto }: ErroCarregamentoProps) {
  const conteudo = (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center text-center ${compacto ? "gap-1 px-4 py-5" : "gap-2 px-6 py-12"}`}
    >
      {!compacto && (
        <div className="text-error-400" aria-hidden="true">
          <AlertTriangle size={36} strokeWidth={1.5} />
        </div>
      )}
      <p className={`font-medium text-gray-700 dark:text-gray-200 ${compacto ? "text-xs" : "text-sm"}`}>
        Não foi possível carregar {oQue ?? "os dados"}
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm">
        Pode ser uma falha momentânea de conexão. Seus dados não foram perdidos.
      </p>
      <Botao variante="secundario" onClick={aoTentarDeNovo} icone={<RotateCw size={15} aria-hidden="true" />} className="mt-2 py-1.5">
        Tentar de novo
      </Botao>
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

export default ErroCarregamento;
