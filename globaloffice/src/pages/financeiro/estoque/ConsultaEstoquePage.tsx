import { useState } from "react";
import { Search, X } from "lucide-react";
import {
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  searchInputCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

interface ProdutoEstoque {
  codigo: string;
  descricao: string;
  unidade: string;
  qtdeAtual: number;
  qtdeMinima: number;
  valorUnit: number;
}

const mockEstoque: ProdutoEstoque[] = [
  { codigo: "PRD-001", descricao: "Papel A4 Resma 500fls", unidade: "Resma", qtdeAtual: 45, qtdeMinima: 20, valorUnit: 28.9 },
  { codigo: "PRD-002", descricao: "Toner HP LaserJet 85A", unidade: "Un", qtdeAtual: 3, qtdeMinima: 5, valorUnit: 189.0 },
  { codigo: "PRD-003", descricao: "Caneta BIC Azul cx/50", unidade: "Cx", qtdeAtual: 12, qtdeMinima: 10, valorUnit: 32.5 },
  { codigo: "PRD-004", descricao: "Pasta AZ Ofício", unidade: "Un", qtdeAtual: 2, qtdeMinima: 8, valorUnit: 15.9 },
];

export default function ConsultaEstoquePage() {
  const [search, setSearch] = useState("");
  const { toast } = useToast();

  const filtered = mockEstoque.filter((p) => {
    const term = search.toLowerCase();
    return (
      !term ||
      p.codigo.toLowerCase().includes(term) ||
      p.descricao.toLowerCase().includes(term)
    );
  });

  const totalValor = filtered.reduce(
    (acc, p) => acc + p.qtdeAtual * p.valorUnit,
    0
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Consulta de Estoque
        </h1>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className={searchInputCls}
          placeholder="Buscar por código ou descrição..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            onClick={() => setSearch("")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th className={thCls}>Código</th>
              <th className={thCls}>Descrição</th>
              <th className={thCls}>Unidade</th>
              <th className={thCls + " text-right"}>Qtde Atual</th>
              <th className={thCls + " text-right"}>Qtde Mínima</th>
              <th className={thCls + " text-right"}>Valor Unit.</th>
              <th className={thCls + " text-right"}>Valor Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className={tdCls + " text-center py-8"}>
                  Nenhum produto encontrado.
                </td>
              </tr>
            )}
            {filtered.map((p) => {
              const abaixoMinimo = p.qtdeAtual < p.qtdeMinima;
              return (
                <tr key={p.codigo} className={trRowCls}>
                  <td className={tdCls + " font-medium text-gray-700 dark:text-gray-200"}>
                    {p.codigo}
                  </td>
                  <td className={tdCls}>
                    <div className="flex items-center gap-2">
                      {p.descricao}
                      {abaixoMinimo && (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 whitespace-nowrap">
                          Abaixo do mínimo
                        </span>
                      )}
                    </div>
                  </td>
                  <td className={tdCls}>{p.unidade}</td>
                  <td
                    className={
                      tdCls +
                      " text-right font-medium " +
                      (abaixoMinimo
                        ? "text-red-600 dark:text-red-400"
                        : "text-gray-700 dark:text-gray-200")
                    }
                  >
                    {p.qtdeAtual}
                  </td>
                  <td className={tdCls + " text-right"}>{p.qtdeMinima}</td>
                  <td className={tdCls + " text-right"}>{fmtMoney(p.valorUnit)}</td>
                  <td className={tdCls + " text-right font-medium text-gray-700 dark:text-gray-200"}>
                    {fmtMoney(p.qtdeAtual * p.valorUnit)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-100 dark:border-gray-700">
            <tr>
              <td colSpan={6} className={tdCls + " font-semibold text-gray-700 dark:text-gray-200 text-right"}>
                Total em Estoque
              </td>
              <td className={tdCls + " text-right font-bold text-gray-800 dark:text-white"}>
                {fmtMoney(totalValor)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {toast && <Toast type={toast.type} msg={toast.msg} />}
    </div>
  );
}
