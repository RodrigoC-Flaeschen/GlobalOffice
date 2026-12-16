/*
 * Escolha do processo no topo das telas de andamentos e prazos: campo de procura e,
 * abaixo, o cliente e a parte contrária principais. O processo fica no endereço
 * (?processoId=...), então dá para voltar ou mandar o link já filtrado.
 */
import { CampoBusca, type OpcaoBusca } from "./CampoBusca";
import { buscarProcessos } from "../../pages/juridico/processos/processos";
import { nomeProcesso, type ProcessoEscolhido } from "./processoEscolhido";

interface Props {
  id: string;
  processo: ProcessoEscolhido | null;
  aoEscolher: (id: number | null) => void;
  /** Mostra cliente e parte contrária abaixo do campo. */
  mostrarPartes?: boolean;
  rotulo?: string;
}

export function EscolherProcesso({ id, processo, aoEscolher, mostrarPartes = true, rotulo = "Processo" }: Props) {
  const valor: OpcaoBusca | null = processo ? { id: processo.id, texto: nomeProcesso(processo) } : null;
  return (
    <div>
      <CampoBusca id={id} rotulo={rotulo} valor={valor} aoEscolher={(o) => aoEscolher(o ? Number(o.id) : null)} buscar={buscarProcessos} placeholder="Pasta, número, cliente ou parte contrária..." />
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
