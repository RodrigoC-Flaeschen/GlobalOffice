import { useState, useMemo, useEffect, useRef } from "react";
import { Eye, Search, X } from "lucide-react";
import {
  inputCls,
  labelCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  iconBtnCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  searchInputCls,
  fmtDate,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { IdBadge } from "../../../components/common/IdBadge";
import { formatarMoeda as fmtCurrency } from "../../../utils/formatar";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";

interface Comissao {
  id: number;
  vendedor: string;
  dataVenda: string;
  numeroDocumento: string;
  cliente: string;
  valorVenda: number;
  valorComissao: number;
  dataRegistro: string;
  dataQuitacao: string | null;
  status: "pendente" | "pago";
}

const MOCK_COMISSOES: Comissao[] = [];

const maskMesAno = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 6);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
};

export default function ControleComissoesPage() {
  const [items] = useState<Comissao[]>(MOCK_COMISSOES);
  const [vendedor, setVendedor] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [busca, setBusca] = useState("");

  const { toast, showToast } = useToast();

  // Autocomplete Vendedor — mesma função da tela Consulta de Comissões:
  // busca em Pessoas/Clientes os registros marcados como vendedor
  const [vendedorSugestoes, setVendedorSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [vendedorDropdown, setVendedorDropdown] = useState(false);
  const vendedorRef = useRef<HTMLDivElement>(null);
  const skipVendedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipVendedorSearchRef.current) { skipVendedorSearchRef.current = false; return; }
    const q = vendedor.trim();
    if (q.length < 2) { setVendedorSugestoes([]); setVendedorDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoVendedor: 'true' } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setVendedorSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setVendedorDropdown(true);
      } catch { setVendedorSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [vendedor]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (vendedorRef.current && !vendedorRef.current.contains(e.target as Node)) {
        setVendedorDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = useMemo(() => {
    let data = items;
    if (vendedor.trim()) {
      const q = vendedor.toLowerCase();
      data = data.filter((c) => c.vendedor.toLowerCase().includes(q));
    }
    if (periodo.length === 7) {
      const [mm, aaaa] = periodo.split("/");
      const chave = `${aaaa}-${mm}`;
      data = data.filter((c) => c.dataVenda.slice(0, 7) === chave);
    }
    if (busca.trim()) {
      const q = busca.toLowerCase();
      data = data.filter(
        (c) =>
          c.vendedor.toLowerCase().includes(q) ||
          c.cliente.toLowerCase().includes(q) ||
          c.numeroDocumento.toLowerCase().includes(q) ||
          String(c.id).includes(q),
      );
    }
    return data;
  }, [items, vendedor, periodo, busca]);
  const ordem = useOrdenacao(filtered);

  const totalPendente = useMemo(
    () => items.filter((c) => c.status === "pendente").reduce((acc, c) => acc + c.valorComissao, 0),
    [items],
  );

  const totalPagoMes = useMemo(
    () => items.filter((c) => c.status === "pago").reduce((acc, c) => acc + c.valorComissao, 0),
    [items],
  );

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <h1 className="text-xl font-bold text-gray-800 dark:text-white">Controle de Comissões</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-4">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
            Total Pendente
          </p>
          <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
            {fmtCurrency(totalPendente)}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-4">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
            Total Pago no Mês
          </p>
          <p className="text-2xl font-bold text-green-600 dark:text-green-400">
            {fmtCurrency(totalPagoMes)}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div ref={vendedorRef} className="relative">
            <label htmlFor="controle-comissoes-vendedor" className={labelCls}>Vendedor</label>
            <input id="controle-comissoes-vendedor"
              type="text"
              className={inputCls}
              placeholder="Nome do vendedor"
              value={vendedor}
              onChange={(e) => { setVendedor(e.target.value); setVendedorDropdown(true); }}
              onFocus={() => vendedorSugestoes.length > 0 && setVendedorDropdown(true)}
              autoComplete="off"
            />
            {vendedorDropdown && vendedorSugestoes.length > 0 && (
              <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                {vendedorSugestoes.map((v) => (
                  <li
                    key={v.id}
                    className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                    onMouseDown={() => { skipVendedorSearchRef.current = true; setVendedor(v.nome); setVendedorSugestoes([]); setVendedorDropdown(false); }}
                  >
                    {v.nome}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <label htmlFor="controle-comissoes-periodo" className={labelCls}>Período</label>
            <input id="controle-comissoes-periodo"
              type="text"
              inputMode="numeric"
              placeholder="MM/AAAA"
              className={inputCls.replace("w-full", "w-24")}
              value={periodo}
              onChange={(e) => setPeriodo(maskMesAno(e.target.value))}
            />
          </div>
        </div>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Buscar por vendedor, cliente, nº documento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button aria-label="Limpar"
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 dark:border-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="vendedor" className={thCls}>Vendedor</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataVenda" className={thCls}>Data Venda</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Nº Documento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valorVenda" className={thCls}>Valor da Venda</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="valorComissao" className={thCls}>Valor Comissão</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataRegistro" className={thCls}>Data Registro</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="dataQuitacao" className={thCls}>Data Quitação</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
              {filtered.length === 0 ? (
                <ListaVazia comoLinha colunas={10} titulo="Nenhuma comissão encontrada" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                ordem.itens.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={tdCls}>{c.vendedor}</td>
                    <td className={tdCls}>{fmtDate(c.dataVenda)}</td>
                    <td className={tdCls}>{c.numeroDocumento || "—"}</td>
                    <td className={tdCls}>{c.cliente}</td>
                    <td className={tdCls}>{fmtCurrency(c.valorVenda)}</td>
                    <td className={tdCls}>{fmtCurrency(c.valorComissao)}</td>
                    <td className={tdCls}>{fmtDate(c.dataRegistro)}</td>
                    <td className={tdCls}>{c.dataQuitacao ? fmtDate(c.dataQuitacao) : "—"}</td>
                    <td className={tdIdCls}><IdBadge id={c.id} /></td>
                    <td className={tdAcoesCls}>
                      <button
                        className={iconBtnCls}
                        title="Visualizar"
                        onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
