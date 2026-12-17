/*
 * ConsultaBoletosPage — Consulta de boletos (só leitura), com filtro de situação e vencimento.
 * Rota: /financeiro/boletos/consulta. Os boletos são lançados em Cadastro de Boletos.
 */

import { useState, useMemo, useEffect, useCallback } from "react";
import { Search, X } from "lucide-react";
import {
  labelCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  searchInputCls,
  fmtDate,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { usePagination } from "../../../hooks/usePagination";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";
import { formatarMoeda as fmtCurrency } from "../../../utils/formatar";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";

interface BoletoApi {
  id: string | number;
  clienteNome?: string | null;
  valor?: string | number | null;
  dataEmissao?: string | null;
  vencimento?: string | null;
  status?: string | null;
}

interface Boleto {
  id: string;
  cliente: string;
  valor: number;
  dataEmissao: string | null;
  vencimento: string | null;
  status: string;
}

type StatusFiltro = "Todos" | "Aberto" | "Pago" | "Cancelado";

const STATUS_OPTIONS: { valor: StatusFiltro; rotulo: string }[] = [
  { valor: "Todos", rotulo: "Todos" },
  { valor: "Aberto", rotulo: "Em aberto" },
  { valor: "Pago", rotulo: "Quitados" },
  { valor: "Cancelado", rotulo: "Cancelados" },
];

const COLUNAS = 6;

export default function ConsultaBoletosPage() {
  const [boletos, setBoletos] = useState<Boleto[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [statusFiltro, setStatusFiltro] = useEstadoNaUrl<StatusFiltro>("status", "Todos");
  const [periodoDe, setPeriodoDe] = useEstadoNaUrl<string>("periodoDe", "");
  const [periodoAte, setPeriodoAte] = useEstadoNaUrl<string>("periodoAte", "");

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/financeiro/boletos");
      const lista: BoletoApi[] = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setBoletos(lista.map((b) => ({
        id: String(b.id),
        cliente: b.clienteNome ?? "",
        valor: Number(b.valor ?? 0),
        dataEmissao: b.dataEmissao ?? null,
        vencimento: b.vencimento ?? null,
        status: b.status ?? "Aberto",
      })));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    return boletos.filter((b) => {
      if (statusFiltro !== "Todos" && b.status !== statusFiltro) return false;
      if (periodoDe && (!b.vencimento || b.vencimento < periodoDe)) return false;
      if (periodoAte && (!b.vencimento || b.vencimento > periodoAte)) return false;
      if (!q) return true;
      return [b.id, b.cliente, b.status, fmtDate(b.vencimento), fmtDate(b.dataEmissao)].join(" ").toLowerCase().includes(q);
    });
  }, [boletos, busca, statusFiltro, periodoDe, periodoAte]);

  const filtroAtivo = !!busca.trim() || statusFiltro !== "Todos" || !!periodoDe || !!periodoAte;
  const limparFiltros = () => { setBusca(""); setStatusFiltro("Todos"); setPeriodoDe(""); setPeriodoAte(""); };

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Boletos</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-center gap-6">
          <fieldset>
            <legend className={`${labelCls} block mb-1`}>Situação</legend>
            <div className="flex gap-4 flex-wrap">
              {STATUS_OPTIONS.map((s) => (
                <label key={s.valor} className="flex items-center gap-1.5 cursor-pointer text-sm text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="status"
                    value={s.valor}
                    checked={statusFiltro === s.valor}
                    onChange={() => setStatusFiltro(s.valor)}
                    className="accent-brand-600"
                  />
                  {s.rotulo}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex items-end gap-3">
            <div>
              <label htmlFor="consulta-boletos-vencimento-de" className={`${labelCls} block mb-1`}>Vencimento de</label>
              <DateInput id="consulta-boletos-vencimento-de" value={periodoDe} onChange={(e) => setPeriodoDe(e.target.value)} />
            </div>
            <div>
              <label htmlFor="consulta-boletos-ate" className={`${labelCls} block mb-1`}>Até</label>
              <DateInput id="consulta-boletos-ate" value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          aria-label="Pesquisar boletos"
          placeholder="Pesquisar por cliente, data ou situação..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={14} />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 dark:border-white/10">
              <tr>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valor" className={cn(thCls, "text-right")}>Valor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataEmissao" className={cn(thCls, "text-right")}>Emissão</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="vencimento" className={cn(thCls, "text-right")}>Vencimento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Situação</ThOrdenavel>
                <th className={thIdCls}>Id</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {carregando ? (
                <EsqueletoTabela comoLinhas colunas={COLUNAS} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={COLUNAS} oQue="os boletos" aoTentarDeNovo={carregar} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia
                  comoLinha
                  colunas={COLUNAS}
                  titulo="Nenhum boleto lançado"
                  descricao="Os boletos são lançados em Financeiro > Boletos > Cadastro de Boletos."
                  filtro={filtroAtivo ? { termo: busca, aoLimpar: limparFiltros } : undefined}
                />
              ) : (
                paginatedItems.map((b) => (
                  <tr key={b.id} className={trRowCls}>
                    <td className={tdCls}>{b.cliente || "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtCurrency(b.valor)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(b.dataEmissao)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtDate(b.vencimento)}</td>
                    <td className={tdCls}><EtiquetaStatus status={b.status} /></td>
                    <td className={tdIdCls}><IdBadge id={b.id} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!carregando && !erroCarga && (
          <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
        )}
      </div>
    </div>
  );
}
