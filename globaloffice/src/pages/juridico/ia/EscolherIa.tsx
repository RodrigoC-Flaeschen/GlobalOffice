/* Lista para escolher a IA da pergunta (ou o aviso de que nenhuma está configurada). */
import { labelCls, selectCls } from "../../../styles/form";
import type { Ia } from "./ia";

interface Props {
  id: string;
  ias: Ia[];
  valor: string;
  aoMudar: (provedor: string) => void;
}

export function EscolherIa({ id, ias, valor, aoMudar }: Props) {
  return (
    <div className="max-w-xs">
      <label htmlFor={id} className={labelCls}>Inteligência artificial</label>
      {ias.length ? (
        <select id={id} value={valor} onChange={(e) => aoMudar(e.target.value)} className={selectCls}>
          {ias.map((i) => <option key={i.provedor} value={i.provedor}>{i.nome}</option>)}
        </select>
      ) : (
        <p className="text-sm text-amber-700 dark:text-amber-300">Nenhuma IA configurada. Peça à Qualidata para cadastrar a chave.</p>
      )}
    </div>
  );
}
