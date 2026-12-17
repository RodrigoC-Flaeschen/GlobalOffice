/*
 * Consulta devedores (Jurídico › Cobranças/Execuções, módulo exclusivo): relatórios de
 * cobrança. Escolhe o relatório e os filtros (ficam no endereço); o servidor calcula.
 * Prescrições e produções são paginadas, com o total geral; as visões por UF e por mês
 * trazem a linha de total.
 */
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { FileBarChart, Printer, X } from "lucide-react";
import {
  labelCls, inputCls, selectCls, radioCls, thCls, tdCls, trRowCls, tableCardCls, fmtDate, UF_ESTADOS,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { Pagination } from "../../../components/common/Pagination";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { dados, mascaraValor, valorParaServidor } from "../processos/processos";
import { dinheiro } from "../financeiro/financeiro";
import { DateInput } from "../../../components/ui/DateInput";

type Linha = Record<string, string | number | null>;
interface Resultado {
  data: Linha[];
  totais?: Linha;
  meses?: Linha[];
  limitePrescricao?: string;
  pagination?: { page: number; totalPages: number; total: number };
}
interface Coluna {
  campo: string;
  titulo: string;
  tipo?: "dinheiro" | "data" | "numero" | "mes";
}

const POR_PAGINA = 50;
const BASE = "/v1/juridico/cobrancas/relatorios";
const FILTROS = ["de", "ate", "limitePrescricao", "valorCorte", "uf", "tipoAcordo"] as const;

const RELATORIOS = {
  prescricoes: {
    nome: "Prescrições",
    ajuda: "Devedores sem processo com parcelas vencidas até o limite de prescrição.",
    colunas: [
      { campo: "nome", titulo: "Devedor" }, { campo: "cpf", titulo: "CPF" }, { campo: "matricula", titulo: "Matrícula" },
      { campo: "uf", titulo: "UF" }, { campo: "parcelas", titulo: "Parcelas prescritas", tipo: "numero" },
      { campo: "primeiroVencimento", titulo: "Vencimento mais antigo", tipo: "data" },
      { campo: "valorPrescrito", titulo: "Valor prescrito", tipo: "dinheiro" }, { campo: "dividaOriginal", titulo: "Dívida original", tipo: "dinheiro" },
    ],
  },
  totalizacoes: {
    nome: "Totalizações de devedores",
    ajuda: "Por UF: quantos devedores, ajuizados, com acordo e os valores da dívida.",
    colunas: [
      { campo: "uf", titulo: "UF" }, { campo: "devedores", titulo: "Devedores", tipo: "numero" },
      { campo: "ajuizados", titulo: "Ajuizados", tipo: "numero" }, { campo: "naoAjuizados", titulo: "Não ajuizados", tipo: "numero" },
      { campo: "comAcordo", titulo: "Com acordo", tipo: "numero" }, { campo: "dividaOriginal", titulo: "Dívida original", tipo: "dinheiro" },
      { campo: "vencidoAte", titulo: "Vencido até a data", tipo: "dinheiro" }, { campo: "valorAjuizado", titulo: "Valor ajuizado", tipo: "dinheiro" },
    ],
  },
  ajuizamentos: {
    nome: "Produção de ajuizamentos",
    ajuda: "Devedores ajuizados no período, com o resumo por mês.",
    colunas: [
      { campo: "dataAjuizamento", titulo: "Ajuizamento", tipo: "data" }, { campo: "nome", titulo: "Devedor" },
      { campo: "matricula", titulo: "Matrícula" }, { campo: "uf", titulo: "UF" }, { campo: "processo", titulo: "Processo" },
      { campo: "dividaOriginal", titulo: "Dívida original", tipo: "dinheiro" }, { campo: "valorCausa", titulo: "Valor da causa", tipo: "dinheiro" },
    ],
    meses: [
      { campo: "mes", titulo: "Mês", tipo: "mes" }, { campo: "quantidade", titulo: "Ajuizamentos", tipo: "numero" },
      { campo: "dividaOriginal", titulo: "Dívida original", tipo: "dinheiro" }, { campo: "valorCausa", titulo: "Valor da causa", tipo: "dinheiro" },
    ],
  },
  acordos: {
    nome: "Produção de acordos",
    ajuda: "Acordos dos devedores registrados no período, com o resumo por mês.",
    colunas: [
      { campo: "dataRegistro", titulo: "Registro", tipo: "data" }, { campo: "nome", titulo: "Devedor" }, { campo: "uf", titulo: "UF" },
      { campo: "processo", titulo: "Processo" }, { campo: "tipoTela", titulo: "Tipo" }, { campo: "pagamentos", titulo: "Pagamentos", tipo: "numero" },
      { campo: "valor", titulo: "Valor do acordo", tipo: "dinheiro" }, { campo: "recebido", titulo: "Recebido", tipo: "dinheiro" },
    ],
    meses: [
      { campo: "mes", titulo: "Mês", tipo: "mes" }, { campo: "quantidade", titulo: "Acordos", tipo: "numero" },
      { campo: "valor", titulo: "Valor", tipo: "dinheiro" }, { campo: "recebido", titulo: "Recebido", tipo: "dinheiro" },
    ],
  },
  "extrato-uf": {
    nome: "Extrato de acordos por UF",
    ajuda: "Por UF: acordos à vista e parcelados, valor, recebido e em aberto.",
    colunas: [
      { campo: "uf", titulo: "UF" }, { campo: "acordos", titulo: "Acordos", tipo: "numero" }, { campo: "aVista", titulo: "À vista", tipo: "numero" },
      { campo: "parcelados", titulo: "Parcelados", tipo: "numero" }, { campo: "valor", titulo: "Valor", tipo: "dinheiro" },
      { campo: "recebido", titulo: "Recebido", tipo: "dinheiro" }, { campo: "emAberto", titulo: "Em aberto", tipo: "dinheiro" },
    ],
  },
} satisfies Record<string, { nome: string; ajuda: string; colunas: Coluna[]; meses?: Coluna[] }>;
type TipoRelatorio = keyof typeof RELATORIOS;
const TIPOS = Object.keys(RELATORIOS) as TipoRelatorio[];

const celula = (l: Linha, c: Coluna) => {
  const v = l[c.campo];
  if (v === null || v === undefined || v === "") return "—";
  if (c.tipo === "dinheiro") return dinheiro(Number(v));
  if (c.tipo === "data") return fmtDate(String(v));
  if (c.tipo === "mes") return /^\d{4}-\d{2}$/.test(String(v)) ? `${String(v).slice(5)}/${String(v).slice(0, 4)}` : String(v);
  return String(v);
};
const alinhar = (c: Coluna) => (c.tipo === "dinheiro" || c.tipo === "numero" ? "text-right tabular-nums whitespace-nowrap" : "");

function Tabela({ titulo, colunas, linhas, totais }: { titulo: string; colunas: Coluna[]; linhas: Linha[]; totais?: Linha }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" aria-label={titulo}>
        <thead className="bg-gray-50 dark:bg-gray-700">
          <tr>{colunas.map((c) => <th key={c.campo} className={`${thCls} ${alinhar(c)}`}>{c.titulo}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
          {linhas.map((l, i) => (
            <tr key={String(l.id ?? l.uf ?? l.mes ?? i)} className={trRowCls}>
              {colunas.map((c) => (
                <td key={c.campo} className={`${tdCls} ${alinhar(c)}`}>
                  {c.campo === "processo" && l.processoId
                    ? <Link to={`/juridico/processos/cadastro/${l.processoId}`} className="hover:text-brand-600 hover:underline">{l.pasta ?? l.numero ?? `#${l.processoId}`}</Link>
                    : celula(l, c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {totais && (
          <tfoot className="bg-gray-50 dark:bg-gray-700 font-semibold">
            <tr>{colunas.map((c, i) => <td key={c.campo} className={`${tdCls} ${alinhar(c)}`}>{i === 0 ? "Total" : c.tipo === "dinheiro" || c.tipo === "numero" ? celula(totais, c) : ""}</td>)}</tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export default function ConsultaDevedoresPage() {
  const [params, setParams] = useSearchParams();
  const tipo: TipoRelatorio = TIPOS.includes(params.get("relatorio") as TipoRelatorio) ? (params.get("relatorio") as TipoRelatorio) : "prescricoes";
  const pagina = Number(params.get("pagina")) || 1;
  const [res, setRes] = useState<Resultado | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  const rel = RELATORIOS[tipo];

  const filtro = (k: string) => params.get(k) ?? "";
  const mudar = (k: string, v: string | number | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (v === null || v === "") n.delete(k); else n.set(k, String(v));
      if (k !== "pagina") n.delete("pagina");
      return n;
    }, { replace: true });

  const chave = params.toString();
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(false);
    try {
      const q: Record<string, string | number> = { page: pagina, limit: POR_PAGINA };
      for (const k of FILTROS) { const v = params.get(k); if (v) q[k] = v; }
      setRes(dados<Resultado>(await api.get(`${BASE}/${tipo}`, { params: q })));
    } catch {
      setErro(true);
    } finally {
      setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  useEffect(() => { setRes(null); }, [tipo]);
  useEffect(() => { carregar(); }, [carregar]);

  const temFiltro = FILTROS.some((k) => filtro(k));
  const limpar = () => setParams(() => new URLSearchParams(tipo === "prescricoes" ? {} : { relatorio: tipo }), { replace: true });
  const linhas = (res?.data ?? []).map((l) => ({ ...l, tipoTela: l.tipo === "parcelado" ? "Parcelado" : l.tipo === "vista" ? "À vista" : null }));
  const usaAcordo = tipo === "acordos" || tipo === "extrato-uf";
  const usaPeriodo = tipo === "ajuizamentos" || usaAcordo;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Consulta Devedores</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{rel.nome}: {rel.ajuda}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limpar}>Apagar filtro</Botao>}
          <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3 print:hidden">
        <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <legend className={`${labelCls} mb-1`}>Relatório</legend>
          {TIPOS.map((t) => (
            <label key={t} className="flex items-center gap-1 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              <input type="radio" name="consulta-relatorio" className={radioCls} checked={tipo === t} onChange={() => mudar("relatorio", t === "prescricoes" ? null : t)} />
              {RELATORIOS[t].nome}
            </label>
          ))}
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          {usaPeriodo && (
            <div>
              <label htmlFor="consulta-de" className={labelCls}>Período de</label>
              <DateInput id="consulta-de" value={filtro("de")} onChange={(e) => mudar("de", e.target.value)} className={inputCls} />
            </div>
          )}
          <div>
            <label htmlFor="consulta-ate" className={labelCls}>Período até</label>
            <DateInput id="consulta-ate" value={filtro("ate")} onChange={(e) => mudar("ate", e.target.value)} className={inputCls} />
          </div>
          {tipo === "prescricoes" && (
            <div>
              <label htmlFor="consulta-limite" className={labelCls}>Limite de prescrição</label>
              <DateInput id="consulta-limite" value={filtro("limitePrescricao") || res?.limitePrescricao || ""} onChange={(e) => mudar("limitePrescricao", e.target.value)} className={inputCls} />
            </div>
          )}
          <div>
            <label htmlFor="consulta-corte" className={labelCls}>Valor de corte</label>
            <input id="consulta-corte" inputMode="decimal" key={filtro("valorCorte")} defaultValue={filtro("valorCorte").replace(".", ",")} placeholder="0,00"
              onBlur={(e) => mudar("valorCorte", valorParaServidor(mascaraValor(e.target.value)) ?? null)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="consulta-uf" className={labelCls}>UF</label>
            <select id="consulta-uf" value={filtro("uf")} onChange={(e) => mudar("uf", e.target.value)} className={selectCls}>
              <option value="">Todas</option>
              {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          {usaAcordo && (
            <fieldset className="sm:col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 pb-2">
              <legend className={`${labelCls} mb-1`}>Tipo de acordo</legend>
              {([["", "Todos"], ["vista", "À vista"], ["parcelado", "Parcelado"]] as const).map(([v, r]) => (
                <label key={v} className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input type="radio" name="consulta-tipo-acordo" className={radioCls} checked={filtro("tipoAcordo") === v} onChange={() => mudar("tipoAcordo", v)} />
                  {r}
                </label>
              ))}
            </fieldset>
          )}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Sem data, o período vai até hoje. O valor de corte deixa só os devedores com dívida a partir dele.
          {tipo === "prescricoes" && " O limite de prescrição padrão é de 5 anos antes do período (Código Civil, art. 206, § 5º, I)."}
        </p>
      </div>

      <h2 className="hidden print:block text-lg font-semibold">{rel.nome}</h2>
      <div className={tableCardCls}>
        {carregando && !res ? (
          <EsqueletoTabela colunas={rel.colunas.length} />
        ) : erro ? (
          <ErroCarregamento oQue="o relatório" aoTentarDeNovo={carregar} />
        ) : linhas.length === 0 ? (
          <ListaVazia icone={<FileBarChart size={36} strokeWidth={1.5} />} titulo="Nada para mostrar" descricao="Nenhum devedor atende a estes filtros." filtro={temFiltro ? { aoLimpar: limpar } : undefined} />
        ) : (
          <div aria-busy={carregando}>
            <Tabela titulo={rel.nome} colunas={rel.colunas} linhas={linhas} totais={res?.pagination ? undefined : res?.totais} />
            {res?.pagination && (
              <>
                {tipo === "prescricoes" && res.totais && (
                  <p className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 border-t border-gray-100 dark:border-gray-700">
                    {res.totais.devedores} {res.totais.devedores === 1 ? "devedor" : "devedores"} com parcelas prescritas, total de <strong>{dinheiro(Number(res.totais.valor))}</strong>.
                  </p>
                )}
                <Pagination page={res.pagination.page} totalPages={res.pagination.totalPages} total={res.pagination.total} pageSize={POR_PAGINA} onPageChange={(p) => mudar("pagina", p)} />
              </>
            )}
          </div>
        )}
      </div>

      {"meses" in rel && res?.meses && res.meses.length > 0 && (
        <section className={tableCardCls} aria-labelledby="consulta-meses">
          <h2 id="consulta-meses" className="px-4 pt-4 text-sm font-semibold text-gray-800 dark:text-white">Resumo por mês</h2>
          <Tabela titulo="Resumo por mês" colunas={rel.meses} linhas={res.meses} totais={res.totais} />
        </section>
      )}
    </div>
  );
}
