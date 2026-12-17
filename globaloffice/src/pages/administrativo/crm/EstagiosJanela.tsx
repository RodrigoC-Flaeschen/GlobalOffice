/*
 * Estágios do funil do CRM: nome, cor, ativo, se encerra como contratado ou perdido,
 * e a ordem das colunas (setas para subir e descer).
 */
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import {
  checkboxCls,
  checkLabelCls,
  iconBtnCls,
  inputCls,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
  selectCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { cn } from "../../../utils";
import type { Estagio, Fechamento } from "./comum";

interface Props {
  estagios: Estagio[];
  podeExcluir: boolean;
  aoFechar: () => void;
  aoMudar: () => void;
  aoAvisar: (tipo: "success" | "error", msg: string) => void;
}

type Linha = Pick<Estagio, "nome" | "cor" | "ativo" | "fechamento">;

const FECHAMENTOS: { valor: string; rotulo: string }[] = [
  { valor: "", rotulo: "Em andamento" },
  { valor: "contratado", rotulo: "Encerra como contratado" },
  { valor: "perdido", rotulo: "Encerra como perdido" },
];

export function EstagiosJanela({ estagios, podeExcluir, aoFechar, aoMudar, aoAvisar }: Props) {
  const [edicao, setEdicao] = useState<Record<number, Linha>>({});
  const [novo, setNovo] = useState<Linha>({ nome: "", cor: "#64748b", ativo: true, fechamento: null });
  const [erro, setErro] = useState("");

  const linha = (e: Estagio): Linha => edicao[e.id] ?? e;
  const mudar = (e: Estagio, campos: Partial<Linha>) => setEdicao((x) => ({ ...x, [e.id]: { ...linha(e), ...campos } }));

  const executar = async (fazer: () => Promise<unknown>, sucesso: string) => {
    setErro("");
    try {
      await fazer();
      aoAvisar("success", sucesso);
      aoMudar();
      return true;
    } catch (err) {
      setErro(getErrorMessage(err));
      return false;
    }
  };

  const gravar = async (e: Estagio) => {
    if (await executar(() => api.put(`/v1/crm/estagios/${e.id}`, linha(e)), "Estágio gravado.")) {
      setEdicao((x) => {
        const resto = { ...x };
        delete resto[e.id];
        return resto;
      });
    }
  };

  const mover = (i: number, passo: -1 | 1) => {
    const ids = estagios.map((e) => e.id);
    [ids[i], ids[i + passo]] = [ids[i + passo], ids[i]];
    void executar(() => api.put("/v1/crm/estagios/ordem", { ids }), "Ordem gravada.");
  };

  const incluir = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (await executar(() => api.post("/v1/crm/estagios", novo), "Estágio incluído.")) {
      setNovo({ nome: "", cor: "#64748b", ativo: true, fechamento: null });
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={cn(modalBoxCls, "max-w-3xl")}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Estágios do funil</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="px-6 py-4 space-y-3">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Cada estágio é uma coluna do funil, na ordem abaixo. O funil precisa de ao menos um estágio de andamento,
            um que encerra como contratado e um que encerra como perdido.
          </p>
          <ul className="space-y-2" aria-label="Estágios">
            {estagios.map((e, i) => {
              const l = linha(e);
              const alterado = !!edicao[e.id];
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2">
                  <div className="flex flex-col">
                    <button type="button" className={iconBtnCls} disabled={i === 0} aria-label={`Subir ${e.nome}`} onClick={() => mover(i, -1)}><ArrowUp size={14} /></button>
                    <button type="button" className={iconBtnCls} disabled={i === estagios.length - 1} aria-label={`Descer ${e.nome}`} onClick={() => mover(i, 1)}><ArrowDown size={14} /></button>
                  </div>
                  <input type="color" aria-label={`Cor de ${e.nome}`} value={l.cor} onChange={(x) => mudar(e, { cor: x.target.value })} className="h-8 w-10 rounded border border-gray-200 dark:border-gray-600" />
                  <input aria-label={`Nome do estágio ${e.nome}`} maxLength={60} value={l.nome} onChange={(x) => mudar(e, { nome: x.target.value })} className={cn(inputCls, "flex-1 min-w-40")} />
                  <select aria-label={`Como ${e.nome} encerra o lead`} value={l.fechamento ?? ""} onChange={(x) => mudar(e, { fechamento: (x.target.value || null) as Fechamento })} className={cn(selectCls, "w-52")}>
                    {FECHAMENTOS.map((f) => <option key={f.valor} value={f.valor}>{f.rotulo}</option>)}
                  </select>
                  <label className={checkLabelCls}>
                    <input type="checkbox" checked={l.ativo} onChange={(x) => mudar(e, { ativo: x.target.checked })} className={checkboxCls} />
                    Ativo
                  </label>
                  <span className="text-2xs text-gray-500 w-16 text-right">{e.leads} lead{e.leads === 1 ? "" : "s"}</span>
                  {alterado && <Botao className="py-1" onClick={() => gravar(e)}>Gravar</Botao>}
                  {podeExcluir && e.leads === 0 && (
                    <button type="button" className={iconBtnCls} aria-label={`Excluir ${e.nome}`} onClick={() => executar(() => api.delete(`/v1/crm/estagios/${e.id}`), "Estágio excluído.")}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <form onSubmit={incluir} className="flex flex-wrap items-center gap-2 pt-2">
            <input type="color" aria-label="Cor do novo estágio" value={novo.cor} onChange={(x) => setNovo({ ...novo, cor: x.target.value })} className="h-8 w-10 rounded border border-gray-200 dark:border-gray-600" />
            <input aria-label="Nome do novo estágio" required maxLength={60} placeholder="Novo estágio" value={novo.nome} onChange={(x) => setNovo({ ...novo, nome: x.target.value })} className={cn(inputCls, "flex-1 min-w-40")} />
            <select aria-label="Como o novo estágio encerra o lead" value={novo.fechamento ?? ""} onChange={(x) => setNovo({ ...novo, fechamento: (x.target.value || null) as Fechamento })} className={cn(selectCls, "w-52")}>
              {FECHAMENTOS.map((f) => <option key={f.valor} value={f.valor}>{f.rotulo}</option>)}
            </select>
            <Botao type="submit" variante="secundario" icone={<Plus size={15} />}>Incluir</Botao>
          </form>
          {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
        </div>
        <div className={modalFooterCls}>
          <Botao variante="secundario" onClick={aoFechar}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}

export default EstagiosJanela;
