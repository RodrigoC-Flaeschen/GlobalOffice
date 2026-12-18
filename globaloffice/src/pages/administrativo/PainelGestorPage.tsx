/*
 * PainelGestorPage — Administrativo > Controladoria > Painel do Gestor.
 * Hoje (linha do tempo), alertas críticos e indicadores de jurídico, produtividade e
 * financeiro. Os blocos de Jurídico e Financeiro só aparecem com esses módulos.
 * Rota: /administrativo/controladoria/painel-gestor.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { AlertTriangle, CalendarClock, CheckCircle2, RefreshCw } from "lucide-react";
import { api } from "../../services/api";
import { Botao } from "../../components/ui/Botao";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { formatarMoeda } from "../../utils/formatar";
import { cn } from "../../utils";

interface ItemDoDia { hora: string | null; tipo: "agenda" | "prazo" | "audiencia" | "tarefa"; titulo: string; quem: string | null }
interface Alerta { chave: string; titulo: string; quantidade: number; valor?: number; link: string }
interface Mensal { mes: string; valor: number }
interface Painel {
  hoje: string;
  dia: ItemDoDia[];
  alertas: Alerta[];
  juridico: {
    prazosPendentes: { faixa: string; quantidade: number }[];
    processosPorArea: { area: string; quantidade: number }[];
    novosPorMes: Mensal[];
    encerradosPorMes: Mensal[];
    processosAtivos: number;
    capturaAutomatica: number;
    semMovimentacao90Dias: number;
  } | null;
  produtividade: {
    tarefas: { pessoa: string; concluidasNoMes: number; emAberto: number; atrasadas: number }[];
    atendimentos: { pessoa: string; quantidade: number }[];
    prazos: { pessoa: string; pendentes: number; vencidos: number; cumpridosNoMes: number }[] | null;
  };
  financeiro: {
    aReceberEmAberto: number;
    aPagarEmAberto: number;
    receberVencidoPorFaixa: { faixa: string; quantidade: number; valor: number }[];
    recebidoPorMes: Mensal[];
    pagoPorMes: Mensal[];
    boletosPorSituacao: { situacao: string; quantidade: number; valor: number }[];
  } | null;
}

const TIPOS: Record<ItemDoDia["tipo"], string> = { agenda: "Agenda", prazo: "Prazo", audiencia: "Audiência", tarefa: "Tarefa" };
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const nomeMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;
const cardCls = "bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-4";
const tituloCls = "text-base font-semibold text-gray-800 dark:text-white mb-3";
const thCls = "py-1.5 pr-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400";
const tdCls = "py-1.5 pr-3 text-sm text-gray-700 dark:text-gray-200";

function Numero({ rotulo, valor, tom }: { rotulo: string; valor: string; tom?: string }) {
  return (
    <div className="rounded-lg border border-gray-100 dark:border-gray-700 px-3 py-2">
      <p className="text-xs text-gray-500 dark:text-gray-400">{rotulo}</p>
      <p className={cn("text-lg font-semibold tabular-nums text-gray-800 dark:text-white", tom)}>{valor}</p>
    </div>
  );
}

/** Barras horizontais de uma série só (quantidade), com o valor escrito ao lado. */
function Barras({ itens, rotulo }: { itens: { nome: string; valor: number; texto?: string }[]; rotulo: string }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  if (!itens.length) return <p className="text-sm text-gray-400">Nada para mostrar.</p>;
  return (
    <ul aria-label={rotulo} className="space-y-1.5">
      {itens.map((i) => (
        <li key={i.nome} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-2 text-sm" title={`${i.nome}: ${i.texto ?? i.valor}`}>
          <span className="truncate text-gray-600 dark:text-gray-300">{i.nome}</span>
          <span className="h-3 rounded-r bg-gray-100 dark:bg-gray-700">
            <span className="block h-3 rounded-r bg-brand-500" style={{ width: `${(i.valor / max) * 100}%` }} />
          </span>
          <span className="tabular-nums text-gray-800 dark:text-gray-100">{i.texto ?? i.valor}</span>
        </li>
      ))}
    </ul>
  );
}

/** Colunas por mês (uma série), com tabela para leitura dos valores. */
function Colunas({ serie, rotulo, moeda }: { serie: Mensal[]; rotulo: string; moeda?: boolean }) {
  const max = Math.max(1, ...serie.map((s) => s.valor));
  const fmt = (v: number) => (moeda ? formatarMoeda(v) : String(v));
  return (
    <figure>
      <figcaption className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">{rotulo}</figcaption>
      {serie.every((s) => !s.valor) ? (
        <p className="text-sm text-gray-400">Nada nos últimos 12 meses.</p>
      ) : (
      <>
      <div className="flex items-end gap-1 h-28 border-b border-gray-200 dark:border-gray-600" aria-hidden="true">
        {serie.map((s) => (
          <div key={s.mes} className="flex-1 flex flex-col justify-end h-full" title={`${nomeMes(s.mes)}: ${fmt(s.valor)}`}>
            <div className="rounded-t bg-brand-500 hover:bg-brand-700" style={{ height: `${(s.valor / max) * 100}%`, minHeight: s.valor ? 2 : 0 }} />
          </div>
        ))}
      </div>
      <div className="flex gap-1 mt-1" aria-hidden="true">
        {serie.map((s) => <span key={s.mes} className="flex-1 text-center text-[10px] text-gray-400">{nomeMes(s.mes).slice(0, 3)}</span>)}
      </div>
      <details className="mt-1 text-xs text-gray-500">
        <summary className="cursor-pointer">Ver valores</summary>
        <table className="mt-1 w-full">
          <tbody>
            {serie.map((s) => (
              <tr key={s.mes}><td className="pr-3">{nomeMes(s.mes)}</td><td className="tabular-nums text-right">{fmt(s.valor)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
      </>
      )}
    </figure>
  );
}

export default function PainelGestorPage() {
  const [dados, setDados] = useState<Painel | null>(null);
  const [erro, setErro] = useState(false);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(false);
    try {
      const r = await api.get("/v1/painel-gestor");
      setDados((r.data?.data ?? r.data) as Painel);
    } catch {
      setErro(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  if (erro) return <ErroCarregamento oQue="o painel do gestor" aoTentarDeNovo={carregar} />;
  if (!dados) return <p className="text-sm text-gray-500" role="status">Carregando o painel…</p>;

  const { dia, alertas, juridico, produtividade, financeiro } = dados;
  const ativos = alertas.filter((a) => a.quantidade > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Painel do gestor</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            O dia, os alertas e os indicadores do escritório em {dados.hoje.split("-").reverse().join("/")}.
          </p>
        </div>
        <Botao variante="secundario" icone={<RefreshCw size={16} />} carregando={carregando} onClick={() => void carregar()}>Atualizar</Botao>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={cardCls} aria-label="Hoje">
          <h2 className={cn(tituloCls, "flex items-center gap-2")}><CalendarClock size={18} aria-hidden="true" /> Hoje</h2>
          {dia.length === 0 ? (
            <p className="text-sm text-gray-400">Nada marcado para hoje.</p>
          ) : (
            <ol className="space-y-2 max-h-80 overflow-y-auto">
              {dia.map((i, n) => (
                <li key={n} className="flex gap-3 text-sm">
                  <span className="w-12 shrink-0 tabular-nums font-medium text-gray-700 dark:text-gray-200">{i.hora ?? "dia"}</span>
                  <span className="min-w-0">
                    <span className="text-xs uppercase tracking-wide text-gray-400 mr-1">{TIPOS[i.tipo]}</span>
                    <span className="text-gray-800 dark:text-gray-100">{i.titulo}</span>
                    {i.quem && <span className="block text-xs text-gray-500">{i.quem}</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={cardCls} aria-label="Alertas críticos e urgentes">
          <h2 className={cn(tituloCls, "flex items-center gap-2")}><AlertTriangle size={18} aria-hidden="true" /> Alertas críticos e urgentes</h2>
          {ativos.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400"><CheckCircle2 size={16} aria-hidden="true" /> Nenhum alerta agora.</p>
          ) : (
            <ul className="space-y-2">
              {ativos.map((a) => (
                <li key={a.chave}>
                  <Link to={a.link} className="flex items-center justify-between gap-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-900/20 px-3 py-2 hover:border-red-400">
                    <span className="flex items-center gap-2 text-sm text-red-800 dark:text-red-200">
                      <AlertTriangle size={14} aria-hidden="true" /> {a.titulo}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-red-800 dark:text-red-200">
                      {a.quantidade}{a.valor !== undefined && ` · ${formatarMoeda(a.valor)}`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {juridico && (
        <section className={cardCls} aria-label="Jurídico">
          <h2 className={tituloCls}>Jurídico</h2>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3 mb-4">
            <Numero rotulo="Processos ativos" valor={String(juridico.processosAtivos)} />
            <Numero rotulo="Com captura automática" valor={String(juridico.capturaAutomatica)} />
            <Numero rotulo="Sem movimentação há 90 dias" valor={String(juridico.semMovimentacao90Dias)} tom={juridico.semMovimentacao90Dias ? "text-amber-700" : undefined} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">Prazos pendentes por vencimento</h3>
              <Barras rotulo="Prazos pendentes por vencimento" itens={juridico.prazosPendentes.map((p) => ({ nome: p.faixa, valor: p.quantidade }))} />
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">Processos ativos por área</h3>
              <Barras rotulo="Processos ativos por área" itens={juridico.processosPorArea.map((p) => ({ nome: p.area, valor: p.quantidade }))} />
            </div>
            <Colunas rotulo="Processos novos por mês (12 meses)" serie={juridico.novosPorMes} />
            <Colunas rotulo="Processos encerrados por mês (12 meses)" serie={juridico.encerradosPorMes} />
          </div>
        </section>
      )}

      <section className={cardCls} aria-label="Produtividade">
        <h2 className={tituloCls}>Produtividade</h2>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-x-auto">
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">Tarefas por pessoa</h3>
            <table className="w-full">
              <thead><tr><th className={thCls}>Pessoa</th><th className={thCls}>Concluídas no mês</th><th className={thCls}>Em aberto</th><th className={thCls}>Atrasadas</th></tr></thead>
              <tbody>
                {produtividade.tarefas.map((t) => (
                  <tr key={t.pessoa} className="border-t border-gray-100 dark:border-gray-700">
                    <td className={tdCls}>{t.pessoa}</td><td className={tdCls}>{t.concluidasNoMes}</td><td className={tdCls}>{t.emAberto}</td>
                    <td className={cn(tdCls, t.atrasadas && "text-red-600 font-medium")}>{t.atrasadas}</td>
                  </tr>
                ))}
                {produtividade.tarefas.length === 0 && <tr><td colSpan={4} className={cn(tdCls, "text-gray-400")}>Nenhuma tarefa.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="space-y-6">
            {produtividade.prazos && (
              <div className="overflow-x-auto">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">Prazos por pessoa</h3>
                <table className="w-full">
                  <thead><tr><th className={thCls}>Pessoa</th><th className={thCls}>Pendentes</th><th className={thCls}>Vencidos</th><th className={thCls}>Cumpridos no mês</th></tr></thead>
                  <tbody>
                    {produtividade.prazos.map((p) => (
                      <tr key={p.pessoa} className="border-t border-gray-100 dark:border-gray-700">
                        <td className={tdCls}>{p.pessoa}</td><td className={tdCls}>{p.pendentes}</td>
                        <td className={cn(tdCls, p.vencidos && "text-red-600 font-medium")}>{p.vencidos}</td><td className={tdCls}>{p.cumpridosNoMes}</td>
                      </tr>
                    ))}
                    {produtividade.prazos.length === 0 && <tr><td colSpan={4} className={cn(tdCls, "text-gray-400")}>Nenhum prazo.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">Atendimentos no mês por pessoa</h3>
              <Barras rotulo="Atendimentos no mês por pessoa" itens={produtividade.atendimentos.map((a) => ({ nome: a.pessoa, valor: a.quantidade }))} />
            </div>
          </div>
        </div>
      </section>

      {financeiro && (
        <section className={cardCls} aria-label="Financeiro">
          <h2 className={tituloCls}>Financeiro</h2>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3 mb-4">
            <Numero rotulo="A receber em aberto" valor={formatarMoeda(financeiro.aReceberEmAberto)} />
            <Numero rotulo="A pagar em aberto" valor={formatarMoeda(financeiro.aPagarEmAberto)} />
            <Numero
              rotulo="A receber vencido"
              valor={formatarMoeda(financeiro.receberVencidoPorFaixa.reduce((s, f) => s + f.valor, 0))}
              tom={financeiro.receberVencidoPorFaixa.some((f) => f.valor > 0) ? "text-red-600" : undefined}
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">A receber vencido por atraso</h3>
              <Barras
                rotulo="A receber vencido por atraso"
                itens={financeiro.receberVencidoPorFaixa.map((f) => ({ nome: f.faixa, valor: f.valor, texto: `${formatarMoeda(f.valor)} (${f.quantidade})` }))}
              />
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">Boletos por situação</h3>
              <Barras
                rotulo="Boletos por situação"
                itens={financeiro.boletosPorSituacao.map((b) => ({ nome: b.situacao, valor: b.quantidade, texto: `${b.quantidade} · ${formatarMoeda(b.valor)}` }))}
              />
            </div>
            <Colunas rotulo="Recebido por mês (12 meses)" serie={financeiro.recebidoPorMes} moeda />
            <Colunas rotulo="Pago por mês (12 meses)" serie={financeiro.pagoPorMes} moeda />
          </div>
        </section>
      )}
    </div>
  );
}
