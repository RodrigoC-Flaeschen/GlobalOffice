/*
 * Escolha do processo no topo das telas de andamentos e prazos: campo de procura e,
 * abaixo, o cliente e a parte contrária principais. O processo fica no endereço
 * (?processoId=...), então dá para voltar ou mandar o link já filtrado.
 */
import { Plus } from "lucide-react";
import { CampoBusca, type OpcaoBusca } from "./CampoBusca";
import { iconBtnCls } from "../../styles/form";
import { buscarProcessos } from "../../pages/juridico/processos/processos";
import { nomeProcesso, type ProcessoEscolhido } from "./processoEscolhido";

interface Props {
  id: string;
  processo: ProcessoEscolhido | null;
  aoEscolher: (id: number | null) => void;
  /** Mostra cliente e parte contrária abaixo do campo. */
  mostrarPartes?: boolean;
  rotulo?: string;
  /** Mostra o "+" ao lado do campo para cadastrar um processo novo. */
  aoCadastrar?: () => void;
}

export function EscolherProcesso({ id, processo, aoEscolher, mostrarPartes = true, rotulo = "Processo", aoCadastrar }: Props) {
  const valor: OpcaoBusca | null = processo ? { id: processo.id, texto: nomeProcesso(processo) } : null;
  return (
    <div>
      <div className="flex items-end gap-1">
        <CampoBusca id={id} rotulo={rotulo} valor={valor} aoEscolher={(o) => aoEscolher(o ? Number(o.id) : null)} buscar={buscarProcessos} placeholder="Pasta, número, cliente ou parte contrária..." className="flex-1" />
        {aoCadastrar && (
          <button type="button" className={iconBtnCls} title="Cadastrar processo" aria-label="Cadastrar processo" onClick={aoCadastrar}>
            <Plus size={16} />
          </button>
        )}
      </div>
      {mostrarPartes && processo && (
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          <span className="font-medium text-gray-700 dark:text-gray-300">Cliente:</span> {processo.cliente ?? "—"}
          <span className="mx-2">·</span>
          <span className="font-medium text-gray-700 dark:text-gray-300">Adverso:</span> {processo.adverso ?? "—"}
        </p>
      )}
    </div>
  );
}
