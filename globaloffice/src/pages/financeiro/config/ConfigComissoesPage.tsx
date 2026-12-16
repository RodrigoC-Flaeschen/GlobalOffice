/*
 * ConfigComissoesPage — CRUD de percentuais de comissão por vendedor/item.
 * Rota: /financeiro/config/comissoes
 * Colunas: Vendedor | Item | % Vendas | %Contrato-Entrada | %Contrato 2º Parcela | % Contrato Parcelas | Id | Ações
 */
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Percent } from "lucide-react";
import {
  inputCls, labelCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  searchInputCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { formatarPercentual as fmtPercent } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { cn } from "../../../utils";
import { usePermission } from "../../../hooks/usePermission";

interface ConfigComissao {
  id: number;
  vendedorId: number | null;
  vendedorNome: string | null;
  itemId: number | null;
  itemDescricao: string | null;
  percentualVendas: number | null;
  percentualContratoEntrada: number | null;
  percentualContratoSegundaParcela: number | null;
  percentualContratoParcelas: number | null;
}

const empty = () => ({
  vendedorId: null as number | null,
  vendedorNome: "",
  itemId: null as number | null,
  itemDescricao: "",
  percentualVendas: "0,00",
  percentualContratoEntrada: "0,00",
  percentualContratoSegundaParcela: "0,00",
  percentualContratoParcelas: "0,00",
});

const toDecimal = (v: string) => {
  const n = parseFloat(v.replace(/\./g, "").replace(",", "."));
  return isNaN(n) ? 0 : n;
};

export default function ConfigComissoesPage() {
  const pode = usePermission("config-comissoes");
  const [items, setItems] = useState<ConfigComissao[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConfigComissao | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/financeiro/config/comissoes");
      setItems(Array.isArray(res.data) ? res.data : res.data.data ?? []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((i) =>
      (i.vendedorNome ?? "").toLowerCase().includes(q) ||
      (i.itemDescricao ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  // Autocomplete Vendedor
  const [vendedorSugestoes, setVendedorSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [vendedorDropdown, setVendedorDropdown] = useState(false);
  const vendedorRef = useRef<HTMLDivElement>(null);
  const skipVendedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipVendedorSearchRef.current) { skipVendedorSearchRef.current = false; return; }
    const q = form.vendedorNome.trim();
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
  }, [form.vendedorNome]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (vendedorRef.current && !vendedorRef.current.contains(e.target as Node)) {
        setVendedorDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Autocomplete Item (serviços)
  const [todosServicos, setTodosServicos] = useState<{ id: number; codigo: string | null; descricao: string }[]>([]);
  const [itemSugestoes, setItemSugestoes] = useState<{ id: number; codigo: string | null; descricao: string }[]>([]);
  const [itemDropdown, setItemDropdown] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);
  const skipItemSearchRef = useRef(false);

  useEffect(() => {
    api.get("/v1/cadastros/servicos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setTodosServicos(lista.map((s: any) => ({ id: s.id, codigo: s.codigo ?? null, descricao: s.descricao })));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (skipItemSearchRef.current) { skipItemSearchRef.current = false; return; }
    const q = form.itemDescricao.trim().toLowerCase();
    if (q.length < 2) { setItemSugestoes([]); setItemDropdown(false); return; }
    const filtrados = todosServicos.filter((s) =>
      (s.codigo && s.codigo.toLowerCase().includes(q)) || s.descricao.toLowerCase().includes(q)
    ).slice(0, 10);
    setItemSugestoes(filtrados);
    setItemDropdown(filtrados.length > 0);
  }, [form.itemDescricao, todosServicos]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (itemRef.current && !itemRef.current.contains(e.target as Node)) {
        setItemDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const openNew = () => { setEditing(null); setForm(empty()); setFormError(""); setModalOpen(true); };
  const openEdit = (item: ConfigComissao) => {
    setEditing(item);
    skipVendedorSearchRef.current = true;
    skipItemSearchRef.current = true;
    setVendedorSugestoes([]); setVendedorDropdown(false);
    setItemSugestoes([]); setItemDropdown(false);
    setForm({
      vendedorId: item.vendedorId,
      vendedorNome: item.vendedorNome ?? "",
      itemId: item.itemId,
      itemDescricao: item.itemDescricao ?? "",
      percentualVendas: Number(item.percentualVendas ?? 0).toFixed(2).replace(".", ","),
      percentualContratoEntrada: Number(item.percentualContratoEntrada ?? 0).toFixed(2).replace(".", ","),
      percentualContratoSegundaParcela: Number(item.percentualContratoSegundaParcela ?? 0).toFixed(2).replace(".", ","),
      percentualContratoParcelas: Number(item.percentualContratoParcelas ?? 0).toFixed(2).replace(".", ","),
    });
    setFormError(""); setModalOpen(true);
  };
  const closeModal = () => setModalOpen(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setFormError("");
    try {
      const payload = {
        vendedorId: form.vendedorId,
        vendedorNome: form.vendedorNome.trim() || null,
        itemId: form.itemId,
        itemDescricao: form.itemDescricao.trim() || null,
        percentualVendas: toDecimal(form.percentualVendas),
        percentualContratoEntrada: toDecimal(form.percentualContratoEntrada),
        percentualContratoSegundaParcela: toDecimal(form.percentualContratoSegundaParcela),
        percentualContratoParcelas: toDecimal(form.percentualContratoParcelas),
      };
      if (editing) {
        await api.put(`/v1/financeiro/config/comissoes/${editing.id}`, payload);
        showToast("success", "Configuração atualizada com sucesso!");
      } else {
        await api.post("/v1/financeiro/config/comissoes", payload);
        showToast("success", "Configuração cadastrada com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: ConfigComissao) => {
    askConfirm({
      message: `Excluir a configuração de comissão de "${item.vendedorNome ?? "vendedor sem nome"}"${item.itemDescricao ? " para o item \"" + item.itemDescricao + "\"" : ""}?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/financeiro/config/comissoes/${item.id}`);
            showToast("success", "Configuração excluída com sucesso!");
            load();
          } catch {
            showToast("error", "Erro ao excluir. Tente novamente.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const fPercent = (field: "percentualVendas" | "percentualContratoEntrada" | "percentualContratoSegundaParcela" | "percentualContratoParcelas") =>
    (e: React.ChangeEvent<HTMLInputElement>) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Configuração de Comissões</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "configuração" : "configurações"}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por vendedor ou item..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Percent size={36} strokeWidth={1.5} />} titulo="Nenhuma configuração cadastrada" acao={pode.canCreate ? { rotulo: "Cadastrar configuração", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={pode.canCreate ? { rotulo: "Limpar busca", aoClicar: () => setBusca("") } : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="vendedorNome" className={thCls}>Vendedor</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="itemDescricao" className={thCls}>Item</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="percentualVendas" className={cn(thCls, "text-right")}>% Vendas</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="percentualContratoEntrada" className={cn(thCls, "text-right")}>%Contrato-Entrada</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="percentualContratoSegundaParcela" className={cn(thCls, "text-right")}>%Contrato 2º Parcela</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="percentualContratoParcelas" className={cn(thCls, "text-right")}>% Contrato Parcelas</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.vendedorNome ?? "—"}</td>
                    <td className={tdCls}>{item.itemDescricao ?? "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtPercent(item.percentualVendas)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtPercent(item.percentualContratoEntrada)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtPercent(item.percentualContratoSegundaParcela)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{fmtPercent(item.percentualContratoParcelas)}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir"><Trash2 size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>

      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Configuração de Comissão" : "Nova Configuração de Comissão"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="p-6 space-y-4">
                {/* Vendedor */}
                <div ref={vendedorRef} className="relative">
                  <label htmlFor="config-comissoes-vendedor" className={labelCls}>Vendedor</label>
                  <input id="config-comissoes-vendedor"
                    type="text"
                    className={inputCls}
                    placeholder="Digite o nome do vendedor..."
                    value={form.vendedorNome}
                    onChange={(e) => { setForm({ ...form, vendedorNome: e.target.value, vendedorId: null }); setVendedorDropdown(true); }}
                    onFocus={() => vendedorSugestoes.length > 0 && setVendedorDropdown(true)}
                    autoComplete="off"
                  />
                  {vendedorDropdown && vendedorSugestoes.length > 0 && (
                    <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                      {vendedorSugestoes.map((v) => (
                        <li
                          key={v.id}
                          className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                          onMouseDown={() => { skipVendedorSearchRef.current = true; setForm((f) => ({ ...f, vendedorNome: v.nome, vendedorId: v.id })); setVendedorSugestoes([]); setVendedorDropdown(false); }}
                        >
                          {v.nome}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Item */}
                <div ref={itemRef} className="relative">
                  <label htmlFor="config-comissoes-item" className={labelCls}>Item</label>
                  <input id="config-comissoes-item"
                    type="text"
                    className={inputCls}
                    placeholder="Informe parte do Código ou Descrição para pesquisar o item..."
                    value={form.itemDescricao}
                    onChange={(e) => { setForm({ ...form, itemDescricao: e.target.value, itemId: null }); setItemDropdown(true); }}
                    onFocus={() => itemSugestoes.length > 0 && setItemDropdown(true)}
                    autoComplete="off"
                  />
                  {itemDropdown && itemSugestoes.length > 0 && (
                    <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                      {itemSugestoes.map((s) => (
                        <li
                          key={s.id}
                          className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                          onMouseDown={() => { skipItemSearchRef.current = true; setForm((f) => ({ ...f, itemDescricao: s.codigo ? `${s.codigo} - ${s.descricao}` : s.descricao, itemId: s.id })); setItemSugestoes([]); setItemDropdown(false); }}
                        >
                          {s.codigo && <span className="font-medium text-gray-500 dark:text-gray-400 mr-1">[{s.codigo}]</span>}
                          {s.descricao}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Percentuais */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="config-comissoes-vendas" className={labelCls}>% Vendas</label>
                    <input id="config-comissoes-vendas"
                      value={form.percentualVendas}
                      onChange={fPercent("percentualVendas")}
                      onBlur={() => setForm((p) => ({ ...p, percentualVendas: toDecimal(p.percentualVendas).toFixed(2).replace(".", ",") }))}
                      className={`${inputCls} text-right`}
                    />
                  </div>
                  <div>
                    <label htmlFor="config-comissoes-contrato-entrada" className={labelCls}>%Contrato-Entrada</label>
                    <input id="config-comissoes-contrato-entrada"
                      value={form.percentualContratoEntrada}
                      onChange={fPercent("percentualContratoEntrada")}
                      onBlur={() => setForm((p) => ({ ...p, percentualContratoEntrada: toDecimal(p.percentualContratoEntrada).toFixed(2).replace(".", ",") }))}
                      className={`${inputCls} text-right`}
                    />
                  </div>
                  <div>
                    <label htmlFor="config-comissoes-contrato-2-parcela" className={labelCls}>%Contrato 2º Parcela</label>
                    <input id="config-comissoes-contrato-2-parcela"
                      value={form.percentualContratoSegundaParcela}
                      onChange={fPercent("percentualContratoSegundaParcela")}
                      onBlur={() => setForm((p) => ({ ...p, percentualContratoSegundaParcela: toDecimal(p.percentualContratoSegundaParcela).toFixed(2).replace(".", ",") }))}
                      className={`${inputCls} text-right`}
                    />
                  </div>
                  <div>
                    <label htmlFor="config-comissoes-contrato-parcelas" className={labelCls}>% Contrato Parcelas</label>
                    <input id="config-comissoes-contrato-parcelas"
                      value={form.percentualContratoParcelas}
                      onChange={fPercent("percentualContratoParcelas")}
                      onBlur={() => setForm((p) => ({ ...p, percentualContratoParcelas: toDecimal(p.percentualContratoParcelas).toFixed(2).replace(".", ",") }))}
                      className={`${inputCls} text-right`}
                    />
                  </div>
                </div>

                {formError && <p className="text-xs text-red-500">{formError}</p>}
              </div>
              <div className={modalFooterCls}>
                <button type="button" onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
                {(editing ? pode.canEdit : pode.canCreate) && <button type="submit" disabled={saving} className={btnPrimaryCls}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  Gravar
                </button>}
              </div>
            </form>
          </div>
        </Janela>
      )}
    </div>
  );
}
