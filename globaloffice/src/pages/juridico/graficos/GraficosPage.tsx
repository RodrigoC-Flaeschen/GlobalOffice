/*
 * Gráficos judiciais: quantidade de processos agrupada por tipo de ação, UF, matéria,
 * situação, advogado, foro ou ano de ajuizamento, com os filtros da tela antiga.
 * Gráfico e filtros ficam no endereço; o gráfico se refaz a cada mudança.
 */
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { X } from "lucide-react";
import { labelCls, inputCls, radioCls } from "../../../styles/form";
import { api } from "../../../services/api";
import { Botao } from "../../../components/ui/Botao";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { GraficoBarras, type BarraDados } from "../../../components/ui/GraficoBarras";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { buscarAdvogados, buscarForos, buscarPessoas, dados } from "../processos/processos";

const AGRUPAMENTOS = [
  ["acao", "Por tipo de ação"],
  ["uf", "Por UF de origem"],
  ["materia", "Por matéria"],
  ["situacao", "Por situação"],
  ["advogado", "Por advogado"],
  ["foro", "Por foro"],
  ["ano", "Por ano de ajuizamento"],
] as const;
const SITUACOES = [["", "Todos"], ["ativos", "Ativos"], ["encerrados", "Inativos"]] as const;
/** Filtros com busca: guardam o id e o nome (para mostrar sem buscar de novo). */
const BUSCAS = [
  ["cliente", "Cliente", buscarPessoas],
  ["advogado", "Advogado", buscarAdvogados],
  ["foro", "Foro", buscarForos],
] as const;
const FILTROS = ["ajuizamentoDe", "ajuizamentoAte", "clienteId", "advogadoId", "foroId", "acaoId", "materiaId", "situacao"];

interface Grafico { titulo: string; total: number; barras: BarraDados[] }

export default function GraficosPage() {
  const [params, setParams] = useSearchParams();
  const [grafico, setGrafico] = useState<Grafico | null>(null);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const filtro = (k: string) => params.get(k) ?? "";
  const agrupar = filtro("agrupar") || "acao";
  const mudar = (valores: Record<string, string | number | null>) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      for (const [k, v] of Object.entries(valores)) { if (v === null || v === "") n.delete(k); else n.set(k, String(v)); }
      return n;
    }, { replace: true });

  const chave = [agrupar, ...FILTROS.map(filtro)].join("|");
  useEffect(() => {
    let atual = true;
    setErro(false);
    const q: Record<string, string> = { agrupar };
    for (const k of FILTROS) { const v = params.get(k); if (v) q[k] = v; }
    api.get("/v1/juridico/graficos", { params: q })
      .then((r) => { if (atual) setGrafico(dados<Grafico>(r)); })
      .catch(() => { if (atual) setErro(true); });
    return () => { atual = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, tentativa]);

  const temFiltro = FILTROS.some((k) => filtro(k));
  const limpar = () => setParams(() => { const n = new URLSearchParams(); if (agrupar !== "acao") n.set("agrupar", agrupar); return n; }, { replace: true });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Gráficos Judiciais</h1>
          {grafico && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{grafico.total.toLocaleString("pt-BR")} {grafico.total === 1 ? "processo" : "processos"} no filtro</p>}
        </div>
        {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtros</Botao>}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
        <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Gráfico</legend>
          {AGRUPAMENTOS.map(([v, r]) => (
            <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="graficos-agrupar" className={radioCls} checked={agrupar === v} onChange={() => mudar({ agrupar: v === "acao" ? null : v })} />
              {r}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label htmlFor="graficos-ajuizamentoDe" className={labelCls}>Ajuizamento de</label>
            <input id="graficos-ajuizamentoDe" type="date" value={filtro("ajuizamentoDe")} onChange={(e) => mudar({ ajuizamentoDe: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label htmlFor="graficos-ajuizamentoAte" className={labelCls}>até</label>
            <input id="graficos-ajuizamentoAte" type="date" value={filtro("ajuizamentoAte")} onChange={(e) => mudar({ ajuizamentoAte: e.target.value })} className={inputCls} />
          </div>
          {BUSCAS.map(([k, rotulo, buscar]) => {
            const valor: OpcaoBusca | null = filtro(`${k}Id`) ? { id: Number(filtro(`${k}Id`)), texto: filtro(k) } : null;
            return (
              <div key={k} className={k === "foro" ? "sm:col-span-2 lg:col-span-2" : "lg:col-span-1 sm:col-span-1"}>
                <CampoBusca id={`graficos-${k}`} rotulo={rotulo} valor={valor} buscar={buscar}
                  aoEscolher={(o) => mudar({ [`${k}Id`]: o ? Number(o.id) : null, [k]: o?.texto ?? null })} />
              </div>
            );
          })}
          <div className="lg:col-span-2">
            <SelectTabela id="graficos-acao" rotulo="Tipo de ação" tipo="tipos-acao" nomeItem="ação" valor={filtro("acaoId") ? Number(filtro("acaoId")) : null} aoMudar={(v) => mudar({ acaoId: v })} />
          </div>
          <div className="lg:col-span-2">
            <SelectTabela id="graficos-materia" rotulo="Matéria" tipo="materias" nomeItem="matéria" valor={filtro("materiaId") ? Number(filtro("materiaId")) : null} aoMudar={(v) => mudar({ materiaId: v })} />
          </div>
          <fieldset className="lg:col-span-2 flex flex-wrap items-end gap-x-3 gap-y-1 pb-1.5">
            <legend className={`${labelCls} mb-1`}>Processos</legend>
            {SITUACOES.map(([v, r]) => (
              <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                <input type="radio" name="graficos-situacao" className={radioCls} checked={filtro("situacao") === v} onChange={() => mudar({ situacao: v })} />
                {r}
              </label>
            ))}
          </fieldset>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-6" aria-busy={!grafico && !erro}>
        {erro ? (
          <ErroCarregamento oQue="o gráfico" aoTentarDeNovo={() => setTentativa((t) => t + 1)} />
        ) : !grafico ? (
          <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Montando o gráfico…</p>
        ) : (
          <GraficoBarras key={agrupar} titulo={grafico.titulo} barras={grafico.barras} semAgrupar={agrupar === "ano"}
            semRotulo={agrupar === "ano" ? "Sem data de ajuizamento" : agrupar === "advogado" ? "Sem advogado" : "Não informado"} />
        )}
      </div>
      {agrupar === "advogado" && grafico && (
        <p className="text-xs text-gray-500 dark:text-gray-400">Um processo com mais de um advogado conta para cada um deles.</p>
      )}
    </div>
  );
}
