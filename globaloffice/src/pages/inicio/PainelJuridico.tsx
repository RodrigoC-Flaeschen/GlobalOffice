/*
 * Painel "Totalizações da base de processos" da tela inicial (só para quem tem o Jurídico):
 * totais dos processos e as distribuições por tipo de ação e por matéria.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { BarChart3 } from "lucide-react";
import { api } from "../../services/api";
import { GraficoBarras, type BarraDados } from "../../components/ui/GraficoBarras";
import { dados } from "../juridico/processos/processos";

export interface TotaisJuridico {
  processos: number;
  ativos: number;
  valorCausa: number;
  sucumbencia: number;
  honorarios: number;
}

const dinheiro = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function PainelJuridico({ totais }: { totais: TotaisJuridico | null }) {
  const [porAcao, setPorAcao] = useState<BarraDados[] | null>(null);
  const [porMateria, setPorMateria] = useState<BarraDados[] | null>(null);

  useEffect(() => {
    const barras = (agrupar: string) =>
      api.get("/v1/juridico/graficos", { params: { agrupar } }).then((r) => dados<{ barras: BarraDados[] }>(r).barras).catch(() => []);
    barras("acao").then(setPorAcao);
    barras("materia").then(setPorMateria);
  }, []);

  const numeros: [string, string, string?][] = totais
    ? [
        ["Total de processos", totais.processos.toLocaleString("pt-BR"), `${totais.ativos.toLocaleString("pt-BR")} ativos`],
        ["Valor da causa", dinheiro(totais.valorCausa)],
        ["Sucumbência", dinheiro(totais.sucumbencia)],
        ["Honorários", dinheiro(totais.honorarios)],
      ]
    : [];

  return (
    <section className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 mb-6" aria-labelledby="painel-juridico">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 id="painel-juridico" className="text-base font-semibold text-gray-700 dark:text-white">Totalizações da base de processos</h2>
        <Link to="/juridico/graficos" className="inline-flex items-center gap-1.5 text-xs text-brand-600 hover:underline dark:text-brand-400">
          <BarChart3 size={14} /> Gráficos judiciais
        </Link>
      </div>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {(totais ? numeros : [["Total de processos", "…"], ["Valor da causa", "…"], ["Sucumbência", "…"], ["Honorários", "…"]] as [string, string, string?][]).map(([rotulo, valor, extra]) => (
          <div key={rotulo} className="rounded-xl bg-gray-50 dark:bg-gray-700/50 px-4 py-3">
            <dt className="text-xs text-gray-500 dark:text-gray-400">{rotulo}</dt>
            <dd className="text-xl font-bold text-gray-800 dark:text-white tabular-nums">{valor}</dd>
            {extra && <dd className="text-xs text-gray-500 dark:text-gray-400">{extra}</dd>}
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {porAcao ? <GraficoBarras compacto titulo="Processos por tipo de ação" barras={porAcao} maximo={6} /> : <p className="text-sm text-gray-400">Carregando…</p>}
        {porMateria ? <GraficoBarras compacto titulo="Processos por matéria" barras={porMateria} maximo={6} /> : <p className="text-sm text-gray-400">Carregando…</p>}
      </div>
    </section>
  );
}
