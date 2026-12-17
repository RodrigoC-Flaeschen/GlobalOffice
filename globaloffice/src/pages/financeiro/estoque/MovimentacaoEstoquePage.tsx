import { useCallback, useEffect, useRef, useState } from "react";
import { Search, X, Plus, Pencil, Trash2, Loader2, Eraser } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  thCls,
  tdCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  trRowCls,
  tableCardCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
  textareaCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { api, getErrorMessage } from "../../../services/api";
import { formatarData as fmtDate } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

interface ProdutoEstoque {
  id: number;
  codigo: string | null;
  descricao: string;
}

const parseQtde = (v: string) => Number(v.replace(",", ".")) || 0;

type MovTipo = "entrada" | "saida" | "transferencia";

interface Movimentacao {
  id: number;
  data: string;
  numeroDocumento: string | null;
  tipo: MovTipo;
  historico: string | null;
  fornecedorCliente: string | null;
  deposito: string | null;
  depositoDestino: string | null;
  produtoId: number | null;
  produtoDescricao: string | null;
  quantidade: number;
}

const tipoBadge: Record<MovTipo, string> = {
  entrada: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  saida: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  transferencia: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
};

const tipoLabel: Record<MovTipo, string> = {
  entrada: "Entrada",
  saida: "Saída",
  transferencia: "Transferência",
};

export default function MovimentacaoEstoquePage() {
  const pode = usePermission("estoque-movimentacao");
  const [items, setItems] = useState<Movimentacao[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);

  const [depositoId, setDepositoId] = useState("");
  const [periodoDe, setPeriodoDe] = useState("");
  const [periodoAte, setPeriodoAte] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [itemEstoque, setItemEstoque] = useState("");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/estoque/movimentacoes")
      .then((res) => setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const [produtos, setProdutos] = useState<ProdutoEstoque[]>([]);
  useEffect(() => {
    api
      .get("/v1/cadastros/produtos")
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setProdutos(lista.map((p: any) => ({ id: p.id, codigo: p.codigo ?? null, descricao: p.descricao })));
      })
      .catch(() => setProdutos([]));
  }, []);

  const [itemSugestoes, setItemSugestoes] = useState<ProdutoEstoque[]>([]);
  const [itemDropdown, setItemDropdown] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (itemRef.current && !itemRef.current.contains(e.target as Node)) setItemDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const [formDepositoId, setFormDepositoId] = useState("");
  const [formDepositoDestinoId, setFormDepositoDestinoId] = useState("");
  const [formNumeroDocumento, setFormNumeroDocumento] = useState("");
  const [formData, setFormData] = useState("");
  const [formTipo, setFormTipo] = useState<MovTipo>("entrada");
  const [formItemEstoque, setFormItemEstoque] = useState("");
  const [formItemEstoqueId, setFormItemEstoqueId] = useState<number | null>(null);
  const [formQtde, setFormQtde] = useState("");
  const [formHistorico, setFormHistorico] = useState("");
  const [formFornecedorCliente, setFormFornecedorCliente] = useState("");

  const [formItemSugestoes, setFormItemSugestoes] = useState<ProdutoEstoque[]>([]);
  const [formItemDropdown, setFormItemDropdown] = useState(false);
  const formItemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (formItemRef.current && !formItemRef.current.contains(e.target as Node)) setFormItemDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ─── Fornecedor/Cliente — autocomplete (mesmo padrão do Lançamento de Despesas) ──
  const [fornecedorClienteSugestoes, setFornecedorClienteSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [fornecedorClienteDropdown, setFornecedorClienteDropdown] = useState(false);
  const fornecedorClienteRef = useRef<HTMLDivElement>(null);
  const skipFornecedorClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipFornecedorClienteSearchRef.current) { skipFornecedorClienteSearchRef.current = false; return; }
    const q = formFornecedorCliente.trim();
    if (q.length < 2) { setFornecedorClienteSugestoes([]); setFornecedorClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoFornecedor: "true" } });
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setFornecedorClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setFornecedorClienteDropdown(true);
      } catch { setFornecedorClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formFornecedorCliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (fornecedorClienteRef.current && !fornecedorClienteRef.current.contains(e.target as Node)) setFornecedorClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = items.filter((m) => {
    const term = search.toLowerCase();
    const matchesSearch =
      !term ||
      (m.produtoDescricao ?? "").toLowerCase().includes(term) ||
      (m.numeroDocumento ?? "").toLowerCase().includes(term) ||
      tipoLabel[m.tipo].toLowerCase().includes(term);
    const matchesTipo = tipo === "todos" || m.tipo === tipo;
    const matchesItem = !itemEstoque.trim() || normalizar(m.produtoDescricao ?? "").includes(normalizar(itemEstoque));
    return matchesSearch && matchesTipo && matchesItem;
  });
  const ordem = useOrdenacao(filtered);

  const handleApagarFiltro = () => {
    setDepositoId("");
    setPeriodoDe("");
    setPeriodoAte("");
    setTipo("todos");
    setItemEstoque("");
    setSearch("");
  };

  const openNew = () => {
    setEditingId(null);
    setFormDepositoId("");
    setFormDepositoDestinoId("");
    setFormNumeroDocumento("");
    setFormData("");
    setFormTipo("entrada");
    setFormItemEstoque("");
    setFormItemEstoqueId(null);
    setFormQtde("");
    setFormHistorico("");
    setFormFornecedorCliente("");
    setShowModal(true);
  };

  const openEdit = (item: Movimentacao) => {
    setEditingId(item.id);
    setFormDepositoId(item.deposito ?? "");
    setFormDepositoDestinoId(item.depositoDestino ?? "");
    setFormNumeroDocumento(item.numeroDocumento ?? "");
    setFormData(item.data ? item.data.slice(0, 10) : "");
    setFormTipo(item.tipo);
    setFormItemEstoque(item.produtoDescricao ?? "");
    setFormItemEstoqueId(item.produtoId);
    setFormQtde(item.quantidade != null ? String(item.quantidade) : "");
    setFormHistorico(item.historico ?? "");
    setFormFornecedorCliente(item.fornecedorCliente ?? "");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setFormDepositoId("");
    setFormDepositoDestinoId("");
    setFormNumeroDocumento("");
    setFormData("");
    setFormTipo("entrada");
    setFormItemEstoque("");
    setFormItemEstoqueId(null);
    setFormQtde("");
    setFormHistorico("");
    setFormFornecedorCliente("");
  };

  const handleSave = async () => {
    if (!formData) {
      showToast("error", "Informe a data da movimentação.");
      return;
    }
    const payload = {
      data: formData,
      numeroDocumento: formNumeroDocumento || null,
      tipo: formTipo,
      historico: formHistorico || null,
      fornecedorCliente: formFornecedorCliente || null,
      deposito: formDepositoId || null,
      depositoDestino: formTipo === "transferencia" ? (formDepositoDestinoId || null) : null,
      produtoId: formItemEstoqueId,
      produtoDescricao: formItemEstoque || null,
      quantidade: parseQtde(formQtde),
    };

    setSaving(true);
    try {
      if (editingId != null) {
        await api.put(`/v1/estoque/movimentacoes/${editingId}`, payload);
        showToast("success", "Movimentação atualizada.");
      } else {
        await api.post("/v1/estoque/movimentacoes", payload);
        showToast("success", "Movimentação gravada.");
      }
      closeModal();
      load();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRemover = (item: Movimentacao) => {
    askConfirm({
      title: "Excluir movimentação",
      message: `Excluir a movimentação de ${tipoLabel[item.tipo].toLowerCase()} de "${item.produtoDescricao ?? "item"}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/estoque/movimentacoes/${item.id}`);
            showToast("success", "Movimentação excluída.");
            load();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">
          Movimentação de Estoque
        </h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          {pode.canCreate && <button className={btnPrimaryCls} onClick={openNew}>
            <Plus size={16} />
            Novo
          </button>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="movimentacao-estoque-deposito" className={labelCls}>Depósito</label>
            <select id="movimentacao-estoque-deposito"
              className={selectCls}
              value={depositoId}
              onChange={(e) => setDepositoId(e.target.value)}
            >
              <option value="">-- Selecione --</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Período Entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={periodoDe} onChange={(e) => setPeriodoDe(e.target.value)} />
              <span className="text-xs text-gray-400">até</span>
              <DateInput value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-start">
          <div>
            <label htmlFor="movimentacao-estoque-itens-de-estoque" className={labelCls}>Ítens de Estoque</label>
            <div className="relative" ref={itemRef}>
              <input id="movimentacao-estoque-itens-de-estoque"
                type="text"
                className={inputCls}
                placeholder="Pesquisar item de estoque..."
                value={itemEstoque}
                autoComplete="off"
                onChange={(e) => {
                  const v = e.target.value;
                  setItemEstoque(v);
                  if (v.trim()) {
                    const q = normalizar(v);
                    setItemSugestoes(produtos.filter((p) => normalizar(p.descricao).includes(q)).slice(0, 10));
                    setItemDropdown(true);
                  } else {
                    setItemDropdown(false);
                  }
                }}
                onFocus={() => { if (itemEstoque.trim() && itemSugestoes.length > 0) setItemDropdown(true); }}
              />
              {itemDropdown && itemSugestoes.length > 0 && (
                <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                  {itemSugestoes.map((p) => (
                    <li
                      key={p.id}
                      className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                      onMouseDown={() => {
                        setItemEstoque(p.codigo ? `${p.codigo} - ${p.descricao}` : p.descricao);
                        setItemDropdown(false);
                      }}
                    >
                      {p.codigo ? `${p.codigo} - ${p.descricao}` : p.descricao}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Tipo de Movimentação</label>
            <div className="flex flex-wrap gap-3">
              {([
                { value: "todos", label: "Todos" },
                { value: "entrada", label: "Entrada" },
                { value: "saida", label: "Saída" },
              ] as const).map((opt) => (
                <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="tipo"
                    value={opt.value}
                    checked={tipo === opt.value}
                    onChange={() => setTipo(opt.value)}
                    className="accent-blue-600"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className={searchInputCls}
          placeholder="Buscar por produto, documento ou tipo..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button aria-label="Limpar"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            onClick={() => setSearch("")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : (
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <ThOrdenavel ordem={ordem} campo="data" className={thCls}>Data</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="numeroDocumento" className={thCls}>Documento</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="tipo" className={thCls}>Tipo</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="historico" className={thCls}>Histórico</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="fornecedorCliente" className={thCls}>Fornecedor/Cliente</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="deposito" className={thCls}>Depósito</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="quantidade" className={thCls + " text-right"}>Quantidade</ThOrdenavel>
              <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
              <th className={thAcoesCls}>Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className={tdCls + " text-center py-8"}>
                  Nenhuma movimentação encontrada.
                </td>
              </tr>
            )}
            {ordem.itens.map((m) => (
              <tr key={m.id} className={trRowCls}>
                <td className={tdCls}>{fmtDate(m.data)}</td>
                <td className={tdCls}>{m.numeroDocumento ?? "—"}</td>
                <td className={tdCls}>
                  <span
                    className={
                      "inline-block px-2 py-0.5 rounded-full text-xs font-semibold " +
                      tipoBadge[m.tipo]
                    }
                  >
                    {tipoLabel[m.tipo]}
                  </span>
                </td>
                <td className={tdCls}>{m.historico ?? "—"}</td>
                <td className={tdCls}>{m.fornecedorCliente ?? "—"}</td>
                <td className={tdCls}>{m.deposito ?? "—"}</td>
                <td className={tdCls + " text-right"}>{Number(m.quantidade)}</td>
                <td className={tdIdCls}>
                  <IdBadge id={m.id} />
                </td>
                <td className={tdAcoesCls}>
                  <div className="flex items-center justify-center gap-1">
                    <button className={iconBtnCls} onClick={() => openEdit(m)} title="Editar">
                      <Pencil className="w-4 h-4" />
                    </button>
                    {pode.canDelete && <button className={iconBtnCls} onClick={() => handleRemover(m)} title="Excluir">
                      <Trash2 className="w-4 h-4" />
                    </button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>

      {showModal && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingId != null ? "Editar Movimentação" : "Nova Movimentação"}</h2>
              <button aria-label="Fechar"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                onClick={closeModal}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label htmlFor="movimentacao-estoque-deposito-2" className={labelCls}>Depósito</label>
                  <select id="movimentacao-estoque-deposito-2"
                    className={selectCls}
                    value={formDepositoId}
                    onChange={(e) => setFormDepositoId(e.target.value)}
                  >
                    <option value="">-- Selecione --</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="movimentacao-estoque-n-documento" className={labelCls}>Nº Documento</label>
                  <input id="movimentacao-estoque-n-documento"
                    className={inputCls}
                    placeholder="Ex.: NF-1234 ou REQ-010"
                    value={formNumeroDocumento}
                    onChange={(e) => setFormNumeroDocumento(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="movimentacao-estoque-data" className={labelCls}>Data</label>
                  <DateInput id="movimentacao-estoque-data" value={formData} onChange={(e) => setFormData(e.target.value)} />
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-6">
                <div>
                  <label className={`${labelCls} block mb-2`}>Tipo</label>
                  <div className="flex flex-wrap gap-3">
                    {([
                      { value: "entrada", label: "Entrada" },
                      { value: "saida", label: "Saída" },
                      { value: "transferencia", label: "Transferência" },
                    ] as const).map((opt) => (
                      <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                        <input
                          type="radio"
                          name="formTipo"
                          value={opt.value}
                          checked={formTipo === opt.value}
                          onChange={() => setFormTipo(opt.value)}
                          className="accent-blue-600"
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>

                {formTipo === "transferencia" && (
                  <div className="w-52">
                    <label htmlFor="movimentacao-estoque-deposito-de-destino" className={labelCls}>Depósito de Destino</label>
                    <select id="movimentacao-estoque-deposito-de-destino"
                      className={selectCls}
                      value={formDepositoDestinoId}
                      onChange={(e) => setFormDepositoDestinoId(e.target.value)}
                    >
                      <option value="">-- Selecione --</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <label htmlFor="movimentacao-estoque-item-do-estoque" className={labelCls}>Item do Estoque</label>
                  <div className="relative" ref={formItemRef}>
                    <input id="movimentacao-estoque-item-do-estoque"
                      type="text"
                      className={inputCls}
                      placeholder="Pesquisar item de estoque..."
                      value={formItemEstoque}
                      autoComplete="off"
                      onChange={(e) => {
                        const v = e.target.value;
                        setFormItemEstoque(v);
                        setFormItemEstoqueId(null);
                        if (v.trim()) {
                          const q = normalizar(v);
                          setFormItemSugestoes(produtos.filter((p) => normalizar(p.descricao).includes(q)).slice(0, 10));
                          setFormItemDropdown(true);
                        } else {
                          setFormItemDropdown(false);
                        }
                      }}
                      onFocus={() => { if (formItemEstoque.trim() && formItemSugestoes.length > 0) setFormItemDropdown(true); }}
                    />
                    {formItemDropdown && formItemSugestoes.length > 0 && (
                      <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                        {formItemSugestoes.map((p) => (
                          <li
                            key={p.id}
                            className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                            onMouseDown={() => {
                              setFormItemEstoque(p.codigo ? `${p.codigo} - ${p.descricao}` : p.descricao);
                              setFormItemEstoqueId(p.id);
                              setFormItemDropdown(false);
                            }}
                          >
                            {p.codigo ? `${p.codigo} - ${p.descricao}` : p.descricao}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <div className="w-20">
                  <label htmlFor="movimentacao-estoque-qtd" className={labelCls}>Qtd</label>
                  <input id="movimentacao-estoque-qtd"
                    className={inputCls}
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={formQtde}
                    onChange={(e) => setFormQtde(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Fornecedor/Cliente</label>
                <div ref={fornecedorClienteRef} className="relative flex items-center gap-2">
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="Pesquisar fornecedor ou cliente..."
                    value={formFornecedorCliente}
                    autoComplete="off"
                    onChange={(e) => {
                      setFormFornecedorCliente(e.target.value);
                      setFornecedorClienteDropdown(true);
                    }}
                    onFocus={() => fornecedorClienteSugestoes.length > 0 && setFornecedorClienteDropdown(true)}
                  />
                  {formFornecedorCliente && (
                    <button
                      type="button"
                      onClick={() => {
                        skipFornecedorClienteSearchRef.current = true;
                        setFormFornecedorCliente("");
                      }}
                      className="text-gray-400 hover:text-red-600 transition"
                      title="Limpar"
                    >
                      <X size={16} />
                    </button>
                  )}
                  {fornecedorClienteDropdown && fornecedorClienteSugestoes.length > 0 && (
                    <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                      {fornecedorClienteSugestoes.map((p) => (
                        <li
                          key={p.id}
                          className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                          onMouseDown={() => {
                            skipFornecedorClienteSearchRef.current = true;
                            setFormFornecedorCliente(p.nome);
                            setFornecedorClienteDropdown(false);
                          }}
                        >
                          {p.nome}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="movimentacao-estoque-historico" className={labelCls}>Histórico</label>
                <textarea id="movimentacao-estoque-historico"
                  className={textareaCls}
                  placeholder="Histórico da movimentação..."
                  value={formHistorico}
                  onChange={(e) => setFormHistorico(e.target.value)}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={closeModal}>
                Cancelar
              </button>
              {(editingId ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}

      <ConfirmDialog {...dialog} onCancel={closeDialog} />

      {toast && <Toast type={toast.type} msg={toast.msg} />}
    </div>
  );
}
